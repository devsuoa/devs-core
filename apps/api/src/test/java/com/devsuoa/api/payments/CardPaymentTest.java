package com.devsuoa.api.payments;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.devsuoa.api.IntegrationTest;
import com.devsuoa.api.common.ApiException;
import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/**
 * Card RSVPs: POST /api/events/{id}/rsvps/checkout, then Stripe's webhook turning the paid
 * checkout into an RSVP. Stripe itself is faked. Each test makes its own event and members, so
 * nothing here clashes with the seeded data other tests rely on.
 */
class CardPaymentTest extends IntegrationTest {

    /** The checkout code of the browser that starts checkouts in these tests. */
    private static final String BROWSER = "browser-a-0f6c";

    @Autowired MockMvc mvc;
    @MockitoBean StripeClient stripe;

    // ---- setup helpers ----

    private static String newMember() {
        int n = ThreadLocalRandom.current().nextInt(100_000, 999_999);
        return sql("""
                insert into public.members (email, first_name, last_name, gender, student_id, upi, university_year, university)
                values ('card%d@example.test', 'Card', 'Tester', 'female', %d, 'card%d', 2, 'UOA') returning email
                """.formatted(n, 800_000_000 + n, n), String.class);
    }

    /** A published $10 event. */
    private static UUID newPaidEvent(boolean groupRsvp, Integer maxAttendees) {
        return sql("""
                insert into public.events (title, description, event_date, is_active, max_attendees, group_rsvp_enabled,
                                           group_rsvp_max_emails, rsvp_questions, payment_enabled, charge_amount)
                values ('Card Test', 'x', current_date + 10, true, %s, %s, %s, '[]', true, 10.00) returning id
                """.formatted(maxAttendees == null ? "null" : maxAttendees, groupRsvp, groupRsvp ? "4" : "null"),
                UUID.class);
    }

    /** Stripe's session ids are unique, and the table enforces it. */
    private static String sessionId() {
        return "cs_" + UUID.randomUUID();
    }

    private ResultActions checkout(UUID event, String body) throws Exception {
        return mvc.perform(post("/api/events/" + event + "/rsvps/checkout")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }

    /** Starts a checkout for {@code email} and returns the pending payment's id. */
    private UUID startCheckout(UUID event, String email) throws Exception {
        return startCheckout(event, email, null);
    }

    /** Starts a checkout for {@code email} from the browser holding {@code browserCode}. */
    private UUID startCheckout(UUID event, String email, String browserCode) throws Exception {
        when(stripe.createCheckoutSession(any())).thenReturn(new StripeClient.Session(sessionId(), "https://stripe.test/pay"));
        checkout(event, fromBrowser("{\"leader_email\": \"" + email + "\"}", browserCode)).andExpect(status().isOk());
        return sql("select id from public.event_rsvp_pending_payments where event_id = '" + event
                + "' and leader_email = '" + email + "'", UUID.class);
    }

    /** Adds the browser's checkout code to a JSON body, as the site sends it. */
    private static String fromBrowser(String json, String browserCode) {
        return browserCode == null ? json : json.replaceFirst("}$", ", \"checkout_code\": \"" + browserCode + "\"}");
    }

    private ResultActions paid(UUID pendingId) throws Exception {
        return StripeWebhooks.paid(mvc, pendingId);
    }

    private static String pendingStatus(UUID pendingId) {
        return sql("select status || ':' || coalesce(failure_reason, '') from public.event_rsvp_pending_payments where id = '"
                + pendingId + "'", String.class);
    }

    private static long rsvps(UUID event, String email) {
        return sql("select count(*) from public.events_rsvp where event_id = '" + event + "' and email = '" + email + "'",
                Long.class);
    }

    // ---- checkout ----

    @Test
    void checkoutChargesEverySeatPlusTheCardFeeAndWaitsForPayment() throws Exception {
        UUID event = newPaidEvent(true, null);
        String leader = newMember();
        String friend = newMember();
        when(stripe.createCheckoutSession(any())).thenReturn(new StripeClient.Session("cs_123", "https://stripe.test/pay"));

        checkout(event, "{\"leader_email\": \"" + leader + "\", \"group_emails\": [\"" + friend + "\"]}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.checkout_url").value("https://stripe.test/pay"));

        ArgumentCaptor<StripeClient.CheckoutRequest> sent = ArgumentCaptor.forClass(StripeClient.CheckoutRequest.class);
        org.mockito.Mockito.verify(stripe).createCheckoutSession(sent.capture());
        // 2 seats × $10 = $20, plus 2.9% + $0.30 = $20.88
        assertThat(sent.getValue().amountCents()).isEqualTo(2088);
        assertThat(sent.getValue().customerEmail()).isEqualTo(leader);

        assertThat(sql("select status || ' ' || stripe_checkout_session_id from public.event_rsvp_pending_payments"
                + " where event_id = '" + event + "'", String.class)).isEqualTo("pending cs_123");
        assertThat(rsvps(event, leader)).isZero();

        // Once paid, the group's RSVP is saved (the saved list starts with the leader: not a duplicate).
        UUID pending = sql("select id from public.event_rsvp_pending_payments where event_id = '" + event + "'", UUID.class);
        paid(pending).andExpect(status().isOk());
        assertThat(pendingStatus(pending)).isEqualTo("completed:");
        assertThat(sql("select group_emails::text from public.events_rsvp where event_id = '" + event + "'", String.class))
                .isEqualTo("[\"" + leader + "\", \"" + friend + "\"]");
    }

    @Test
    void groupRsvpOffChargesOneSeat() throws Exception {
        // DV-145: paid RSVPs must work when group RSVP is turned off.
        UUID event = newPaidEvent(false, null);
        String leader = newMember();
        when(stripe.createCheckoutSession(any())).thenReturn(new StripeClient.Session(sessionId(), "https://stripe.test/pay"));

        checkout(event, "{\"leader_email\": \"" + leader + "\"}").andExpect(status().isOk());

        ArgumentCaptor<StripeClient.CheckoutRequest> sent = ArgumentCaptor.forClass(StripeClient.CheckoutRequest.class);
        org.mockito.Mockito.verify(stripe).createCheckoutSession(sent.capture());
        assertThat(sent.getValue().amountCents()).isEqualTo(1059);
    }

    @Test
    void checkoutRunsTheUsualChecks() throws Exception {
        checkout(FREE_EVENT, "{\"leader_email\": \"kiri@example.test\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("payment_not_required"));
        checkout(newPaidEvent(false, null), "{\"leader_email\": \"nobody@example.test\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("not_a_member"));
    }

    @Test
    void aFailedStripeCallLeavesNothingPending() throws Exception {
        UUID event = newPaidEvent(false, null);
        when(stripe.createCheckoutSession(any())).thenThrow(
                new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "payments_unavailable", "Card payments aren't set up yet."));

        checkout(event, "{\"leader_email\": \"" + newMember() + "\"}")
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.code").value("payments_unavailable"));

        assertThat(sql("select status || ':' || failure_reason from public.event_rsvp_pending_payments where event_id = '"
                + event + "'", String.class)).isEqualTo("failed:checkout_not_created");
    }

    // ---- webhook ----

    @Test
    void aPaidCheckoutBecomesAnRsvpOnce() throws Exception {
        UUID event = newPaidEvent(false, null);
        String leader = newMember();
        UUID pending = startCheckout(event, leader);

        paid(pending).andExpect(status().isOk());
        paid(pending).andExpect(status().isOk()); // Stripe retries; the repeat changes nothing

        assertThat(rsvps(event, leader)).isEqualTo(1);
        assertThat(sql("select payment_method from public.events_rsvp where event_id = '" + event + "'", String.class))
                .isEqualTo("stripe");
        assertThat(pendingStatus(pending)).isEqualTo("completed:");
    }

    @Test
    void aPaymentForAnEventThatFilledUpIsKeptForARefund() throws Exception {
        UUID event = newPaidEvent(false, 1);
        String leader = newMember();
        UUID pending = startCheckout(event, leader);

        // Someone else takes the last seat while they're paying.
        String other = newMember();
        sql("insert into public.events_rsvp (event_id, email, group_emails) values ('" + event + "', '" + other
                + "', '[\"" + other + "\"]') returning id", UUID.class);

        paid(pending).andExpect(status().isOk());

        assertThat(rsvps(event, leader)).isZero();
        assertThat(pendingStatus(pending)).isEqualTo("failed:not_enough_spots");
    }

    @Test
    void aQuestionAddedWhileTheyPayDoesNotFailThePayment() throws Exception {
        UUID event = newPaidEvent(false, null);
        String leader = newMember();
        UUID pending = startCheckout(event, leader);

        // An admin adds a required question while they're on Stripe's page.
        sql("update public.events set rsvp_questions = '[{\"id\":\"diet\",\"prompt\":\"Diet?\",\"type\":\"single_select\","
                + "\"required\":true,\"options\":[\"None\",\"Vegan\"]}]' where id = '" + event + "' returning 1", Integer.class);

        paid(pending).andExpect(status().isOk());

        assertThat(rsvps(event, leader)).isEqualTo(1);
        assertThat(pendingStatus(pending)).isEqualTo("completed:");
    }

    // ---- the webhook only trusts the checkout's own session ----

    private static long storedAmount(UUID pending) {
        return sql("select amount_cents from public.event_rsvp_pending_payments where id = '" + pending + "'", Long.class);
    }

    @Test
    void anotherSessionNamingTheCheckoutIsIgnored() throws Exception {
        UUID event = newPaidEvent(false, null);
        String leader = newMember();
        UUID pending = startCheckout(event, leader);

        // Signed by Stripe, but not the session this checkout made (e.g. another app on the account).
        StripeWebhooks.send(mvc, "checkout.session.completed", pending, sessionId(), storedAmount(pending), "nzd")
                .andExpect(status().isOk());
        StripeWebhooks.send(mvc, "checkout.session.expired", pending, sessionId(), storedAmount(pending), "nzd")
                .andExpect(status().isOk());
        assertThat(rsvps(event, leader)).isZero();
        assertThat(pendingStatus(pending)).isEqualTo("pending:");

        // Its own session still completes it.
        paid(pending).andExpect(status().isOk());
        assertThat(rsvps(event, leader)).isEqualTo(1);
    }

    @Test
    void aPaymentForTheWrongAmountIsKeptForReviewNotSaved() throws Exception {
        UUID event = newPaidEvent(false, null);
        String leader = newMember();
        UUID pending = startCheckout(event, leader);
        String session = sql("select stripe_checkout_session_id from public.event_rsvp_pending_payments where id = '"
                + pending + "'", String.class);

        StripeWebhooks.send(mvc, "checkout.session.completed", pending, session, storedAmount(pending) - 1, "nzd")
                .andExpect(status().isOk());

        assertThat(rsvps(event, leader)).isZero();
        assertThat(pendingStatus(pending)).isEqualTo("failed:amount_mismatch");
    }

    @Test
    void aPaymentInAnotherCurrencyIsKeptForReviewNotSaved() throws Exception {
        UUID event = newPaidEvent(false, null);
        String leader = newMember();
        UUID pending = startCheckout(event, leader);
        String session = sql("select stripe_checkout_session_id from public.event_rsvp_pending_payments where id = '"
                + pending + "'", String.class);

        StripeWebhooks.send(mvc, "checkout.session.completed", pending, session, storedAmount(pending), "usd")
                .andExpect(status().isOk());

        assertThat(pendingStatus(pending)).isEqualTo("failed:amount_mismatch");
    }

    // ---- refunds ----

    @Test
    void aFullRefundCancelsTheRsvpAndFreesItsSeat() throws Exception {
        UUID event = newPaidEvent(false, 1);
        String leader = newMember();
        UUID pending = startCheckout(event, leader);
        paid(pending).andExpect(status().isOk());

        StripeWebhooks.refunded(mvc, StripeWebhooks.paymentIntent(pending), true).andExpect(status().isOk());

        assertThat(sql("select cancel_reason from public.events_rsvp where event_id = '" + event + "' and email = '" + leader
                + "'", String.class)).isEqualTo("refunded");
        // The seat is free again: someone else can pay for it.
        String next = newMember();
        UUID second = startCheckout(event, next);
        paid(second).andExpect(status().isOk());
        assertThat(pendingStatus(second)).isEqualTo("completed:");
        // A repeat delivery changes nothing.
        StripeWebhooks.refunded(mvc, StripeWebhooks.paymentIntent(pending), true).andExpect(status().isOk());
        assertThat(sql("select count(*) from public.events_rsvp where event_id = '" + event + "' and cancelled_at is null",
                Long.class)).isEqualTo(1L);
    }

    @Test
    void aRefundedPersonCanPayAndRsvpAgain() throws Exception {
        UUID event = newPaidEvent(false, null);
        String leader = newMember();
        UUID first = startCheckout(event, leader);
        paid(first).andExpect(status().isOk());
        StripeWebhooks.refunded(mvc, StripeWebhooks.paymentIntent(first), true).andExpect(status().isOk());

        when(stripe.createCheckoutSession(any())).thenReturn(new StripeClient.Session(sessionId(), "https://stripe.test/pay"));
        checkout(event, "{\"leader_email\": \"" + leader + "\"}").andExpect(status().isOk());
        UUID second = sql("select id from public.event_rsvp_pending_payments where event_id = '" + event + "' and status = 'pending'",
                UUID.class);
        paid(second).andExpect(status().isOk());

        assertThat(pendingStatus(second)).isEqualTo("completed:");
        assertThat(sql("select count(*) from public.events_rsvp where event_id = '" + event + "' and cancelled_at is null",
                Long.class)).isEqualTo(1L);
        assertThat(rsvps(event, leader)).isEqualTo(2); // the refunded one is kept
    }

    @Test
    void aSignedEventWithAnUnknownPaymentIdIsIgnored() throws Exception {
        StripeWebhooks.postEvent(mvc, """
                {"id": "evt_1", "type": "checkout.session.expired",
                 "data": {"object": {"id": "cs_other", "metadata": {"pending_payment_id": "not-ours"}}}}
                """).andExpect(status().isOk());
    }

    @Test
    void aPartialRefundKeepsTheRsvp() throws Exception {
        UUID event = newPaidEvent(false, null);
        String leader = newMember();
        UUID pending = startCheckout(event, leader);
        paid(pending).andExpect(status().isOk());

        StripeWebhooks.refunded(mvc, StripeWebhooks.paymentIntent(pending), false).andExpect(status().isOk());

        assertThat(sql("select count(*) from public.events_rsvp where event_id = '" + event + "' and cancelled_at is null",
                Long.class)).isEqualTo(1L);
    }

    // ---- open checkouts hold their seats, and nobody pays twice ----

    private static String storedSession(UUID pending) {
        return sql("select stripe_checkout_session_id from public.event_rsvp_pending_payments where id = '" + pending + "'",
                String.class);
    }

    @Test
    void anOpenCheckoutHoldsItsSeatsUntilStripeWouldExpireIt() throws Exception {
        UUID event = newPaidEvent(false, 1);
        UUID first = startCheckout(event, newMember());

        // The last seat is being paid for: nobody else can start paying for it.
        checkout(event, "{\"leader_email\": \"" + newMember() + "\"}")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("not_enough_spots"));

        // Once Stripe would have expired that checkout, the seat is free again.
        sql("update public.event_rsvp_pending_payments set created_at = now() - interval '32 minutes' where id = '" + first
                + "' returning 1", Integer.class);
        UUID second = startCheckout(event, newMember());
        paid(second).andExpect(status().isOk());
        assertThat(pendingStatus(second)).isEqualTo("completed:");
    }

    @Test
    void startingAgainReplacesTheOpenCheckoutSoNobodyPaysTwice() throws Exception {
        UUID event = newPaidEvent(false, null);
        String leader = newMember();
        UUID first = startCheckout(event, leader, BROWSER);
        String firstSession = storedSession(first);
        when(stripe.expireCheckoutSession(firstSession)).thenReturn(true);

        when(stripe.createCheckoutSession(any())).thenReturn(new StripeClient.Session(sessionId(), "https://stripe.test/pay"));
        checkout(event, fromBrowser("{\"leader_email\": \"" + leader.toUpperCase() + "\"}", BROWSER))
                .andExpect(status().isOk());

        verify(stripe).expireCheckoutSession(firstSession);
        assertThat(pendingStatus(first)).isEqualTo("failed:replaced");
        UUID second = sql("select id from public.event_rsvp_pending_payments where event_id = '" + event + "' and status = 'pending'",
                UUID.class);
        paid(second).andExpect(status().isOk());
        assertThat(rsvps(event, leader)).isEqualTo(1);
    }

    @Test
    void anEarlierCheckoutThatWasAlreadyPaidIsNotReplaced() throws Exception {
        UUID event = newPaidEvent(false, null);
        String leader = newMember();
        UUID first = startCheckout(event, leader, BROWSER);
        when(stripe.expireCheckoutSession(storedSession(first))).thenReturn(false); // Stripe: already paid

        checkout(event, fromBrowser("{\"leader_email\": \"" + leader + "\"}", BROWSER))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("payment_in_progress"));

        assertThat(pendingStatus(first)).isEqualTo("pending:");
        assertThat(sql("select count(*) from public.event_rsvp_pending_payments where event_id = '" + event + "'", Long.class))
                .isEqualTo(1L);
    }

    @Test
    void aRetryTheEventRefusesKeepsTheOpenCheckout() throws Exception {
        UUID event = newPaidEvent(false, null);
        String leader = newMember();
        UUID first = startCheckout(event, leader, BROWSER);
        sql("update public.events set event_date = current_date - 2 where id = '" + event + "' returning 1", Integer.class);

        checkout(event, fromBrowser("{\"leader_email\": \"" + leader + "\"}", BROWSER))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("event_over"));

        verify(stripe, never()).expireCheckoutSession(any());
        assertThat(pendingStatus(first)).isEqualTo("pending:");
    }

    @Test
    void someoneElseWithTheEmailCantCancelTheCheckout() throws Exception {
        UUID event = newPaidEvent(false, null);
        String leader = newMember();
        UUID first = startCheckout(event, leader, BROWSER);

        // Another browser, or a request with no code at all, only gets told a payment is open.
        for (String otherBrowser : new String[] {"another-browser", null}) {
            checkout(event, fromBrowser("{\"leader_email\": \"" + leader + "\"}", otherBrowser))
                    .andExpect(status().isConflict())
                    .andExpect(jsonPath("$.code").value("payment_in_progress"));
        }

        verify(stripe, never()).expireCheckoutSession(any());
        assertThat(pendingStatus(first)).isEqualTo("pending:");
        // Only a hash of the code is kept.
        assertThat(sql("select browser_code_sha256 from public.event_rsvp_pending_payments where id = '" + first + "'",
                String.class)).matches("[0-9a-f]{64}").doesNotContain(BROWSER);
    }

    @Test
    void someoneInAnotherOpenCheckoutCantBePaidForAgain() throws Exception {
        UUID event = newPaidEvent(true, null);
        String leader = newMember();
        String friend = newMember();
        when(stripe.createCheckoutSession(any())).thenReturn(new StripeClient.Session(sessionId(), "https://stripe.test/pay"));
        checkout(event, "{\"leader_email\": \"" + leader + "\", \"group_emails\": [\"" + friend + "\"]}")
                .andExpect(status().isOk());

        // The friend starts their own checkout while the leader is paying for them.
        checkout(event, "{\"leader_email\": \"" + friend + "\"}")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("payment_in_progress"));
        verify(stripe, never()).expireCheckoutSession(any());
    }
}
