package com.devsuoa.api.payments;

import static com.devsuoa.api.IntegrationTest.sql;

import java.time.Instant;
import java.util.UUID;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;

/** Signed Stripe webhooks, as Stripe sends them, for the tests. */
final class StripeWebhooks {

    private StripeWebhooks() {}

    /** The checkout's own session, paid in full: what Stripe sends after a real payment. */
    static ResultActions paid(MockMvc mvc, UUID pendingId) throws Exception {
        String session = sql("select stripe_checkout_session_id from public.event_rsvp_pending_payments where id = '"
                + pendingId + "'", String.class);
        long amount = sql("select amount_cents from public.event_rsvp_pending_payments where id = '" + pendingId + "'", Long.class);
        return send(mvc, "checkout.session.completed", pendingId, session, amount, "nzd");
    }

    static ResultActions send(MockMvc mvc, String type, UUID pendingId, String sessionId, long amountCents, String currency)
            throws Exception {
        String body = """
                {"type": "%s",
                 "data": {"object": {"id": "%s", "payment_status": "paid", "amount_total": %d, "currency": "%s",
                                     "payment_intent": "%s", "metadata": {"pending_payment_id": "%s"}}}}
                """.formatted(type, sessionId, amountCents, currency, paymentIntent(pendingId), pendingId);
        return postEvent(mvc, body);
    }

    /** The card payment the checkout's session made, as {@link #send} reports it. */
    static String paymentIntent(UUID pendingId) {
        return "pi_" + pendingId.toString().replace("-", "");
    }

    /** Stripe's charge.refunded: {@code full} when the whole charge was refunded. */
    static ResultActions refunded(MockMvc mvc, String paymentIntent, boolean full) throws Exception {
        return postEvent(mvc, """
                {"type": "charge.refunded",
                 "data": {"object": {"id": "ch_1", "payment_intent": "%s", "refunded": %s, "amount_refunded": 100}}}
                """.formatted(paymentIntent, full));
    }

    static ResultActions postEvent(MockMvc mvc, String body) throws Exception {
        return mvc.perform(MockMvcRequestBuilders.post("/api/webhooks/stripe")
                .contentType(MediaType.APPLICATION_JSON)
                .header("Stripe-Signature", StripeSignatureTest.header(Instant.now().getEpochSecond(), body, "whsec_test"))
                .content(body));
    }
}
