package com.devsuoa.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;

/** Forwarding to the Google Sheet, against a stand-in for the Apps Script. */
class MarketingSheetTest extends IntegrationTest {

    static final HttpServer SCRIPT;
    static final AtomicInteger STATUS = new AtomicInteger(302);
    static final AtomicReference<String> RECEIVED = new AtomicReference<>();

    static {
        try {
            SCRIPT = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            SCRIPT.createContext("/exec", exchange -> {
                RECEIVED.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
                if (STATUS.get() == 302) exchange.getResponseHeaders().add("Location", "http://127.0.0.1/echo");
                exchange.sendResponseHeaders(STATUS.get(), -1);
                exchange.close();
            });
            SCRIPT.start();
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    @DynamicPropertySource
    static void scriptUrl(DynamicPropertyRegistry r) {
        r.add("devs.marketing.apps-script-url", () -> "http://127.0.0.1:" + SCRIPT.getAddress().getPort() + "/exec");
    }

    @Autowired MockMvc mvc;

    @BeforeEach
    void reset() {
        STATUS.set(302);
        RECEIVED.set(null);
    }

    String submit() throws Exception {
        return mvc.perform(post("/api/admin/marketing-requests").header("Authorization", bearer(ADMIN))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"post_type\":\"event\",\"event_name\":\"Sheet test\",\"event_date\":\"2027-06-01\"}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
    }

    @Test
    void forwardsTheCamelCaseFieldsTheScriptExpects() throws Exception {
        assertThat(submit()).contains("\"sheet_updated\":true");
        assertThat(RECEIVED.get())
                .contains("\"postType\":\"event\"", "\"eventName\":\"Sheet test\"", "\"eventDate\":\"2027-06-01\"")
                .doesNotContain("sponsorName", "post_type");
    }

    @Test
    void aSheetFailureStillSavesTheRequest() throws Exception {
        STATUS.set(500);
        String body = submit();
        assertThat(body).contains("\"sheet_updated\":false");
        String id = MarketingApiTest.field(body, "id");
        assertThat(sql("select count(*) from public.marketing_requests where id = '" + id + "'", Long.class)).isEqualTo(1L);
    }

    @Test
    void anUnreachableSheetStillSavesTheRequest() throws Exception {
        // Not a status the server sends: close the connection without answering.
        STATUS.set(-1);
        mvc.perform(post("/api/admin/marketing-requests").header("Authorization", bearer(ADMIN))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"post_type\":\"event\",\"event_name\":\"Dropped\",\"event_date\":\"2027-06-02\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.sheet_updated").value(false));
    }
}
