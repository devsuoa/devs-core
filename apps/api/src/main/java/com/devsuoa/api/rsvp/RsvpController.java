package com.devsuoa.api.rsvp;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import java.util.function.Consumer;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import org.springframework.web.multipart.MultipartFile;

import com.devsuoa.api.auth.ActorContext;
import com.devsuoa.api.common.ApiException;
import com.devsuoa.api.common.ClientIp;
import com.devsuoa.api.common.Json;
import com.devsuoa.api.config.DevsProperties;
import com.devsuoa.api.payments.StripeClient;
import com.devsuoa.api.rsvp.RsvpRules.EventRules;
import com.devsuoa.api.storage.BlobStore;
import com.devsuoa.api.storage.ImageFile;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import tools.jackson.databind.JsonNode;

@RestController
public class RsvpController {
    private final JdbcClient jdbc;
    private final Json json;
    private final ActorContext actor;
    private final BlobStore store;
    private final RsvpRules rules;
    private final StripeClient stripe;
    private final DevsProperties props;
    private final TransactionTemplate tx;
    private final GroupCodeGuard codes;

    public RsvpController(JdbcClient jdbc, Json json, ActorContext actor, BlobStore store, RsvpRules rules,
            StripeClient stripe, DevsProperties props, TransactionTemplate tx, GroupCodeGuard codes) {
        this.jdbc = jdbc;
        this.json = json;
        this.actor = actor;
        this.store = store;
        this.rules = rules;
        this.stripe = stripe;
        this.props = props;
        this.tx = tx;
        this.codes = codes;
    }

    public record RsvpForm(
            @NotBlank @Email @Size(max = 320) String leaderEmail,
            @Size(max = 500) String dietaryRequirements,
            @Size(max = 50) List<@Email String> groupEmails,
            JsonNode answers,
            @Size(max = 16) String groupCode,
            // A random code the browser keeps, for card checkouts: see replaceOpenCheckouts.
            @Size(max = 64) String checkoutCode) {
    }

    /** Where to send the person to pay. */
    public record Checkout(String checkoutUrl) {
    }

    @PostMapping("/api/events/{eventId}/rsvps")
    @ResponseStatus(HttpStatus.CREATED)
    void create(@PathVariable UUID eventId, @Valid @RequestBody RsvpForm form) {
        precheck(eventId, RsvpController::requireFree);
        UUID code = groupCode(eventId, form);
        tx.executeWithoutResult(s -> {
            actor.bind();

            EventRules event = rules.load(eventId);
            requireFree(event);

            List<String> cleanedEmails = check(eventId, form, event, code);
            rules.save(eventId, cleanedEmails, form.dietaryRequirements(), form.answers(), null, null, null, code, null);
        });
    }

    @PostMapping(path = "/api/events/{eventId}/rsvps/bank-transfer", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    void bankTransfer(@PathVariable UUID eventId,
            @Valid @RequestPart("rsvp") RsvpForm form,
            @RequestPart("proof") MultipartFile proof) {
        // Check before uploading, so a refused RSVP stores nothing. The upload runs outside any
        // transaction, so it doesn't hold the event's lock; the save then checks again, as the
        // event may have filled up meanwhile.
        precheck(eventId, RsvpController::requireBankTransfer);
        UUID code = groupCode(eventId, form);
        ImageFile image = ImageFile.from(proof);
        String fingerprint = sha256(image.bytes());
        tx.executeWithoutResult(s -> {
            checkBankTransfer(eventId, form, code);
            requireUnusedProof(fingerprint);
        });

        String path = "events/payments/" + eventId + "/" + image.randomName();
        store.put(BlobStore.PAYMENT_PROOFS, path, image.bytes(), image.contentType());

        try {
            tx.executeWithoutResult(s -> {
                List<String> emails = checkBankTransfer(eventId, form, code);
                requireUnusedProof(fingerprint);
                rules.save(eventId, emails, form.dietaryRequirements(), form.answers(), "bank_transfer", path, fingerprint, code, null);
            });
        } catch (RuntimeException e) {
            try {
                store.delete(BlobStore.PAYMENT_PROOFS, path); // no RSVP, so don't keep their screenshot
            } catch (RuntimeException deleteFailed) {
                e.addSuppressed(deleteFailed);
            }
            throw e;
        }
    }

    /**
     * Someone who went back from Stripe and starts again would otherwise have two checkouts open and
     * could pay twice. Expire their open ones at Stripe first, so they can't be paid; if one already
     * was, refuse (its RSVP is on the way).
     */
    /**
     * Cancels the leader's open checkouts for this event that this browser started, so starting again
     * doesn't leave two payable. Someone else's open checkout, or one from another browser, is left
     * alone: the rules then refuse the new one until it's paid or expires. Without this, anyone who
     * knew a person's email could cancel their checkout mid-payment.
     */
    private void replaceOpenCheckouts(UUID eventId, String leaderEmail, String browserCode) {
        if (browserCode == null) return;
        record Open(UUID id, String sessionId) {
        }
        List<Open> open = jdbc.sql("""
                select id, stripe_checkout_session_id from public.event_rsvp_pending_payments
                where event_id = :eventId and lower(leader_email) = lower(trim(:leader)) and status = 'pending'
                  and created_at > now() - cast(:hold as interval) and browser_code_sha256 = :browserCode
                """)
                .param("eventId", eventId).param("leader", leaderEmail).param("browserCode", browserCode)
                .param("hold", StripeClient.CHECKOUT_LIFETIME.toMinutes() + " minutes")
                .query((rs, n) -> new Open(rs.getObject("id", UUID.class), rs.getString("stripe_checkout_session_id")))
                .list();
        for (Open o : open) {
            // No session yet means it's being created this instant: it may still become payable.
            if (o.sessionId() == null || !stripe.expireCheckoutSession(o.sessionId())) {
                throw ApiException.conflict("payment_in_progress",
                        "Your earlier payment for this event is still going through. Check back in a few minutes.");
            }
            updatePending(o.id(), """
                    update public.event_rsvp_pending_payments
                    set status = 'failed', failure_reason = 'replaced', processed_at = now()
                    where id = :id and status = 'pending'
                    """, null);
        }
    }

    /** One screenshot pays for one RSVP: the same file on a second one is refused. */
    private void requireUnusedProof(String fingerprint) {
        boolean used = jdbc.sql("""
                select exists(select 1 from public.events_rsvp where bank_payment_proof_sha256 = :sha and cancelled_at is null)
                """).param("sha", fingerprint).query(Boolean.class).single();
        if (used) {
            throw ApiException.conflict("proof_reused", "That payment screenshot was already used for another RSVP. "
                    + "Upload the screenshot of this payment, or ask the DEVS team.");
        }
    }

    private static String sha256(byte[] bytes) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e); // every JVM has SHA-256
        }
    }

    /** Runs inside a transaction. Returns the cleaned emails. */
    private List<String> checkBankTransfer(UUID eventId, RsvpForm form, UUID code) {
        actor.bind();
        EventRules event = rules.load(eventId);
        requireBankTransfer(event);
        return check(eventId, form, event, code);
    }

    /**
     * Card payments. Nothing is saved as an RSVP yet: the details wait in
     * event_rsvp_pending_payments until Stripe's webhook says the payment went through
     * (see StripeWebhookController), which then re-checks them and saves the RSVP.
     */
    @PostMapping("/api/events/{eventId}/rsvps/checkout")
    Checkout checkout(@PathVariable UUID eventId, @Valid @RequestBody RsvpForm form) {
        record Pending(UUID id, long amountCents, String leader, String title) {
        }

        precheck(eventId, RsvpController::requireCard);
        UUID code = groupCode(eventId, form);
        String browserCode = form.checkoutCode() == null || form.checkoutCode().isBlank()
                ? null : sha256(form.checkoutCode().getBytes(java.nio.charset.StandardCharsets.UTF_8));
        replaceOpenCheckouts(eventId, form.leaderEmail(), browserCode);

        // Check and save the pending row in one short transaction, so the Stripe call below
        // doesn't hold a database connection open.
        Pending pending = tx.execute(s -> {
            actor.bind();
            EventRules event = rules.load(eventId);
            requireCard(event);

            List<String> cleanedEmails = check(eventId, form, event, code);

            long amount = amountCents(event.chargeAmount(), cleanedEmails.size());
            // The code's use is taken when the webhook saves the RSVP, after it checks the code again.
            UUID id = jdbc.sql("""
                    insert into public.event_rsvp_pending_payments
                        (event_id, leader_email, dietary_requirements, group_emails, rsvp_answers, group_code_id,
                         amount_cents, browser_code_sha256)
                    values (:eventId, :leader, :dietary,
                            array(select jsonb_array_elements_text(cast(:groupEmails as jsonb))),
                            cast(:answers as jsonb), :groupCodeId, :amount, :browserCode)
                    returning id
                    """)
                    .param("eventId", eventId)
                    .param("leader", cleanedEmails.get(0))
                    .param("dietary", form.dietaryRequirements())
                    .param("groupEmails", json.write(cleanedEmails))
                    .param("answers", form.answers() == null ? "{}" : json.write(form.answers()))
                    .param("groupCodeId", code)
                    .param("amount", amount)
                    .param("browserCode", browserCode)
                    .query(UUID.class)
                    .single();

            return new Pending(id, amount, cleanedEmails.get(0),
                    event.title());
        });

        StripeClient.Session session;
        try {
            session = stripe.createCheckoutSession(new StripeClient.CheckoutRequest(
                    pending.id(),
                    eventId,
                    pending.leader(),
                    pending.title(),
                    pending.amountCents(),
                    props.siteUrl() + "/events?rsvp_paid=1#" + eventId,
                    props.siteUrl() + "/events#" + eventId));
        } catch (RuntimeException e) {
            updatePending(pending.id(), """
                    update public.event_rsvp_pending_payments
                    set status = 'failed', failure_reason = 'checkout_not_created', processed_at = now()
                    where id = :id
                    """, null);
            throw e;
        }

        // Kept so an admin can match the payment to its Stripe session.
        updatePending(pending.id(), """
                update public.event_rsvp_pending_payments set stripe_checkout_session_id = :sid where id = :id
                """, session.id());
        return new Checkout(session.url());
    }

    /**
     * What the card is charged, in cents: price per seat × seats, plus the card fee passed on to
     * the payer. Same formula as cardProcessingFee.ts, which shows it in the RSVP popup.
     */
    private long amountCents(BigDecimal pricePerSeat, int seats) {
        BigDecimal subtotal = pricePerSeat.multiply(BigDecimal.valueOf(seats)).setScale(2, RoundingMode.HALF_UP);
        BigDecimal total = subtotal.multiply(BigDecimal.ONE.add(props.stripe().cardFeePercent()))
                .add(props.stripe().cardFeeFixed());
        return total.movePointRight(2).setScale(0, RoundingMode.HALF_UP).longValueExact();
    }

    private void updatePending(UUID id, String sql, String sessionId) {
        tx.executeWithoutResult(s -> {
            actor.bind();
            var statement = jdbc.sql(sql).param("id", id);
            if (sessionId != null) statement = statement.param("sid", sessionId);
            statement.update();
        });
    }

    private List<String> check(UUID eventId, RsvpForm form, EventRules event, UUID code) {
        return rules.check(eventId, form.leaderEmail(), form.groupEmails(), form.answers(), event, code, null);
    }

    /**
     * Refuses an RSVP the event can't take (hidden, over, wrong kind of payment) before a typed
     * code counts as a guess or an open checkout is cancelled. The save checks again.
     */
    private void precheck(UUID eventId, Consumer<EventRules> kind) {
        tx.executeWithoutResult(s -> kind.accept(rules.load(eventId)));
    }

    private static void requireFree(EventRules event) {
        if (RsvpRules.isPaid(event)) {
            throw ApiException.badRequest("payment_required", "This event requires a payment.");
        }
    }

    private static void requireCard(EventRules event) {
        if (!RsvpRules.isPaid(event)) {
            throw ApiException.badRequest("payment_not_required", "This event is free.");
        }
    }

    private static void requireBankTransfer(EventRules event) {
        if (!RsvpRules.isPaid(event) || !event.bankTransferEnabled()) {
            throw ApiException.badRequest("bank_transfer_unavailable", "This event doesn't accept bank transfers.");
        }
    }

    /** The group code's id if one was typed in (checked and counted against guessing), else null. */
    private UUID groupCode(UUID eventId, RsvpForm form) {
        String typed = form.groupCode();
        if (typed == null || typed.isBlank()) return null;
        String ip = ClientIp.of(((ServletRequestAttributes) RequestContextHolder.currentRequestAttributes()).getRequest());
        return codes.verify(eventId, typed, ip);
    }
}
