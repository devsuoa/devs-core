package com.devsuoa.api.rsvp;

import com.devsuoa.api.auth.ActorContext;
import com.devsuoa.api.auth.Auth;
import com.devsuoa.api.auth.CurrentUser;
import com.devsuoa.api.common.ApiException;
import com.devsuoa.api.events.EventRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.security.SecureRandom;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** The Group Codes panel on Manage Events: list, create and expire an event's codes, and unlock code entry. */
@RestController
public class GroupCodesController {

    /** Most codes an event can have usable at once. Expired and used-up codes don't count. */
    static final int MAX_ACTIVE_CODES = 10;
    /** Codes an event can ever have, expired ones included (the API can't delete codes). */
    static final int MAX_CODES_EVER = 99;
    static final Duration MAX_LIFETIME = Duration.ofDays(365);
    /** No 0/O, 1/I/L, so codes are easy to read out. Must match the check on event_group_codes.code. */
    static final String ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    private static final SecureRandom RANDOM = new SecureRandom();

    public record GroupCode(UUID id, String code, int useCount, int useLimit, String author, OffsetDateTime createdAt,
            OffsetDateTime expiresAt, boolean active) {}

    /** Networks blocked after wrong codes on this event, and when the last block ends. */
    public record Lockout(int blocked, OffsetDateTime blockedUntil) {}

    public record Panel(List<GroupCode> codes, Lockout lockout) {}

    public record NewCode(@NotNull @Min(1) @Max(500) Integer useLimit, @NotNull OffsetDateTime expiresAt) {}

    private static final String COLUMNS = """
            id, code, use_count, use_limit, author_name, created_at, expires_at,
            (expires_at > now() and use_count < use_limit) as active
            """;

    private final JdbcClient jdbc;
    private final ActorContext actor;
    private final EventRepository events;

    public GroupCodesController(JdbcClient jdbc, ActorContext actor, EventRepository events) {
        this.jdbc = jdbc;
        this.actor = actor;
        this.events = events;
    }

    /** Every code for the event, newest first, and whether code entry is locked. */
    @GetMapping("/api/admin/events/{eventId}/group-codes")
    Panel list(@PathVariable UUID eventId) {
        events.find(eventId).orElseThrow(() -> ApiException.notFound("Event"));
        List<GroupCode> codes = jdbc.sql("select " + COLUMNS + " from public.event_group_codes where event_id = :eventId order by created_at desc")
                .param("eventId", eventId)
                .query(GroupCodesController::map)
                .list();
        Lockout lockout = jdbc.sql("""
                select count(*) as blocked, max(blocked_until) as until
                from public.group_code_blocks
                where event_id = :eventId and blocked_until > now()
                """)
                .param("eventId", eventId)
                .query((rs, n) -> new Lockout(rs.getInt("blocked"), rs.getObject("until", OffsetDateTime.class)))
                .single();
        return new Panel(codes, lockout);
    }

    @PostMapping("/api/admin/events/{eventId}/group-codes")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    GroupCode create(@PathVariable UUID eventId, @Valid @RequestBody NewCode body) {
        actor.bind();
        CurrentUser me = Auth.require();
        OffsetDateTime now = OffsetDateTime.now();
        if (!body.expiresAt().isAfter(now)) {
            throw ApiException.badRequest("expiry_in_past", "Pick an expiry time in the future.");
        }
        if (body.expiresAt().isAfter(now.plus(MAX_LIFETIME))) {
            throw ApiException.badRequest("expiry_too_far", "Codes can last at most a year.");
        }

        // Locks the event, so two admins creating codes at once can't go past the limit.
        events.findForUpdate(eventId).orElseThrow(() -> ApiException.notFound("Event"));
        int total = jdbc.sql("select count(*) from public.event_group_codes where event_id = :eventId")
                .param("eventId", eventId).query(Integer.class).single();
        if (total >= MAX_CODES_EVER) {
            throw ApiException.conflict("code_limit_reached",
                    "An event can have at most " + MAX_CODES_EVER + " group codes in total, expired ones included.");
        }
        int active = jdbc.sql("""
                select count(*) from public.event_group_codes
                where event_id = :eventId and expires_at > now() and use_count < use_limit
                """)
                .param("eventId", eventId).query(Integer.class).single();
        if (active >= MAX_ACTIVE_CODES) {
            throw ApiException.conflict("too_many_codes",
                    "An event can have at most " + MAX_ACTIVE_CODES + " active codes. Expire one first.");
        }

        // A clash with an older code on this event is very unlikely; try another if it happens.
        for (int attempt = 0; attempt < 10; attempt++) {
            Optional<GroupCode> created = jdbc.sql("""
                    insert into public.event_group_codes (event_id, code, use_limit, created_by, author_name, expires_at)
                    values (:eventId, :code, :useLimit, :author, :authorName, :expiresAt)
                    on conflict (event_id, code) do nothing
                    returning
                    """ + COLUMNS)
                    .param("eventId", eventId)
                    .param("code", newCode())
                    .param("useLimit", body.useLimit())
                    .param("author", me.id())
                    .param("authorName", me.displayName())
                    .param("expiresAt", body.expiresAt())
                    .query(GroupCodesController::map)
                    .optional();
            if (created.isPresent()) return created.get();
        }
        throw new IllegalStateException("Could not generate a unique group code");
    }

    /** Stops a code working now, e.g. if it was shared too widely. */
    @PostMapping("/api/admin/group-codes/{id}/expire")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    void expire(@PathVariable UUID id) {
        actor.bind();
        int n = jdbc.sql("update public.event_group_codes set expires_at = least(expires_at, now()) where id = :id")
                .param("id", id).update();
        if (n == 0) throw ApiException.notFound("Group code");
    }

    /** Clears blocks and wrong-code counts from this event, e.g. a campus network blocked by someone's typos. */
    @DeleteMapping("/api/admin/events/{eventId}/group-code-lockout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    void unlock(@PathVariable UUID eventId) {
        actor.bind();
        events.find(eventId).orElseThrow(() -> ApiException.notFound("Event"));
        jdbc.sql("delete from public.group_code_blocks where event_id = :eventId").param("eventId", eventId).update();
    }

    static String newCode() {
        StringBuilder code = new StringBuilder(6);
        for (int i = 0; i < 6; i++) code.append(ALPHABET.charAt(RANDOM.nextInt(ALPHABET.length())));
        return code.toString();
    }

    private static GroupCode map(ResultSet rs, int n) throws SQLException {
        return new GroupCode(
                rs.getObject("id", UUID.class),
                rs.getString("code"),
                rs.getInt("use_count"),
                rs.getInt("use_limit"),
                rs.getString("author_name"),
                rs.getObject("created_at", OffsetDateTime.class),
                rs.getObject("expires_at", OffsetDateTime.class),
                rs.getBoolean("active"));
    }
}
