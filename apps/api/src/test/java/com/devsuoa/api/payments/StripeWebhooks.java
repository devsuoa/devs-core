package com.devsuoa.api.payments;

import static com.devsuoa.api.IntegrationTest.sql;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import java.time.Instant;
import java.util.UUID;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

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
                                     "metadata": {"pending_payment_id": "%s"}}}}
                """.formatted(type, sessionId, amountCents, currency, pendingId);
        return mvc.perform(post("/api/webhooks/stripe")
                .contentType(MediaType.APPLICATION_JSON)
                .header("Stripe-Signature", StripeSignatureTest.header(Instant.now().getEpochSecond(), body, "whsec_test"))
                .content(body));
    }
}
