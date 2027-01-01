# Repository overview

A map of the repo: what's where, how the pieces talk to each other, and every page.

## How it fits together

- **Website** (`apps/web`): React, TypeScript, Tailwind and Vite. It's served by Firebase Hosting.
- **API** (`apps/api`): Java and Spring Boot, on Google Cloud Run. It's the only thing that reads or writes the database. Firebase sends every `/api/**` request to it.
- **Database:** Postgres on Supabase. Changes are SQL files in `db/migrations` ([Database Migrations](database_migrations.md)).
- **Supabase** also handles exec logins ([Auth](auth.md)), and stores uploaded files (through the API).
- **Stripe** takes card payments ([Events & RSVP](events_and_rsvp.md)).
- **PostHog** records analytics, only after a visitor accepts cookies ([Analytics](analytics.md)). The API also sends email through it, e.g. the contact and sponsor forms.

Every merge to `main` runs the tests, then updates the dev database, the API and the website on [dev.devsuoa.org](https://dev.devsuoa.org) (`.github/workflows/deploy.yml`). It's the official, up-to-date site. Pushing a `v*` tag does the same for production.

## Folders

| Path       | What's in it                                         |
| ---------- | ---------------------------------------------------- |
| `apps/web` | The website                                          |
| `apps/api` | The Java API ([its README](../apps/api/README.md))   |
| `db`       | Database migrations and the dev seed data            |
| `kb`       | These docs                                           |
| `scripts`  | Repo tools, e.g. the dependency graph (`pnpm graph`) |

Inside `apps/web/src`:

| Path          | What's in it                                                    |
| ------------- | --------------------------------------------------------------- |
| `main.tsx`    | Starts the app, smooth scrolling, the loading screen signal     |
| `App.tsx`     | Every route, the toast container, the cookie banner, page views |
| `pages/`      | One file per page; `pages/admin/` for exec pages                |
| `components/` | Shared UI ([Components](components.md))                         |
| `lib/`        | API calls and page logic ("controllers")                        |
| `wrapped/`    | The [DEVS Wrapped](wrapped.md) slides                           |
| `config/`     | `feature-flags.json` ([Feature Flags](feature_flags.md))        |
| `data/`       | Bundled data, e.g. the team list                                |

## How pages load

- **Code:** every page except the landing page downloads only when someone opens it (`React.lazy` in `App.tsx`). Keep new pages lazy too.
- **Data:** pages get data with `api()` from `lib/api.ts`. It adds the exec's login token to `/api/admin/**` and `/api/me` calls, the only ones that need it.
- **Static pages:** Home, Landing, Team and About need no API calls. Their content is bundled.
- **After a deploy:** a tab that's still open reloads once if a page's file has gone.

## Pages

### Public

| Path                     | Page                              |
| ------------------------ | --------------------------------- |
| `/`, `/landing`          | `Landing`                         |
| `/home`                  | `Home`                            |
| `/join`                  | `Signup`: become a member         |
| `/events`                | `Events`                          |
| `/links`                 | `Links` ([Links](links.md))       |
| `/team`                  | `Team`                            |
| `/about`                 | `About`                           |
| `/sponsors`              | `Sponsors`                        |
| `/contact`               | `Contact`                         |
| `/wrapped`               | `Wrapped` ([Wrapped](wrapped.md)) |
| `/privacy-policy`        | `PrivacyPolicy`                   |
| `/terms`                 | `TermsAndConditions`              |
| `/qr-code`               | `QRCode`: sends people to `/join` |
| `/404`, anything unknown | `PageNotFound`                    |

### Execs only

The API checks the role in `profiles` on every request.

| Path                       | Page                                                       |
| -------------------------- | ---------------------------------------------------------- |
| `/admin/login`             | `AdminLogin`                                               |
| `/admin/reset-password`    | `AdminResetPassword`                                       |
| `/admin/dashboard`         | `AdminDashboard` (also any unknown `/admin/` path)         |
| `/admin/marketing-request` | `MarketingPortal` ([Marketing Portal](marketingPortal.md)) |
| `/admin/manage-links`      | `ManageLinks`                                              |
| `/admin/manage-events`     | `ManageEvents`                                             |
| `/admin/event-attendees`   | `EventsDashboard`                                          |
| `/admin/event-todo`        | `EventTodo`                                                |
| `/admin/members`           | `MemberRegistry`                                           |
| `/admin/tasks`             | `TaskTracker` ([Task Tracker](task_tracker.md))            |
| `/admin/audit-log`         | `AdminCMSAuditLog`: superusers only                        |

### Hidden

`/p/b/6/7` (`Pb`) and `/p/kartik` (`KartikGlazer`) are joke pages that aren't linked anywhere.

## The `lib/` folder

Each feature keeps its API calls and logic in one file. When you add to a feature, follow the file next to it.

| File                                                                                  | Feature                                          |
| ------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `api.ts`                                                                              | `api()`, `ApiError`, `fetchMe()`: every API call |
| `auth.ts`, `login.ts`, `adminDashboardController.ts`                                  | Logins and the exec check on admin pages         |
| `eventsController.ts`, `eventsRSVPController.ts`                                      | Events page and RSVP                             |
| `manageEventsController.ts`, `eventsDashboardController.ts`, `eventTodoController.ts` | Admin event pages                                |
| `memberSignup.ts`, `signupController.ts`, `degreeData.ts`                             | Join form                                        |
| `memberRegistryController.ts`                                                         | Member list and charts                           |
| `linksController.ts`                                                                  | Links pages                                      |
| `taskTrackerController.ts`                                                            | Task board                                       |
| `marketingPortalController.ts`                                                        | Marketing requests                               |
| `auditLogController.ts`                                                               | Audit log                                        |
| `wrapped*.ts`                                                                         | [DEVS Wrapped](wrapped.md)                       |
| `posthog.ts`, `analyticsPrivacy.ts`, `cookieConsentController.ts`                     | Analytics and cookie consent                     |
| `featureFlags.ts`, `pageNotFoundController.ts`                                        | Feature flags and the 404 page                   |
| `useImagePicker.ts`, `useMediaQuery.ts`                                               | Shared hooks                                     |

## Main database tables

| Table                                                                       | What it holds                              |
| --------------------------------------------------------------------------- | ------------------------------------------ |
| `profiles`                                                                  | Exec logins: `role`, `is_superuser`        |
| `members`, `student_degree`, `student_major`                                | Members and their degrees                  |
| `degrees`, `majors`, `degree_major`                                         | Degree and major lists for the join form   |
| `events`                                                                    | Events and their RSVP settings             |
| `events_rsvp`, `event_rsvp_pending_payments`                                | RSVPs and card payments waiting for Stripe |
| `links`                                                                     | The Links page                             |
| `tasks`, `task_comments`                                                    | The task board                             |
| `event_todo_items`, `event_todo_comments`, `event_notes`, `event_doc_links` | Event to-do pages                          |
| `marketing_requests`                                                        | Marketing requests                         |
| `admin_audit_log`                                                           | Every exec change, written by the database |

Uploaded files live in three Supabase storage buckets: `event-images`, `event-payments` (bank transfer screenshots, private) and `Links` (link icons). Only the API uploads to them.

## Commands

Run these from the repo root:

| Command          | What it does                                 |
| ---------------- | -------------------------------------------- |
| `pnpm dev`       | Database and API in Docker, plus the website |
| `pnpm dev:web`   | Just the website                             |
| `pnpm test`      | Website tests                                |
| `pnpm lint`      | Lint everything                              |
| `pnpm typecheck` | Type-check                                   |
| `pnpm build`     | Production build into `apps/web/dist`        |
| `pnpm graph`     | Redraw `kb/assets/dependency-graph.svg`      |

Setup steps: [Project Setup](setup.md).
