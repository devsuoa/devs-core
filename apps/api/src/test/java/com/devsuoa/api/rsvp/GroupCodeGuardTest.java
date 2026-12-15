package com.devsuoa.api.rsvp;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class GroupCodeGuardTest {

    @Test
    void anIpv4AddressIsItsOwnNetwork() {
        assertThat(GroupCodeGuard.network("203.0.113.7")).isEqualTo("203.0.113.7");
        // The same address written as IPv6 is the same network.
        assertThat(GroupCodeGuard.network("::ffff:203.0.113.7")).isEqualTo("203.0.113.7");
    }

    @Test
    void anIpv6AddressCountsAsItsSlash64() {
        String network = GroupCodeGuard.network("2001:db8:1:2:aaaa:bbbb:cccc:dddd");
        assertThat(network).isEqualTo("2001:db8:1:2:0:0:0:0/64");
        assertThat(GroupCodeGuard.network("2001:0db8:0001:0002::1")).isEqualTo(network);
        assertThat(GroupCodeGuard.network("2001:db8:1:3::1")).isNotEqualTo(network);
    }
}
