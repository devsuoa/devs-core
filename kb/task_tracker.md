# Task Tracker

`/admin/tasks` is the execs' task board.

- **Who sees what:** each exec sees and changes only their own team's tasks. The president and senior advisor (`GLOBAL_TEAMS` in `lib/taskTrackerController.ts`) see every team's.
- **Enforced by the API:** another team's task looks like it doesn't exist (404).

## The page

`pages/admin/TaskTracker.tsx` has three views:

- **Board** (`TaskColumn`): one column per status (To do, Doing, Review, Done). Drag cards between and within columns, using `@dnd-kit`.
- **List** (`TaskListView`): cards on phones, a table on desktop.
- **Calendar** (`TaskCalendarView`): a month grid with tasks on their due date.

A task is shown as a `TaskCard`: name, label, assignee, due date and team. Click one to open the side panel.

## The side panel (`TaskSidebar`)

Creates or edits a task, with comments when editing.

- **Team:** only `GLOBAL_TEAMS` members can pick a team; everyone else saves to their own.
- **Description:** edited in a rich-text popup (`DescriptionEditorDialog`).
- **Archive:** asks first. Archived tasks leave the board.
- **Comments:** only the author can edit one; the author or a superuser can delete it.
- **Closing:** with unsaved changes, it asks first.

## API

All under `/api/admin`:

| Call                                 | What it does                             |
| ------------------------------------ | ---------------------------------------- |
| `GET /tasks`                         | Tasks you can see, without archived ones |
| `POST /tasks`, `PUT /tasks/{id}`     | Create, edit                             |
| `POST /tasks/{id}/archive`           | Archive                                  |
| `PUT /tasks/lanes`                   | Save a column's order after a drag       |
| `GET /admins`                        | People for the assignee list             |
| `GET`/`POST /tasks/{id}/comments`    | Read and add comments                    |
| `PATCH`/`DELETE /task-comments/{id}` | Edit and delete comments                 |

- **Saving a drag:** a column's new order saves all at once. If any task in it can't be changed, nothing saves.
- **Moving between columns:** each column saves on its own.
- **If a save fails:** the page shows an error and reloads the board.

Types (`Task`, `TaskStatus`, `Comment`) are in `components/TaskCard.tsx`.
