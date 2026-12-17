package com.devsuoa.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.devsuoa.api.storage.BlobStore;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

class AdminRsvpApiTest extends IntegrationTest {

    static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0};

    @Autowired MockMvc mvc;
    @Autowired BlobStore store;

    /**
     * The public RSVP endpoints belong to the /events pod, so these tests write RSVPs directly.
     * Only the free event allows groups (a database trigger checks), and everyone on an RSVP must be a member.
     */
    static String rsvp(UUID event, String email, String proofPath) {
        sql("""
                insert into public.members (email, first_name, last_name, gender, student_id, university_year, university)
                values ('friend@example.test', 'Friend', 'Person', 'male', 919999999, 1, 'UOA') on conflict do nothing returning 1
                """, Integer.class);
        sql("""
                insert into public.members (email, first_name, last_name, gender, student_id, university_year, university)
                values ('%s', 'Test', 'Person', 'male', %d, 1, 'UOA') on conflict do nothing returning 1
                """.formatted(email, 920000000L + Math.abs(email.hashCode() % 1_000_000)), Integer.class);
        String group = event.equals(FREE_EVENT) ? "[\"%s\",\"friend@example.test\"]".formatted(email) : "[]";
        return sql("""
                insert into public.events_rsvp (event_id, email, group_emails, payment_method, bank_payment_proof_path)
                values ('%s', '%s', '%s', %s, %s) returning id::text
                """.formatted(event, email, group, proofPath == null ? "null" : "'bank_transfer'",
                        proofPath == null ? "null" : "'" + proofPath + "'"), String.class);
    }

    @Test
    void adminsSeeAttendeesWithMemberDetails() throws Exception {
        String id = rsvp(FREE_EVENT, "kiri@example.test", null);
        rsvp(PAID_EVENT, "tane@example.test", null);

        mvc.perform(get("/api/admin/rsvps").param("event_id", FREE_EVENT.toString()).header("Authorization", bearer(ADMIN)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.rsvps[?(@.id == '" + id + "')].event.title").value("Free Workshop"))
                .andExpect(jsonPath("$.rsvps[?(@.email == 'tane@example.test')]").isEmpty())
                .andExpect(jsonPath("$.members[?(@.email == 'kiri@example.test')].student_id").value(900000001))
                .andExpect(jsonPath("$.rsvps[?(@.id == '" + id + "')].has_payment_proof").value(false));
    }

    @Test
    void aCancelledRsvpLeavesTheListAndCantComeBack() throws Exception {
        String id = rsvp(PAID_EVENT, "cancelled@example.test", "proofs/cancelled.png");

        mvc.perform(post("/api/admin/rsvps/" + id + "/cancel").header("Authorization", bearer(PLAIN_USER)))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/admin/rsvps/" + id + "/cancel").header("Authorization", bearer(ADMIN)))
                .andExpect(status().isNoContent());

        assertThat(sql("select cancel_reason from public.events_rsvp where id = '" + id + "'", String.class)).isEqualTo("cancelled");
        mvc.perform(get("/api/admin/rsvps").param("event_id", PAID_EVENT.toString()).header("Authorization", bearer(ADMIN)))
                .andExpect(jsonPath("$.rsvps[?(@.id == '" + id + "')]").isEmpty());
        mvc.perform(post("/api/admin/rsvps/" + id + "/cancel").header("Authorization", bearer(ADMIN)))
                .andExpect(status().isNotFound());

        // Not even an audit undo can bring its seat back.
        String entry = sql("select id::text from public.admin_audit_log where target_table = 'events_rsvp' and target_id = '" + id
                + "' and action = 'UPDATE' order by created_at desc limit 1", String.class);
        mvc.perform(post("/api/admin/audit-log/" + entry + "/restore").header("Authorization", bearer(SUPERUSER)))
                .andExpect(status().isConflict());
        assertThatThrownBy(() -> sql("update public.events_rsvp set cancelled_at = null, cancel_reason = null where id = '" + id
                + "' returning 1", Integer.class)).hasMessageContaining("can't be restored");
    }

    @Test
    void anAuditUndoWontDeleteAPaidRsvp() throws Exception {
        String id = rsvp(PAID_EVENT, "paid-undo@example.test", "proofs/paid-undo.png");
        String entry = sql("select id::text from public.admin_audit_log where target_table = 'events_rsvp' and target_id = '" + id
                + "' and action = 'INSERT'", String.class);

        mvc.perform(post("/api/admin/audit-log/" + entry + "/restore").header("Authorization", bearer(SUPERUSER)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("paid_rsvp"));
        assertThat(sql("select count(*) from public.events_rsvp where id = '" + id + "'", Long.class)).isEqualTo(1L);
    }

    @Test
    void undoingAnRsvpDeleteAfterItsEventIsGoneIsRefusedClearly() throws Exception {
        UUID event = sql("insert into public.events (title, event_date) values ('Gone', current_date + 10) returning id", UUID.class);
        String id = rsvp(event, "gone@example.test", null);
        mvc.perform(delete("/api/admin/events/" + event).header("Authorization", bearer(ADMIN))).andExpect(status().isNoContent());
        String entry = sql("select id::text from public.admin_audit_log where target_table = 'events_rsvp' and target_id = '" + id
                + "' and action = 'DELETE'", String.class);

        mvc.perform(post("/api/admin/audit-log/" + entry + "/restore").header("Authorization", bearer(SUPERUSER)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("conflict"));
    }

    @Test
    void markingPresentIsSavedAndAudited() throws Exception {
        String id = rsvp(PAID_EVENT, "present@example.test", null);

        mvc.perform(patch("/api/admin/rsvps/" + id + "/present").header("Authorization", bearer(ADMIN))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"present\":true}"))
                .andExpect(status().isNoContent());
        assertThat(sql("select present and present_marked_at is not null from public.events_rsvp where id = '" + id + "'",
                Boolean.class)).isTrue();
        assertThat(sql("select admin_name from public.admin_audit_log where target_table = 'events_rsvp' and target_id = '" + id
                + "' and action = 'UPDATE' order by created_at desc limit 1", String.class)).isEqualTo("techexec");

        mvc.perform(patch("/api/admin/rsvps/" + id + "/present").header("Authorization", bearer(ADMIN))
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest());
        mvc.perform(patch("/api/admin/rsvps/" + UUID.randomUUID() + "/present").header("Authorization", bearer(ADMIN))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"present\":true}"))
                .andExpect(status().isNotFound());
    }

    @Test
    void paymentProofIsPrivateToAdminsAndNeverCached() throws Exception {
        String path = "proofs/" + PAID_EVENT + "/" + UUID.randomUUID() + ".png";
        store.put(BlobStore.PAYMENT_PROOFS, path, PNG, "image/png");
        String withProof = rsvp(PAID_EVENT, "payer@example.test", path);
        String withoutProof = rsvp(PAID_EVENT, "free.rider@example.test", null);

        mvc.perform(get("/api/admin/rsvps/" + withProof + "/payment-proof").header("Authorization", bearer(ADMIN)))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "image/png"))
                .andExpect(header().string("Cache-Control", "no-store"));
        mvc.perform(get("/api/admin/rsvps/" + withoutProof + "/payment-proof").header("Authorization", bearer(ADMIN)))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/admin/rsvps/" + withProof + "/payment-proof").header("Authorization", bearer(PLAIN_USER)))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/files/public/event-payments/" + path)).andExpect(status().isNotFound());
    }
}
