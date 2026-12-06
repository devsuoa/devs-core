package com.devsuoa.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** POST /api/admin/marketing-requests, with no Apps Script URL set (as in local dev). */
class MarketingApiTest extends IntegrationTest {

    static final String PATH = "/api/admin/marketing-requests";

    @Autowired MockMvc mvc;

    ResultActions submit(UUID user, String json) throws Exception {
        var req = post(PATH).contentType(MediaType.APPLICATION_JSON).content(json);
        if (user != null) req.header("Authorization", bearer(user));
        return mvc.perform(req);
    }

    static String event(String name, String date) {
        return """
                {"post_type":"event","event_name":"%s","event_date":"%s","event_time":"6pm",
                 "event_location":"OGGB","marketing_description":"Posters please"}""".formatted(name, date);
    }

    @Test
    void needsAnAdmin() throws Exception {
        submit(null, event("Hackathon", "2027-03-01")).andExpect(status().isUnauthorized());
        submit(PLAIN_USER, event("Hackathon", "2027-03-01")).andExpect(status().isForbidden());
    }

    @Test
    void checksTheRequest() throws Exception {
        submit(ADMIN, "{\"post_type\":\"newsletter\",\"event_date\":\"2027-03-01\"}")
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("invalid_input"));
        submit(ADMIN, "{\"post_type\":\"sponsorship\",\"sponsorship_post_date\":\"2027-03-01\",\"sponsor_name\":\"" + "x".repeat(201) + "\"}")
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("invalid_input"));
        submit(ADMIN, "{\"post_type\":\"event\",\"event_location\":\"" + "x".repeat(301) + "\",\"event_date\":\"2027-03-01\"}")
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("invalid_input"));
        submit(ADMIN, event("Hackathon", "01/03/2027"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("invalid_date"));
        submit(ADMIN, "{\"post_type\":\"event\",\"event_name\":\"No date\"}")
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("date_required"));
    }

    @Test
    void sponsorshipNeedsAPostDate() throws Exception {
        submit(ADMIN, "{\"post_type\":\"sponsorship\",\"sponsor_name\":\"No deadline\"}")
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("date_required"));
    }

    @Test
    void savesAnEventRequestWithATaskAtTheBottomOfTodo() throws Exception {
        String first = submit(ADMIN, event("Bottom check one", "2027-04-01"))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String body = submit(ADMIN, event("Bottom check two", "2027-04-02"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.sheet_updated").value(false))
                .andReturn().getResponse().getContentAsString();
        String id = field(body, "id");
        String taskId = field(body, "task_id");

        assertThat(sql("select created_by::text from public.marketing_requests where id = '" + id + "'", String.class))
                .isEqualTo(ADMIN.toString());
        assertThat(sql("select event_location from public.marketing_requests where id = '" + id + "'", String.class))
                .isEqualTo("OGGB");
        assertThat(sql("select sponsor_name is null from public.marketing_requests where id = '" + id + "'", Boolean.class))
                .isTrue();

        String task = "from public.tasks where id = '" + taskId + "'";
        assertThat(sql("select team::text " + task, String.class)).isEqualTo("marketing");
        assertThat(sql("select status " + task, String.class)).isEqualTo("todo");
        assertThat(sql("select due_date::text " + task, String.class)).isEqualTo("2027-04-02");
        assertThat(sql("select name " + task, String.class)).isEqualTo("Marketing: Bottom check two");
        assertThat(sql("select label " + task, String.class)).isEqualTo("event");
        assertThat(sql("select description " + task, String.class)).startsWith("Requested by ").endsWith("Posters please");
        assertThat(sql("select \"order\" " + task, Integer.class)).isEqualTo(
                sql("select max(\"order\") from public.tasks where team = 'marketing' and status = 'todo' and not archived", Integer.class));
        assertThat(sql("select \"order\" " + task, Integer.class))
                .isGreaterThan(sql("select \"order\" from public.tasks where id = '" + field(first, "task_id") + "'", Integer.class));

        // Both writes are in the audit log, under the person who made them.
        assertThat(sql("select count(*) from public.admin_audit_log where target_table = 'marketing_requests' and target_id = '"
                + id + "' and auth_id = '" + ADMIN + "'", Long.class)).isEqualTo(1L);
        assertThat(sql("select count(*) from public.admin_audit_log where target_table = 'tasks' and target_id = '"
                + taskId + "'", Long.class)).isEqualTo(1L);
    }

    @Test
    void sponsorshipTaskIsDueOnThePostDateAndDropsEventFields() throws Exception {
        String body = submit(ADMIN, """
                {"post_type":"sponsorship","sponsor_name":"Acme",
                 "sponsorship_post_date":"2027-05-10","sponsorship_links":"https://acme.test",
                 "event_name":"Should be dropped"}""")
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String id = field(body, "id");

        assertThat(sql("select event_name is null from public.marketing_requests where id = '" + id + "'", Boolean.class)).isTrue();
        assertThat(sql("select sponsorship_post_date::text from public.marketing_requests where id = '" + id + "'", String.class))
                .isEqualTo("2027-05-10");
        String task = "from public.tasks where id = '" + field(body, "task_id") + "'";
        assertThat(sql("select due_date::text " + task, String.class)).isEqualTo("2027-05-10");
        assertThat(sql("select name " + task, String.class)).isEqualTo("Sponsor post: Acme");
        assertThat(sql("select label " + task, String.class)).isEqualTo("sponsorship");
    }

    static String field(String json, String name) {
        return json.replaceAll(".*\"" + name + "\":\"([^\"]+)\".*", "$1");
    }
}
