package com.devsuoa.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.devsuoa.api.storage.BlobStore;
import java.util.Arrays;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/**
 * POST /api/events/{id}/rsvps (free RSVPs) and /rsvps/bank-transfer.
 *
 * <p>All test classes share one database and can run in any order, so tests that save an RSVP use
 * a member of their own (see {@link #member}). The one exception is Tane on the tiny meetup, which
 * fills its only seat.
 */
class RsvpApiTest extends IntegrationTest {

    @Autowired MockMvc mvc;

    /** A member only the calling test uses, so saved RSVPs can't clash with other test classes. */
    private static String member(String email, long studentId) {
        sql("""
                insert into public.members (email, first_name, last_name, gender, student_id, university_year, university)
                values ('%s', 'Test', 'Person', 'female', %d, 1, 'UOA') on conflict do nothing returning 1
                """.formatted(email, studentId), Integer.class);
        return email;
    }

    private ResultActions rsvp(UUID event, String body) throws Exception {
        return mvc.perform(post("/api/events/" + event + "/rsvps")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }

    @Test
    void savesAnRsvpOnceWithCleanedEmails() throws Exception {
        member("rsvp-free@example.test", 930000001L);
        String body = """
                {"leader_email": "RSVP-Free@Example.test",
                 "group_emails": ["Tane@example.test", ""],
                 "answers": {"level": "Some"}}
                """;

        rsvp(FREE_EVENT, body).andExpect(status().isCreated());

        String saved = sql("select group_emails::text from public.events_rsvp where event_id = '" + FREE_EVENT
                + "' and email = 'rsvp-free@example.test'", String.class);
        assertThat(saved).isEqualTo("[\"rsvp-free@example.test\", \"tane@example.test\"]");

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

    /** A published free event {@code daysFromToday} days from today in UTC, the day the site uses. */
    private static UUID datedEvent(int daysFromToday) {
        return sql("""
                insert into public.events (title, description, event_date, is_active, rsvp_questions)
                values ('Dated', 'x', (now() at time zone 'utc')::date + %d, true, '[]') returning id
                """.formatted(daysFromToday), UUID.class);
    }

    @Test
    void refusesRsvpsOnceTheEventDayIsOver() throws Exception {
        String body = "{\"leader_email\": \"" + member("rsvp-dated@example.test", 930000071L) + "\"}";

        rsvp(datedEvent(-1), body)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("event_over"));
        // Still open on the day itself, like the site's RSVP button.
        rsvp(datedEvent(0), body).andExpect(status().isCreated());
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
    void hiddenCharactersAreStrippedFromTextAnswers() throws Exception {
        UUID event = sql("""
                insert into public.events (title, description, event_date, is_active, rsvp_questions)
                values ('Text Q', 'x', current_date + 5, true,
                        '[{"id":"why","prompt":"Why?","type":"text","required":true}]') returning id
                """, UUID.class);
        String leader = member("rsvp-text@example.test", 930000091L);

        // Only invisible characters: as good as blank.
        rsvp(event, "{\"leader_email\": \"" + leader + "\", \"answers\": {\"why\": \"\\u200b\\u202e\"}}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("invalid_answers"));

        rsvp(event, "{\"leader_email\": \"" + leader + "\", \"answers\": {\"why\": \"Fun\\u202e!\"}}")
                .andExpect(status().isCreated());
        assertThat(sql("select rsvp_answers ->> 'why' from public.events_rsvp where event_id = '" + event + "'", String.class))
                .isEqualTo("Fun!");
    }

    @Test
    void refusesBadInput() throws Exception {
        rsvp(FREE_EVENT, """
                {"leader_email": "not an email"}
                """)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("invalid_input"));
    }

    // ---- Bank transfer: POST /api/events/{id}/rsvps/bank-transfer ----

    /** The first bytes of every PNG, which is all ImageFile looks at. */
    private static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n', 0, 0, 0, 0};

    private ResultActions bankTransfer(UUID event, String rsvp, byte[] proof) throws Exception {
        return mvc.perform(multipart("/api/events/" + event + "/rsvps/bank-transfer")
                .file(new MockMultipartFile("rsvp", "", MediaType.APPLICATION_JSON_VALUE, rsvp.getBytes()))
                .file(new MockMultipartFile("proof", "proof.png", "image/png", proof)));
    }

    @Test
    void savesABankTransferRsvpWithItsProof() throws Exception {
        member("rsvp-bank@example.test", 930000002L);
        bankTransfer(PAID_EVENT, """
                {"leader_email": "rsvp-bank@example.test"}
                """, PNG)
                .andExpect(status().isCreated());

        String where = " from public.events_rsvp where event_id = '" + PAID_EVENT + "' and email = 'rsvp-bank@example.test'";
        assertThat(sql("select payment_method" + where, String.class)).isEqualTo("bank_transfer");
        String path = sql("select bank_payment_proof_path" + where, String.class);
        assertThat(path).startsWith("events/payments/" + PAID_EVENT + "/").endsWith(".png");
        assertThat(storageDir.resolve(BlobStore.PAYMENT_PROOFS).resolve(path)).exists();
    }

    @Test
    void oneScreenshotPaysForOneRsvp() throws Exception {
        // A PNG header, then bytes no other test uses.
        byte[] screenshot = Arrays.copyOf(PNG, PNG.length + 16);
        for (int i = PNG.length; i < screenshot.length; i++) screenshot[i] = (byte) ThreadLocalRandom.current().nextInt();

        member("proof-first@example.test", 930000081L);
        member("proof-second@example.test", 930000082L);
        bankTransfer(PAID_EVENT, "{\"leader_email\": \"proof-first@example.test\"}", screenshot).andExpect(status().isCreated());

        bankTransfer(PAID_EVENT, "{\"leader_email\": \"proof-second@example.test\"}", screenshot)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("proof_reused"));
        assertThat(sql("select count(*) from public.events_rsvp where email = 'proof-second@example.test'", Long.class)).isZero();

        // Once the first RSVP is cancelled (e.g. refunded), the screenshot is free again.
        sql("update public.events_rsvp set cancelled_at = now(), cancel_reason = 'cancelled' where email = 'proof-first@example.test'"
                + " returning 1", Integer.class);
        bankTransfer(PAID_EVENT, "{\"leader_email\": \"proof-second@example.test\"}", screenshot).andExpect(status().isCreated());
    }

    @Test
    void refusesBankTransfersForEventsWithoutThem() throws Exception {
        bankTransfer(FREE_EVENT, """
                {"leader_email": "tane@example.test", "answers": {"level": "Some"}}
                """, PNG)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("bank_transfer_unavailable"));
    }

    @Test
    void refusesProofsThatAreNotImages() throws Exception {
        member("rsvp-badproof@example.test", 930000003L);
        bankTransfer(PAID_EVENT, """
                {"leader_email": "rsvp-badproof@example.test"}
                """, "not an image".getBytes())
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("unsupported_image"));

        assertThat(sql("select count(*) from public.events_rsvp where event_id = '" + PAID_EVENT
                + "' and email = 'rsvp-badproof@example.test'", Long.class)).isZero();
    }

    @Test
    void bankTransfersRunTheSameRsvpChecks() throws Exception {
        bankTransfer(PAID_EVENT, """
                {"leader_email": "nobody@example.test"}
                """, PNG)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("not_a_member"));
    }
}
