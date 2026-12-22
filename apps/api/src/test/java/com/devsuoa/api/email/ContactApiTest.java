package com.devsuoa.api.email;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.devsuoa.api.IntegrationTest;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

class ContactApiTest extends IntegrationTest {

    @Autowired MockMvc mvc;
    @MockitoBean EmailClient email;

    ResultActions send(String json) throws Exception {
        return mvc.perform(post("/api/contact").contentType(MediaType.APPLICATION_JSON).content(json));
    }

    @Test
    void sponsorFormEmailsOnlyTheTeamAsPlainText() throws Exception {
        send("""
                {"kind":"sponsor","name":"Acme\\u202e\\nLtd","email":"jo@acme.test","message":"<b>Hi</b>\\r\\nWe'd like to help.","to":"victim@example.test"}
                """).andExpect(status().isAccepted());

        ArgumentCaptor<String> to = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<String> subject = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<String> text = ArgumentCaptor.forClass(String.class);
        verify(email).send(org.mockito.ArgumentMatchers.eq("sponsor-form"), to.capture(), subject.capture(), text.capture());
        assertThat(to.getValue()).isEqualTo("contact@devsuoa.com"); // a "to" in the request is ignored
        assertThat(subject.getValue()).isEqualTo("Sponsorship inquiry from Acme Ltd"); // no line break in the subject
        assertThat(text.getValue()).contains("Company: Acme Ltd", "Email: jo@acme.test", "<b>Hi</b>\nWe'd like to help.");
    }

    @Test
    void badFormsAreRefusedWithoutSending() throws Exception {
        send("""
                {"kind":"spam","name":"A","email":"a@b.test","message":"hi"}""").andExpect(status().isBadRequest());
        send("""
                {"kind":"contact","name":"A","email":"not-an-email","message":"hi"}""").andExpect(status().isBadRequest());
        send("""
                {"kind":"contact","name":"\\u200b","email":"a@b.test","message":"hi"}""").andExpect(status().isBadRequest());
        send("""
                {"kind":"contact","name":"A","email":"a@b.test","message":"%s"}""".formatted("x".repeat(5001)))
                .andExpect(status().isBadRequest());
        verify(email, never()).send(anyString(), anyString(), anyString(), any());
    }
}
