package com.devsuoa.api.rsvp;

import com.devsuoa.api.common.ApiException;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Checks a group code typed into the public RSVP form, and stops guessing: after
 * {@value #MAX_WRONG_CODES} wrong codes for an event within an hour, code entry for that event is
 * locked until the hour is up or an admin unlocks it. The count is per event, not per IP, so
 * VPNs and rotating IPs don't help a guesser.
 */
@Component
public class GroupCodeGuard {

    public static final int MAX_WRONG_CODES = 10;

    private final JdbcClient jdbc;
    private final TransactionTemplate tx;

    public GroupCodeGuard(JdbcClient jdbc, TransactionTemplate tx) {
        this.jdbc = jdbc;
        this.tx = tx;
    }

    /**
     * The id of a valid code for this published event, or an {@link ApiException}. Every attempt
     * is counted before the code is looked up, and a correct one is taken off again, so parallel
     * guesses can't slip past the limit.
     *
     * <p>Call it before the RSVP's own transaction: the counter has to be saved even when the
     * RSVP fails, and the RSVP transaction locks the event row the counter refers to.
     */
    public UUID verify(UUID eventId, String typed) {
        if (TransactionSynchronizationManager.isActualTransactionActive()) {
            throw new IllegalStateException("GroupCodeGuard.verify must run before the RSVP transaction");
        }

        Integer failures = tx.execute(s -> {
            boolean published = jdbc.sql("select exists(select 1 from public.events where id = :id and coalesce(is_active, false))")
                    .param("id", eventId).query(Boolean.class).single();
            if (!published) return null;
            return jdbc.sql("""
                    insert into public.event_group_code_lockouts as l (event_id, window_start, failures)
                    values (:eventId, now(), 1)
                    on conflict (event_id) do update set
                        window_start = case when l.window_start <= now() - interval '1 hour' then now() else l.window_start end,
                        failures = case when l.window_start <= now() - interval '1 hour' then 1 else l.failures + 1 end
                    returning failures
                    """)
                    .param("eventId", eventId).query(Integer.class).single();
        });
        if (failures == null) throw ApiException.notFound("Event");
        if (failures > MAX_WRONG_CODES) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "code_locked",
                    "Too many wrong group codes for this event. Try again later, or ask the DEVS team.");
        }

        String code = typed.trim().toUpperCase(Locale.ROOT);
        Optional<UUID> id = jdbc.sql("""
                select id from public.event_group_codes
                where event_id = :eventId and code = :code and expires_at > now() and use_count < use_limit
                """)
                .param("eventId", eventId).param("code", code)
                .query(UUID.class).optional();
        // Same answer for wrong, expired and used-up codes: nothing to learn from the difference.
        if (id.isEmpty()) throw invalid();

        tx.executeWithoutResult(s -> jdbc.sql(
                "update public.event_group_code_lockouts set failures = greatest(failures - 1, 0) where event_id = :eventId")
                .param("eventId", eventId).update());
        return id.get();
    }

    public static ApiException invalid() {
        return ApiException.badRequest("invalid_group_code", "That group code isn't valid for this event.");
    }
}
