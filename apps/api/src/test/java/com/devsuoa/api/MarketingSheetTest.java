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
    static final AtomicReference<String> CONTENT_TYPE = new AtomicReference<>();
    static final AtomicInteger CALLS = new AtomicInteger();
    static final AtomicInteger DELAY_MS = new AtomicInteger();

    static {
        try {
            SCRIPT = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            SCRIPT.setExecutor(java.util.concurrent.Executors.newCachedThreadPool());
            SCRIPT.createContext("/exec", exchange -> {
                CALLS.incrementAndGet();
                CONTENT_TYPE.set(exchange.getRequestHeaders().getFirst("Content-Type"));
                RECEIVED.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
                if (DELAY_MS.get() > 0) {
                    try {
                        Thread.sleep(DELAY_MS.get());
                    } catch (InterruptedException e) {
                        Thread.currentThread().interrupt();
                    }
                }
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
        CONTENT_TYPE.set(null);
        CALLS.set(0);
        DELAY_MS.set(0);
    }

    String submitJson(String json) throws Exception {
        return mvc.perform(post("/api/admin/marketing-requests").header("Authorization", bearer(ADMIN))
                        .contentType(MediaType.APPLICATION_JSON).content(json))
                .andReturn().getResponse().getContentAsString();
    }

    @Test
    void a200FromTheScriptCountsAsSent() throws Exception {
        STATUS.set(200);
        assertThat(submit()).contains("\"sheet_updated\":true");
        assertThat(CALLS.get()).isEqualTo(1);
        assertThat(CONTENT_TYPE.get()).startsWith("application/json");
    }

    @Test
    void aScriptThatNeedsGoogleLoginCountsAsNotSent() throws Exception {
        // What Apps Script answers when the deployment isn't shared with "Anyone".
        for (int code : new int[] {401, 403, 404}) {
            STATUS.set(code);
            assertThat(submit()).contains("\"sheet_updated\":false");
        }
    }

    @Test
    void aSlowScriptTimesOutWithoutLosingTheRequest() throws Exception {
        DELAY_MS.set(12_000); // longer than the 10 second read timeout
        long start = System.nanoTime();
        String body = submit();
        long seconds = (System.nanoTime() - start) / 1_000_000_000;
        assertThat(body).contains("\"sheet_updated\":false");
        assertThat(seconds).isLessThan(12);
        String id = MarketingApiTest.field(body, "id");
        assertThat(sql("select count(*) from public.marketing_requests where id = '" + id + "'", Long.class)).isEqualTo(1L);
    }

    @Test
    void sponsorshipsSendTheirFieldsAndABlankEmailDate() throws Exception {
        assertThat(submitJson("""
                {"post_type":"sponsorship","sponsor_name":"Acme","sponsorship_post_date":"2027-07-01",
                 "sponsorship_event_name":"Acme Night","sponsorship_links":"https://acme.test",
                 "sponsorship_description":"Careers night with Acme",
                 "marketing_description":"Story and post","event_name":"dropped"}"""))
                .contains("\"sheet_updated\":true");
        assertThat(RECEIVED.get())
                .contains("\"postType\":\"sponsorship\"", "\"sponsorName\":\"Acme\"", "\"sponsorshipPostDate\":\"2027-07-01\"",
                        "\"sponsorshipEventName\":\"Acme Night\"", "\"sponsorshipLinks\":\"https://acme.test\"",
                        "\"marketingDescription\":\"Story and post\"",
                        "\"sponsorshipDescription\":\"Careers night with Acme\"", "\"sponsorshipEmailDate\":\"\"")
                .doesNotContain("eventName", "dropped");
    }

    @Test
    void eventsSendBlankSuggestionsAndKeepUnicode() throws Exception {
        assertThat(submitJson("""
                {"post_type":"event","event_name":"Kōrero 🍕","event_date":"2027-07-02","event_time":"6:00pm - 8:15pm"}"""))
                .contains("\"sheet_updated\":true");
        assertThat(RECEIVED.get())
                .contains("\"eventName\":\"Kōrero 🍕\"", "\"eventTime\":\"6:00pm - 8:15pm\"", "\"eventSuggestions\":\"\"")
                .doesNotContain("sponsorName");
    }

    @Test
    void missingFieldsAreSentAsBlanksNotNulls() throws Exception {
        assertThat(submitJson("{\"post_type\":\"event\",\"event_date\":\" 2027-07-03 \"}")).contains("\"sheet_updated\":true");
        assertThat(RECEIVED.get())
                .contains("\"eventName\":\"\"", "\"eventDate\":\"2027-07-03\"", "\"marketingDescription\":\"\"",
                        "\"preWrittenCaptions\":\"\"")
                .doesNotContain("null");
        assertThat(submitJson("{\"post_type\":\"sponsorship\",\"sponsorship_post_date\":\"2027-07-04\"}"))
                .contains("\"sheet_updated\":true");
        assertThat(RECEIVED.get()).contains("\"sponsorName\":\"\"", "\"sponsorshipDescription\":\"\"").doesNotContain("null");
    }

    @Test
    void rejectedRequestsNeverReachTheSheet() throws Exception {
        submitJson("{\"post_type\":\"event\",\"event_date\":\"nope\"}");
        submitJson("{\"post_type\":\"sponsorship\"}");
        assertThat(CALLS.get()).isZero();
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
