package com.devsuoa.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

class WrappedTest extends IntegrationTest {

    @Autowired MockMvc mvc;

    private ResultActions lookup(String email) throws Exception {
        return mvc.perform(post("/api/wrapped").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\"}"));
    }

    @Test
    void membersGetTheirWrappedWithoutLoggingIn() throws Exception {
        lookup(" KIRI@example.test ")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.period.label").value("2026"))
                .andExpect(jsonPath("$.global.execCount").value(35))
                .andExpect(jsonPath("$.member.firstName").value("Kiri"))
                .andExpect(jsonPath("$.member.leaderboard").isArray());
    }

    @ParameterizedTest
    @ValueSource(strings = {"nobody@example.test", "not-an-email", ""})
    void unknownAndMalformedEmailsGetTheSameAnswer(String email) throws Exception {
        lookup(email).andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("member_not_found"));
    }

    /** The numbers themselves, checked with pgTAP. Each script rolls its own data back. */
    @ParameterizedTest
    @CsvSource({"society.sql, 57", "personal.sql, 53"})
    void statsAreRight(String script, int checks) throws Exception {
        List<String> passed = new ArrayList<>();
        List<String> failed = new ArrayList<>();
        try (Connection c = DriverManager.getConnection(jdbcUrl(), "postgres", "postgres");
                Statement s = c.createStatement()) {
            boolean rows = s.execute(Files.readString(Path.of("src/test/resources/wrapped", script)));
            while (rows || s.getUpdateCount() != -1) {
                if (rows) {
                    ResultSet rs = s.getResultSet();
                    while (rs.next()) {
                        String line = String.valueOf(rs.getString(1));
                        if (line.startsWith("ok ")) passed.add(line);
                        else if (line.startsWith("not ok ")) failed.add(line);
                    }
                }
                rows = s.getMoreResults();
            }
        }
        assertThat(failed).isEmpty();
        assertThat(passed).hasSize(checks);
    }
}
