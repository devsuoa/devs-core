package com.devsuoa.api.users;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

class InviteControllerTest {

    private static JsonNode user(String json) {
        return JsonMapper.builder().build().readTree(json);
    }

    @Test
    void anAccountTheInviteCreatedIsNew() {
        // As Supabase returns it: both stamped in the same request.
        assertThat(InviteController.isNewAccount(user("""
                {"created_at": "2026-12-15T09:00:00.123456Z", "invited_at": "2026-12-15T09:00:00.125001Z"}
                """))).isTrue();
    }

    @Test
    void anOlderUnconfirmedAccountIsRefused() {
        // Someone signed up with the exec's email days before the invite.
        assertThat(InviteController.isNewAccount(user("""
                {"created_at": "2026-12-10T09:00:00Z", "invited_at": "2026-12-15T09:00:00Z"}
                """))).isFalse();
    }

    @Test
    void missingOrBrokenTimesCountAsOld() {
        assertThat(InviteController.isNewAccount(user("{\"created_at\": \"2026-12-15T09:00:00Z\"}"))).isFalse();
        assertThat(InviteController.isNewAccount(user("{\"created_at\": null, \"invited_at\": null}"))).isFalse();
        assertThat(InviteController.isNewAccount(user("{\"created_at\": \"soon\", \"invited_at\": \"now\"}"))).isFalse();
    }
}
