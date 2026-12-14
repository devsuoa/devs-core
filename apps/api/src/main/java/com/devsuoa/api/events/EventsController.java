package com.devsuoa.api.events;

import com.devsuoa.api.common.Json;
import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.databind.JsonNode;

@RestController
public class EventsController {
    private final JdbcClient jdbc;
    private final Json json;

    public EventsController(JdbcClient jdbc, Json json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    /**
     * What visitors may see about an event. Internal columns (google_sheet_url,
     * bank account
     * details) are left out on purpose: this endpoint needs no login.
     */
    public record PublicEvent(
            UUID id,
            String title,
            String description,
            String imageUrl,
            String tag,
            LocalDate eventDate,
            String eventTime,
            String location,
            String registerUrl,
            Integer maxAttendees,
            boolean groupRsvpEnabled,
            Integer groupRsvpMaxEmails,
            boolean paymentEnabled,
            BigDecimal chargeAmount,
            boolean bankTransferEnabled,
            JsonNode rsvpQuestions,
            boolean isActive) {
    }

    /** The record's fields as database columns, in the same order. */
    private static final String COLUMNS = """
            id, title, description, image_url, tag, event_date, event_time, location, register_url,
            max_attendees, group_rsvp_enabled, group_rsvp_max_emails, payment_enabled, charge_amount,
            bank_transfer_enabled, rsvp_questions::text as rsvp_questions, coalesce(is_active, false) as is_active
            """;

    @GetMapping("/api/events")
    List<PublicEvent> all() {
        return jdbc.sql("select " + COLUMNS + " from public.events where is_active order by event_date asc")
                .query(this::map)
                .list();
    }

    private PublicEvent map(ResultSet rs, int row) throws SQLException {
        return new PublicEvent(
                rs.getObject("id", UUID.class),
                rs.getString("title"),
                rs.getString("description"),
                rs.getString("image_url"),
                rs.getString("tag"),
                rs.getObject("event_date", LocalDate.class),
                rs.getString("event_time"),
                rs.getString("location"),
                rs.getString("register_url"),
                rs.getObject("max_attendees", Integer.class),
                rs.getBoolean("group_rsvp_enabled"),
                rs.getObject("group_rsvp_max_emails", Integer.class),
                rs.getBoolean("payment_enabled"),
                rs.getBigDecimal("charge_amount"),
                rs.getBoolean("bank_transfer_enabled"),
                json.parse(rs.getString("rsvp_questions")),
                rs.getBoolean("is_active"));
    }
}
