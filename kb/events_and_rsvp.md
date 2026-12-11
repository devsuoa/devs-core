# Events & RSVP

> **Status (December 2026):** the admin pages (manage events, attendees, event to-do) use the Java API through `api()` in `apps/web/src/lib/api.ts`. The public **`/events`** list and **RSVP** still use the old direct Supabase calls described below. The database refuses those (migration `V20261026_0320`), so they won't work until they're rebuilt on the API (DV-161).

> **AI documentation notice:** This page was created with AI assistance and **may contain errors**. See [Documentation disclaimer](disclaimer.md).

This document describes how **public events**, **RSVP**, **admin event management**, and the **event attendees dashboard** work in the codebase. It complements [Repository overview](repository_overview.md) and [Auth Service](auth.md).

## Purpose

- List **upcoming and past** events for visitors (`/events`).
- Let eligible users **RSVP** (including optional **group RSVP** and custom questions).
- Let admins **create, edit, delete**, and toggle visibility of events (`/admin/manage-events`).
- Let admins **review RSVPs** and attendance (`/admin/event-attendees`).
- Let admins **plan each event** with a checklist, notes and document links (`/admin/event-todo`).

## Public events listing

**Route:** `/events`  
**Page:** `src/pages/Events.tsx`

**Data:** `useEvents` in `src/lib/eventsController.ts` loads rows from Supabase table **`events`** where **`is_active`** is true, ordered by `event_date`. The hook splits results into **upcoming** and **past** using UTC midnight comparison.

**Display helpers:** `formatEventDate` formats dates for en-NZ style output.

**UI:** Event cards (`EventsCard`) open RSVP where applicable; external registration links may use `register_url`.

**URL hash:** **`#eventId`** focuses the right card and pagination (see **`Events.tsx`**).

## Non-members who RSVP

Visitors who RSVP before they are **members** hit **`NotMemberError`** from **`member-exists`**. **`GenericRSVPDialog`** then shows the sign-up fields inline and keeps everything already typed. **`EventsCard`** signs them up with **`submitSignupForm`** (`POST /api/members`) and carries on with the RSVP. If the API answers 409 **`already_member`**, it just carries on. See [Events card](eventsCard.md).

**Leftover code:** `src/lib/eventRsvpMemberFlowStorage.ts` still has the old "RSVP → `/join` → back to `/events#eventId`" flow (`need_signup` / `signup_complete` in `sessionStorage`, read by **`Signup`** and **`Events.tsx`**). Nothing starts it any more, so it never runs.

## RSVP submission

**UI:** `src/components/GenericRSVPDialog.tsx` (and usage from `EventsCard` / `Events` page).

**Logic:** `src/lib/eventsRSVPController.ts` centralises validation and writes to **`events_rsvp`**.

Notable behaviours (verify in code for exact rules):

- Loads event config (`max_attendees`, `group_rsvp_enabled`, `group_rsvp_max_emails`) from **`events`** before accepting a submission.
- Defines explicit error types (e.g. not a member, already RSVP’d, event full, group RSVP disabled or over limit) for clear user messaging.
- Normalises and deduplicates **group emails** with the leader email.
- Enforces **capacity** using existing RSVP rows when `max_attendees` is set.

**Types:** `src/lib/eventRsvpTypes.ts` describes RSVP question shapes stored on the event row (e.g. JSON field `rsvp_questions`).

## Admin: manage events

**Route:** `/admin/manage-events`  
**Page:** `src/pages/admin/ManageEvents.tsx`

**Data:** `useEventsManagement` in `src/lib/manageEventsController.ts`:

- **Fetches** all events (not only active), newest first, from `GET /api/admin/events`.
- **addEvent** / **editEvent** / **removeEvent** call `POST`, `PUT /{id}` and `DELETE /{id}` on `/api/admin/events`. Deleting an event also deletes its RSVPs, to-dos and image.

**Images:** `uploadEventImage` sends the file to `POST /api/admin/uploads/event-image`. The API stores it in the **`event-images`** bucket and returns the public URL for `image_url`.

The page waits for **`useAdminDashboard()`** (the `/api/me` admin check) before loading. The API also requires an exec for every `/api/admin/**` call.

## Admin: event attendees (dashboard)

**Route:** `/admin/event-attendees`  
**Page:** `src/pages/admin/EventsDashboard.tsx`

**Data:** `useEventAttendees` in `src/lib/eventsDashboardController.ts` calls `GET /api/admin/rsvps` (with `?event_id=` when the page has `?eventId=`). The API returns the RSVPs, each with its event, plus the member details of everyone named on them. The hook gives each group member their own row.

- **Mark present:** the checkbox calls `PATCH /api/admin/rsvps/{id}/present`. If saving fails, the box flips back and an error toast shows.
- **View proof:** for bank transfer RSVPs, the leader's row has a **View proof** button. It loads the screenshot from `GET /api/admin/rsvps/{id}/payment-proof` (via `apiFileUrl()`), so it's never a public link.
- **Download CSV:** `downloadEventAttendeesCSV` exports one event's attendees.

Utility exports include **`formatNZDate`**, **`memberFullName`**, and row typing **`AttendeeRow`**.

## Admin: event to-do

**Route:** `/admin/event-todo`  
**Page:** `src/pages/admin/EventTodo.tsx`

Admins pick an event to open its planning panel. **Data:** `src/lib/eventTodoController.ts`, all through `/api/admin/...`:

- **Checklist:** `GET /api/admin/events/{eventId}/todos`. The first time an event is opened, the API adds the default items (room booking, marketing request, catering, budget). Items can be added, ticked, renamed, given notes and deleted.
- **Comments** on each checklist item. The author's name comes from their profile, not the browser.
- **Notes:** one text note per event (`GET`/`PUT .../note`).
- **Document links:** title and URL pairs (`GET`/`POST .../doc-links`, `DELETE /api/admin/doc-links/{id}`).

## Pagination and scale

The public events page may use the shared **[Pagination](pagination.md)** component for long lists. Admin tables may use similar patterns or MUI tables—check the page implementation for the current approach.

## Security considerations

1. **The API decides access.** The browser can't read or write `events` or `events_rsvp` directly. Every `/api/admin/**` call is checked against the caller's role in `profiles`.
2. **Payment screenshots** are only served to execs through the API, never as public links.
3. **PII:** RSVP and member registry data include emails and names; handle exports and screenshots according to your privacy policy.

## Related files (quick reference)

| Area                                  | Primary files                                                                             |
| ------------------------------------- | ----------------------------------------------------------------------------------------- |
| Public list                           | `src/pages/Events.tsx`, `src/lib/eventsController.ts`, `src/components/EventsCard.tsx`    |
| RSVP member flow (storage)            | `src/lib/eventRsvpMemberFlowStorage.ts`                                                   |
| Join (prefill / post-signup redirect) | `src/pages/Signup.tsx`                                                                    |
| RSVP UI                               | `src/components/GenericRSVPDialog.tsx`                                                    |
| Site toast (RSVP prompts)             | `src/components/SiteToast.tsx` — see [Site toast](siteToast.md)                           |
| RSVP API                              | `src/lib/eventsRSVPController.ts`, `src/lib/eventRsvpTypes.ts`                            |
| Admin CRUD                            | `src/pages/admin/ManageEvents.tsx`, `src/lib/manageEventsController.ts`                   |
| Attendees                             | `src/pages/admin/EventsDashboard.tsx`, `src/lib/eventsDashboardController.ts`             |
| Event to-do                           | `src/pages/admin/EventTodo.tsx`, `src/lib/eventTodoController.ts`                         |
| API                                   | `apps/api/.../events/`, `rsvp/AdminRsvpController.java`, `todos/EventTodoController.java` |

KB component docs: [Events Card](eventsCard.md), [Generic RSVP Dialog](genericRSVPDialog.md), [Site toast](siteToast.md).

## Future enhancements

- [ ] Add sequence diagram for RSVP + capacity check for onboarding
