-- A login couldn't be deleted once it had commented on a task or to-do, or sent a marketing
-- request: these foreign keys had no delete rule. Keep the rows and clear the link instead;
-- comments keep author_name, so they still show who wrote them.
alter table public.task_comments
  drop constraint task_comments_author_id_fkey,
  add constraint task_comments_author_id_fkey foreign key (author_id) references auth.users (id) on delete set null;

alter table public.event_todo_comments
  drop constraint event_todo_comments_author_id_fkey,
  add constraint event_todo_comments_author_id_fkey foreign key (author_id) references auth.users (id) on delete set null;

alter table public.marketing_requests
  drop constraint marketing_requests_created_by_fkey,
  add constraint marketing_requests_created_by_fkey foreign key (created_by) references auth.users (id) on delete set null;
