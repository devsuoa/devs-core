package com.devsuoa.api.email;

import com.devsuoa.api.common.ApiException;
import com.devsuoa.api.config.DevsProperties;
import java.util.LinkedHashMap;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

/** Sends one-off (transactional) email through PostHog: https://posthog.com/docs/workflows/installation/api */
@Component
public class EmailClient {

    private static final Logger log = LoggerFactory.getLogger(EmailClient.class);

    private final RestClient http;
    private final boolean configured;
    private final String from;

    public EmailClient(DevsProperties props, RestClient.Builder builder) {
        DevsProperties.Email email = props.email();
        String key = email.posthogKey();
        this.configured = key != null && !key.isBlank();
        this.from = email.from();
        this.http = builder.clone()
                .baseUrl(email.posthogHost())
                .defaultHeader("Authorization", "Bearer " + (configured ? key : "unset"))
                .build();
    }

    /**
     * Queues a plain-text email to one address. {@code templateKey} groups the sends in PostHog.
     * Plain text only, so nothing a visitor types can become HTML in the team's inbox.
     */
    public void send(String templateKey, String to, String subject, String text) {
        if (!configured) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "email_unavailable", "Email isn't set up yet.");
        }
        Map<String, String> body = new LinkedHashMap<>();
        body.put("template_key", templateKey);
        body.put("to", to);
        body.put("subject", subject);
        body.put("text", text);
        if (from != null && !from.isBlank()) body.put("from", from);
        try {
            http.post().uri("/api/messaging/send/email/").contentType(MediaType.APPLICATION_JSON).body(body)
                    .retrieve().toBodilessEntity();
        } catch (RestClientResponseException e) {
            // Only the status: the response body can echo the message.
            log.warn("PostHog refused a {} email: {}", templateKey, e.getStatusCode());
            throw new ApiException(HttpStatus.BAD_GATEWAY, "email_failed", "We couldn't send that. Please try again later.");
        }
    }
}
