package com.devsuoa.api.config;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import tools.jackson.databind.json.JsonMapper;

class RateLimitFilterTest {

    private static DevsProperties limit(int perMinute) {
        return new DevsProperties(null, null, null, null, null, null, null, new DevsProperties.RateLimit(perMinute));
    }

    private static int post(RateLimitFilter filter, String rawUri) throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("POST", rawUri);
        MockHttpServletResponse response = new MockHttpServletResponse();
        filter.doFilter(request, response, new MockFilterChain());
        return response.getStatus();
    }

    @Test
    void encodedOrDecoratedPathsCountAgainstTheSameLimit() throws Exception {
        RateLimitFilter filter = new RateLimitFilter(limit(1), JsonMapper.builder().build());

        assertThat(post(filter, "/api/members")).isEqualTo(200);
        // Spring routes each of these to the same endpoint, so each must be limited too.
        assertThat(post(filter, "/api/%6dembers")).isEqualTo(429);
        assertThat(post(filter, "/api/members;x=1")).isEqualTo(429);
        assertThat(post(filter, "/api/%65vents/abc/rsvps")).isEqualTo(429);
        assertThat(post(filter, "/api/%63ontact")).isEqualTo(429);
        assertThat(post(filter, "/api/wrapped")).isEqualTo(429);
    }

    @Test
    void otherRequestsAreNotLimited() throws Exception {
        RateLimitFilter filter = new RateLimitFilter(limit(0), JsonMapper.builder().build());

        assertThat(post(filter, "/api/admin/links")).isEqualTo(200);
        assertThat(post(filter, "/api/webhooks/stripe")).isEqualTo(200);
    }
}
