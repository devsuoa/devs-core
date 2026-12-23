package com.devsuoa.api.email;

import com.devsuoa.api.common.ApiException;
import com.devsuoa.api.common.Text;
import com.devsuoa.api.config.DevsProperties;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * The public sponsor and contact forms. They only ever email the team's own address, so the form
 * can't be used to send email to anyone else. Rate-limited per IP by RateLimitFilter, and capped per
 * day for everyone together, so a bot can't use up PostHog's daily limit (100 on a new account).
 */
@RestController
public class ContactController {

    public record ContactForm(
            @NotNull @Pattern(regexp = "sponsor|contact") String kind,
            @NotBlank @Size(max = 200) String name,
            @NotBlank @Email @Size(max = 254) String email,
            @NotBlank @Size(max = 5000) String message) {}

    static final int MAX_PER_DAY = 50;

    private final EmailClient email;
    private final JdbcClient jdbc;
    private final String contactTo;

    public ContactController(EmailClient email, JdbcClient jdbc, DevsProperties props) {
        this.email = email;
        this.jdbc = jdbc;
        this.contactTo = props.email().contactTo();
    }

    @PostMapping("/api/contact")
    @ResponseStatus(HttpStatus.ACCEPTED)
    void send(@Valid @RequestBody ContactForm f) {
        String name = Text.oneLine(f.name());
        String message = Text.multiLine(f.message());
        if (name.isEmpty() || message.isEmpty()) throw ApiException.badRequest("invalid_form", "Please fill in every field.");
        boolean sponsor = f.kind().equals("sponsor");
        String subject = (sponsor ? "Sponsorship inquiry from " : "Contact form message from ") + name;
        String text = """
                %s: %s
                Email: %s

                %s
                """.formatted(sponsor ? "Company" : "Name", name, f.email().strip(), message);
        LocalDate day = countOne().orElseThrow(() -> new ApiException(HttpStatus.TOO_MANY_REQUESTS, "contact_limit",
                "We've had too many messages today. Please email contact@devsuoa.com instead."));
        try {
            email.send(sponsor ? "sponsor-form" : "contact-form", contactTo, subject, text);
        } catch (RuntimeException e) {
            // Nothing was sent, so an outage doesn't use up the day's messages.
            jdbc.sql("update public.contact_form_days set sent = sent - 1 where day = :day").param("day", day).update();
            throw e;
        }
    }

    /** Counts one message towards today (UTC) and returns the day, or empty if today's are used up. */
    private Optional<LocalDate> countOne() {
        return jdbc.sql("""
                insert into public.contact_form_days as d (day) values ((now() at time zone 'utc')::date)
                on conflict (day) do update set sent = d.sent + 1 where d.sent < :max
                returning day
                """)
                .param("max", MAX_PER_DAY)
                .query(LocalDate.class)
                .optional();
    }
}
