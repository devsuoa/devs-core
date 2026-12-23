package com.devsuoa.api.wrapped;

import com.devsuoa.api.common.ApiException;
import com.devsuoa.api.common.Json;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import jakarta.validation.Valid;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.databind.JsonNode;

/**
 * DEVS Wrapped: a member's year in review. The email isn't checked: anyone who knows a member's email
 * can see their Wrapped, so public.get_wrapped only returns what the slides show. A POST keeps the
 * email out of addresses and logs. Rate-limited per IP by RateLimitFilter.
 */
@RestController
public class WrappedController {

    public record Lookup(@NotNull @Size(max = 254) String email) {}

    private final JdbcClient jdbc;
    private final Json json;
    /** Events with an outside sign-up link, so no RSVPs to count. attendees is null when unknown. */
    private final String externalEvents;

    public WrappedController(JdbcClient jdbc, Json json, @Value("classpath:wrapped-external-events.json") Resource external)
            throws IOException {
        this.jdbc = jdbc;
        this.json = json;
        this.externalEvents = external.getContentAsString(StandardCharsets.UTF_8);
    }

    @PostMapping("/api/wrapped")
    JsonNode wrapped(@Valid @RequestBody Lookup lookup) {
        JsonNode result = json.parse(jdbc.sql("select public.get_wrapped(:email, cast(:external as jsonb))::text")
                .param("email", lookup.email())
                .param("external", externalEvents)
                .query(String.class)
                .single());
        // Malformed emails get the same answer as unknown ones.
        if (!result.has("wrapped")) {
            throw new ApiException(HttpStatus.NOT_FOUND, "member_not_found", "We couldn't find a DEVS member for that email.");
        }
        return result.get("wrapped");
    }
}
