package com.devsuoa.api.rsvp;

import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.springframework.http.MediaType;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.devsuoa.api.auth.ActorContext;
import com.devsuoa.api.common.ApiException;
import com.devsuoa.api.common.Json;
import com.devsuoa.api.storage.BlobStore;
import com.devsuoa.api.storage.ImageFile;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.JsonNodeFactory;

@RestController
public class RsvpController {
    private final JdbcClient jdbc;
    private final Json json;
    private final ActorContext actor;
    private final BlobStore store;

    public RsvpController(JdbcClient jdbc, Json json, ActorContext actor, BlobStore store) {
        this.jdbc = jdbc;
        this.json = json;
        this.actor = actor;
        this.store = store;
    }

    public record RsvpForm(
            @NotBlank @Email @Size(max = 320) String leaderEmail,
            @Size(max = 500) String dietaryRequirements,
            @Size(max = 50) List<@Email String> groupEmails,
            JsonNode answers) {
    }

    private record EventRules(
            boolean isActive,
            boolean paymentEnabled,
            boolean groupRsvpEnabled,
            Integer groupRsvpMaxEmails,
            Integer maxAttendees,
            JsonNode rsvpQuestions,
            boolean bankTransferEnabled) {
    }

    /** The settings that decide whether an RSVP is allowed. */
    private static final String SELECT = """
            select coalesce(is_active, false) as is_active, payment_enabled, group_rsvp_enabled,
                   group_rsvp_max_emails, max_attendees, rsvp_questions::text as rsvp_questions, bank_transfer_enabled
            from public.events
            where id = :id
            """;

    @PostMapping("/api/events/{eventId}/rsvps")
    @ResponseStatus(HttpStatus.CREATED)

    @Transactional
    void create(@PathVariable UUID eventId, @Valid @RequestBody RsvpForm form) {
        actor.bind();

        EventRules event = jdbc.sql(SELECT)
                .param("id", eventId)
                .query((rs, row) -> new EventRules(
                        rs.getBoolean("is_active"),
                        rs.getBoolean("payment_enabled"),
                        rs.getBoolean("group_rsvp_enabled"),
                        rs.getObject("group_rsvp_max_emails", Integer.class),
                        rs.getObject("max_attendees", Integer.class),
                        json.parse(rs.getString("rsvp_questions")),
                        rs.getBoolean("bank_transfer_enabled")))
                .optional()
                .orElseThrow(() -> ApiException.notFound("Event"));

        if (!event.isActive()) {
            throw ApiException.notFound("Event");
        }

        if (event.paymentEnabled()) {
            throw ApiException.badRequest("payment_required", "This event requires a payment.");
        }

        List<String> cleanedEmails = checkRsvp(eventId, form, event);
        String leader = cleanedEmails.get(0);

        jdbc.sql("""
                insert into public.events_rsvp (event_id, email, dietary_requirements, group_emails, rsvp_answers)
                values (:eventId, :email, :dietary, cast(:groupEmails as jsonb), cast(:answers as jsonb))
                """)
                .param("eventId", eventId)
                .param("email", leader)
                .param("dietary", form.dietaryRequirements())
                .param("groupEmails", json.write(cleanedEmails))
                .param("answers", form.answers() == null ? "{}" : json.write(form.answers()))
                .update();

    }

    @PostMapping(path = "/api/events/{eventId}/rsvps/bank-transfer", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    void bankTransfer(@PathVariable UUID eventId,
            @Valid @RequestPart("rsvp") RsvpForm form,
            @RequestPart("proof") MultipartFile proof) {
        actor.bind();

        EventRules event = jdbc.sql(SELECT)
                .param("id", eventId)
                .query((rs, row) -> new EventRules(
                        rs.getBoolean("is_active"),
                        rs.getBoolean("payment_enabled"),
                        rs.getBoolean("group_rsvp_enabled"),
                        rs.getObject("group_rsvp_max_emails", Integer.class),
                        rs.getObject("max_attendees", Integer.class),
                        json.parse(rs.getString("rsvp_questions")),
                        rs.getBoolean("bank_transfer_enabled")))
                .optional()
                .orElseThrow(() -> ApiException.notFound("Event"));

        if (!event.isActive()) {
            throw ApiException.notFound("Event");
        }

        if (!event.paymentEnabled() || !event.bankTransferEnabled()) {
            throw ApiException.badRequest("bank_transfer_unavailable", "This event doesn't accept bank transfers.");
        }

        List<String> cleanedEmails = checkRsvp(eventId, form, event);
        String leader = cleanedEmails.get(0);

        ImageFile image = ImageFile.from(proof);
        String path = "events/payments/" + eventId + "/" + image.randomName();
        store.put(BlobStore.PAYMENT_PROOFS, path, image.bytes(), image.contentType());

        jdbc.sql(
                """
                            insert into public.events_rsvp (event_id, email, dietary_requirements, group_emails, rsvp_answers, payment_method, bank_payment_proof_path)
                            values (:eventId, :email, :dietary, cast(:groupEmails as jsonb), cast(:answers as jsonb), 'bank_transfer', :bank_payment_proof_path)
                        """)
                .param("eventId", eventId)
                .param("email", leader)
                .param("dietary", form.dietaryRequirements())
                .param("groupEmails", json.write(cleanedEmails))
                .param("answers", form.answers() == null ? "{}" : json.write(form.answers()))
                .param("bank_payment_proof_path", path)
                .update();
    }

    private List<String> checkRsvp(UUID eventId, RsvpForm form, EventRules event) {
        String leader = form.leaderEmail().trim().toLowerCase();

        Set<String> notCleanedEmails = new LinkedHashSet<>();
        notCleanedEmails.add(leader);

        if (form.groupEmails() != null) {
            for (String e : form.groupEmails()) {
                if (e == null) {
                    continue;
                }
                String clean = e.trim().toLowerCase();

                if (!clean.isEmpty()) {
                    notCleanedEmails.add(clean);
                }
            }
        }

        List<String> cleanedEmails = List.copyOf(notCleanedEmails);

        // Only the leader has to be a member; group emails don't.
        boolean isMember = jdbc.sql("select exists(select 1 from public.members where lower(email) = :email)")
                .param("email", leader)
                .query(Boolean.class)
                .single();

        if (!isMember) {
            throw ApiException.badRequest("not_a_member", "Please sign up as a DEVS member first.");
        }

        // checks if they have already RSVP'd
        boolean hasRSVP = jdbc
                .sql("select exists(select 1 from public.events_rsvp where event_id = :eventId and email = :email)")
                .param("eventId", eventId)
                .param("email", leader)
                .query(Boolean.class).single();

        if (hasRSVP) {
            throw ApiException.conflict("already_rsvped", "You've already RSVP'd to this event.");
        }

        int groupSize = cleanedEmails.size();

        if (groupSize > 1 && !event.groupRsvpEnabled()) {
            throw ApiException.badRequest("group_rsvp_disabled", "This event doesn't have group registration.");
        }

        if (event.groupRsvpMaxEmails() != null && groupSize > event.groupRsvpMaxEmails()) {
            throw ApiException.badRequest("group_too_large", "You have gone over the max team size.");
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

        checkAnswers(event.rsvpQuestions(), form.answers());

        return cleanedEmails;
    }

    private static final int MAX_TEXT_ANSWER = 1000;

    /**
     * Checks the answers against the event's questions (see eventRsvpTypes.ts for
     * their shape):
     * required ones are answered, select answers are among the options, text isn't
     * too long,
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
