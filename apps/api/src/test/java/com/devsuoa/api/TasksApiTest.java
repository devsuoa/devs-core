package com.devsuoa.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItem;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** ADMIN is on the tech team. PRESIDENT sees every team but isn't a superuser. */
class TasksApiTest extends IntegrationTest {

    static final UUID PRESIDENT = UUID.fromString("00000000-0000-4000-8000-000000000004");

    @Autowired MockMvc mvc;

    ResultActions send(MockHttpServletRequestBuilder req, UUID as, String body) throws Exception {
        req.header("Authorization", bearer(as));
        if (body != null) req.contentType(MediaType.APPLICATION_JSON).content(body);
        return mvc.perform(req);
    }

    static String task(String id, String team, String status, int order) {
        return """
                {"id":"%s","name":"Plan %s","label":"x","status":"%s","team":"%s","order":%d}
                """.formatted(id, id, status, team, order);
    }

    @Test
    void execsSeeTheirOwnTeamAndThePresidentSeesAll() throws Exception {
        send(post("/api/admin/tasks"), ADMIN, task("see-tech", "tech", "todo", 0)).andExpect(status().isCreated());
        send(post("/api/admin/tasks"), PRESIDENT, task("see-social", "social", "todo", 0)).andExpect(status().isCreated());

        send(get("/api/admin/tasks"), ADMIN, null)
                .andExpect(jsonPath("$[*].id", hasItem("see-tech")))
                .andExpect(jsonPath("$[?(@.id == 'see-social')]").isEmpty());
        send(get("/api/admin/tasks"), PRESIDENT, null).andExpect(jsonPath("$[*].id", hasItem("see-social")));
    }

    @Test
    void execsCannotTouchAnotherTeamsTasks() throws Exception {
        send(post("/api/admin/tasks"), ADMIN, task("not-mine", "social", "todo", 0)).andExpect(status().isForbidden());
        send(post("/api/admin/tasks"), PRESIDENT, task("social-1", "social", "todo", 0)).andExpect(status().isCreated());

        send(put("/api/admin/tasks/social-1"), ADMIN, task("social-1", "social", "doing", 0)).andExpect(status().isForbidden());
        send(post("/api/admin/tasks/social-1/archive"), ADMIN, null).andExpect(status().isNotFound());
        send(post("/api/admin/tasks/social-1/comments"), ADMIN, "{\"message\":\"hi\"}").andExpect(status().isNotFound());

        // Moving it onto your own team doesn't work either: you can't see it.
        send(put("/api/admin/tasks/social-1"), ADMIN, task("social-1", "tech", "doing", 0)).andExpect(status().isNotFound());
        assertThat(sql("select team::text || status from public.tasks where id = 'social-1'", String.class)).isEqualTo("socialtodo");

        send(put("/api/admin/tasks/social-1"), PRESIDENT, task("social-1", "social", "done", 0)).andExpect(status().isOk());
    }

    @Test
    void dragAndDropSavesAllOrNothing() throws Exception {
        send(post("/api/admin/tasks"), ADMIN, task("lane-a", "tech", "todo", 0)).andExpect(status().isCreated());
        send(post("/api/admin/tasks"), ADMIN, task("lane-b", "tech", "todo", 1)).andExpect(status().isCreated());
        send(post("/api/admin/tasks"), PRESIDENT, task("lane-social", "social", "todo", 0)).andExpect(status().isCreated());

        send(put("/api/admin/tasks/lanes"), ADMIN, """
                {"updates":[{"id":"lane-a","status":"doing","order":0},{"id":"lane-social","status":"doing","order":1}]}
                """).andExpect(status().isNotFound());
        assertThat(sql("select status from public.tasks where id = 'lane-a'", String.class)).isEqualTo("todo");

        send(put("/api/admin/tasks/lanes"), ADMIN, """
                {"updates":[{"id":"lane-b","status":"todo","order":0},{"id":"lane-a","status":"todo","order":1}]}
                """).andExpect(status().isNoContent());
        assertThat(sql("select \"order\" from public.tasks where id = 'lane-a'", Integer.class)).isEqualTo(1);
    }

    @Test
    void taskInputIsChecked() throws Exception {
        send(post("/api/admin/tasks"), ADMIN, task("bad id!", "tech", "todo", 0)).andExpect(status().isBadRequest());
        send(post("/api/admin/tasks"), ADMIN, task("bad-status", "tech", "blocked", 0)).andExpect(status().isBadRequest());
        send(put("/api/admin/tasks/one"), ADMIN, task("two", "tech", "todo", 0))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("id_mismatch"));
    }

    @Test
    void onlyTheAuthorEditsACommentAndASuperuserMayDeleteIt() throws Exception {
        send(post("/api/admin/tasks"), ADMIN, task("chat", "tech", "todo", 0)).andExpect(status().isCreated());
        String body = send(post("/api/admin/tasks/chat/comments"), ADMIN, "{\"message\":\"Booked\",\"author_name\":\"Someone\"}")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.author_name").value("techexec"))
                .andReturn().getResponse().getContentAsString();
        String id = body.replaceAll("^\\{\"id\":\"([^\"]+)\".*", "$1");

        send(patch("/api/admin/task-comments/" + id), PRESIDENT, "{\"message\":\"Changed\"}").andExpect(status().isForbidden());
        send(delete("/api/admin/task-comments/" + id), PRESIDENT, null).andExpect(status().isForbidden());
        send(patch("/api/admin/task-comments/" + id), ADMIN, "{\"message\":\"Changed\"}").andExpect(status().isOk());
        send(delete("/api/admin/task-comments/" + id), SUPERUSER, null).andExpect(status().isNoContent());
    }

    @Test
    void adminsListForAssigning() throws Exception {
        send(get("/api/admin/admins"), ADMIN, null).andExpect(status().isOk()).andExpect(jsonPath("$[*].username", hasItem("pres")));
    }
}
