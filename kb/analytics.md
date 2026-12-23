# Analytics

We use **PostHog** to see which pages people visit and where forms go wrong. It only runs for visitors who click **ACCEPT** on the cookie banner.

## How it starts

- `lib/posthog.ts` downloads PostHog only after a visitor accepts. Visitors who decline, or never choose, don't download it at all.
- For visitors who accepted before, the loading screen waits for PostHog (2 seconds at most), so their first clicks count.
- **DECLINE** after accepting stops it and deletes what it stored.
- Nothing is stored (no cookie) before **ACCEPT**.
- Page views are sent from `PageViewTracker` in `App.tsx` on every page change.
- Without the PostHog settings in `.env` it never starts. Ask the internal projects lead for them.

## What we never send

- **Form contents.** A failed form only sends whether each field was filled in, and whether emails looked valid. A bad email is sent as a shape such as `*@*`. Use `filled` and `emailStatus` from `lib/analyticsPrivacy.ts` for any new event.
- **Full addresses.** Everything after `?` or `#` is cut off, because password reset links carry login tokens there. The one exception is an event's ID (`/events#<id>`).
- **Admin activity**, beyond which admin pages were opened: no clicks and no screen recordings.
- **Anything inside a form, popup or dropdown.** Clicks there aren't tracked, and recordings show a blank box. The list is `FORMS` in `lib/analyticsPrivacy.ts`, so build new forms with `<form>` or `role="dialog"`.
- **Readable text in screen recordings.** Public pages are recorded with all text hidden.
- **Heatmaps.** They can't skip forms.

## Sending your own event

```ts
import { capture } from "../lib/posthog";

capture("link_clicked", { link_id: link.id, position });
```

- `capture` does nothing until PostHog is running, so it's safe to call anywhere.
- `getAnalytics()` gives you PostHog itself, or `null` before **ACCEPT**.

Events sent today:

- `signup_failed` (join form)
- `rsvp_failed` (RSVP popup)
- `link_clicked` (Links page)
- `wrapped_…` ([DEVS Wrapped](wrapped.md))
- page views

## Looking at the data

Log in to the DEVS PostHog account; an exec can add you. To look at one page, filter on `$current_url`, for example `contains /events`.

## If nothing shows up

- Check that you clicked **ACCEPT**, or clear the site's storage and accept again.
- Check that `.env` has the PostHog settings, and restart `pnpm dev` after changing it.
- Ad blockers can block PostHog's requests.
