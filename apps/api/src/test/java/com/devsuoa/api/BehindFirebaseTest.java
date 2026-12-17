package com.devsuoa.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;

/** Real Tomcat, sent the headers Firebase Hosting and Cloud Run add: MockMvc skips what Tomcat does with them. */
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {"devs.rate-limit.public-writes-per-minute=1", "devs.cors-allowed-origins=https://other.test"})
class BehindFirebaseTest extends IntegrationTest {

    @LocalServerPort
    int port;

    /** An empty sign-up: 400 when it gets through, 403 when CORS blocks it, 429 when rate limited. */
    private int signUp(String origin, String forwardedFor) throws Exception {
        HttpRequest request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/members"))
                .header("Content-Type", "application/json")
                .header("Origin", origin)
                .header("X-Forwarded-Host", "site.test")
                .header("X-Forwarded-Proto", "https")
                .header("X-Forwarded-For", forwardedFor)
                .POST(HttpRequest.BodyPublishers.ofString("{}"))
                .build();
        try (HttpClient client = HttpClient.newHttpClient()) {
            return client.send(request, HttpResponse.BodyHandlers.discarding()).statusCode();
        }
    }

    @Test
    void visitorsAreLimitedByTheirOwnIp() throws Exception {
        assertThat(signUp("https://site.test", "203.0.113.7, 66.249.82.130")).isEqualTo(400);
        // Same visitor, whichever Google server and whatever they fake.
        assertThat(signUp("https://site.test", "1.2.3.4, 203.0.113.7, 192.178.14.9")).isEqualTo(429);
        assertThat(signUp("https://site.test", "1.2.3.4, 203.0.113.7")).isEqualTo(429);
        assertThat(signUp("https://site.test", "203.0.113.8, 66.249.82.130")).isEqualTo(400);
    }

    @Test
    void formsWorkFromTheSitesOwnAddressOnly() throws Exception {
        assertThat(signUp("https://site.test", "203.0.113.20, 66.249.82.130")).isEqualTo(400);
        assertThat(signUp("https://evil.test", "203.0.113.21, 66.249.82.130")).isEqualTo(403);
    }
}
