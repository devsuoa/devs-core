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

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.JsonNodeFactory;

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
                        rs.getBoolean("payment_enabled"),
                        rs.getBigDecimal("charge_amount"),
                        rs.getBoolean("bank_transfer_enabled"),
                        rs.getBoolean("group_rsvp_enabled"),
                        rs.getObject("group_rsvp_max_emails", Integer.class),
                        rs.getObject("max_attendees", Integer.class),
                        json.parse(rs.getString("rsvp_questions"))))
                .optional();
    }

    /** A published event people can RSVP to, or 404. */
    public EventRules load(UUID eventId) {
        EventRules event = find(eventId).orElseThrow(() -> ApiException.notFound("Event"));
        if (!event.isActive()) {
            throw ApiException.notFound("Event");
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
     * Checks an RSVP against the event's rules and returns the cleaned emails: lowercased,
     * de-duplicated, leader first (the leader as members stores it). Throws an {@link ApiException}
     * saying what's wrong otherwise.
     */
    public List<String> check(UUID eventId, String leaderEmail, List<String> groupEmails, JsonNode answers,
            EventRules event) {
        String leader = leaderEmail.trim().toLowerCase(Locale.ROOT);

        Set<String> notCleanedEmails = new LinkedHashSet<>();
        notCleanedEmails.add(leader);

        if (groupEmails != null) {
            for (String e : groupEmails) {
                if (e == null) {
                    continue;
                }
                String clean = e.trim().toLowerCase(Locale.ROOT);

                if (!clean.isEmpty()) {
                    notCleanedEmails.add(clean);
                }
            }
        }

        // Only the leader has to be a member; group emails don't. Keep the email as members stores
        // it: events_rsvp.email is a case-sensitive foreign key to it, and older rows have capitals.
        String storedLeader = jdbc.sql("select email from public.members where lower(email) = :email limit 1")
                .param("email", leader)
                .query(String.class)
                .optional()
                .orElseThrow(() -> ApiException.badRequest("not_a_member", "Please sign up as a DEVS member first."));

        List<String> emails = new ArrayList<>(notCleanedEmails);
        emails.set(0, storedLeader);
        List<String> cleanedEmails = List.copyOf(emails);

        int groupSize = cleanedEmails.size();

        if (groupSize > 1 && !event.groupRsvpEnabled()) {
            throw ApiException.badRequest("group_rsvp_disabled", "This event doesn't have group registration.");
        }

        if (event.groupRsvpMaxEmails() != null && groupSize > event.groupRsvpMaxEmails()) {
            throw ApiException.badRequest("group_too_large", "You have gone over the max team size.");
        }

        checkAnswers(event.rsvpQuestions(), answers);

        // Nobody may be on two RSVPs for one event, as leader or in a group: they'd hold two seats.
        List<String> alreadyIn = jdbc.sql("""
                select distinct lower(e) from public.events_rsvp r,
                    jsonb_array_elements_text(r.group_emails || to_jsonb(r.email)) e
                where r.event_id = :eventId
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

        if (event.maxAttendees() != null) {
            int seatsTaken = jdbc.sql(
                    "select coalesce(sum(public.rsvp_seat_count(group_emails)), 0) from public.events_rsvp where event_id = :eventId")
                    .param("eventId", eventId)
                    .query(Integer.class).single();

            if (seatsTaken + groupSize > event.maxAttendees()) {
                throw ApiException.conflict("not_enough_spots",
                        "There are not enough spots to accommodate your group.");
            }

        }

        return cleanedEmails;
    }

    /**
     * Saves an RSVP that has passed {@link #check}. {@code emails} is what check returned, so the
     * leader is first. Call {@code ActorContext.bind()} first, in the same transaction.
     */
    public void save(UUID eventId, List<String> emails, String dietary, JsonNode answers, String paymentMethod,
            String proofPath) {
        jdbc.sql("""
                insert into public.events_rsvp (event_id, email, dietary_requirements, group_emails, rsvp_answers,
                                                payment_method, bank_payment_proof_path)
                values (:eventId, :email, :dietary, cast(:groupEmails as jsonb), cast(:answers as jsonb),
                        :paymentMethod, :proofPath)
                """)
                .param("eventId", eventId)
                .param("email", emails.get(0))
                .param("dietary", dietary)
                .param("groupEmails", json.write(emails))
                .param("answers", answers == null || answers.isNull() ? "{}" : json.write(answers))
                .param("paymentMethod", paymentMethod)
                .param("proofPath", proofPath)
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
