package com.devsuoa.api.common;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

class ClientIpTest {

    private static String ip(String... forwardedFor) {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setRemoteAddr("169.254.1.1");
        for (String line : forwardedFor) request.addHeader("X-Forwarded-For", line);
        return ClientIp.of(request);
    }

    @Test
    void throughFirebaseItIsTheEntryBeforeGoogles() {
        assertThat(ip("203.0.113.7, 66.249.82.130")).isEqualTo("203.0.113.7");
        assertThat(ip("2001:db8::7, 192.178.14.9")).isEqualTo("2001:db8::7");
    }

    @Test
    void fakeEntriesAreIgnoredThroughFirebaseAndDirectly() {
        assertThat(ip("1.2.3.4, 203.0.113.7, 66.249.82.130")).isEqualTo("203.0.113.7");
        assertThat(ip("1.2.3.4, 203.0.113.7")).isEqualTo("203.0.113.7");
        assertThat(ip("1.2.3.4, 66.249.82.130, 2001:db8::7")).isEqualTo("2001:db8::7");
        assertThat(ip("1.2.3.4", "203.0.113.7")).isEqualTo("203.0.113.7");
    }

    @Test
    void withoutAUsableHeaderItIsTheSocket() {
        assertThat(ip()).isEqualTo("169.254.1.1");
        assertThat(ip("")).isEqualTo("169.254.1.1");
        assertThat(ip(" , ")).isEqualTo("169.254.1.1");
        assertThat(ip(",")).isEqualTo("169.254.1.1");
        assertThat(ip("junk")).isEqualTo("169.254.1.1");
        assertThat(ip("1.2.3.4, junk")).isEqualTo("169.254.1.1");
    }

    @Test
    void aLoneGoogleEntryIsKept() {
        assertThat(ip("66.249.82.130")).isEqualTo("66.249.82.130");
        assertThat(ip(", 66.249.82.130")).isEqualTo("66.249.82.130");
    }
}
