# Events & RSVP

> **Status (December 2026):** everything on this page uses the Java API through `api()` in `apps/web/src/lib/api.ts`: the public **`/events`** list and **RSVP** (DV-161) and the admin pages (manage events, attendees, event to-do).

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

**Data:** `useEvents` in `src/lib/eventsController.ts` loads **`GET /api/events`**: published (**`is_active`**) events ordered by `event_date`, without internal columns (sign-up sheet URL, bank details). The hook splits results into **upcoming** and **past** using UTC midnight comparison.

**Display helpers:** `formatEventDate` formats dates for en-NZ style output.

**UI:** Event cards (`EventsCard`) open RSVP where applicable; external registration links may use `register_url`.

**URL hash:** **`#eventId`** focuses the right card and pagination (see **`Events.tsx`**).

## Non-members who RSVP

Visitors who RSVP before they are **members** get **`NotMemberError`** (the API's `not_a_member` code). **`GenericRSVPDialog`** then shows the sign-up fields inline and keeps everything already typed. **`EventsCard`** signs them up with **`submitSignupForm`** (`POST /api/members`) and carries on with the RSVP. If the API answers 409 **`already_member`**, it just carries on. See [Events card](eventsCard.md).

**Leftover code:** `src/lib/eventRsvpMemberFlowStorage.ts` still has the old "RSVP → `/join` → back to `/events#eventId`" flow (`need_signup` / `signup_complete` in `sessionStorage`, read by **`Signup`** and **`Events.tsx`**). Nothing starts it any more, so it never runs.

## RSVP submission

**UI:** `src/components/GenericRSVPDialog.tsx`, submitted from `EventsCard`.

**Client:** `src/lib/eventsRSVPController.ts` sends the RSVP to the API and turns the API's error codes into the error classes the popup shows messages for (`not_a_member`, `not_members`, `already_rsvped`, `not_enough_spots`, `group_rsvp_disabled`, `group_too_large`; any other error shows the API's message).

| Event               | Endpoint                                    | What happens                                                                                                                                                  |
| ------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Free                | `POST /api/events/{id}/rsvps`               | Saved straight away.                                                                                                                                          |
| Paid, bank transfer | `POST /api/events/{id}/rsvps/bank-transfer` | One multipart request with the RSVP and the payment screenshot. The screenshot goes to the private `event-payments` bucket and its path is saved on the RSVP. |
| Paid, card          | `POST /api/events/{id}/rsvps/checkout`      | Saved to `event_rsvp_pending_payments` and the person is sent to Stripe. Stripe's webhook (`/api/webhooks/stripe`) saves the RSVP once paid.                  |

**Checks** (`RsvpRules` in the API, shared by all three and by the webhook): the event is published; nobody is listed twice (`duplicate_emails`); the leader is a member (`not_a_member`, which starts the sign-up flow); the group size is allowed; everyone in the group is a member (`not_members`, listing their emails: the popup shows them with a **Copy invite link** button for `/join`); the answers match the event's `rsvp_questions`; nobody is already on an RSVP or an open card payment for the event (`payment_in_progress`); the event's day isn't over in UTC (`event_over`); and there are enough seats (`max_attendees`, counting group seats and open card payments). Emails are trimmed and lowercased, leader first. Hidden characters (control, zero-width, direction) are stripped from names, dietary notes and text answers.

**Group codes:** an admin creates 6-character codes per event in Manage Events → **Group Codes** (at most 10 active and 99 ever, expired ones included; each with a use limit and expiry). An RSVP with a valid code skips the membership checks, the group size limit and the event's capacity; group RSVP must still be on to bring a group. Wrong codes are counted per network (an IPv4 address, or an IPv6 /64): each says how many tries are left (a code typed on a paid or past event is refused first and isn't counted), and the 3rd within 12 hours blocks group codes from that network for 12 hours, on every event (the form shows a toast with the hours left). Every event's panel shows all blocked networks, and **Unlock** clears them all. This needs the API to see real visitor IPs (see `ClientIp`). The database enforces the rules too: everyone on an RSVP without a code must be a member, nobody can be on two RSVPs for one event or listed twice, and a code is used up atomically as its RSVP is saved. Card payments use the code when Stripe confirms payment. While a checkout is open (31 minutes at most), it holds one of the code's uses, so nobody can start paying for a use that's already taken. Cancelling or refunding an RSVP gives its code use back. If the code expires before payment, the payment is kept as failed for a refund.

**Card price:** price × seats, plus the card fee (`STRIPE_CARD_FEE_PERCENT` + `STRIPE_CARD_FEE_FIXED`), the same formula `cardProcessingFee.ts` shows in the popup. With group RSVP off it's always one seat (DV-145).

**Open card payments:** a checkout holds its seats until it's paid or Stripe expires it (31 minutes). Starting a new checkout **from the same browser** expires the leader's open one at Stripe first, so nobody pays twice. The browser keeps a random code in localStorage and sends it with each checkout; the API stores only its hash. From another browser the new checkout is refused (`payment_in_progress`) until the open one is paid or expires, so nobody can cancel someone else's checkout with just their email.

**If a paid RSVP can't be saved:** the webhook re-runs the checks before saving. If one fails, the pending payment is marked `failed` with the reason (e.g. `not_enough_spots`, or `amount_mismatch` if Stripe took a different amount) so an admin can refund it. Only the session the checkout created can complete it. Stripe retries webhooks, and a repeat delivery changes nothing.

**Refunds and cancelling:** a full refund in Stripe cancels the RSVP behind it (the webhook needs `charge.refunded`). Admins can cancel any RSVP with `POST /api/admin/rsvps/{id}/cancel`. A cancelled RSVP is kept but holds no seat and leaves the attendee list; it can't be restored, so people RSVP again. An audit undo won't delete a paid RSVP.

**Bank screenshots:** each screenshot's SHA-256 is kept, and the same file can't pay for a second RSVP that isn't cancelled.

**Types:** `src/lib/eventRsvpTypes.ts` describes RSVP question shapes stored on the event row (JSON field `rsvp_questions`).

## Admin: manage events

**Route:** `/admin/manage-events`  
**Page:** `src/pages/admin/ManageEvents.tsx`

**Data:** `useEventsManagement` in `src/lib/manageEventsController.ts`:

- **Fetches** all events (not only active), newest first, from `GET /api/admin/events`.
- **addEvent** / **editEvent** / **removeEvent** call `POST`, `PUT /{id}` and `DELETE /{id}` on `/api/admin/events`. Deleting an event also deletes its RSVPs, to-dos and image. An event with any card or bank transfer payment can't be deleted, so payment records are never lost; untick **Active** to hide it instead.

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

`useEvents` (`src/lib/eventsController.ts`) keeps the list for 5 minutes while the tab is open, so going back to `/events` doesn't fetch it again; a page reload always does. Upcoming and past events are each an **`EventSection`** (`src/components/EventSection.tsx`): a paged card grid with the shared **[Pagination](pagination.md)** component, swipe paging on touch screens and a tag filter on desktop. The public events page and the admin event to-do page both use it. Admin tables may use other patterns—check the page implementation.

## Security considerations

1. **The API decides access.** The browser can't read or write `events` or `events_rsvp` directly. Every `/api/admin/**` call is checked against the caller's role in `profiles`.
2. **Payment screenshots** are only served to execs through the API, never as public links.
3. **PII:** RSVP and member registry data include emails and names; handle exports and screenshots according to your privacy policy.

## Related files (quick reference)

| Area                                  | Primary files                                                                                                                                                     |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public list                           | `src/pages/Events.tsx`, `src/components/EventSection.tsx`, `src/lib/eventsController.ts`, `src/components/EventsCard.tsx`                                         |
| RSVP member flow (storage)            | `src/lib/eventRsvpMemberFlowStorage.ts`                                                                                                                           |
| Join (prefill / post-signup redirect) | `src/pages/Signup.tsx`                                                                                                                                            |
| RSVP UI                               | `src/components/GenericRSVPDialog.tsx`, with its parts in `src/components/rsvp/` (payment, sign-up, questions)                                                    |
| Site toast (RSVP prompts)             | `src/components/SiteToast.tsx` — see [Site toast](siteToast.md)                                                                                                   |
| RSVP client                           | `src/lib/eventsRSVPController.ts`, `src/lib/eventRsvpTypes.ts`                                                                                                    |
| Admin CRUD                            | `src/pages/admin/ManageEvents.tsx` (parts in `manageEvents/`), `src/lib/manageEventsController.ts`                                                                |
| Attendees                             | `src/pages/admin/EventsDashboard.tsx`, `src/lib/eventsDashboardController.ts`                                                                                     |
| Event to-do                           | `src/pages/admin/EventTodo.tsx` (parts in `eventTodo/`), `src/lib/eventTodoController.ts`                                                                         |
| API                                   | `apps/api/.../events/`, `rsvp/` (`RsvpController`, `RsvpRules`, `AdminRsvpController`), `payments/StripeWebhookController.java`, `todos/EventTodoController.java` |

KB component docs: [Events Card](eventsCard.md), [Generic RSVP Dialog](genericRSVPDialog.md), [Site toast](siteToast.md).

## Future enhancements

- [ ] Add sequence diagram for RSVP + capacity check for onboarding
