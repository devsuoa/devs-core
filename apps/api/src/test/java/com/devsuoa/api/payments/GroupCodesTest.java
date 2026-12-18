package com.devsuoa.api.payments;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import static com.devsuoa.api.rsvp.GroupCodeGuard.MAX_WRONG_CODES;

import com.devsuoa.api.IntegrationTest;
import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.TimeUnit;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

/**
 * Group codes: the admin panel, what a code lets a group past, the wrong-code lockout, and the
 * database refusing RSVPs that skip the rules. Every test makes its own events and members.
 */
class GroupCodesTest extends IntegrationTest {

    @Autowired MockMvc mvc;
    @MockitoBean StripeClient stripe;

    // ---- helpers ----

    private static int n() {
        return ThreadLocalRandom.current().nextInt(100_000, 999_999);
    }

    private static String member() {
        int n = n();
        return sql("""
                insert into public.members (email, first_name, last_name, gender, student_id, university_year, university)
                values ('gc%d@example.test', 'Group', 'Code', 'female', %d, 2, 'UOA') returning email
                """.formatted(n, 600_000_000 + n), String.class);
    }

    private static String stranger() {
        return "stranger" + n() + "@example.test";
    }

    private static UUID event(boolean paid, boolean groups, Integer groupMax, Integer capacity) {
        return sql("""
                insert into public.events (title, description, event_date, is_active, max_attendees, group_rsvp_enabled,
                                           group_rsvp_max_emails, rsvp_questions, payment_enabled, charge_amount)
                values ('Code Test', 'x', current_date + 10, true, %s, %s, %s, '[]', %s, %s) returning id
                """.formatted(capacity, groups, groupMax, paid, paid ? "10.00" : "null"), UUID.class);
    }

    private ResultActions createCode(UUID event, int limit, OffsetDateTime expires) throws Exception {
        return mvc.perform(post("/api/admin/events/" + event + "/group-codes")
                .header("Authorization", bearer(ADMIN))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"use_limit\": " + limit + ", \"expires_at\": \"" + expires + "\"}"));
    }

    /** Creates a code and returns {id, code}. */
    private String[] code(UUID event, int limit) throws Exception {
        String body = createCode(event, limit, OffsetDateTime.now().plusDays(1))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return new String[] {JsonPath.read(body, "$.id"), JsonPath.read(body, "$.code")};
    }

    /** Wrong codes are counted per network, so each request comes from its own unless a test says otherwise. */
    private static String anyIp() {
        ThreadLocalRandom r = ThreadLocalRandom.current();
        return "10." + r.nextInt(256) + "." + r.nextInt(256) + "." + r.nextInt(1, 255);
    }

    private static RequestPostProcessor from(String ip) {
        return request -> {
            request.setRemoteAddr(ip);
            return request;
        };
    }

    private ResultActions rsvp(UUID event, String leader, String code, String... group) throws Exception {
        return rsvpFrom(anyIp(), event, leader, code, group);
    }

    private ResultActions rsvpFrom(String ip, UUID event, String leader, String code, String... group) throws Exception {
        return mvc.perform(post("/api/events/" + event + "/rsvps")
                .with(from(ip))
                .contentType(MediaType.APPLICATION_JSON)
                .content(body(leader, code, group)));
    }

    private static String body(String leader, String code, String... group) {
        StringBuilder emails = new StringBuilder();
        for (String g : group) emails.append(emails.isEmpty() ? "" : ",").append('"').append(g).append('"');
        return "{\"leader_email\": \"" + leader + "\", \"group_emails\": [" + emails + "]"
                + (code == null ? "" : ", \"group_code\": \"" + code + "\"") + "}";
    }

    private ResultActions panel(UUID event) throws Exception {
        return mvc.perform(get("/api/admin/events/" + event + "/group-codes").header("Authorization", bearer(ADMIN)));
    }

    private static int uses(String codeId) {
        return sql("select use_count from public.event_group_codes where id = '" + codeId + "'", Integer.class);
    }

    // ---- admin panel ----

    @Test
    void adminsCreateRandomCodesUpToTenActive() throws Exception {
        UUID event = event(false, true, 4, null);
        String first = null;
        for (int i = 0; i < 10; i++) {
            String body = createCode(event, 5, OffsetDateTime.now().plusDays(1))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.code").value(Matchers.matchesPattern("[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}")))
                    .andExpect(jsonPath("$.use_count").value(0))
                    .andExpect(jsonPath("$.use_limit").value(5))
                    .andExpect(jsonPath("$.active").value(true))
                    .andExpect(jsonPath("$.author").isNotEmpty())
                    .andReturn().getResponse().getContentAsString();
            if (first == null) first = JsonPath.read(body, "$.id");
        }

        createCode(event, 5, OffsetDateTime.now().plusDays(1))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("too_many_codes"));

        // Expiring one frees a slot; the expired one stays listed, inactive.
        mvc.perform(post("/api/admin/group-codes/" + first + "/expire").header("Authorization", bearer(ADMIN)))
                .andExpect(status().isNoContent());
        createCode(event, 5, OffsetDateTime.now().plusDays(1)).andExpect(status().isCreated());
        panel(event)
                .andExpect(jsonPath("$.codes.length()").value(11))
                .andExpect(jsonPath("$.codes[?(@.active == false)].id").value(Matchers.contains(first)));
    }

    @Test
    void anEventCanHave99CodesEverExpiredOnesIncluded() throws Exception {
        UUID event = event(false, true, 4, null);
        // 98 old, expired codes (digits mapped onto the code alphabet keep them valid and unique).
        assertThat(sql("with made as (insert into public.event_group_codes (event_id, code, use_limit, author_name, expires_at)"
                + " select '" + event + "', translate(lpad(i::text, 6, '0'), '0123456789', 'ABCDEFGHJK'), 5, 'Old',"
                + " now() - interval '1 day' from generate_series(1, 98) i returning 1) select count(*) from made",
                Long.class)).isEqualTo(98L);

        code(event, 5); // the 99th
        createCode(event, 5, OffsetDateTime.now().plusDays(1))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("code_limit_reached"));
        panel(event).andExpect(jsonPath("$.codes.length()").value(99));
    }

    @Test
    void codesMustExpireWithinAYear() throws Exception {
        UUID event = event(false, true, 4, null);
        createCode(event, 5, OffsetDateTime.now().minusMinutes(1))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("expiry_in_past"));
        createCode(event, 5, OffsetDateTime.now().plusDays(366))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("expiry_too_far"));
        createCode(event, 0, OffsetDateTime.now().plusDays(1)).andExpect(status().isBadRequest());
        createCode(event, 501, OffsetDateTime.now().plusDays(1)).andExpect(status().isBadRequest());
    }

    // ---- without a code ----

    @Test
    void everyoneInTheGroupMustBeRegistered() throws Exception {
        UUID event = event(false, true, 5, null);
        String leader = member();
        String friend = member();
        String a = stranger();
        String b = stranger();

        rsvp(event, leader, null, friend, a, b)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("not_members"))
                .andExpect(jsonPath("$.emails").value(Matchers.contains(a, b)));

        // The leader is checked first, with the existing sign-up flow.
        rsvp(event, stranger(), null, a)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("not_a_member"));

        rsvp(event, leader, null, friend).andExpect(status().isCreated());
    }

    @Test
    void duplicateAttendeesAreRefusedAndListed() throws Exception {
        UUID event = event(false, true, 6, null);
        String leader = member();
        String friend = member();

        rsvp(event, leader, null, friend, friend.toUpperCase(), leader.toUpperCase())
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("duplicate_emails"))
                .andExpect(jsonPath("$.emails").value(Matchers.contains(friend, leader)));
    }

    // ---- with a code ----

    @Test
    void aCodeLetsAnUnregisteredGroupPastTheSizeLimitAndCapacity() throws Exception {
        UUID event = event(false, true, 2, 1);
        String[] code = code(event, 1);
        String leader = stranger();

        // Typed in lowercase with spaces: still accepted.
        rsvp(event, leader, "  " + code[1].toLowerCase() + " ", stranger(), stranger(), stranger())
                .andExpect(status().isCreated());

        assertThat(uses(code[0])).isEqualTo(1);
        assertThat(sql("select group_code_id::text from public.events_rsvp where event_id = '" + event + "'", String.class))
                .isEqualTo(code[0]);

        // Its one use is gone.
        rsvp(event, stranger(), code[1])
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("invalid_group_code"));
    }

    @Test
    void aCodeStillNeedsGroupRsvpTurnedOn() throws Exception {
        UUID event = event(false, false, null, null);
        String[] code = code(event, 5);
        rsvp(event, stranger(), code[1], stranger())
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("group_rsvp_disabled"));
        assertThat(uses(code[0])).isZero();
    }

    @Test
    void aCodeOnlyWorksForItsOwnEventAndUntilExpired() throws Exception {
        UUID event = event(false, true, 4, null);
        UUID other = event(false, true, 4, null);
        String[] code = code(event, 5);

        rsvp(other, stranger(), code[1])
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("invalid_group_code"));

        mvc.perform(post("/api/admin/group-codes/" + code[0] + "/expire").header("Authorization", bearer(ADMIN)))
                .andExpect(status().isNoContent());
        rsvp(event, stranger(), code[1])
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("invalid_group_code"));
    }

    @Test
    void cancellingAnRsvpGivesItsCodeUseBack() throws Exception {
        UUID event = event(false, true, 4, null);
        String[] code = code(event, 1);
        String leader = stranger();
        rsvp(event, leader, code[1]).andExpect(status().isCreated());
        assertThat(uses(code[0])).isEqualTo(1);

        UUID id = sql("select id from public.events_rsvp where event_id = '" + event + "'", UUID.class);
        mvc.perform(post("/api/admin/rsvps/" + id + "/cancel").header("Authorization", bearer(ADMIN)))
                .andExpect(status().isNoContent());
        assertThat(uses(code[0])).isZero();

        rsvp(event, leader, code[1]).andExpect(status().isCreated());
        assertThat(uses(code[0])).isEqualTo(1);
    }

    // ---- lockout ----

    @Test
    void aCodeOnAnEventThatCantTakeTheRsvpIsntCountedAsAWrongGuess() throws Exception {
        UUID paid = event(true, true, 4, null);
        UUID past = event(false, true, 4, null);
        sql("update public.events set event_date = current_date - 2 where id = '" + past + "' returning 1", Integer.class);
        String ip = anyIp();

        rsvpFrom(ip, paid, stranger(), "ZZZZZZ")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("payment_required"));
        rsvpFrom(ip, past, stranger(), "ZZZZZZ")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("event_over"));
        assertThat(sql("select count(*) from public.group_code_blocks where network = '" + ip + "'", Long.class)).isZero();
    }

    @Test
    void threeWrongCodesBlockTheNetworkFor12HoursAndEachSaysTheTriesLeft() throws Exception {
        UUID event = event(false, true, 4, null);
        String[] code = code(event, 5);
        String wrong = code[1].equals("AAAAAA") ? "BBBBBB" : "AAAAAA";
        String ip = anyIp();
        sql("delete from public.group_code_blocks returning 1", Integer.class); // panels show every event's blocks

        rsvpFrom(ip, event, stranger(), wrong)
                .andExpect(jsonPath("$.code").value("invalid_group_code"))
                .andExpect(jsonPath("$.detail").value("Wrong group code - 2 tries remaining"));
        rsvpFrom(ip, event, stranger(), wrong)
                .andExpect(jsonPath("$.code").value("invalid_group_code"))
                .andExpect(jsonPath("$.detail").value("Wrong group code - 1 try remaining"));
        // A right code doesn't count against the limit.
        rsvpFrom(ip, event, stranger(), code[1]).andExpect(status().isCreated());
        panel(event).andExpect(jsonPath("$.lockout.blocked").value(0));

        rsvpFrom(ip, event, stranger(), wrong)
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.code").value("code_locked"))
                .andExpect(jsonPath("$.detail").value("Group RSVP's restricted - 12h remaining"));
        assertThat(sql("select blocked_until > now() + interval '11 hours 59 minutes' from public.group_code_blocks where network = '"
                + ip + "'", Boolean.class)).isTrue();

        // Blocked now: even the right code is refused, on every event, with the whole hours left.
        sql("update public.group_code_blocks set blocked_until = now() + interval '90 minutes' where network = '"
                + ip + "' returning 1", Integer.class);
        rsvpFrom(ip, event, stranger(), code[1]).andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.detail").value("Group RSVP's restricted - 2h remaining"));
        UUID other = event(false, true, 4, null);
        String otherCode = code(other, 5)[1];
        rsvpFrom(ip, other, stranger(), otherCode).andExpect(status().isTooManyRequests());
        // Other networks aren't affected.
        rsvp(event, stranger(), code[1]).andExpect(status().isCreated());

        panel(event).andExpect(jsonPath("$.lockout.blocked").value(1))
                .andExpect(jsonPath("$.lockout.blocked_until").isNotEmpty());
        // The block covers every event, so every event's panel shows it and can clear it.
        panel(other).andExpect(jsonPath("$.lockout.blocked").value(1));

        mvc.perform(delete("/api/admin/events/" + other + "/group-code-lockout").header("Authorization", bearer(ADMIN)))
                .andExpect(status().isNoContent());
        panel(event).andExpect(jsonPath("$.lockout.blocked").value(0));
        rsvpFrom(ip, event, stranger(), code[1]).andExpect(status().isCreated());
        assertThat(sql("select count(*) from public.admin_audit_log where target_table = 'group_code_blocks' and action = 'DELETE'"
                + " and target_old ->> 'network' = '" + ip + "'", Long.class)).isEqualTo(1L);
    }

    @Test
    void blocksAndCountsRunOutAfter12Hours() throws Exception {
        UUID event = event(false, true, 4, null);
        String[] code = code(event, 5);
        String ip = anyIp();
        for (int i = 0; i < MAX_WRONG_CODES; i++) rsvpFrom(ip, event, stranger(), "ZZZZZZ");
        rsvpFrom(ip, event, stranger(), code[1]).andExpect(status().isTooManyRequests());

        sql("update public.group_code_blocks set window_start = now() - interval '24 hours 1 minute',"
                + " blocked_until = now() - interval '1 minute' where network = '" + ip + "' returning 1", Integer.class);

        rsvpFrom(ip, event, stranger(), code[1]).andExpect(status().isCreated());
        // The old count went with it: a wrong code is the first again.
        rsvpFrom(ip, event, stranger(), "ZZZZZZ")
                .andExpect(jsonPath("$.detail").value("Wrong group code - 2 tries remaining"));
    }

    @Test
    void anIpv6ConnectionCountsAsOneNetwork() throws Exception {
        UUID event = event(false, true, 4, null);
        String block = "2001:db8:" + Integer.toHexString(ThreadLocalRandom.current().nextInt(0x10000)) + ":7:";
        rsvpFrom(block + ":1", event, stranger(), "ZZZZZZ").andExpect(status().isBadRequest());
        rsvpFrom(block + "a:b:c:d", event, stranger(), "ZZZZZZ").andExpect(status().isBadRequest());
        rsvpFrom(block + "ffff:0:0:2", event, stranger(), "ZZZZZZ").andExpect(status().isTooManyRequests());
    }

    @Test
    void parallelGuessesCantSlipPastTheLimit() throws Exception {
        UUID event = event(false, true, 4, null);
        String ip = anyIp();
        List<Integer> statuses = parallel(30, () -> rsvpFrom(ip, event, stranger(), "ZZZZZZ").andReturn().getResponse().getStatus());
        // Only the first two are looked up and refused; the third blocks, and so is everything after.
        assertThat(statuses.stream().filter(s -> s == 400).count()).isEqualTo(MAX_WRONG_CODES - 1);
        assertThat(statuses.stream().filter(s -> s == 429).count()).isEqualTo(30 - (MAX_WRONG_CODES - 1));
    }

    @Test
    void parallelCorrectCodesAreNeverBlocked() throws Exception {
        UUID event = event(false, true, 4, null);
        String[] code = code(event, 20);
        String ip = anyIp();
        List<Integer> statuses = parallel(10, () -> rsvpFrom(ip, event, stranger(), code[1]).andReturn().getResponse().getStatus());
        assertThat(statuses).containsOnly(201);
    }

    @Test
    void parallelRsvpsCantUseACodeMoreThanItsLimit() throws Exception {
        UUID event = event(false, true, 4, null);
        String[] code = code(event, 2);
        List<Integer> statuses = parallel(8, () -> rsvp(event, stranger(), code[1]).andReturn().getResponse().getStatus());
        assertThat(statuses.stream().filter(s -> s == 201).count()).isEqualTo(2);
        assertThat(uses(code[0])).isEqualTo(2);
        assertThat(sql("select count(*) from public.events_rsvp where event_id = '" + event + "'", Long.class)).isEqualTo(2);
    }

    private static List<Integer> parallel(int times, Callable<Integer> call) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(times);
        try {
            CountDownLatch start = new CountDownLatch(1);
            List<Future<Integer>> results = new ArrayList<>();
            for (int i = 0; i < times; i++) {
                results.add(pool.submit(() -> {
                    start.await();
                    return call.call();
                }));
            }
            start.countDown();
            List<Integer> statuses = new ArrayList<>();
            for (Future<Integer> f : results) statuses.add(f.get(60, TimeUnit.SECONDS));
            return statuses;
        } finally {
            pool.shutdownNow();
        }
    }

    // ---- card payments ----

    @Test
    void aCardPaymentUsesTheCodeWhenStripeConfirmsIt() throws Exception {
        UUID event = event(true, true, 2, null);
        String[] code = code(event, 1);
        when(stripe.createCheckoutSession(any())).thenReturn(new StripeClient.Session("cs_" + UUID.randomUUID(), "https://stripe.test/pay"));

        mvc.perform(post("/api/events/" + event + "/rsvps/checkout").with(from(anyIp()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body(stranger(), code[1], stranger(), stranger())))
                .andExpect(status().isOk());
        assertThat(uses(code[0])).isZero();

        UUID pending = sql("select id from public.event_rsvp_pending_payments where event_id = '" + event + "'", UUID.class);
        StripeWebhooks.paid(mvc, pending)
                .andExpect(status().isOk());

        assertThat(sql("select status from public.event_rsvp_pending_payments where id = '" + pending + "'", String.class))
                .isEqualTo("completed");
        assertThat(uses(code[0])).isEqualTo(1);
    }

    @Test
    void anOpenCardCheckoutHoldsACodeUseSoNobodyPaysForAUseThatIsGone() throws Exception {
        UUID event = event(true, true, 2, null);
        String[] code = code(event, 1);
        when(stripe.createCheckoutSession(any()))
                .thenAnswer(call -> new StripeClient.Session("cs_" + UUID.randomUUID(), "https://stripe.test/pay"));

        mvc.perform(post("/api/events/" + event + "/rsvps/checkout").with(from(anyIp()))
                        .contentType(MediaType.APPLICATION_JSON).content(body(stranger(), code[1])))
                .andExpect(status().isOk());
        UUID first = sql("select id from public.event_rsvp_pending_payments where event_id = '" + event + "'", UUID.class);

        // The only use is being paid for: a second person can't start paying for it.
        mvc.perform(post("/api/events/" + event + "/rsvps/checkout").with(from(anyIp()))
                        .contentType(MediaType.APPLICATION_JSON).content(body(stranger(), code[1])))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("code_in_use"));

        // Once that checkout is older than Stripe keeps it open, the hold is gone.
        sql("update public.event_rsvp_pending_payments set created_at = now() - interval '32 minutes' where id = '" + first
                + "' returning id", UUID.class);
        mvc.perform(post("/api/events/" + event + "/rsvps/checkout").with(from(anyIp()))
                        .contentType(MediaType.APPLICATION_JSON).content(body(stranger(), code[1])))
                .andExpect(status().isOk());

        // The newest checkout's payment still goes through: its own hold doesn't count against it.
        UUID second = sql("select id from public.event_rsvp_pending_payments where event_id = '" + event
                + "' and id <> '" + first + "'", UUID.class);
        StripeWebhooks.paid(mvc, second)
                .andExpect(status().isOk());
        assertThat(sql("select status from public.event_rsvp_pending_payments where id = '" + second + "'", String.class))
                .isEqualTo("completed");
        assertThat(uses(code[0])).isEqualTo(1);
    }

    // ---- the database's own rules ----

    @Test
    void theDatabaseRefusesRsvpsThatSkipTheRules() throws Exception {
        UUID event = event(false, true, 4, null);
        UUID other = event(false, true, 4, null);
        String[] otherCode = code(other, 5);
        String[] expired = code(event, 5);
        sql("update public.event_group_codes set expires_at = now() where id = '" + expired[0] + "' returning id", UUID.class);

        // Not a member, no code.
        assertThatThrownBy(() -> sql("insert into public.events_rsvp (event_id, email) values ('" + event + "', '"
                + stranger() + "') returning id", UUID.class)).hasMessageContaining("not a member");
        // Another event's code (the trigger refuses it; the (code, event) foreign key would too).
        assertThatThrownBy(() -> sql("insert into public.events_rsvp (event_id, email, group_code_id) values ('" + event
                + "', '" + stranger() + "', '" + otherCode[0] + "') returning id", UUID.class))
                .hasMessageContaining("Group code is not valid");
        // An expired code.
        assertThatThrownBy(() -> sql("insert into public.events_rsvp (event_id, email, group_code_id) values ('" + event
                + "', '" + stranger() + "', '" + expired[0] + "') returning id", UUID.class))
                .hasMessageContaining("Group code is not valid");
        assertThat(uses(otherCode[0])).isZero();

        String leader = member();
        String friend = member();
        // Someone in the group isn't a member.
        assertThatThrownBy(() -> insertRsvp(event, leader, leader, stranger()))
                .hasMessageContaining("Someone in the RSVP group is not a member");
        // The same person twice (in any case), which would count as two seats.
        assertThatThrownBy(() -> insertRsvp(event, leader, leader, friend, friend.toUpperCase()))
                .hasMessageContaining("names someone twice");
        // A group that leaves out its leader.
        assertThatThrownBy(() -> insertRsvp(event, leader, friend))
                .hasMessageContaining("must include its leader");
        // Someone already on another RSVP for the event, as leader or in a group.
        insertRsvp(event, leader, leader, friend);
        String third = member();
        assertThatThrownBy(() -> insertRsvp(event, third, third, friend.toUpperCase()))
                .hasMessageContaining("already on another RSVP");
        assertThatThrownBy(() -> insertRsvp(event, third, third, leader))
                .hasMessageContaining("already on another RSVP");
    }

    @Test
    void membersOnAnRsvpCantBeDeletedAndTheirEmailChangesFollowThrough() {
        UUID event = event(false, true, 4, null);
        String leader = member();
        String friend = member();
        UUID rsvp = insertRsvp(event, leader, leader, friend);

        for (String onRsvp : List.of(leader, friend)) {
            assertThatThrownBy(() -> sql("delete from public.members where email = '" + onRsvp + "' returning email", String.class))
                    .hasMessageContaining("is on an RSVP");
        }

        String renamedLeader = "renamed" + n() + "@example.test";
        String renamedFriend = "renamed" + n() + "@example.test";
        sql("update public.members set email = '" + renamedLeader + "' where email = '" + leader + "' returning email", String.class);
        sql("update public.members set email = '" + renamedFriend + "' where email = '" + friend + "' returning email", String.class);
        assertThat(sql("select email from public.events_rsvp where id = '" + rsvp + "'", String.class)).isEqualTo(renamedLeader);
        assertThat(sql("select group_emails::text from public.events_rsvp where id = '" + rsvp + "'", String.class))
                .isEqualTo("[\"" + renamedLeader + "\", \"" + renamedFriend + "\"]");

        // A member on no RSVP can still be deleted.
        String unused = member();
        assertThat(sql("delete from public.members where email = '" + unused + "' returning email", String.class)).isEqualTo(unused);
    }

    private static UUID insertRsvp(UUID event, String leader, String... group) {
        StringBuilder emails = new StringBuilder();
        for (String g : group) emails.append(emails.isEmpty() ? "" : ",").append('"').append(g).append('"');
        return sql("insert into public.events_rsvp (event_id, email, group_emails) values ('" + event + "', '" + leader
                + "', '[" + emails + "]') returning id", UUID.class);
    }

    @Test
    void deletingAnEventRemovesItsCodesAndTheRsvpsThatUsedThem() throws Exception {
        UUID event = event(true, true, 2, null);
        String[] code = code(event, 5);
        // A free RSVP that used a code. No payment: an event with payments can't be deleted at all.
        sql("insert into public.events_rsvp (event_id, email, group_code_id) values ('" + event + "', '" + stranger()
                + "', '" + code[0] + "') returning id", UUID.class);
        rsvp(event, stranger(), "ZZZZZZ").andExpect(status().isBadRequest()); // makes a block row for the event

        mvc.perform(delete("/api/admin/events/" + event).header("Authorization", bearer(ADMIN)))
                .andExpect(status().isNoContent());

        for (String table : List.of("events_rsvp", "event_group_codes", "group_code_blocks")) {
            assertThat(sql("select count(*) from public." + table + " where event_id = '" + event + "'", Long.class))
                    .as(table).isZero();
        }
    }
}
