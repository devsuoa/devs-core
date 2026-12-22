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
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * The public sponsor and contact forms. They only ever email the team's own address, so the form
 * can't be used to send email to anyone else. Rate-limited per IP by RateLimitFilter.
 */
@RestController
public class ContactController {

    public record ContactForm(
            @NotNull @Pattern(regexp = "sponsor|contact") String kind,
            @NotBlank @Size(max = 200) String name,
            @NotBlank @Email @Size(max = 254) String email,
            @NotBlank @Size(max = 5000) String message) {}

    private final EmailClient email;
    private final String contactTo;

    public ContactController(EmailClient email, DevsProperties props) {
        this.email = email;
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
        email.send(sponsor ? "sponsor-form" : "contact-form", contactTo, subject, text);
    }
}
