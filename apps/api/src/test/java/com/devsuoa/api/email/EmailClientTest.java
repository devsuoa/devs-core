package com.devsuoa.api.email;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;

import com.devsuoa.api.common.ApiException;
import com.devsuoa.api.config.DevsProperties;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class EmailClientTest {

    static DevsProperties props(String key, String from) {
        return new DevsProperties(null, null, null, null, null,
                new DevsProperties.Email(key, "https://posthog.test", from, "contact@devsuoa.com"), null, null);
    }

    @Test
    void sendsPostHogsTransactionalRequest() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo("https://posthog.test/api/messaging/send/email/"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("Authorization", "Bearer phs_test"))
                .andExpect(content().json("""
                        {"template_key":"contact-form","to":"contact@devsuoa.com","subject":"Hi","text":"Body",
                         "from":"DEVS <noreply@devsuoa.com>"}""", org.springframework.test.json.JsonCompareMode.STRICT))
                .andRespond(withStatus(HttpStatus.ACCEPTED));

        new EmailClient(props("phs_test", "DEVS <noreply@devsuoa.com>"), builder).send("contact-form", "contact@devsuoa.com", "Hi", "Body");
        server.verify();
    }

    @Test
    void refusalsAndMissingKeysBecomeApiErrors() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo("https://posthog.test/api/messaging/send/email/")).andRespond(withStatus(HttpStatus.BAD_REQUEST));
        assertThatThrownBy(() -> new EmailClient(props("phs_test", ""), builder).send("t", "a@b.test", "s", "x"))
                .isInstanceOf(ApiException.class).hasMessageContaining("couldn't send");

        assertThatThrownBy(() -> new EmailClient(props("", ""), RestClient.builder()).send("t", "a@b.test", "s", "x"))
                .isInstanceOf(ApiException.class).hasMessageContaining("isn't set up");
    }
}
