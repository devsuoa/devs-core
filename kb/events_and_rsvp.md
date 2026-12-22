# Events & RSVP

Everything here goes through the Java API (`api()` in `apps/web/src/lib/api.ts`).

| Page                     | Who      | What it's for                                     |
| ------------------------ | -------- | ------------------------------------------------- |
| `/events`                | everyone | Upcoming and past events, RSVP                    |
| `/admin/manage-events`   | execs    | Create, edit, hide and delete events; group codes |
| `/admin/event-attendees` | execs    | Who's coming, mark present, payment proof, CSV    |
| `/admin/event-todo`      | execs    | Each event's checklist, notes and document links  |

## The events page

- **Data:** `useEvents` (`lib/eventsController.ts`) loads `GET /api/events`. That's published events only, without internal columns such as bank details.
- **Caching:** the list is kept for 5 minutes while the tab is open, so going back to `/events` doesn't fetch it again. A reload always fetches fresh.
- **Upcoming or past:** decided by comparing the event date with today at midnight UTC.
- **Layout:** upcoming and past events are each an `EventSection` (`components/EventSection.tsx`). It's a paged card grid with swipe paging on phones and a tag filter on desktop. The admin event to-do page uses it too.
- **Links to one event:** `/events#<eventId>` opens the page that has that card.

### The event card (`EventsCard`)

A flip card: the front shows the event image, and the back shows date, time, place, description, a share button and the register button.

- Click the card (not a button) to flip it.
- **Share** uses the phone's share menu, or copies the link and shows "Link copied!".
- If the event has a `register_url`, the button opens that link. Otherwise it opens the RSVP popup.
- Past events have no register button.
- Paid events show their price per person.

### The RSVP popup (`GenericRSVPDialog`)

It asks for the leader's email, group emails (if the event allows groups), dietary needs and the event's own questions. Paid events also ask how to pay.

Its parts are in `components/rsvp/`: payment, sign-up fields, questions, group emails and the radio and checkbox pills (`PixelOption`).

- **Not a member yet:** the API answers `not_a_member`. The popup then shows the sign-up fields under the RSVP and keeps everything already typed. On the next submit the card signs them up (`POST /api/members`), then sends the RSVP. If they turn out to be a member already (`already_member`), it just carries on.
- **Closing:** on phones it only closes with the Cancel button. On desktop, Escape or a click outside also closes it, but never while it's sending.
- **Errors:** `lib/eventsRSVPController.ts` turns the API's error codes into messages. The codes are `not_a_member`, `not_members`, `already_rsvped`, `not_enough_spots`, `group_rsvp_disabled` and `group_too_large`. Anything else shows the API's own message.

## How an RSVP is saved

| Event               | Endpoint                                    | What happens                                                                       |
| ------------------- | ------------------------------------------- | ---------------------------------------------------------------------------------- |
| Free                | `POST /api/events/{id}/rsvps`               | Saved straight away                                                                |
| Paid, bank transfer | `POST /api/events/{id}/rsvps/bank-transfer` | The RSVP and payment screenshot in one request; the screenshot is stored privately |
| Paid, card          | `POST /api/events/{id}/rsvps/checkout`      | Sends the person to Stripe. Stripe's webhook saves the RSVP once they've paid      |

### The checks

`RsvpRules` in the API runs them for all three, and again in the webhook. The RSVP is refused if:

- the event isn't published, or its day is over (in UTC);
- someone is listed twice;
- the leader isn't a member. This starts the sign-up step.
- anyone else in the group isn't a member (`not_members`). The popup lists them with a **Copy invite link** button for `/join`.
- the group is bigger than the event allows;
- the answers don't match the event's questions;
- anyone is already on an RSVP, or an open card payment, for this event;
- there aren't enough seats. Group seats and open card payments count.

Emails are trimmed and lowercased. Hidden characters are removed from names, dietary notes and answers.

### Group codes

Execs make 6-character codes per event in Manage Events → **Group Codes**. Each code has a use limit and an expiry date. An event can have at most 10 active codes, and 99 in total.

- **What a code skips:** a valid code skips the membership checks, the group size limit and the event's capacity. Group RSVP must still be on to bring a group.
- **Wrong guesses:** counted per network. The 3rd wrong guess within 12 hours blocks codes from that network for 12 hours, on every event. Execs can clear blocks with **Unlock** on any event.
- **Codes and card payments:** an open checkout holds one use of the code for up to 31 minutes. The use is spent when Stripe confirms payment. If the code expires first, the payment is kept as failed so it can be refunded.
- **Giving uses back:** cancelling or refunding an RSVP gives its code use back.

### Card payments

- **Price:** price × seats, plus the card fee. The popup works it out the same way (`lib/cardProcessingFee.ts`). Without group RSVP it's always one seat.
- **Open checkouts:** a checkout holds its seats until it's paid or Stripe expires it (31 minutes).
  - Starting again **in the same browser** cancels the open one first, so nobody pays twice.
  - From another browser it's refused (`payment_in_progress`), so nobody can cancel someone else's checkout with just their email. The browser keeps a random code for this, and the API stores only its hash.
- **If saving fails after payment:** the webhook re-runs the checks. If one fails (for example the event filled up, or Stripe took a different amount), the payment is marked `failed` with the reason, so an exec can refund it. Repeat webhook deliveries change nothing.
- **Refunds:** a full refund in Stripe cancels the RSVP.

### Bank transfers

Each screenshot's fingerprint is stored, so the same screenshot can't pay for two RSVPs.

### Cancelling

Execs can cancel any RSVP (`POST /api/admin/rsvps/{id}/cancel`). A cancelled RSVP is kept, but holds no seat and leaves the attendee list. It can't be restored, so the person RSVPs again.

## Manage events

`useEventsManagement` (`lib/manageEventsController.ts`) uses `/api/admin/events`.

- **Which events:** the list shows every event, newest first, including hidden ones.
- **Deleting:** removes the event's RSVPs, to-dos and image too. An event with any payments can't be deleted, so payment records are never lost. Untick **Active** to hide it instead.
- **Images:** uploaded with `POST /api/admin/uploads/event-image`, which returns the public URL.

## Event attendees

`useEventAttendees` (`lib/eventsDashboardController.ts`) loads `GET /api/admin/rsvps`, optionally for one event. Each person in a group gets their own row.

- **Present:** the tick box saves straight away. If saving fails, it flips back and shows an error.
- **View proof:** shows a bank transfer screenshot. It's loaded through the API, never from a public link.
- **Download CSV:** one event's attendees. Cells that start like a formula are escaped, so the file is safe to open in Excel.

## Event to-do

`lib/eventTodoController.ts`, all under `/api/admin/`:

- **Checklist:** the first time an event is opened, the API adds default items (room booking, marketing request, catering, budget). Items can be added, ticked, renamed, given notes and deleted. Each has comments.
- **Notes:** one note per event.
- **Document links:** title and URL pairs.

## Leftover code

`lib/eventRsvpMemberFlowStorage.ts` and the card's `postJoinRsvpEmail` prop are from the old flow (RSVP, then `/join`, then back to the event). Nothing starts that flow any more.

## Where things are

| Area   | Files                                                                                                     |
| ------ | --------------------------------------------------------------------------------------------------------- |
| Public | `pages/Events.tsx`, `components/EventSection.tsx`, `components/EventsCard.tsx`, `lib/eventsController.ts` |
| RSVP   | `components/GenericRSVPDialog.tsx`, `components/rsvp/`, `lib/eventsRSVPController.ts`                     |
| Admin  | `pages/admin/ManageEvents.tsx`, `EventsDashboard.tsx`, `EventTodo.tsx` and their folders                  |
| API    | `apps/api/.../events/`, `rsvp/` (`RsvpRules`), `payments/StripeWebhookController.java`, `todos/`          |
