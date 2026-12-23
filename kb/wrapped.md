# DEVS Wrapped

A year in review for each member, played as a story-style slideshow at `/wrapped`. A member enters the email they joined with, sees DEVS-wide stats and their own, and can save the last slide as an image.

It came from the old site's repo in December 2026 (its PRs #157 to #159).

## Who can see what

- **The email isn't verified.** Anyone who knows a member's email can see that member's Wrapped. This was the owner's decision.
- **About the member:** their name, the events they attended (name, date and team) and their ranking.
- **About other members:** only first initial, surname and number of events, on the leaderboard (`R.PATEL`, 12).
- **Never returned:** emails, student IDs, UPIs, gender, dietary requirements, university, RSVP answers or payments.
- Unknown and badly typed emails get the same "not found" answer.
- Lookups share the API's per-IP limit for public forms ([API](../apps/api/README.md)).
- The email is never put in the page's address.

## How it works

1. `pages/Wrapped.tsx` shows the email form and calls `POST /api/wrapped` (`lib/wrappedController.ts`).
2. The API (`WrappedController`) calls the database function `get_wrapped`, which works everything out. The rules for every number are at the top of `db/migrations/V20261223_2000__devs_wrapped.sql`.
3. The slideshow plays the answer. Its type is `WrappedData` in `lib/wrappedTypes.ts`, and must match `get_wrapped`.

The flag is `wrapped_page_is_enabled` ([Feature Flags](feature_flags.md)).

## Updating it

| To change                                                   | Do this                                                                                                                        |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| The year, or the collaboration, exec and K-pop dance counts | Add a migration that updates `wrapped_config`. Exactly one row has `is_current = true`.                                        |
| Headcounts for events with an outside sign-up link          | Edit `apps/api/src/main/resources/wrapped-external-events.json`. These only change the DEVS-wide totals, never a member's own. |
| "Wrapped 2026" on the form                                  | Edit `components/wrapped/WrappedEmailForm.tsx`.                                                                                |
| The order of the slides                                     | Edit `WRAPPED_SLIDES` in `components/wrapped/slides/index.tsx`.                                                                |
| How long a slide stays, or its transition                   | Edit `wrapped/engine/SlideRegistry.ts`.                                                                                        |

## Slides

Everything is under `apps/web/src/wrapped`: `slides/` (DEVS-wide), `slides/personal/`, shared pieces in `components/kit.tsx`, and fonts and colours in `theme/fonts.ts`. Images are in `apps/web/public/wrapped`.

- **Size:** slides are drawn at 1080x1920 and scaled to fit (`StoryStage.tsx`).
- **Animation:** use the slide clock (`useSlideClock`, `useSlideTimeline`), never `Date.now()` or CSS animations, so pausing works. With reduced motion, show the finished slide.
- **Controls:** tap right for next, left for back. Arrow keys, Space and Esc work too. Taps on a `<button>` or `role="button"` don't change the slide.
- **Images:** keep them close to the size they're drawn, and never use GIFs. Phones close the tab when images use too much memory, which is what the old #158 and #159 fixed.
- **Lanyards:** the Industry and Networker cards are 3D (`components/lanyard`, built on `three`). Drag to swing, tap to flip.
- **Saving the image:** `lib/wrappedExport.ts` captures a hidden copy of the recap three times, because Safari leaves images out of the first ones. It downloads Google Fonts to do it, so `firebase.json` allows those hosts in `connect-src` and `data:` in `font-src`. Check changes to the recap in Safari as well as Chrome.

## Analytics

Only for visitors who accepted cookies ([Analytics](analytics.md)).

| Event                                | When                                                                                          |
| ------------------------------------ | --------------------------------------------------------------------------------------------- |
| `wrapped_page_opened`                | The email form opened                                                                         |
| `wrapped_opened`                     | A slideshow started                                                                           |
| `wrapped_slide_reached`              | Each new furthest slide. Reaching the recap means they finished.                              |
| `wrapped_crash_detected`             | The tab died during a slideshow. Sent when `/wrapped` next opens in that tab, with the slide. |
| `$exception` (with `wrapped_source`) | An error during the slideshow                                                                 |

## Tests

- `WrappedTest` in `apps/api` checks the endpoint, and runs the number checks in `src/test/resources/wrapped`.
- `pages/Wrapped.test.tsx` checks the form.
