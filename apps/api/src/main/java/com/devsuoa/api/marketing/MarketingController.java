package com.devsuoa.api.marketing;

import com.devsuoa.api.auth.ActorContext;
import com.devsuoa.api.auth.Auth;
import com.devsuoa.api.auth.CurrentUser;
import com.devsuoa.api.common.ApiException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Marketing requests from execs (/admin/marketing-request). Each request is saved with a task on the
 * marketing team's board.
 */
@RestController
public class MarketingController {

    public record MarketingRequest(
            @NotNull @Pattern(regexp = "event|sponsorship", message = "must be event or sponsorship") String postType,

            @Size(max = 200) String eventName,
            @Size(max = 40) String eventDate,
            @Size(max = 100) String eventTime,
            @Size(max = 300) String eventLocation,
            @Size(max = 10_000) String eventDescription,

            @Size(max = 200) String sponsorName,
            @Size(max = 40) String sponsorshipPostDate,
            @Size(max = 200) String sponsorshipEventName,
            @Size(max = 5000) String sponsorshipLinks,
            @Size(max = 10_000) String sponsorshipDescription,

            @Size(max = 10_000) String marketingDescription,
            @Size(max = 10_000) String preWrittenCaptions) {

        boolean isEvent() {
            return "event".equals(postType);
        }
    }

    public record Result(UUID id, String taskId) {}

    private final JdbcClient jdbc;
    private final ActorContext actor;
    private final TransactionTemplate tx;

    public MarketingController(JdbcClient jdbc, ActorContext actor, TransactionTemplate tx) {
        this.jdbc = jdbc;
        this.actor = actor;
        this.tx = tx;
    }

    @PostMapping("/api/admin/marketing-requests")
    @ResponseStatus(HttpStatus.CREATED)
    Result submit(@Valid @RequestBody MarketingRequest r) {
        CurrentUser me = Auth.require();
        boolean event = r.isEvent();
        LocalDate eventDate = date(r.eventDate());
        LocalDate postDate = date(r.sponsorshipPostDate());
        // The task is due on the event date, or the date the sponsor post must go out by.
        LocalDate due = event ? eventDate : postDate;
        if (due == null) {
            throw ApiException.badRequest("date_required",
                    event ? "Enter the event's date." : "Enter the date it needs to be posted by.");
        }

        String taskId = "mkt-" + UUID.randomUUID().toString().replace("-", "").substring(0, 12);
        String title = event ? nonBlank(r.eventName(), "Event") : nonBlank(r.sponsorName(), "Sponsor");

        // The request and its task save together.
        UUID id = tx.execute(status -> {
            actor.bind();
            UUID requestId = jdbc.sql("""
                    insert into public.marketing_requests (post_type, event_name, event_date, event_time, event_location,
                        event_description, sponsor_name, sponsorship_post_date, sponsorship_event_name, sponsorship_links,
                        sponsorship_description, marketing_description, pre_written_captions, created_by)
                    values (:postType, :eventName, :eventDate, :eventTime, :eventLocation, :eventDescription,
                        :sponsorName, :postDate, :sponsorshipEventName, :sponsorshipLinks, :sponsorshipDescription,
                        :marketingDescription, :captions, :createdBy)
                    returning id
                    """)
                    .param("postType", r.postType())
                    .param("eventName", event ? blankToNull(r.eventName()) : null)
                    .param("eventDate", event ? eventDate : null)
                    .param("eventTime", event ? blankToNull(r.eventTime()) : null)
                    .param("eventLocation", event ? blankToNull(r.eventLocation()) : null)
                    .param("eventDescription", event ? blankToNull(r.eventDescription()) : null)
                    .param("sponsorName", event ? null : blankToNull(r.sponsorName()))
                    .param("postDate", event ? null : postDate)
                    .param("sponsorshipEventName", event ? null : blankToNull(r.sponsorshipEventName()))
                    .param("sponsorshipLinks", event ? null : blankToNull(r.sponsorshipLinks()))
                    .param("sponsorshipDescription", event ? null : blankToNull(r.sponsorshipDescription()))
                    .param("marketingDescription", blankToNull(r.marketingDescription()))
                    .param("captions", blankToNull(r.preWrittenCaptions()))
                    .param("createdBy", me.id())
                    .query(UUID.class)
                    .single();

            jdbc.sql("""
                    insert into public.tasks (id, name, label, assignee, status, description, team, "order", archived, due_date)
                    values (:id, :name, :label, null, 'todo', :description, 'marketing',
                        -- The bottom of the column, capped at the task board's highest allowed order.
                        (select least(coalesce(max("order") + 1, 0), :maxOrder) from public.tasks
                         where team = 'marketing' and status = 'todo' and not archived),
                        false, :due)
                    """)
                    .param("id", taskId)
                    .param("name", taskName(event ? "Marketing: " : "Sponsor post: ", title))
                    .param("label", event ? "event" : "sponsorship")
                    .param("description", "Requested by " + me.displayName() + "."
                            + (blankToNull(r.marketingDescription()) == null ? "" : "\n\n" + r.marketingDescription().trim()))
                    .param("due", due)
                    .param("maxOrder", MAX_TASK_ORDER)
                    .update();
            return requestId;
        });

        return new Result(id, taskId);
    }

    private static LocalDate date(String s) {
        if (s == null || s.isBlank()) return null;
        try {
            return LocalDate.parse(s.trim());
        } catch (DateTimeParseException e) {
            throw ApiException.badRequest("invalid_date", "Dates must look like 2026-10-26.");
        }
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s;
    }

    /** The task board allows names of at most 200 characters. */
    public static final int MAX_TASK_NAME = 200;

    /** The task board allows orders from 0 to 100,000. */
    public static final int MAX_TASK_ORDER = 100_000;

    /**
     * Prefix + title, cut to {@link #MAX_TASK_NAME} with "…" when too long, so the task can still be
     * edited on the task board. The request itself keeps the full name.
     */
    public static String taskName(String prefix, String title) {
        String name = prefix + title;
        if (name.length() <= MAX_TASK_NAME) return name;
        int end = MAX_TASK_NAME - prefix.length() - 1; // leave room for "…"
        // Don't cut an emoji (or other surrogate pair) in half.
        if (Character.isHighSurrogate(title.charAt(end - 1))) end--;
        return prefix + title.substring(0, end).stripTrailing() + "…";
    }

    private static String nonBlank(String s, String fallback) {
        return s == null || s.isBlank() ? fallback : s.trim();
    }
}
