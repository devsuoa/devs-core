package com.devsuoa.api.payments;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.devsuoa.api.IntegrationTest;
import com.devsuoa.api.rsvp.RsvpRules;
import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/**
 * Cases found reviewing PR #21 that its own tests didn't cover. Each test makes its own event and
 * members, so it can't clash with other test classes.
 */
class RsvpReviewTest extends IntegrationTest {

    @Autowired MockMvc mvc;
    @MockitoBean StripeClient stripe;
    @MockitoSpyBean RsvpRules rules;

    private static int n() {
        return ThreadLocalRandom.current().nextInt(100_000, 999_999);
    }

    /** A member whose email is stored exactly as given (old rows can have capitals). */
    private static String member(String email) {
        int n = n();
        return sql("""
                insert into public.members (email, first_name, last_name, gender, student_id, university_year, university)
                values ('%s', 'Review', 'Tester', 'female', %d, 2, 'UOA') returning email
                """.formatted(email, 700_000_000 + n), String.class);
    }

    private static UUID event(boolean paid) {
        return sql("""
                insert into public.events (title, description, event_date, is_active, group_rsvp_enabled,
                                           group_rsvp_max_emails, rsvp_questions, payment_enabled, charge_amount)
                values ('Review Test', 'x', current_date + 10, true, true, 4, '[]', %s, %s) returning id
                """.formatted(paid, paid ? "10.00" : "null"), UUID.class);
    }

    private ResultActions send(String path, String body) throws Exception {
        return mvc.perform(post(path)
                .contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private UUID startCheckout(UUID event, String email) throws Exception {
        when(stripe.createCheckoutSession(any()))
                .thenReturn(new StripeClient.Session("cs_" + UUID.randomUUID(), "https://stripe.test/pay"));
        send("/api/events/" + event + "/rsvps/checkout", "{\"leader_email\": \"" + email + "\"}")
                .andExpect(status().isOk());
        return sql("select id from public.event_rsvp_pending_payments where event_id = '" + event + "'", UUID.class);
    }

    private ResultActions paid(UUID pendingId) throws Exception {
        String body = """
                {"type": "checkout.session.completed",
                 "data": {"object": {"id": "cs_test", "payment_status": "paid",
                                     "metadata": {"pending_payment_id": "%s"}}}}
                """.formatted(pendingId);
        return mvc.perform(post("/api/webhooks/stripe")
                .contentType(MediaType.APPLICATION_JSON)
                .header("Stripe-Signature", StripeSignatureTest.header(Instant.now().getEpochSecond(), body, "whsec_test"))
                .content(body));
    }

    private static String pendingStatus(UUID pendingId) {
        return sql("select status || ':' || coalesce(failure_reason, '') from public.event_rsvp_pending_payments where id = '"
                + pendingId + "'", String.class);
    }

    /** Someone already counted in another group must not take a second seat by RSVPing as a leader. */
    @Test
    void aGroupMemberCannotRsvpAgainAsALeader() throws Exception {
        UUID event = event(false);
        String leader = member("lead" + n() + "@example.test");
        String friend = member("friend" + n() + "@example.test");

        send("/api/events/" + event + "/rsvps",
                "{\"leader_email\": \"" + leader + "\", \"group_emails\": [\"" + friend + "\"]}")
                .andExpect(status().isCreated());

        send("/api/events/" + event + "/rsvps", "{\"leader_email\": \"" + friend + "\"}")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("already_rsvped"));
    }

    /**
     * Members who joined before sign-up lowercased emails can have capitals in members.email. The
     * membership check ignores case but events_rsvp.email has a case-sensitive foreign key, so a
     * paid webhook must not end in a database error that leaves the payment stuck as 'pending'.
     */
    @Test
    void aPaidCheckoutForAMixedCaseMemberEmailIsNotLeftPending() throws Exception {
        UUID event = event(true);
        String stored = member("Mixed" + n() + "@Example.test");
        UUID pending = startCheckout(event, stored.toLowerCase());

        paid(pending).andExpect(status().isOk());

        assertThat(pendingStatus(pending)).isEqualTo("completed:");
        assertThat(sql("select email from public.events_rsvp where event_id = '" + event + "'", String.class))
                .isEqualTo(stored);
    }

    /** Same for group members: someone already in one group can't be put in a second one. */
    @Test
    void someoneAlreadyInAGroupCannotBeAddedToAnother() throws Exception {
        UUID event = event(false);
        String friend = member("shared" + n() + "@example.test");

        send("/api/events/" + event + "/rsvps", "{\"leader_email\": \"" + member("a" + n() + "@example.test")
                + "\", \"group_emails\": [\"" + friend + "\"]}")
                .andExpect(status().isCreated());

        send("/api/events/" + event + "/rsvps", "{\"leader_email\": \"" + member("b" + n() + "@example.test")
                + "\", \"group_emails\": [\"" + friend.toUpperCase() + "\"]}")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("already_in_group"));
    }

    /** An unexpected error while saving a paid RSVP keeps the payment for a refund, not stuck pending. */
    @Test
    void anUnexpectedErrorKeepsThePaymentAsFailed() throws Exception {
        UUID event = event(true);
        UUID pending = startCheckout(event, member("boom" + n() + "@example.test"));
        doThrow(new IllegalStateException("boom")).when(rules).save(any(), any(), any(), any(), any(), any(), any());

        paid(pending).andExpect(status().isOk());

        assertThat(pendingStatus(pending)).isEqualTo("failed:error");
    }

    /** An event unpublished while someone pays keeps the payment as failed, for a refund. */
    @Test
    void aPaymentForAnEventUnpublishedMidCheckoutIsKeptForARefund() throws Exception {
        UUID event = event(true);
        String leader = member("unpub" + n() + "@example.test");
        UUID pending = startCheckout(event, leader);

        sql("update public.events set is_active = false where id = '" + event + "' returning id", UUID.class);
        paid(pending).andExpect(status().isOk());

        assertThat(pendingStatus(pending)).isEqualTo("failed:not_found");
        assertThat(sql("select count(*) from public.events_rsvp where event_id = '" + event + "'", Long.class)).isZero();
    }
}
