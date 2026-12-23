package com.devsuoa.api.email;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.devsuoa.api.IntegrationTest;
import com.devsuoa.api.common.ApiException;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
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

    @Test
    void messagesAreCappedPerDayAndFailedSendsDontCount() throws Exception {
        String form = """
                {"kind":"contact","name":"A","email":"a@b.test","message":"hi"}""";
        sql("""
                insert into public.contact_form_days (day, sent) values ((now() at time zone 'utc')::date, %1$d)
                on conflict (day) do update set sent = %1$d returning 1
                """.formatted(ContactController.MAX_PER_DAY - 1), Integer.class);
        try {
            doThrow(new ApiException(HttpStatus.BAD_GATEWAY, "email_failed", "No.")).doNothing()
                    .when(email).send(anyString(), anyString(), anyString(), anyString());
            send(form).andExpect(status().isBadGateway());
            send(form).andExpect(status().isAccepted()); // the last one: the failed send gave its place back
            send(form).andExpect(status().isTooManyRequests()).andExpect(jsonPath("$.code").value("contact_limit"));
            verify(email, times(2)).send(anyString(), anyString(), anyString(), anyString());
        } finally {
            sql("delete from public.contact_form_days returning 1", Integer.class);
        }
    }
}
