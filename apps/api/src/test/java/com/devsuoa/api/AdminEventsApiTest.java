package com.devsuoa.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItem;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

class AdminEventsApiTest extends IntegrationTest {

    @Autowired MockMvc mvc;

    ResultActions send(MockHttpServletRequestBuilder req, String body) throws Exception {
        req.header("Authorization", bearer(ADMIN));
        if (body != null) req.contentType(MediaType.APPLICATION_JSON).content(body);
        return mvc.perform(req);
    }

    /** A valid event, with {@code extra} fields added after (and so overriding) the defaults. */
    static String event(String extra) {
        return """
                {"title":"End of Year","event_date":"2026-12-01","is_active":false,"group_rsvp_enabled":false,
                 "payment_enabled":false,"bank_transfer_enabled":false,"rsvp_questions":[]%s}
                """.formatted(extra.isEmpty() ? "" : "," + extra);
    }

    @Test
    void createEditListAndDelete() throws Exception {
        String body = send(post("/api/admin/events"), event("\"payment_enabled\":true,\"charge_amount\":5,\"bank_transfer_enabled\":true,"
                        + "\"rsvp_questions\":[{\"id\":\"diet\",\"prompt\":\"Diet?\",\"type\":\"single_select\",\"required\":true,"
                        + "\"options\":[\"None\",\"Vegan\"]}]"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.charge_amount").value(5))
                .andExpect(jsonPath("$.bank_transfer_enabled").value(true))
                .andExpect(jsonPath("$.rsvp_questions[0].options[1]").value("Vegan"))
                .andReturn().getResponse().getContentAsString();
        String id = body.replaceAll("^\\{\"id\":\"([^\"]+)\".*", "$1");

        // Turning payment off also turns bank transfer off and clears the price.
        send(put("/api/admin/events/" + id), event("\"title\":\"Renamed\",\"charge_amount\":5,\"bank_transfer_enabled\":true"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Renamed"))
                .andExpect(jsonPath("$.bank_transfer_enabled").value(false))
                .andExpect(jsonPath("$.charge_amount").doesNotExist());
        send(get("/api/admin/events"), null).andExpect(jsonPath("$[*].title", hasItem("Renamed")));

        send(delete("/api/admin/events/" + id), null).andExpect(status().isNoContent());
        send(delete("/api/admin/events/" + id), null).andExpect(status().isNotFound());
    }

    String newEvent() throws Exception {
        String body = send(post("/api/admin/events"), event("")).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return body.replaceAll("^\\{\"id\":\"([^\"]+)\".*", "$1");
    }

    @Test
    void eventsWithPaymentsCantBeDeletedSoNoPaymentRecordIsLost() throws Exception {
        // A failed card payment, waiting for a refund.
        String card = newEvent();
        String payment = sql("""
                insert into public.event_rsvp_pending_payments (event_id, leader_email, status, failure_reason)
                values ('%s', 'payer@example.test', 'failed', 'event_full') returning id::text
                """.formatted(card), String.class);
        send(delete("/api/admin/events/" + card), null)
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("event_has_payments"));
        assertThat(sql("select count(*) from public.event_rsvp_pending_payments where id = '" + payment + "'", Long.class)).isEqualTo(1);

        // A bank transfer RSVP.
        String bank = newEvent();
        String rsvp = AdminRsvpApiTest.rsvp(UUID.fromString(bank), "banked@example.test", "proofs/banked.png");
        send(delete("/api/admin/events/" + bank), null).andExpect(status().isConflict());
        assertThat(sql("select count(*) from public.events_rsvp where id = '" + rsvp + "'", Long.class)).isEqualTo(1);

        // Free RSVPs don't stop a delete.
        String free = newEvent();
        String freeRsvp = AdminRsvpApiTest.rsvp(UUID.fromString(free), "free@example.test", null);
        send(delete("/api/admin/events/" + free), null).andExpect(status().isNoContent());
        assertThat(sql("select count(*) from public.events_rsvp where id = '" + freeRsvp + "'", Long.class)).isZero();
    }

    @Test
    void eventInputIsChecked() throws Exception {
        send(post("/api/admin/events"), event("\"image_url\":\"javascript:alert(1)\""))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("invalid_url"));
        send(post("/api/admin/events"), event("\"payment_enabled\":true"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("charge_required"));
        send(post("/api/admin/events"), event("\"group_rsvp_enabled\":true"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("group_size_required"));
        send(post("/api/admin/events"), event("\"rsvp_questions\":[{\"id\":\"q\",\"prompt\":\"Pick\",\"type\":\"single_select\"}]"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("invalid_questions"));
        send(post("/api/admin/events"), event("\"title\":\"\""))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("invalid_input"));
        send(put("/api/admin/events/" + UUID.randomUUID()), event("")).andExpect(status().isNotFound());
    }
}
