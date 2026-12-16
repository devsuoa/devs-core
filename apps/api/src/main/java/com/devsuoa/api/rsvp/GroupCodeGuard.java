package com.devsuoa.api.rsvp;

import com.devsuoa.api.common.ApiException;
import java.net.Inet6Address;
import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.Arrays;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Checks a group code typed into the public RSVP form, and stops guessing: {@value #MAX_WRONG_CODES}
 * wrong codes from one network within 12 hours block it from group codes for 12 hours. Each wrong
 * code says how many tries are left. An admin can clear a block from the event's panel.
 *
 * <p>A network is one IPv4 address or one IPv6 /64. This relies on the request's address being the
 * visitor's: behind a proxy, set the forwarded-header settings for it (see application.yml), or
 * every visitor shares the proxy's address and one person's typos block everyone.
 */
@Component
public class GroupCodeGuard {

    public static final int MAX_WRONG_CODES = 3;
    private static final int BLOCK_HOURS = 12; // matches the intervals in the SQL below

    /** Wrong codes counted so far, or the whole hours left on a block (0 when not blocked). */
    private record Attempt(int failures, int blockedHours) {}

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
     * <p>Call it before the RSVP's own transaction: the count has to be saved even when the RSVP
     * fails.
     */
    public UUID verify(UUID eventId, String typed, String remoteAddr) {
        if (TransactionSynchronizationManager.isActualTransactionActive()) {
            throw new IllegalStateException("GroupCodeGuard.verify must run before the RSVP transaction");
        }
        String network = network(remoteAddr);

        Attempt attempt = tx.execute(s -> {
            boolean published = jdbc.sql("select exists(select 1 from public.events where id = :id and coalesce(is_active, false))")
                    .param("id", eventId).query(Boolean.class).single();
            if (!published) return null;

            // Rows whose window and block are both over are no use; don't keep IP addresses longer than needed.
            jdbc.sql("""
                    delete from public.group_code_blocks where id in (
                        select id from public.group_code_blocks
                        where window_start <= now() - interval '12 hours' and (blocked_until is null or blocked_until <= now())
                        for update skip locked)
                    """).update();
            jdbc.sql("insert into public.group_code_blocks (network) values (:network) on conflict (network) do nothing")
                    .param("network", network).update();
            int blockedHours = jdbc.sql("""
                    select case when blocked_until > now()
                                then ceil(extract(epoch from blocked_until - now()) / 3600)::int else 0 end
                    from public.group_code_blocks where network = :network for update
                    """).param("network", network).query(Integer.class).single();
            if (blockedHours > 0) return new Attempt(MAX_WRONG_CODES, blockedHours);
            int failures = jdbc.sql("""
                    update public.group_code_blocks
                    set failures = failures + 1, event_id = :eventId,
                        blocked_until = case when failures + 1 >= :max then now() + interval '12 hours' end
                    where network = :network
                    returning failures
                    """)
                    .param("eventId", eventId).param("max", MAX_WRONG_CODES).param("network", network)
                    .query(Integer.class).single();
            return new Attempt(failures, 0);
        });
        if (attempt == null) throw ApiException.notFound("Event");
        if (attempt.blockedHours() > 0) throw blocked(attempt.blockedHours());

        String code = typed.trim().toUpperCase(Locale.ROOT);
        Optional<UUID> id = jdbc.sql("""
                select id from public.event_group_codes
                where event_id = :eventId and code = :code and expires_at > now() and use_count < use_limit
                """)
                .param("eventId", eventId).param("code", code)
                .query(UUID.class).optional();
        // Same answer for wrong, expired and used-up codes: nothing to learn from the difference.
        if (id.isEmpty()) {
            int left = MAX_WRONG_CODES - attempt.failures();
            if (left <= 0) throw blocked(BLOCK_HOURS);
            throw ApiException.badRequest("invalid_group_code",
                    "Wrong group code - " + left + (left == 1 ? " try remaining" : " tries remaining"));
        }

        tx.executeWithoutResult(s -> jdbc.sql("""
                update public.group_code_blocks
                set failures = greatest(failures - 1, 0),
                    blocked_until = case when failures - 1 >= :max then blocked_until end
                where network = :network
                """)
                .param("max", MAX_WRONG_CODES).param("network", network).update());
        return id.get();
    }

    /** One IPv4 address, or the /64 an IPv6 address is in. */
    static String network(String remoteAddr) {
        try {
            InetAddress address = InetAddress.ofLiteral(remoteAddr);
            if (!(address instanceof Inet6Address)) return address.getHostAddress();
            byte[] bytes = address.getAddress();
            Arrays.fill(bytes, 8, 16, (byte) 0);
            return InetAddress.getByAddress(bytes).getHostAddress() + "/64";
        } catch (IllegalArgumentException | UnknownHostException e) {
            return remoteAddr; // never happens for a servlet's remote address, which is always a literal
        }
    }

    private static ApiException blocked(int hours) {
        return new ApiException(HttpStatus.TOO_MANY_REQUESTS, "code_locked",
                "Group RSVP's restricted - " + hours + "h remaining");
    }
}
