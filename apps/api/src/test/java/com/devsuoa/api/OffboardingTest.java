package com.devsuoa.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import org.junit.jupiter.api.Test;

/** Removing an exec's login keeps what they wrote, attributed by name. */
class OffboardingTest extends IntegrationTest {

    @Test
    void aLoginCanBeDeletedAfterCommentingAndItsRecordsStay() {
        UUID user = UUID.randomUUID();
        String task = "TASK-" + user.toString().substring(0, 8).toUpperCase();
        sql("insert into auth.users (id, email, aud, role) values ('" + user + "', 'leaving-" + user
                + "@example.test', 'authenticated', 'authenticated') returning 1", Integer.class);
        sql("insert into public.tasks (id, name, label, status, team) values ('" + task
                + "', 'Offboarding', 'test', 'todo', 'tech') returning 1", Integer.class);
        sql("insert into public.task_comments (task_id, author_id, author_name, message) values ('" + task + "', '"
                + user + "', 'Leaving Exec', 'task note') returning 1", Integer.class);
        UUID item = sql("insert into public.event_todo_items (event_id, label) values ('" + FREE_EVENT
                + "', 'Offboarding') returning id", UUID.class);
        sql("insert into public.event_todo_comments (todo_item_id, author_id, author_name, message) values ('" + item
                + "', '" + user + "', 'Leaving Exec', 'todo note') returning 1", Integer.class);
        UUID request = sql("insert into public.marketing_requests (post_type, created_by) values ('event', '" + user
                + "') returning id", UUID.class);

        sql("delete from auth.users where id = '" + user + "' returning 1", Integer.class);

        assertThat(sql("select count(*) from public.task_comments where task_id = '" + task
                + "' and author_id is null and author_name = 'Leaving Exec'", Long.class)).isEqualTo(1);
        assertThat(sql("select count(*) from public.event_todo_comments where todo_item_id = '" + item
                + "' and author_id is null and author_name = 'Leaving Exec'", Long.class)).isEqualTo(1);
        assertThat(sql("select count(*) from public.marketing_requests where id = '" + request
                + "' and created_by is null", Long.class)).isEqualTo(1);
    }
}
