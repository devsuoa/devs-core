package com.devsuoa.api;

import static org.hamcrest.Matchers.hasItem;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.MockMvc;

class AdminMembersApiTest extends IntegrationTest {

    @Autowired MockMvc mvc;

    @Test
    void adminsSeeMembersWithTheirDegrees() throws Exception {
        mvc.perform(get("/api/admin/members").header("Authorization", bearer(ADMIN)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].email", hasItem("kiri@example.test")))
                .andExpect(jsonPath("$[?(@.email == 'kiri@example.test')].degrees[0]").value("Bachelor of Science"))
                .andExpect(jsonPath("$[?(@.email == 'kiri@example.test')].university_year").value(2));
    }

    @Test
    void nonAdminsCannotListMembers() throws Exception {
        mvc.perform(get("/api/admin/members")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/admin/members").header("Authorization", bearer(PLAIN_USER))).andExpect(status().isForbidden());
    }
}
