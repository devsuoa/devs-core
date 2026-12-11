# Task Tracker UI Components

Data comes from the `tasks` API package through `api()` in `apps/web/src/lib/api.ts`. Execs see and change only their own team's tasks; the president and senior advisor see and change every team's. The API enforces this: another team's task looks like it doesn't exist (404).

These components power **`/admin/tasks`** together with **`taskTrackerController`**. They share the **`Task`** and **`Comment`** types exported from **`TaskCard.tsx`**.

## Shared types (`TaskCard.tsx`)

- **`TaskStatus`:** `"todo" | "doing" | "review" | "done"`
- **`Task`:** `id`, `name`, `label`, `assignee`, `status`, `description`, `team`, `order`, `archived`, `due_date`, `comments`
- **`Comment`:** `id`, `author_id`, `author_name`, `message`, `created_at`

---

## TaskCard

Compact **summary card** for one task: id, label badge, title, assignee, optional due date, team (team hidden on smallest breakpoint).

Used inside **`TaskColumn`** (sortable) and as the visual reference for task shape across the feature.

---

## TaskColumn

A **Kanban column** for one **`TaskStatus`**: title + **droppable** region (`@dnd-kit/core` **`useDroppable`**) listing **sortable** tasks (`@dnd-kit/sortable` **`SortableContext`**, vertical strategy).

- **`SortableTask`** wraps **`TaskCard`** with drag listeners; **click** opens the sidebar unless a drag is in progress.
- **Props:** `title`, `status`, `tasks`, `onTaskClick(task)`

---

## TaskListView

**Responsive list** of all tasks (used when the tracker is in list mode).

- **Mobile:** stacked tappable cards with status badge and metadata row.
- **Desktop:** wide **table** with columns for name, assignee, status, due, label, team.

**Props:** `tasks`, `onTaskClick(task)`

---

## TaskCalendarView

**Month grid** calendar; tasks appear under cells matching **`due_date`** (string key, typically `YYYY-MM-DD`).

- Month navigation with **← / →** buttons.
- Weekday headers: short labels on small screens, full on larger.
- **Props:** `tasks`, `onTaskClick(task)`

---

## TaskSidebar

**Slide-over panel** for **create** or **edit** task, plus **comments** when editing.

- Loads **admins** (`loadAdmins`), **current user team** (`getCurrentUserTeam`), and **comments** (`loadComments`) via `taskTrackerController`.
- **Team field:** only users whose team is in **`GLOBAL_TEAMS`** can pick a team; everyone else always saves to their own team.
- **Submit:** builds a **`Task`** payload and calls **`onCreate`** or **`onUpdate`**.
- **Archive:** in edit mode, **Archive Task** asks for confirmation, then calls **`archiveTask`**. Archived tasks drop off the board.
- **Comments:** only the author can edit a comment; the author or a superuser can delete it. Errors show as a toast.
- Closing (backdrop tap or the close button) asks for confirmation first; layout adapts for small screens.

**Props:** `mode` (`"create" | "edit"`), optional `task`, `onClose`, `onCreate`, `onUpdate`

---

## API

All under `/api/admin`, exec login needed:

- `GET /tasks` – tasks you can see (archived ones left out)
- `POST /tasks`, `PUT /tasks/{id}` – create and edit; an exec outside `GLOBAL_TEAMS` gets 403 for another team
- `POST /tasks/{id}/archive` – archive
- `PUT /tasks/lanes` – saves a lane's order and status after a drag. All or nothing: one task you can't change fails the whole save. A move between lanes saves each lane in its own request. If a save fails, the page shows a toast and reloads the board.
- `GET /admins` – people for the assignee list
- `GET` / `POST /tasks/{id}/comments`, `PATCH` / `DELETE /task-comments/{id}` – comments

## Related

- `src/pages/admin/TaskTracker.tsx` – wires DnD sensors, views, and sidebar
- `src/lib/taskTrackerController.ts` – calls the tasks API
- [@dnd-kit](https://docs.dndkit.com/) – drag-and-drop primitives
