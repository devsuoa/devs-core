package com.devsuoa.api.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.devsuoa.api.IntegrationTest;
import java.io.IOException;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.json.JsonMapper;

class BodySizeLimitTest extends IntegrationTest {

    @Autowired MockMvc mvc;

    private static String bodyOf(int bytes) {
        return "{\"first_name\":\"" + "a".repeat(bytes) + "\"}";
    }

    @Test
    void publicEndpointsRefuseBodiesOverOneMegabyte() throws Exception {
        mvc.perform(post("/api/members").contentType(MediaType.APPLICATION_JSON).content(bodyOf(1_200_000)))
                .andExpect(status().isContentTooLarge())
                .andExpect(jsonPath("$.code").value("too_large"));

        // Just under the cap still reaches the usual validation.
        mvc.perform(post("/api/members").contentType(MediaType.APPLICATION_JSON).content(bodyOf(900_000)))
                .andExpect(status().isBadRequest());
    }

    /** A signup that doesn't say how long its body is. */
    private static MockHttpServletRequest chunked(String body) {
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/members") {
            @Override
            public long getContentLengthLong() {
                return -1;
            }
        };
        request.setContentType(MediaType.APPLICATION_JSON_VALUE);
        request.setContent(body.getBytes());
        return request;
    }

    @Test
    void aBodyWithNoLengthGetsTheSameAnswerWhenTooLarge() throws Exception {
        mvc.perform(context -> chunked(bodyOf(1_200_000)))
                .andExpect(status().isContentTooLarge())
                .andExpect(jsonPath("$.code").value("too_large"));
        mvc.perform(context -> chunked(bodyOf(900_000))).andExpect(status().isBadRequest());
    }

    @Test
    void aBodyWithNoLengthIsCutOffAsItIsRead() throws Exception {
        MockHttpServletRequest request = chunked(bodyOf(1_200_000));

        AtomicReference<Exception> failure = new AtomicReference<>();
        new BodySizeLimitFilter(JsonMapper.builder().build()).doFilter(request, new MockHttpServletResponse(), (req, res) -> {
            try {
                req.getInputStream().readAllBytes();
            } catch (IOException e) {
                failure.set(e);
            }
        });

        assertThat(failure.get()).isInstanceOf(IOException.class);
        assertThatThrownBy(() -> { throw failure.get(); }).hasMessageContaining("over");
    }
}
