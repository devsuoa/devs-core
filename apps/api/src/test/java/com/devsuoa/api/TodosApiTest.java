package com.devsuoa.api;

import static org.hamcrest.Matchers.hasSize;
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

class TodosApiTest extends IntegrationTest {

    @Autowired MockMvc mvc;

    ResultActions send(MockHttpServletRequestBuilder req, String body) throws Exception {
        req.header("Authorization", bearer(ADMIN));
        if (body != null) req.contentType(MediaType.APPLICATION_JSON).content(body);
        return mvc.perform(req);
    }

    @Test
    void defaultItemsAreAddedOnceAndCommentsUseTheLoggedInName() throws Exception {
        String todos = "/api/admin/events/" + PAID_EVENT + "/todos";
        send(get(todos), null).andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(4)));
        String items = send(get(todos), null).andExpect(jsonPath("$", hasSize(4)))
                .andExpect(jsonPath("$[0].label").value("Room booking form submitted"))
                .andReturn().getResponse().getContentAsString();
        String itemId = items.replaceAll("^\\[\\{\"id\":\"([^\"]+)\".*", "$1");

        send(post("/api/admin/todos/" + itemId + "/comments"), "{\"message\":\"Booked\",\"author_name\":\"Someone Else\"}")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.author_name").value("techexec"));
        send(get("/api/admin/todos/" + itemId + "/comments"), null).andExpect(jsonPath("$", hasSize(1)));

        send(patch("/api/admin/todos/" + itemId), "{\"completed\":true}").andExpect(status().isNoContent());
        send(get(todos), null).andExpect(jsonPath("$[0].completed").value(true))
                .andExpect(jsonPath("$[0].label").value("Room booking form submitted"));
    }

    @Test
    void notesAndDocLinksSave() throws Exception {
        String ev = "/api/admin/events/" + TINY_EVENT;
        send(put(ev + "/note"), "{\"content\":\"First\"}").andExpect(status().isOk());
        send(put(ev + "/note"), "{\"content\":\"Second\"}").andExpect(status().isOk());
        send(get(ev + "/note"), null).andExpect(jsonPath("$.content").value("Second"));

        String link = send(post(ev + "/doc-links"), "{\"title\":\"Budget\",\"url\":\"https://docs.example.test/b\"}")
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String linkId = link.replaceAll("^\\{\"id\":\"([^\"]+)\".*", "$1");
        send(get(ev + "/doc-links"), null).andExpect(jsonPath("$", hasSize(1)));
        send(delete("/api/admin/doc-links/" + linkId), null).andExpect(status().isNoContent());
        send(delete("/api/admin/doc-links/" + linkId), null).andExpect(status().isNotFound());
    }

    @Test
    void inputIsChecked() throws Exception {
        String item = send(post("/api/admin/events/" + FREE_EVENT + "/todos"), "{\"label\":\"Book DJ\"}")
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String itemId = item.replaceAll("^\\{\"id\":\"([^\"]+)\".*", "$1");

        send(patch("/api/admin/todos/" + itemId), "{\"label\":\"  \"}")
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("label_required"));
        send(post("/api/admin/events/" + FREE_EVENT + "/doc-links"), "{\"title\":\"x\",\"url\":\"javascript:alert(1)\"}")
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("invalid_url"));
        send(post("/api/admin/events/" + FREE_EVENT + "/todos"), "{\"label\":\"\"}")
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("invalid_input"));
    }

    @Test
    void unknownEventsAndItemsAre404() throws Exception {
        String ev = "/api/admin/events/" + UUID.randomUUID();
        send(get(ev + "/todos"), null).andExpect(status().isNotFound());
        send(get(ev + "/note"), null).andExpect(status().isNotFound());
        send(get(ev + "/doc-links"), null).andExpect(status().isNotFound());
        send(get("/api/admin/todos/" + UUID.randomUUID() + "/comments"), null).andExpect(status().isNotFound());
    }
}
