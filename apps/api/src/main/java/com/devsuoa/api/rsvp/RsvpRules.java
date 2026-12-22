package com.devsuoa.api.rsvp;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

import com.devsuoa.api.common.ApiException;
import com.devsuoa.api.common.Json;
import com.devsuoa.api.common.Text;
import com.devsuoa.api.payments.StripeClient;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.JsonNodeFactory;
import tools.jackson.databind.node.ObjectNode;

/**
 * The rules every RSVP has to pass, and the insert that saves one. Shared by the RSVP endpoints
 * and the Stripe webhook, which re-checks a paid RSVP before saving it (the event may have filled
 * up while the person was paying).
 */
@Component
public class RsvpRules {

    private final JdbcClient jdbc;
    private final Json json;

    public RsvpRules(JdbcClient jdbc, Json json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    /** The settings that decide whether an RSVP is allowed and what it costs. */
    public record EventRules(
            String title,
            boolean isActive,
            boolean isPast,
            boolean paymentEnabled,
            BigDecimal chargeAmount,
            boolean bankTransferEnabled,
            boolean groupRsvpEnabled,
            Integer groupRsvpMaxEmails,
            Integer maxAttendees,
            JsonNode rsvpQuestions) {
    }

    private static final String SELECT = """
            select title, coalesce(is_active, false) as is_active, payment_enabled, charge_amount,
                   event_date < (now() at time zone 'utc')::date as is_past,
                   bank_transfer_enabled, group_rsvp_enabled, group_rsvp_max_emails, max_attendees,
                   rsvp_questions::text as rsvp_questions
            from public.events
            where id = :id
            for update
            """;

    /**
     * The event, or empty if it doesn't exist. Includes unpublished events.
     *
     * <p>Locks the event's row until the transaction ends, so two RSVPs for the same event take
     * turns: otherwise both could see the last seat free and both be saved. Call it inside a
     * transaction.
     */
    public Optional<EventRules> find(UUID eventId) {
        return jdbc.sql(SELECT)
                .param("id", eventId)
                .query((rs, row) -> new EventRules(
                        rs.getString("title"),
                        rs.getBoolean("is_active"),
                        rs.getBoolean("is_past"),
                        rs.getBoolean("payment_enabled"),
                        rs.getBigDecimal("charge_amount"),
                        rs.getBoolean("bank_transfer_enabled"),
                        rs.getBoolean("group_rsvp_enabled"),
                        rs.getObject("group_rsvp_max_emails", Integer.class),
                        rs.getObject("max_attendees", Integer.class),
                        json.parse(rs.getString("rsvp_questions"))))
                .optional();
    }

    /** A published, not yet over event people can RSVP to; 404 or 400 otherwise. */
    public EventRules load(UUID eventId) {
        EventRules event = find(eventId).orElseThrow(() -> ApiException.notFound("Event"));
        if (!event.isActive()) {
            throw ApiException.notFound("Event");
        }
        // Same cutoff as the site's RSVP button: the end of the event's day in UTC. The webhook
        // uses find(), so a payment started that day still completes after midnight.
        if (event.isPast()) {
            throw ApiException.badRequest("event_over", "This event has already happened.");
        }
        return event;
    }

    /** True if the event charges money. */
    public static boolean isPaid(EventRules event) {
        return event.paymentEnabled()
                && event.chargeAmount() != null
                && event.chargeAmount().signum() > 0;
    }

    /**
     * Checks an RSVP against the event's rules and returns the cleaned emails: lowercased, leader
     * first (as members stores it, if they're a member). Throws an {@link ApiException} saying
     * what's wrong otherwise.
     *
     * @param groupCodeId a code {@link GroupCodeGuard#verify} accepted for this event, or null. With
     *     one, nobody has to be a member and the group size limit and event capacity don't apply.
     * @param ownPendingId the card payment being saved (the webhook), whose own hold on the code
     *     doesn't count against it; null otherwise.
     */
    public List<String> check(UUID eventId, String leaderEmail, List<String> groupEmails, JsonNode answers,
            EventRules event, UUID groupCodeId, UUID ownPendingId) {
        String leader = leaderEmail.trim().toLowerCase(Locale.ROOT);

        Set<String> notCleanedEmails = new LinkedHashSet<>();
        Set<String> duplicates = new LinkedHashSet<>();
        notCleanedEmails.add(leader);

        if (groupEmails != null) {
            for (String e : groupEmails) {
                if (e == null) {
                    continue;
                }
                String clean = e.trim().toLowerCase(Locale.ROOT);

                if (!clean.isEmpty() && !notCleanedEmails.add(clean)) {
                    duplicates.add(clean);
                }
            }
        }

        if (!duplicates.isEmpty()) {
            throw ApiException.badRequest("duplicate_emails", "Each person can only be listed once.")
                    .with("emails", List.copyOf(duplicates));
        }

        // Still valid? A card payment's code may have expired or run out while they were paying.
        if (groupCodeId != null && !codeUsable(eventId, groupCodeId, ownPendingId)) {
            throw ApiException.conflict("code_in_use",
                    "That group code can't be used right now: every use is taken or being paid for, or it has expired. Ask the DEVS team.");
        }

        // Keep the leader's email as members stores it: older rows have capitals, and the database
        // checks membership by exact email.
        Optional<String> storedLeader = jdbc.sql("select email from public.members where lower(email) = :email limit 1")
                .param("email", leader)
                .query(String.class)
                .optional();
        if (storedLeader.isEmpty() && groupCodeId == null) {
            throw ApiException.badRequest("not_a_member", "Please sign up as a DEVS member first.");
        }

        List<String> emails = new ArrayList<>(notCleanedEmails);
        emails.set(0, storedLeader.orElse(leader));
        List<String> cleanedEmails = List.copyOf(emails);

        int groupSize = cleanedEmails.size();

        if (groupSize > 1 && !event.groupRsvpEnabled()) {
            throw ApiException.badRequest("group_rsvp_disabled", "This event doesn't have group registration.");
        }

        if (groupCodeId == null && event.groupRsvpMaxEmails() != null && groupSize > event.groupRsvpMaxEmails()) {
            throw ApiException.badRequest("group_too_large", "You have gone over the max team size.");
        }

        // Everyone in the group has to be a member too. Checked after the size limit, so one request
        // can only ask about as many emails as a group may have.
        List<String> group = cleanedEmails.subList(1, groupSize);
        if (groupCodeId == null && !group.isEmpty()) {
            List<String> registered = jdbc.sql("""
                    select lower(email) from public.members
                    where lower(email) in (select jsonb_array_elements_text(cast(:emails as jsonb)))
                    """)
                    .param("emails", json.write(group))
                    .query(String.class)
                    .list();
            List<String> notRegistered = group.stream().filter(e -> !registered.contains(e)).toList();
            if (!notRegistered.isEmpty()) {
                throw ApiException.badRequest("not_members", "Some people in your group aren't registered with DEVS yet.")
                        .with("emails", notRegistered);
            }
        }

        // A card payment's answers were checked when its checkout started; an admin editing the
        // questions while they pay mustn't fail a payment already taken.
        if (ownPendingId == null) checkAnswers(event.rsvpQuestions(), answers);

        // Nobody may be on two RSVPs for one event, as leader or in a group: they'd hold two seats.
        List<String> alreadyIn = jdbc.sql("""
                select distinct lower(e) from public.events_rsvp r,
                    jsonb_array_elements_text(r.group_emails || to_jsonb(r.email)) e
                where r.event_id = :eventId and r.cancelled_at is null
                  and lower(e) in (select jsonb_array_elements_text(cast(:emails as jsonb)))
                """)
                .param("eventId", eventId)
                .param("emails", json.write(List.copyOf(notCleanedEmails)))
                .query(String.class)
                .list();

        if (alreadyIn.contains(leader)) {
            throw ApiException.conflict("already_rsvped", "You've already RSVP'd to this event.");
        }
        if (!alreadyIn.isEmpty()) {
            throw ApiException.conflict("already_in_group", alreadyIn.get(0) + " has already RSVP'd to this event.");
        }

        // Or on a card payment that's still open: paying for them again would charge twice. (Starting
        // a new checkout from the same browser replaces the leader's own open one first, see
        // RsvpController.replaceOpenCheckouts.)
        List<String> paying = jdbc.sql("""
                select distinct lower(e) from public.event_rsvp_pending_payments p, unnest(p.group_emails || p.leader_email) e
                where p.event_id = :eventId and p.status = 'pending' and p.created_at > now() - cast(:hold as interval)
                  and p.id is distinct from cast(:own as uuid)
                  and lower(e) in (select jsonb_array_elements_text(cast(:emails as jsonb)))
                """)
                .param("eventId", eventId).param("hold", HOLD).param("own", ownPendingId)
                .param("emails", json.write(List.copyOf(notCleanedEmails)))
                .query(String.class)
                .list();
        if (!paying.isEmpty()) {
            throw ApiException.conflict("payment_in_progress", (paying.contains(leader) ? "You're" : paying.get(0) + " is")
                    + " part of a card payment that's still open for this event. Finish it, or try again in "
                    + StripeClient.CHECKOUT_LIFETIME.toMinutes() + " minutes.");
        }

        if (groupCodeId == null && event.maxAttendees() != null) {
            // Seats in open card checkouts are held, or several people could pay for the last one.
            int seatsTaken = jdbc.sql("""
                    select (select coalesce(sum(public.rsvp_seat_count(group_emails)), 0) from public.events_rsvp
                            where event_id = :eventId and cancelled_at is null)
                         + (select coalesce(sum(public.rsvp_seat_count(to_jsonb(group_emails))), 0)
                            from public.event_rsvp_pending_payments
                            where event_id = :eventId and status = 'pending' and created_at > now() - cast(:hold as interval)
                              and id is distinct from cast(:own as uuid))
                    """)
                    .param("eventId", eventId).param("hold", HOLD).param("own", ownPendingId)
                    .query(Integer.class).single();

            if (seatsTaken + groupSize > event.maxAttendees()) {
                throw ApiException.conflict("not_enough_spots",
                        "There are not enough spots to accommodate your group.");
            }

        }

        return cleanedEmails;
    }


    /**
     * Unexpired, with a use left once card payments still open for it each hold one. Without the
     * holds, several people could pay for the last use and all but one would need a refund.
     * Callers hold the event's lock, so two checks can't both take the last use.
     */
    /** How long an open card checkout holds its seats and code use: until Stripe expires it. */
    private static final String HOLD = StripeClient.CHECKOUT_LIFETIME.toMinutes() + " minutes";

    private boolean codeUsable(UUID eventId, UUID groupCodeId, UUID ownPendingId) {
        return jdbc.sql("""
                select exists(
                    select 1 from public.event_group_codes c
                    where c.id = :id and c.event_id = :eventId and c.expires_at > now()
                      and c.use_count + (
                          select count(*) from public.event_rsvp_pending_payments p
                          where p.group_code_id = c.id and p.status = 'pending'
                            and p.created_at > now() - cast(:hold as interval)
                            and p.id is distinct from cast(:own as uuid)
                      ) < c.use_limit)
                """)
                .param("id", groupCodeId).param("eventId", eventId)
                .param("hold", HOLD).param("own", ownPendingId)
                .query(Boolean.class).single();
    }

    /**
     * Saves an RSVP that has passed {@link #check}. {@code emails} is what check returned, so the
     * leader is first. Call {@code ActorContext.bind()} first, in the same transaction. With a group
     * code, the database uses one of its uses as it saves the RSVP (and refuses if none are left).
     */
    public void save(UUID eventId, List<String> emails, String dietary, JsonNode answers, String paymentMethod,
            String proofPath, String proofSha256, UUID groupCodeId, String paymentIntentId) {
        jdbc.sql("""
                insert into public.events_rsvp (event_id, email, dietary_requirements, group_emails, rsvp_answers,
                                                payment_method, bank_payment_proof_path, bank_payment_proof_sha256, group_code_id,
                                                stripe_payment_intent_id)
                values (:eventId, :email, :dietary, cast(:groupEmails as jsonb), cast(:answers as jsonb),
                        :paymentMethod, :proofPath, :proofSha256, :groupCodeId, :paymentIntentId)
                """)
                .param("eventId", eventId)
                .param("email", emails.get(0))
                .param("dietary", Text.multiLine(dietary))
                .param("groupEmails", json.write(emails))
                .param("answers", answers == null || answers.isNull() ? "{}" : json.write(answers))
                .param("paymentMethod", paymentMethod)
                .param("proofPath", proofPath)
                .param("proofSha256", proofSha256)
                .param("groupCodeId", groupCodeId)
                .param("paymentIntentId", paymentIntentId)
                .update();
    }

    private static final int MAX_TEXT_ANSWER = 1000;

    /**
     * Checks the answers against the event's questions (see eventRsvpTypes.ts for their shape):
     * required ones are answered, select answers are among the options, text isn't too long,
     * and nothing is answered that wasn't asked.
     */
    private static void checkAnswers(JsonNode questions, JsonNode answers) {
        if (answers == null || answers.isNull())
            answers = JsonNodeFactory.instance.objectNode();
        if (!answers.isObject())
            throw invalidAnswers("Answers must be an object.");

        Set<String> asked = new HashSet<>();
        for (JsonNode q : questions) {
            String id = q.path("id").asString();
            String prompt = q.path("prompt").asString();
            asked.add(id);

            JsonNode answer = answers.path(id);
            // Free text is shown to admins: strip hidden characters (see Text), in the answers that get saved.
            if ("text".equals(q.path("type").asString()) && answer.isString()) {
                ((ObjectNode) answers).put(id, Text.multiLine(answer.asString()));
                answer = answers.path(id);
            }
            boolean blank = answer.isMissingNode() || answer.isNull()
                    || (answer.isString() && answer.asString().isBlank())
                    || (answer.isArray() && answer.isEmpty());
            if (blank) {
                if (q.path("required").asBoolean())
                    throw invalidAnswers("Please answer: " + prompt);
                continue;
            }

            Set<String> options = new HashSet<>();
            q.path("options").forEach(o -> options.add(o.asString()));

            switch (q.path("type").asString()) {
                case "text" -> {
                    if (!answer.isString() || answer.asString().length() > MAX_TEXT_ANSWER) {
                        throw invalidAnswers("Your answer to \"" + prompt + "\" is too long.");
                    }
                }
                case "single_select" -> {
                    if (!answer.isString() || !options.contains(answer.asString())) {
                        throw invalidAnswers("Pick one of the options for: " + prompt);
                    }
                }
                case "multi_select" -> {
                    if (!answer.isArray())
                        throw invalidAnswers("Pick from the options for: " + prompt);
                    for (JsonNode choice : answer) {
                        if (!choice.isString() || !options.contains(choice.asString())) {
                            throw invalidAnswers("Pick from the options for: " + prompt);
                        }
                    }
                }
                default -> throw new IllegalStateException("Unknown RSVP question type: " + q.path("type"));
            }
        }

        for (String id : answers.propertyNames()) {
            if (!asked.contains(id))
                throw invalidAnswers("That answer doesn't match a question on this event.");
        }
    }

    private static ApiException invalidAnswers(String message) {
        return ApiException.badRequest("invalid_answers", message);
    }
}
