package com.devsuoa.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/**
 * POST /api/events/{id}/rsvps (free RSVPs).
 *
 * <p>All tests share one database and can run in any order, so each person/event pair that
 * actually gets saved is used by one test only: Kiri on the free workshop, Tane on the tiny meetup.
 */
class RsvpApiTest extends IntegrationTest {

    @Autowired MockMvc mvc;

    private ResultActions rsvp(UUID event, String body) throws Exception {
        return mvc.perform(post("/api/events/" + event + "/rsvps")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }

    @Test
    void savesAnRsvpOnceWithCleanedEmails() throws Exception {
        String body = """
                {"leader_email": "Kiri@Example.test",
                 "group_emails": ["tane@example.test", "KIRI@example.test", ""],
                 "answers": {"level": "Some"}}
                """;

        rsvp(FREE_EVENT, body).andExpect(status().isCreated());

        String saved = sql("select group_emails::text from public.events_rsvp where event_id = '" + FREE_EVENT
                + "' and email = 'kiri@example.test'", String.class);
        assertThat(saved).isEqualTo("[\"kiri@example.test\", \"tane@example.test\"]");

        rsvp(FREE_EVENT, body)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("already_rsvped"));
    }

    @Test
    void refusesNonMembers() throws Exception {
        rsvp(FREE_EVENT, """
                {"leader_email": "nobody@example.test", "answers": {"level": "Some"}}
                """)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("not_a_member"));
    }

    @Test
    void refusesPaidEvents() throws Exception {
        rsvp(PAID_EVENT, """
                {"leader_email": "kiri@example.test"}
                """)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("payment_required"));
    }

    @Test
    void hidesUnpublishedAndUnknownEvents() throws Exception {
        rsvp(HIDDEN_EVENT, """
                {"leader_email": "kiri@example.test"}
                """)
                .andExpect(status().isNotFound());
        rsvp(UUID.randomUUID(), """
                {"leader_email": "kiri@example.test"}
                """)
                .andExpect(status().isNotFound());
    }

    @Test
    void refusesGroupsWhenGroupRsvpIsOff() throws Exception {
        rsvp(TINY_EVENT, """
                {"leader_email": "kiri@example.test", "group_emails": ["tane@example.test"]}
                """)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("group_rsvp_disabled"));
    }

    @Test
    void refusesGroupsOverTheLimit() throws Exception {
        // The free workshop allows groups of up to 4.
        rsvp(FREE_EVENT, """
                {"leader_email": "tane@example.test",
                 "group_emails": ["a@example.test", "b@example.test", "c@example.test", "d@example.test"],
                 "answers": {"level": "Some"}}
                """)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("group_too_large"));
    }

    @Test
    void refusesRsvpsOnceTheEventIsFull() throws Exception {
        // The tiny meetup has one seat.
        rsvp(TINY_EVENT, """
                {"leader_email": "tane@example.test"}
                """)
                .andExpect(status().isCreated());
        rsvp(TINY_EVENT, """
                {"leader_email": "kiri@example.test"}
                """)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("not_enough_spots"));
    }

    @Test
    void checksAnswersAgainstTheQuestions() throws Exception {
        for (String answers : new String[] {"{}", "{\"level\": \"Banana\"}", "{\"level\": \"Lots\", \"extra\": \"x\"}"}) {
            rsvp(FREE_EVENT, "{\"leader_email\": \"tane@example.test\", \"answers\": " + answers + "}")
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value("invalid_answers"));
        }
    }

    @Test
    void refusesBadInput() throws Exception {
        rsvp(FREE_EVENT, """
                {"leader_email": "not an email"}
                """)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("invalid_input"));
    }
}
