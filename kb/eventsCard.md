# Events Card Component

The **EventsCard** is a **flip card** for a single event: the **front** shows the hero image (aligned with social / Instagram assets); the **back** shows date, time, location, description, **share**, and **register / RSVP** actions.

## Purpose

- Rich event presentation on `/events` without leaving the list layout
- Optional **external registration** via `registerUrl`, or **in-app RSVP** via **`GenericRSVPDialog`**
- Support **controlled** or **internal** flip state for parent layouts (e.g. coordinated cards)

## Key props

| Prop                                                                                                               | Notes                                                                                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                                                                                                               | Event id (passed to RSVP)                                                                                                                                             |
| `title`, `image`, `imageAlt`, `tag`, `date`, `time`, `location`, `description`                                     | Display; date uses `formatEventDate` from `eventsController`                                                                                                          |
| `registerUrl`                                                                                                      | If set, register **PixelatedButton** opens this URL in a new tab instead of RSVP                                                                                      |
| `groupRSVPEnabled`, `groupRSVPMaxEmails`, `rsvpQuestions`, `paymentEnabled`, `chargeAmount`, `bankTransferEnabled` | Forwarded to **`GenericRSVPDialog`**; a paid event also shows its price per person on the back                                                                        |
| `className`                                                                                                        | Wrapper sizing / layout                                                                                                                                               |
| `previewMode`                                                                                                      | Compact embedded preview: uses container width, no flip scale-up                                                                                                      |
| `isFlipped`, `onFlipChange`                                                                                        | Optional controlled flip                                                                                                                                              |
| `postJoinRsvpEmail`                                                                                                | Optional email to prefill **RSVP**. Set by **`Events.tsx`** from the old `/join` return flow, which nothing starts any more (see [Events & RSVP](events_and_rsvp.md)) |

## Interaction model

- **Card surface click** (not on buttons/links) toggles flip, unless RSVP dialog is open.
- When flipped on large breakpoints, the card can scale up (`lg:scale-115`) for emphasis.
- **Back face** `minHeight` tracks the **front** face via **`ResizeObserver`** so heights stay aligned.
- **Past events:** register button area is empty; share remains available where applicable.
- **Share:** uses **`navigator.share`** when available; otherwise copies the current page URL and shows a temporary toast.

## RSVP flow

If there is no `registerUrl`, the register button opens **`GenericRSVPDialog`** and keeps the card flipped. **`onConfirm`** does the work:

- **Not a member yet:** **`rsvpToEvent`** throws **`NotMemberError`**. The dialog catches it and shows its inline signup step. On the next submit the payload has **`signupInfo`**, so the card first calls **`submitSignupForm`** (`POST /api/members`). If the API answers **409 `already_member`**, the card carries on with the RSVP. Any other error becomes "Could not register. Please try again."
- **Paid events:** bank transfer sends the RSVP and the proof screenshot together with **`rsvpWithBankTransfer`**. Card payment goes to **`startPaidEventCheckout`**, which sends the person to Stripe. Free events call **`rsvpToEvent`**. All three go through the Java API (see [Events & RSVP](events_and_rsvp.md)).
- **Back from `/join`:** when **`postJoinRsvpEmail`** is set, the card flips and opens the dialog with that email filled in.

## Related

- [Generic RSVP Dialog](genericRSVPDialog.md)
- [Events & RSVP](events_and_rsvp.md)
- [Pixelated Button](pixelatedButton.md)
