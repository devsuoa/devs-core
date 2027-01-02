# Changelog

What changed on `main`, newest first, grouped by month.

**Every PR adds a line here**, at the top of the current month, as its own commit (`doc: update the changelog`) before it's pushed:

```
- <date> <type>: <what changed, in 2 sentences at most> (<task ID>, [#<PR>](<link>), [<hash>](<link>))
```

- **Date:** the day you add the line, as `DD/MM/YY`.
- **Type:** the same as in the [commit guidelines](commit_guidelines.md#commit-messages).
- **PR and hash:** yours don't exist until the PR is opened and merged, so leave them out. Instead, add them to any older line that's missing them: `git log main --oneline` shows both.

## January 2027

- 01/01/27 chore: pushing a `v*` tag now deploys the database, API and website to production, with the same steps as dev. Only repo admins can create those tags, and merges to `main` still only go to dev. (DV-183, [#47](https://github.com/devsuoa/devs-core/pull/47), [022f37c](https://github.com/devsuoa/devs-core/commit/022f37c))

## December 2026

- 23/12/26 feat: moved DEVS Wrapped over from the old site: a year in review for each member at `/wrapped`. It now gets its numbers from the API, and cancelled RSVPs don't count. (DV-154, [#45](https://github.com/devsuoa/devs-core/pull/45), [044eff6](https://github.com/devsuoa/devs-core/commit/044eff6))
- 23/12/26 fix: the sponsor and contact forms now send through the API and PostHog, only to the team's address, as plain text and at most 50 a day. Before, anyone could use the old email function to send any email to anyone. (DV-182, [#44](https://github.com/devsuoa/devs-core/pull/44), [49c9473](https://github.com/devsuoa/devs-core/commit/49c9473))
- 23/12/26 chore: removed the unused Resend package from the website and the unused email settings from the API. Site email moves to PostHog next. (DV-182, [#43](https://github.com/devsuoa/devs-core/pull/43), [320294a](https://github.com/devsuoa/devs-core/commit/320294a))
- 23/12/26 doc: rewrote the docs: 30 files became 15, shorter and checked against the code. Added `AGENTS.md`, and every PR now adds a line to this changelog. (DV-181, [#42](https://github.com/devsuoa/devs-core/pull/42), [62ad1da](https://github.com/devsuoa/devs-core/commit/62ad1da))
- 23/12/26 doc: swap the README's dependency graph for a GitDiagram badge and stats (DV-181, [#41](https://github.com/devsuoa/devs-core/pull/41), [bfbdcce](https://github.com/devsuoa/devs-core/commit/bfbdcce))
- 23/12/26 improve: keep the events list for 5 minutes instead of fetching it on every visit (DV-180, [#40](https://github.com/devsuoa/devs-core/pull/40), [c51646c](https://github.com/devsuoa/devs-core/commit/c51646c))
- 23/12/26 improve: download PostHog only after cookies are accepted (DV-180, [#39](https://github.com/devsuoa/devs-core/pull/39), [500de2b](https://github.com/devsuoa/devs-core/commit/500de2b))
- 23/12/26 improve: load each page's code only when it is opened (DV-180, [#38](https://github.com/devsuoa/devs-core/pull/38), [a2b4039](https://github.com/devsuoa/devs-core/commit/a2b4039))
- 23/12/26 improve: share repeated website code, about 900 fewer lines (DV-179, [#37](https://github.com/devsuoa/devs-core/pull/37), [6830da8](https://github.com/devsuoa/devs-core/commit/6830da8))
- 23/12/26 improve: split the four largest website files into smaller parts (DV-179, [#36](https://github.com/devsuoa/devs-core/pull/36), [b3cc1ea](https://github.com/devsuoa/devs-core/commit/b3cc1ea))
- 23/12/26 fix: only the browser that started a card checkout can replace it (DV-178, [#35](https://github.com/devsuoa/devs-core/pull/35), [86e5737](https://github.com/devsuoa/devs-core/commit/86e5737))
- 23/12/26 chore: bump the java-minor-and-patch group in /apps/api with 2 updates (DV-178, [#33](https://github.com/devsuoa/devs-core/pull/33), [57b6234](https://github.com/devsuoa/devs-core/commit/57b6234))
- 23/12/26 chore: bump maven from 3.9-eclipse-temurin-25 to 3.10.2-eclipse-temurin-27 in /apps/api in the base-images group (DV-178, [#32](https://github.com/devsuoa/devs-core/pull/32), [bf2242c](https://github.com/devsuoa/devs-core/commit/bf2242c))
- 23/12/26 chore: bump the actions group with 6 updates (DV-178, [#34](https://github.com/devsuoa/devs-core/pull/34), [394d2c9](https://github.com/devsuoa/devs-core/commit/394d2c9))
- 23/12/26 fix: CSV formulas, a CSP, pinned images and actions, Dependabot (DV-178, [#31](https://github.com/devsuoa/devs-core/pull/31), [a257d3e](https://github.com/devsuoa/devs-core/commit/a257d3e))
- 23/12/26 improve: redesign the About page (DV-177, [#30](https://github.com/devsuoa/devs-core/pull/30), [649797d](https://github.com/devsuoa/devs-core/commit/649797d))
- 19/12/26 fix: group code uses, event checks, analytics consent and RSVP dialog ([#29](https://github.com/devsuoa/devs-core/pull/29), [bc6b04d](https://github.com/devsuoa/devs-core/commit/bc6b04d))
- 18/12/26 chore: skip the test Docker image on deploys ([#28](https://github.com/devsuoa/devs-core/pull/28), [a6a1864](https://github.com/devsuoa/devs-core/commit/a6a1864))
- 18/12/26 chore: deploy dev automatically when main changes ([#27](https://github.com/devsuoa/devs-core/pull/27), [c945cbc](https://github.com/devsuoa/devs-core/commit/c945cbc))
- 18/12/26 fix: let refunded people RSVP again and other audit fixes ([#26](https://github.com/devsuoa/devs-core/pull/26), [904b894](https://github.com/devsuoa/devs-core/commit/904b894))
- 18/12/26 fix: stop sending personal details to analytics ([#25](https://github.com/devsuoa/devs-core/pull/25), [9aadc74](https://github.com/devsuoa/devs-core/commit/9aadc74))
- 18/12/26 fix: update npm packages to clear all 76 dependabot alerts ([#24](https://github.com/devsuoa/devs-core/pull/24), [f45e4b8](https://github.com/devsuoa/devs-core/commit/f45e4b8))
- 18/12/26 fix: read the visitor's IP behind Firebase Hosting (DV-176, [#23](https://github.com/devsuoa/devs-core/pull/23), [974d806](https://github.com/devsuoa/devs-core/commit/974d806))
- 17/12/26 feat: group codes, backend security fixes and Manage Events tabs ([#22](https://github.com/devsuoa/devs-core/pull/22), [85fde3a](https://github.com/devsuoa/devs-core/commit/85fde3a))
- 15/12/26 feat: rebuild events page and RSVP popup (DV-161, [#21](https://github.com/devsuoa/devs-core/pull/21), [1772ddd](https://github.com/devsuoa/devs-core/commit/1772ddd))
- 12/12/26 doc: update docs for the route rebuilds ([#20](https://github.com/devsuoa/devs-core/pull/20), [16210c5](https://github.com/devsuoa/devs-core/commit/16210c5))
- 12/12/26 feat: rebuild task tracker and tasks API (DV-171, [#16](https://github.com/devsuoa/devs-core/pull/16), [b1c4bb3](https://github.com/devsuoa/devs-core/commit/b1c4bb3))
- 12/12/26 feat: rebuild event attendees page and admin RSVP API (DV-169, [#14](https://github.com/devsuoa/devs-core/pull/14), [f5d9bc2](https://github.com/devsuoa/devs-core/commit/f5d9bc2))
- 12/12/26 feat: rebuild event to-do page and todos API (DV-170, [#15](https://github.com/devsuoa/devs-core/pull/15), [97585f6](https://github.com/devsuoa/devs-core/commit/97585f6))
- 12/12/26 feat: rebuild admin dashboard and member list (DV-173, [#17](https://github.com/devsuoa/devs-core/pull/17), [a7fa495](https://github.com/devsuoa/devs-core/commit/a7fa495))
- 12/12/26 feat: rebuild small routes (DV-174, [#18](https://github.com/devsuoa/devs-core/pull/18), [edc99f9](https://github.com/devsuoa/devs-core/commit/edc99f9))
- 12/12/26 feat: rebuild manage events page and admin events API (DV-168, [#13](https://github.com/devsuoa/devs-core/pull/13), [5a8271e](https://github.com/devsuoa/devs-core/commit/5a8271e))
- 12/12/26 feat: rebuild home and landing pages (DV-167, [#12](https://github.com/devsuoa/devs-core/pull/12), [e450059](https://github.com/devsuoa/devs-core/commit/e450059))
- 12/12/26 feat: rebuild about page (DV-165, [#11](https://github.com/devsuoa/devs-core/pull/11), [db70c86](https://github.com/devsuoa/devs-core/commit/db70c86))
- 12/12/26 feat: rebuild team page (DV-164, [#10](https://github.com/devsuoa/devs-core/pull/10), [65cbac1](https://github.com/devsuoa/devs-core/commit/65cbac1))
- 12/12/26 chore: rebuild the dependency graph on main ([#19](https://github.com/devsuoa/devs-core/pull/19), [48d9206](https://github.com/devsuoa/devs-core/commit/48d9206))
- 12/12/26 feat: rebuild links and manage links pages (DV-163, [#9](https://github.com/devsuoa/devs-core/pull/9), [c8c918f](https://github.com/devsuoa/devs-core/commit/c8c918f))
- 12/12/26 feat: rebuild join page and members API (DV-162, [#8](https://github.com/devsuoa/devs-core/pull/8), [4845354](https://github.com/devsuoa/devs-core/commit/4845354))
- 12/12/26 chore: add vitest for website tests ([#7](https://github.com/devsuoa/devs-core/pull/7), [0a78acb](https://github.com/devsuoa/devs-core/commit/0a78acb))
- 06/12/26 feat: rebuild marketing request on the Java API (DV-172, [#6](https://github.com/devsuoa/devs-core/pull/6), [ec7c278](https://github.com/devsuoa/devs-core/commit/ec7c278))

## November 2026

- 25/11/26 chore: feature rollback: removes the feature endpoints so club members can rebuild them; feature pages go back to their pre-API code ([#3](https://github.com/devsuoa/devs-core/pull/3), [a48f7b2](https://github.com/devsuoa/devs-core/commit/a48f7b2))
- 19/11/26 feat: proof of concept: adds the Java API and moves all data access behind it ([#2](https://github.com/devsuoa/devs-core/pull/2), [ea65c84](https://github.com/devsuoa/devs-core/commit/ea65c84))

## October 2026

- 26/10/26 chore: database migrations with Flyway ([#1](https://github.com/devsuoa/devs-core/pull/1), [298d43e](https://github.com/devsuoa/devs-core/commit/298d43e))

## September 2026

- 29/09/26 chore: deploy loading screen ([#152](https://github.com/Gh05stt/devsuoa/pull/152), [5e40d2a](https://github.com/devsuoa/devs-core/commit/5e40d2a))
- 18/09/26 feat: added loading screen ([#151](https://github.com/Gh05stt/devsuoa/pull/151), [422e3aa](https://github.com/devsuoa/devs-core/commit/422e3aa))

## August 2026

- 28/08/26 feat: new execs on team page (DV-152, [#150](https://github.com/Gh05stt/devsuoa/pull/150), [87876ef](https://github.com/devsuoa/devs-core/commit/87876ef))
- 14/08/26 chore: deploy changes (DV-150, [#149](https://github.com/Gh05stt/devsuoa/pull/149), [ac3aa24](https://github.com/devsuoa/devs-core/commit/ac3aa24))
- 14/08/26 fix: improve pagination, filtering, event image cleanup (DV-149, [#148](https://github.com/Gh05stt/devsuoa/pull/148), [b24b05b](https://github.com/devsuoa/devs-core/commit/b24b05b))
- 14/08/26 feat: add smooth scrolling (DV-150, [#147](https://github.com/Gh05stt/devsuoa/pull/147), [801680a](https://github.com/devsuoa/devs-core/commit/801680a))
- 07/08/26 chore: update pnpm-lock.yaml to fix vercel build ([#146](https://github.com/Gh05stt/devsuoa/pull/146), [ea18226](https://github.com/devsuoa/devs-core/commit/ea18226))
- 07/08/26 chore: deploy changes ([80de96c](https://github.com/devsuoa/devs-core/commit/80de96c))
- 07/08/26 fix: event rsvp disappearing on day of event (DV-148, [#145](https://github.com/Gh05stt/devsuoa/pull/145), [297c449](https://github.com/devsuoa/devs-core/commit/297c449))
- 02/08/26 improve: Change fonts and make things look better (DV-146, [#142](https://github.com/Gh05stt/devsuoa/pull/142), [b0249b5](https://github.com/devsuoa/devs-core/commit/b0249b5))
- 02/08/26 feat: add auto linking when creating events (DV-147, [#143](https://github.com/Gh05stt/devsuoa/pull/143), [fdf4f1e](https://github.com/devsuoa/devs-core/commit/fdf4f1e))
- 02/08/26 chore: reformatting entire repo with prettier (DV-142, [#136](https://github.com/Gh05stt/devsuoa/pull/136), [016c2d5](https://github.com/devsuoa/devs-core/commit/016c2d5))

## July 2026

- 20/07/26 fix: change qr code url ([#144](https://github.com/Gh05stt/devsuoa/pull/144), [bbdce2f](https://github.com/devsuoa/devs-core/commit/bbdce2f))

## May 2026

- 15/05/26 fix: rsvp is case insensitive (DV-145, [#141](https://github.com/Gh05stt/devsuoa/pull/141), [42f072a](https://github.com/devsuoa/devs-core/commit/42f072a))
- 14/05/26 fix: past events order reversed to descending dates (DV-144, [#140](https://github.com/Gh05stt/devsuoa/pull/140), [c013193](https://github.com/devsuoa/devs-core/commit/c013193))
- 11/05/26 feat: add rsvp for non members in rsvp dialog (DV-143, [#139](https://github.com/Gh05stt/devsuoa/pull/139), [f0b4947](https://github.com/devsuoa/devs-core/commit/f0b4947))
- 11/05/26 fix: filtering on the events page and allow for inactive events (DV-136, [#138](https://github.com/Gh05stt/devsuoa/pull/138), [d1e6398](https://github.com/devsuoa/devs-core/commit/d1e6398))
- 08/05/26 fix: added active/inactive events (DV-136, [#130](https://github.com/Gh05stt/devsuoa/pull/130), [37ecac3](https://github.com/devsuoa/devs-core/commit/37ecac3))

## April 2026

- 21/04/26 chore: reroute qr code for imc tech race (DV-109, [#137](https://github.com/Gh05stt/devsuoa/pull/137), [11a82b2](https://github.com/devsuoa/devs-core/commit/11a82b2))
- 17/04/26 feat: visual indicator of completed task and current day (DV-133, [#128](https://github.com/Gh05stt/devsuoa/pull/128), [4857c84](https://github.com/devsuoa/devs-core/commit/4857c84))
- 17/04/26 fix: prevent duplicated submissions by disabling submit button (DV-139, [#133](https://github.com/Gh05stt/devsuoa/pull/133), [798d87d](https://github.com/devsuoa/devs-core/commit/798d87d))
- 17/04/26 chore: updated audit row limit (DV-140, [#134](https://github.com/Gh05stt/devsuoa/pull/134), [a7ed1b2](https://github.com/devsuoa/devs-core/commit/a7ed1b2))
- 16/04/26 fix: prevent bank transfers submission from non members (DV-135, [#129](https://github.com/Gh05stt/devsuoa/pull/129), [8bede84](https://github.com/devsuoa/devs-core/commit/8bede84))
- 14/04/26 chore: deploy drag and drop for links (DV-134, [#127](https://github.com/Gh05stt/devsuoa/pull/127), [314de3b](https://github.com/devsuoa/devs-core/commit/314de3b))
- 14/04/26 feat: implemented drag and drop to manage links (DV-134, [#126](https://github.com/Gh05stt/devsuoa/pull/126), [f755975](https://github.com/devsuoa/devs-core/commit/f755975))
- 13/04/26 feat: added graphs and undo to audit log (DV-113, [#125](https://github.com/Gh05stt/devsuoa/pull/125), [ac20269](https://github.com/devsuoa/devs-core/commit/ac20269))
- 11/04/26 chore: deploy rsvp fix (DV-131, [#124](https://github.com/Gh05stt/devsuoa/pull/124), [253f8b0](https://github.com/devsuoa/devs-core/commit/253f8b0))
- 11/04/26 fix: adjust for moible resize on rsvp (DV-132, [#123](https://github.com/Gh05stt/devsuoa/pull/123), [5d41ac2](https://github.com/devsuoa/devs-core/commit/5d41ac2))
- 10/04/26 fix: prevent unexpected rsvp close on mobile (DV-131, [#122](https://github.com/Gh05stt/devsuoa/pull/122), [aaf7d5c](https://github.com/devsuoa/devs-core/commit/aaf7d5c))
- 10/04/26 fix: prevent unwanted rsvp close (DV-128, [#121](https://github.com/Gh05stt/devsuoa/pull/121), [d530246](https://github.com/devsuoa/devs-core/commit/d530246))
- 10/04/26 fix: stop ghost clicks from closing rsvp dialog (DV-128, [#120](https://github.com/Gh05stt/devsuoa/pull/120), [e37a5e6](https://github.com/devsuoa/devs-core/commit/e37a5e6))
- 10/04/26 fix: group attendee count is accurate (DV-130, [#119](https://github.com/Gh05stt/devsuoa/pull/119), [73d6484](https://github.com/devsuoa/devs-core/commit/73d6484))
- 10/04/26 fix: add payment disclaimers (DV-128, [#118](https://github.com/Gh05stt/devsuoa/pull/118), [9463d6f](https://github.com/devsuoa/devs-core/commit/9463d6f))
- 10/04/26 feat: introduce payments (DV-128, [#116](https://github.com/Gh05stt/devsuoa/pull/116), [8cc7c31](https://github.com/devsuoa/devs-core/commit/8cc7c31))
- 06/04/26 feat: introduce event to do lists (DV-127, [#115](https://github.com/Gh05stt/devsuoa/pull/115), [c9e48d1](https://github.com/devsuoa/devs-core/commit/c9e48d1))
- 06/04/26 feat: posthog user failure tracking (DV-120, [#114](https://github.com/Gh05stt/devsuoa/pull/114), [b47614f](https://github.com/devsuoa/devs-core/commit/b47614f))

## March 2026

- 27/03/26 feat: introduce kartik glazer page (DV-48, [#113](https://github.com/Gh05stt/devsuoa/pull/113), [e8309af](https://github.com/devsuoa/devs-core/commit/e8309af))
- 27/03/26 feat: autofill on events rsvp to join redirect (DV-102, [#112](https://github.com/Gh05stt/devsuoa/pull/112), [9defbfd](https://github.com/devsuoa/devs-core/commit/9defbfd))
- 27/03/26 fix: improve rsvp grammar discrepencies (DV-124, [#111](https://github.com/Gh05stt/devsuoa/pull/111), [301dba4](https://github.com/devsuoa/devs-core/commit/301dba4))
- 26/03/26 feat: extend rsvp capability (DV-121, [#109](https://github.com/Gh05stt/devsuoa/pull/109), [e699834](https://github.com/Gh05stt/devsuoa/commit/e699834))
- 25/03/26 fix: event card register button and desc adujustments (DV-119, [#104](https://github.com/Gh05stt/devsuoa/pull/104), [ef4366f](https://github.com/Gh05stt/devsuoa/commit/ef4366f))
- 25/03/26 fix: adjust sponsor card font (DV-115, [#108](https://github.com/Gh05stt/devsuoa/pull/108), [5a73e7f](https://github.com/Gh05stt/devsuoa/commit/5a73e7f))
- 25/03/26 chore: deploy audit log (DV-115, [#107](https://github.com/Gh05stt/devsuoa/pull/107), [b239c8b](https://github.com/Gh05stt/devsuoa/commit/b239c8b))
- 25/03/26 feat: reintroduce audit log (DV-112, [#106](https://github.com/Gh05stt/devsuoa/pull/106), [5f6d5c7](https://github.com/Gh05stt/devsuoa/commit/5f6d5c7))
- 25/03/26 fix: reinstate sap logo (DV-115, [#105](https://github.com/Gh05stt/devsuoa/pull/105), [912c72a](https://github.com/Gh05stt/devsuoa/commit/912c72a))
- 18/03/26 feat: presidents audit log (DV-112, [#100](https://github.com/Gh05stt/devsuoa/pull/100), [018a0e1](https://github.com/Gh05stt/devsuoa/commit/018a0e1))
- 11/03/26 feat: drag and drop for photos in admin dashboard (DV-111, [#98](https://github.com/Gh05stt/devsuoa/pull/98), [48e9f4f](https://github.com/Gh05stt/devsuoa/commit/48e9f4f))
- 11/03/26 feat: add collapse function to event attendees dashboard (DV-110, [#97](https://github.com/Gh05stt/devsuoa/pull/97), [0f2af73](https://github.com/Gh05stt/devsuoa/commit/0f2af73))
- 10/03/26 chore: deploy eroad sponsor (DV-107, [#96](https://github.com/Gh05stt/devsuoa/pull/96), [98c1911](https://github.com/Gh05stt/devsuoa/commit/98c1911))
- 10/03/26 feat: added eroad sponsor (DV-107, [#93](https://github.com/Gh05stt/devsuoa/pull/93), [dad10cd](https://github.com/Gh05stt/devsuoa/commit/dad10cd))
- 05/03/26 chore: sign deployment (DV-108, [#92](https://github.com/Gh05stt/devsuoa/pull/92), [134ba40](https://github.com/Gh05stt/devsuoa/commit/134ba40))
- 05/03/26 fix: added onBlur to fix form drop down (DV-103, [#87](https://github.com/Gh05stt/devsuoa/pull/87), [08a42a7](https://github.com/Gh05stt/devsuoa/commit/08a42a7))
- 05/03/26 chore: sign commit for deployment (DV-84, [#91](https://github.com/Gh05stt/devsuoa/pull/91), [5c67c00](https://github.com/Gh05stt/devsuoa/commit/5c67c00))
- 05/03/26 fix: workaround rls policy for event rsvp (DV-106, [#90](https://github.com/Gh05stt/devsuoa/pull/90), [adf908f](https://github.com/Gh05stt/devsuoa/commit/adf908f))
- 03/03/26 feat: introduce eager loading (DV-101, [#86](https://github.com/Gh05stt/devsuoa/pull/86), [1dcdf70](https://github.com/Gh05stt/devsuoa/commit/1dcdf70))
- 03/03/26 fix: admin member directory (DV-99, [#85](https://github.com/Gh05stt/devsuoa/pull/85), [1b044f1](https://github.com/Gh05stt/devsuoa/commit/1b044f1))
- 03/03/26 fix: event card not scaling correctly (DV-100, [#84](https://github.com/Gh05stt/devsuoa/pull/84), [e9041e7](https://github.com/Gh05stt/devsuoa/commit/e9041e7))
- 03/03/26 feat: second degree / major removal (DV-99, [#83](https://github.com/Gh05stt/devsuoa/pull/83), [4626d7f](https://github.com/Gh05stt/devsuoa/commit/4626d7f))
- 02/03/26 fix: update qr code deployment (DV-93, [#82](https://github.com/Gh05stt/devsuoa/pull/82), [f89c95b](https://github.com/Gh05stt/devsuoa/commit/f89c95b))
- 02/03/26 fix: gender selection (DV-98, [#81](https://github.com/Gh05stt/devsuoa/pull/81), [11478a6](https://github.com/Gh05stt/devsuoa/commit/11478a6))
- 01/03/26 fix: improve mobile touch sensitivity (DV-97, [#80](https://github.com/Gh05stt/devsuoa/pull/80), [2083fd5](https://github.com/Gh05stt/devsuoa/commit/2083fd5))
- 01/03/26 fix: stop event card text overflow (DV-96, [#79](https://github.com/Gh05stt/devsuoa/pull/79), [6a1ef19](https://github.com/Gh05stt/devsuoa/commit/6a1ef19))
- 01/03/26 fix: mobile styling inconsistencies (DV-95, [#77](https://github.com/Gh05stt/devsuoa/pull/77), [7fe86a0](https://github.com/Gh05stt/devsuoa/commit/7fe86a0))

## February 2026

- 26/02/26 fix: redirect qr code to join (DV-93, [#76](https://github.com/Gh05stt/devsuoa/pull/76), [4824fe3](https://github.com/Gh05stt/devsuoa/commit/4824fe3))
- 25/02/26 feat: add imc to sponsor tape (DV-92, [#75](https://github.com/Gh05stt/devsuoa/pull/75), [aa1c181](https://github.com/Gh05stt/devsuoa/commit/aa1c181))
- 25/02/26 fix: landing page routing (DV-91, [#74](https://github.com/Gh05stt/devsuoa/pull/74), [9fc1aa3](https://github.com/Gh05stt/devsuoa/commit/9fc1aa3))
- 25/02/26 fix: mobile styling issues (DV-90, [#73](https://github.com/Gh05stt/devsuoa/pull/73), [063a20e](https://github.com/Gh05stt/devsuoa/commit/063a20e))
- 24/02/26 improve: overall website styling (DV-90, [#72](https://github.com/Gh05stt/devsuoa/pull/72), [35a485b](https://github.com/Gh05stt/devsuoa/commit/35a485b))
- 22/02/26 feat: create admin back button (DV-90, [#68](https://github.com/Gh05stt/devsuoa/pull/68), [7543977](https://github.com/Gh05stt/devsuoa/commit/7543977))
- 21/02/26 fix: password recovery deployment (DV-84, [#67](https://github.com/Gh05stt/devsuoa/pull/67), [94fadb4](https://github.com/Gh05stt/devsuoa/commit/94fadb4))
- 21/02/26 feat: add reset admin password feature (DV-89, [#66](https://github.com/Gh05stt/devsuoa/pull/66), [82848b7](https://github.com/Gh05stt/devsuoa/commit/82848b7))
- 16/02/26 improve: mobile signup page (DV-88, [#65](https://github.com/Gh05stt/devsuoa/pull/65), [6852c90](https://github.com/Gh05stt/devsuoa/commit/6852c90))
- 16/02/26 feat: create contact page (DV-58, [#64](https://github.com/Gh05stt/devsuoa/pull/64), [1a6baa7](https://github.com/Gh05stt/devsuoa/commit/1a6baa7))
- 16/02/26 feat: create admin mobile ui (DV-85, [#63](https://github.com/Gh05stt/devsuoa/pull/63), [a622893](https://github.com/Gh05stt/devsuoa/commit/a622893))
- 15/02/26 feat: add cookie disclaimer to all pages ([0b61ec7](https://github.com/Gh05stt/devsuoa/commit/0b61ec7))
- 15/02/26 fix: cookie disclaimer feature flag (DV-82, [#61](https://github.com/Gh05stt/devsuoa/pull/61), [f30fbd9](https://github.com/Gh05stt/devsuoa/commit/f30fbd9))
- 15/02/26 feat: create cookie disclaimer (DV-51, [#51](https://github.com/Gh05stt/devsuoa/pull/51), [6668a34](https://github.com/Gh05stt/devsuoa/commit/6668a34))
- 15/02/26 fix: update feature flags (DV-82, [#60](https://github.com/Gh05stt/devsuoa/pull/60), [5cb42e5](https://github.com/Gh05stt/devsuoa/commit/5cb42e5))
- 15/02/26 feat: create sponsors page (DV-57, [#56](https://github.com/Gh05stt/devsuoa/pull/56), [ce84721](https://github.com/Gh05stt/devsuoa/commit/ce84721))
- 15/02/26 feat: mobile about page layout (DV-67, [#59](https://github.com/Gh05stt/devsuoa/pull/59), [ac5bf78](https://github.com/Gh05stt/devsuoa/commit/ac5bf78))
- 03/02/26 fix: update lockfile (DV-84, [#58](https://github.com/Gh05stt/devsuoa/pull/58), [726fdc8](https://github.com/Gh05stt/devsuoa/commit/726fdc8))
- 03/02/26 feat: add events page and pagination ([5804a7c](https://github.com/Gh05stt/devsuoa/commit/5804a7c))

## January 2026

- 23/01/26 feat: create mobile version for home page (DV-59, [#57](https://github.com/Gh05stt/devsuoa/pull/57), [4ad2452](https://github.com/Gh05stt/devsuoa/commit/4ad2452))
- 14/01/26 fix: adjust task card fonts (DV-83, [#54](https://github.com/Gh05stt/devsuoa/pull/54), [98906d8](https://github.com/Gh05stt/devsuoa/commit/98906d8))
- 14/01/26 fix: consistent admin dashboard links visibility (DV-83, [#53](https://github.com/Gh05stt/devsuoa/pull/53), [a5ccf6e](https://github.com/Gh05stt/devsuoa/commit/a5ccf6e))
- 09/01/26 fix: adjust name alignment on teams page (DV-79, [#50](https://github.com/Gh05stt/devsuoa/pull/50), [7f410e1](https://github.com/Gh05stt/devsuoa/commit/7f410e1))
- 09/01/26 feat: create mobile team page (DV-78, [#49](https://github.com/Gh05stt/devsuoa/pull/49), [11176ce](https://github.com/Gh05stt/devsuoa/commit/11176ce))
- 09/01/26 fix: refactor and adjust mobile footer (DV-77, [#48](https://github.com/Gh05stt/devsuoa/pull/48), [9318ddc](https://github.com/Gh05stt/devsuoa/commit/9318ddc))
- 08/01/26 feat: create landing page (DV-23, [#39](https://github.com/Gh05stt/devsuoa/pull/39), [95aa029](https://github.com/Gh05stt/devsuoa/commit/95aa029))
- 02/01/26 feat: create dynamic qr code (DV-74, [#47](https://github.com/Gh05stt/devsuoa/pull/47), [c86bbe2](https://github.com/Gh05stt/devsuoa/commit/c86bbe2))
- 01/01/26 fix: hide signup page ([d2425b2](https://github.com/Gh05stt/devsuoa/commit/d2425b2))
- 01/01/26 feat: create sign up page (DV-25, [#12](https://github.com/Gh05stt/devsuoa/pull/12), [81f1033](https://github.com/Gh05stt/devsuoa/commit/81f1033))

## December 2025

- 26/12/25 feat: make t&c page (DV-41, [#46](https://github.com/Gh05stt/devsuoa/pull/46), [ea8c2d9](https://github.com/Gh05stt/devsuoa/commit/ea8c2d9))
- 26/12/25 feat: add mobile header (DV-68, [#45](https://github.com/Gh05stt/devsuoa/pull/45), [02c7178](https://github.com/Gh05stt/devsuoa/commit/02c7178))
- 25/12/25 feat: create event attendees dashboard (DV-63, [#44](https://github.com/Gh05stt/devsuoa/pull/44), [3906085](https://github.com/Gh05stt/devsuoa/commit/3906085))
- 25/12/25 feat: link events rsvp to db (DV-55, [#43](https://github.com/Gh05stt/devsuoa/pull/43), [514da4f](https://github.com/Gh05stt/devsuoa/commit/514da4f))
- 25/12/25 fix: adjust about page ui (DV-56, [#42](https://github.com/Gh05stt/devsuoa/pull/42), [6884cc0](https://github.com/Gh05stt/devsuoa/commit/6884cc0))
- 25/12/25 feat: create about page (DV-56, [#41](https://github.com/Gh05stt/devsuoa/pull/41), [feea80b](https://github.com/Gh05stt/devsuoa/commit/feea80b))
- 23/12/25 feat: create task tracker (DV-54, [#38](https://github.com/Gh05stt/devsuoa/pull/38), [5dfaaa7](https://github.com/Gh05stt/devsuoa/commit/5dfaaa7))
- 22/12/25 fix: make privacy policy responsive (DV-41, [#36](https://github.com/Gh05stt/devsuoa/pull/36), [4847876](https://github.com/Gh05stt/devsuoa/commit/4847876))
- 22/12/25 feat: create pb page (DV-49, [#35](https://github.com/Gh05stt/devsuoa/pull/35), [09299f1](https://github.com/Gh05stt/devsuoa/commit/09299f1))
- 22/12/25 feat: create team page (DV-47, [#34](https://github.com/Gh05stt/devsuoa/pull/34), [f4a8d2e](https://github.com/Gh05stt/devsuoa/commit/f4a8d2e))
- 21/12/25 feat: create events page (DV-28, [#33](https://github.com/Gh05stt/devsuoa/pull/33), [0834f0d](https://github.com/Gh05stt/devsuoa/commit/0834f0d))
- 21/12/25 feat: create home page (DV-24, [#31](https://github.com/Gh05stt/devsuoa/pull/31), [cece4f4](https://github.com/Gh05stt/devsuoa/commit/cece4f4))
- 21/12/25 feat: implement footer (DV-22, [#32](https://github.com/Gh05stt/devsuoa/pull/32), [6a4d5d5](https://github.com/Gh05stt/devsuoa/commit/6a4d5d5))
- 21/12/25 feat: create footer component (DV-22, [#24](https://github.com/Gh05stt/devsuoa/pull/24), [6c5aabd](https://github.com/Gh05stt/devsuoa/commit/6c5aabd))
- 21/12/25 improve: fix feature flag routing (DV-43, [#30](https://github.com/Gh05stt/devsuoa/pull/30), [2e65311](https://github.com/Gh05stt/devsuoa/commit/2e65311))
- 21/12/25 improve: implement feature flags (DV-43, [#29](https://github.com/Gh05stt/devsuoa/pull/29), [d103595](https://github.com/Gh05stt/devsuoa/commit/d103595))
- 20/12/25 improve: use native react routing (DV-42, [#28](https://github.com/Gh05stt/devsuoa/pull/28), [5102779](https://github.com/Gh05stt/devsuoa/commit/5102779))
- 20/12/25 feat: create privacy policy (DV-41, [#27](https://github.com/Gh05stt/devsuoa/pull/27), [0b8232e](https://github.com/Gh05stt/devsuoa/commit/0b8232e))
- 20/12/25 fix: remove header from links page (DV-39, [#26](https://github.com/Gh05stt/devsuoa/pull/26), [34d2199](https://github.com/Gh05stt/devsuoa/commit/34d2199))
- 20/12/25 fix: address overscroll behaviour (DV-1, [#25](https://github.com/Gh05stt/devsuoa/pull/25), [5f2cb27](https://github.com/Gh05stt/devsuoa/commit/5f2cb27))
- 20/12/25 feat: create links page (DV-39, [#22](https://github.com/Gh05stt/devsuoa/pull/22), [fd9cbf3](https://github.com/Gh05stt/devsuoa/commit/fd9cbf3))
- 20/12/25 improve: add new assets (DV-40, [#23](https://github.com/Gh05stt/devsuoa/pull/23), [b7f5673](https://github.com/Gh05stt/devsuoa/commit/b7f5673))
- 20/12/25 improve: updated tailwind to v4 spec (DV-35, [#19](https://github.com/Gh05stt/devsuoa/pull/19), [ab353ac](https://github.com/Gh05stt/devsuoa/commit/ab353ac))
- 20/12/25 fix: block unauthorised access to marketing portal (DV-1, [#18](https://github.com/Gh05stt/devsuoa/pull/18), [27bd509](https://github.com/Gh05stt/devsuoa/commit/27bd509))
- 20/12/25 feat: implement analytics (DV-31, [#17](https://github.com/Gh05stt/devsuoa/pull/17), [7ba1348](https://github.com/Gh05stt/devsuoa/commit/7ba1348))
- 20/12/25 improve: refactor admin routing (DV-36, [#16](https://github.com/Gh05stt/devsuoa/pull/16), [d06d583](https://github.com/Gh05stt/devsuoa/commit/d06d583))
- 20/12/25 feat: create admin dashboard (DV-36, [#15](https://github.com/Gh05stt/devsuoa/pull/15), [c2eb9ea](https://github.com/Gh05stt/devsuoa/commit/c2eb9ea))
- 19/12/25 chore: fix page routing (DV-1, [#14](https://github.com/Gh05stt/devsuoa/pull/14), [afab4c4](https://github.com/Gh05stt/devsuoa/commit/afab4c4))
- 19/12/25 feat: add authentication for execs (DV-34, [#13](https://github.com/Gh05stt/devsuoa/pull/13), [9c6cb92](https://github.com/Gh05stt/devsuoa/commit/9c6cb92))
- 18/12/25 chore: fix deployment linting issue (DV-1, [#11](https://github.com/Gh05stt/devsuoa/pull/11), [96fb43d](https://github.com/Gh05stt/devsuoa/commit/96fb43d))
- 18/12/25 doc: add initial documentation (DV-33, [#10](https://github.com/Gh05stt/devsuoa/pull/10), [e0909b2](https://github.com/Gh05stt/devsuoa/commit/e0909b2))
- 18/12/25 feat: add page title component (DV-32, [#9](https://github.com/Gh05stt/devsuoa/pull/9), [44784f8](https://github.com/Gh05stt/devsuoa/commit/44784f8))
- 12/12/25 fix: removed header route from prod ([6cd634e](https://github.com/Gh05stt/devsuoa/commit/6cd634e))
- 12/12/25 chore: Merge branch 'main' into hazik/DV-21-create-header (DV-21, [530e2ca](https://github.com/Gh05stt/devsuoa/commit/530e2ca))
- 12/12/25 feat: removed header route for prod ([0a36038](https://github.com/Gh05stt/devsuoa/commit/0a36038))
- 12/12/25 feat: add header component (DV-21, [#5](https://github.com/Gh05stt/devsuoa/pull/5), [3b560e9](https://github.com/Gh05stt/devsuoa/commit/3b560e9))
- 11/12/25 feat: added react routing, for better dev ([789abfa](https://github.com/Gh05stt/devsuoa/commit/789abfa))
- 11/12/25 fix: made some changes to spacing, font and layout for header ([c056288](https://github.com/Gh05stt/devsuoa/commit/c056288))
- 11/12/25 fix: added new link-white utility class, which allows for easy use of the styling we need for the header and footer ([29f677e](https://github.com/Gh05stt/devsuoa/commit/29f677e))
- 11/12/25 feat: added temp join now button and added new links ([74327d4](https://github.com/Gh05stt/devsuoa/commit/74327d4))
- 10/12/25 feat: created a new header component, temporarily added it to app, will add routing later ([b4cb010](https://github.com/Gh05stt/devsuoa/commit/b4cb010))
- 02/12/25 feat: add mobile page ([597afd7](https://github.com/Gh05stt/devsuoa/commit/597afd7))
- 02/12/25 feat: add mobile page ([b471e93](https://github.com/Gh05stt/devsuoa/commit/b471e93))
- 02/12/25 fix: fix build command ([7b0b684](https://github.com/Gh05stt/devsuoa/commit/7b0b684))
- 02/12/25 fix: npm run build command ([f0d9f94](https://github.com/Gh05stt/devsuoa/commit/f0d9f94))
- 02/12/25 fix: images not found ([c5e23b0](https://github.com/Gh05stt/devsuoa/commit/c5e23b0))
- 02/12/25 fix: deployment issues where images were not found and adjust spacing for social media ([99fc753](https://github.com/Gh05stt/devsuoa/commit/99fc753))
- 02/12/25 feat: add construction page ([98c03ba](https://github.com/Gh05stt/devsuoa/commit/98c03ba))
- 02/12/25 feat: add construction page ([eafc2bb](https://github.com/Gh05stt/devsuoa/commit/eafc2bb))

## November 2025

- 30/11/25 improve: redesign ([8b73486](https://github.com/Gh05stt/devsuoa/commit/8b73486))

## October 2025

- 12/10/25 chore: restart ([18d2223](https://github.com/Gh05stt/devsuoa/commit/18d2223))
- 04/10/25 feat: add about, sponsors and footer ([1046b4b](https://github.com/Gh05stt/devsuoa/commit/1046b4b))
- 03/10/25 chore: initial commit ([5f6de78](https://github.com/Gh05stt/devsuoa/commit/5f6de78))
- 03/10/25 chore: Initial commit ([f63c534](https://github.com/Gh05stt/devsuoa/commit/f63c534))
