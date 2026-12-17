package com.devsuoa.api.payments;

import com.devsuoa.api.auth.ActorContext;
import com.devsuoa.api.common.ApiException;
import com.devsuoa.api.common.Json;
import com.devsuoa.api.config.DevsProperties;
import com.devsuoa.api.rsvp.RsvpRules;
import com.devsuoa.api.rsvp.RsvpRules.EventRules;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.databind.JsonNode;

/**
 * Stripe tells us here when a checkout is paid. Only requests signed with the webhook secret
 * are accepted. Handling is idempotent: Stripe retries, and a repeat delivery changes nothing.
 */
@RestController
public class StripeWebhookController {

    private static final Logger log = LoggerFactory.getLogger(StripeWebhookController.class);

    private record Pending(UUID id, UUID eventId, String leaderEmail, String dietary, List<String> groupEmails, JsonNode answers,
            UUID groupCodeId, String sessionId, Long amountCents) {

        /**
         * Only the session the checkout created may settle it: any other session carrying this id in
         * its metadata (another integration on the same Stripe account) is ignored. Null for a
         * checkout whose session id wasn't saved yet.
         */
        boolean isFrom(String session) {
            return sessionId == null || sessionId.equals(session);
        }

        /** Stripe took what the checkout charged, in NZD. Null for checkouts from before amounts were kept. */
        boolean paidInFull(JsonNode session) {
            JsonNode total = session.path("amount_total");
            return amountCents == null
                    || (total.isIntegralNumber() && total.asLong() == amountCents && "nzd".equals(session.path("currency").asString()));
        }
    }

    private final DevsProperties props;
    private final JdbcClient jdbc;
    private final TransactionTemplate tx;
    private final ActorContext actor;
    private final Json json;
    private final RsvpRules rules;

    public StripeWebhookController(DevsProperties props, JdbcClient jdbc, TransactionTemplate tx, ActorContext actor,
            Json json, RsvpRules rules) {
        this.props = props;
        this.jdbc = jdbc;
        this.tx = tx;
        this.actor = actor;
        this.json = json;
        this.rules = rules;
    }

    @PostMapping("/api/webhooks/stripe")
    Map<String, Boolean> receive(@RequestBody String payload, @RequestHeader(name = "Stripe-Signature", required = false) String signature) {
        if (!StripeSignature.isValid(payload, signature, props.stripe().webhookSecret(), Instant.now())) {
            throw ApiException.badRequest("invalid_signature", "Invalid signature.");
        }
        JsonNode event = json.parse(payload);
        String type = event.path("type").asString();
        JsonNode session = event.path("data").path("object");
        if ("charge.refunded".equals(type)) {
            refunded(session);
            return Map.of("received", true);
        }
        String id = session.path("metadata").path("pending_payment_id").asString();
        if (id.isBlank()) return Map.of("received", true);
        UUID pendingId;
        try {
            pendingId = UUID.fromString(id);
        } catch (IllegalArgumentException e) {
            // Not one of our checkouts. An error would make Stripe resend it for days.
            log.warn("Ignored Stripe event {}: its pending_payment_id isn't one of ours", event.path("id").asString());
            return Map.of("received", true);
        }

        switch (type) {
            case "checkout.session.completed", "checkout.session.async_payment_succeeded" -> {
                if ("paid".equals(session.path("payment_status").asString())) complete(pendingId, session);
            }
            case "checkout.session.expired", "checkout.session.async_payment_failed" ->
                    fail(pendingId, session.path("id").asString(), type);
            default -> { }
        }
        return Map.of("received", true);
    }

    private void complete(UUID pendingId, JsonNode session) {
        String sessionId = session.path("id").asString();
        Optional<String> problem;
        try {
            problem = save(pendingId, session);
        } catch (RuntimeException e) {
            // Something unexpected (not a rule the RSVP broke). Keep the payment as failed for a refund
            // rather than leave it pending while Stripe retries for days. If even this fails (database
            // down), the error reaches Stripe and it retries later, which is what we want then.
            log.error("Paid checkout {} failed unexpectedly", pendingId, e);
            tx.executeWithoutResult(s -> {
                actor.bind();
                if (lockPending(pendingId).filter(p -> p.isFrom(sessionId)).isPresent()) mark(pendingId, "failed", "error", sessionId);
            });
            problem = Optional.of("error");
        }
        problem.ifPresent(code -> log.warn("Paid checkout {} could not become an RSVP ({}); needs a refund", pendingId, code));
    }

    /** Saves the paid RSVP, or marks the payment failed with the rule it broke (returned). */
    private Optional<String> save(UUID pendingId, JsonNode session) {
        String sessionId = session.path("id").asString();
        return tx.execute(s -> {
            actor.bind();
            Optional<Pending> pending = lockPending(pendingId);
            if (pending.isEmpty()) return Optional.<String>empty(); // already handled

            Pending p = pending.get();
            if (!p.isFrom(sessionId)) {
                log.warn("Ignored paid session {}: checkout {} was made with another session", sessionId, pendingId);
                return Optional.<String>empty();
            }
            if (!p.paidInFull(session)) {
                mark(pendingId, "failed", "amount_mismatch", sessionId);
                return Optional.of("amount_mismatch");
            }

            // Re-check everything: the event may have filled up, been unpublished, or the person may
            // have RSVP'd another way while they were paying. If so, keep the payment as failed with
            // the reason so an admin can refund it, instead of throwing (Stripe would retry forever).
            try {
                EventRules event = rules.find(p.eventId())
                        .filter(EventRules::isActive)
                        .orElseThrow(() -> ApiException.notFound("Event"));
                // The saved group list starts with the leader; pass the rest, or the leader looks duplicated.
                List<String> group = p.groupEmails().stream().filter(e -> !e.equalsIgnoreCase(p.leaderEmail())).toList();
                List<String> emails = rules.check(p.eventId(), p.leaderEmail(), group, p.answers(), event, p.groupCodeId(), p.id());
                rules.save(p.eventId(), emails, p.dietary(), p.answers(), "stripe", null, null, p.groupCodeId(),
                        session.path("payment_intent").asString(null));
            } catch (ApiException e) {
                mark(pendingId, "failed", e.code(), sessionId);
                return Optional.of(e.code());
            }

            mark(pendingId, "completed", null, sessionId);
            return Optional.<String>empty();
        });
    }

    /**
     * A full refund cancels the RSVP it paid for, freeing its seats; the row stays for the records.
     * Partial refunds (e.g. the card fee) keep the RSVP. Needs charge.refunded sent to this endpoint.
     */
    private void refunded(JsonNode charge) {
        String paymentIntent = charge.path("payment_intent").asString("");
        if (!charge.path("refunded").asBoolean(false) || paymentIntent.isBlank()) return;
        tx.executeWithoutResult(s -> {
            actor.bind();
            int n = jdbc.sql("""
                    update public.events_rsvp set cancelled_at = now(), cancel_reason = 'refunded'
                    where stripe_payment_intent_id = :pi and cancelled_at is null
                    """)
                    .param("pi", paymentIntent).update();
            if (n > 0) log.info("Refund of {} cancelled its RSVP", paymentIntent);
        });
    }

    private void fail(UUID pendingId, String sessionId, String reason) {
        tx.executeWithoutResult(s -> {
            actor.bind();
            if (lockPending(pendingId).filter(p -> p.isFrom(sessionId)).isPresent()) mark(pendingId, "failed", reason, null);
        });
    }

    private Optional<Pending> lockPending(UUID id) {
        return jdbc.sql("""
                select id, event_id, leader_email, dietary_requirements, to_jsonb(group_emails)::text as group_emails,
                       rsvp_answers::text as rsvp_answers, group_code_id, stripe_checkout_session_id, amount_cents
                from public.event_rsvp_pending_payments where id = :id and status = 'pending' for update
                """)
                .param("id", id)
                .query((rs, n) -> {
                    List<String> group = new ArrayList<>();
                    json.parse(rs.getString("group_emails")).forEach(e -> group.add(e.asString()));
                    return new Pending(
                            rs.getObject("id", UUID.class),
                            rs.getObject("event_id", UUID.class),
                            rs.getString("leader_email"),
                            rs.getString("dietary_requirements"),
                            group,
                            json.parse(rs.getString("rsvp_answers")),
                            rs.getObject("group_code_id", UUID.class),
                            rs.getString("stripe_checkout_session_id"),
                            rs.getObject("amount_cents", Long.class));
                })
                .optional();
    }

    private void mark(UUID id, String status, String reason, String sessionId) {
        jdbc.sql("""
                update public.event_rsvp_pending_payments
                set status = :status, failure_reason = :reason, processed_at = now(),
                    stripe_checkout_session_id = coalesce(stripe_checkout_session_id, :sid)
                where id = :id
                """)
                .param("status", status).param("reason", reason).param("sid", sessionId).param("id", id)
                .update();
    }
}
