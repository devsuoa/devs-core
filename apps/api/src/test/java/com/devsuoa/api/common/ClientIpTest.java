package com.devsuoa.api.common;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

/** What Tomcat leaves for ClientIp: the caller as the remote address, earlier entries in the header. */
class ClientIpTest {

    private static String ip(String caller, String... restOfHeader) {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setRemoteAddr(caller);
        for (String line : restOfHeader) request.addHeader("X-Forwarded-For", line);
        return ClientIp.of(request);
    }

    @Test
    void throughFirebaseItIsTheLastEntryLeft() {
        assertThat(ip("66.249.82.130", "203.0.113.7")).isEqualTo("203.0.113.7");
        assertThat(ip("192.178.14.9", "1.2.3.4, 2001:db8::7")).isEqualTo("2001:db8::7");
        assertThat(ip("66.249.82.130", "1.2.3.4", "203.0.113.7")).isEqualTo("203.0.113.7");
    }

    @Test
    void calledDirectlyTheHeaderIsIgnored() {
        assertThat(ip("203.0.113.7", "1.2.3.4")).isEqualTo("203.0.113.7");
        assertThat(ip("2001:db8::7", "1.2.3.4, 66.249.82.130")).isEqualTo("2001:db8::7");
    }

    @Test
    void withNothingUsableLeftItIsTheCaller() {
        assertThat(ip("127.0.0.1")).isEqualTo("127.0.0.1");
        assertThat(ip("66.249.82.130")).isEqualTo("66.249.82.130");
        assertThat(ip("66.249.82.130", ",")).isEqualTo("66.249.82.130");
    }
}
