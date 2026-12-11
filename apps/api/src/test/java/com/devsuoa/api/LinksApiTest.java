package com.devsuoa.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

class LinksApiTest extends IntegrationTest {

    @Autowired MockMvc mvc;

    private String create(String json) throws Exception {
        String body = mvc.perform(post("/api/admin/links").header("Authorization", bearer(ADMIN))
                        .contentType(MediaType.APPLICATION_JSON).content(json))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return body.replaceAll("^\\{\"id\":\"([^\"]+)\".*", "$1");
    }

    @Test
    void linksOutsideTheirDatesShowOnlyToAdmins() throws Exception {
        // The admin page's date picker sends a plain date.
        create("{\"title\":\"Next year\",\"url\":\"https://example.test/later\",\"is_active\":true,\"active_from\":\"2999-01-01\"}");
        mvc.perform(post("/api/admin/links").header("Authorization", bearer(ADMIN)).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Bad\",\"url\":\"https://example.test\",\"is_active\":true,\"active_to\":\"soon\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("invalid_date"));

        mvc.perform(get("/api/links"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].title", not(hasItem("Next year"))));
        mvc.perform(get("/api/admin/links").header("Authorization", bearer(ADMIN)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].title", hasItem("Next year")));
    }

    @Test
    void reorderSavesThePositionsAndRefusesRepeats() throws Exception {
        String a = create("{\"title\":\"A\",\"url\":\"https://example.test/a\",\"is_active\":true}");
        String b = create("{\"title\":\"B\",\"url\":\"https://example.test/b\",\"is_active\":true}");

        mvc.perform(put("/api/admin/links/order").header("Authorization", bearer(ADMIN))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"ids\":[\"" + b + "\",\"" + a + "\"]}"))
                .andExpect(status().isNoContent());
        assertThat(sql("select display_order from public.links where id = '" + b + "'", Integer.class)).isZero();
        assertThat(sql("select display_order from public.links where id = '" + a + "'", Integer.class)).isEqualTo(1);

        mvc.perform(put("/api/admin/links/order").header("Authorization", bearer(ADMIN))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"ids\":[\"" + a + "\",\"" + a + "\"]}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("duplicate_ids"));
    }
}
