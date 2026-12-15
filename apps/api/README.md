# DEVS API

The only service that reads and writes the DEVS database and file storage. The website calls
this API instead of talking to Supabase tables, storage or edge functions. Supabase is still
used for logging in (Auth), Postgres and Storage.

**Status (December 2026):** the feature endpoints are being rebuilt one page at a time. Done:
links, sign-up and degrees, the member list, events (public and admin), RSVPs, attendees, event
to-dos, tasks and marketing requests. Still to come: the contact and sponsor forms.

Java 25, Spring Boot 4, plain SQL through `JdbcClient`. Database changes live in
[`db/migrations`](../../db/migrations) and are applied by Flyway in CI, never by the API.

## Run it locally

With Docker:

```sh
docker compose up --build        # from the repo root
```

This starts a Supabase Postgres on `localhost:54330`, applies every migration, loads fake data
from [`db/seed/dev_seed.sql`](../../db/seed/dev_seed.sql), and runs the API on
`http://localhost:8080`. `docker compose down -v` wipes it.

There's no Supabase Auth in the local stack, so mint a token for one of the seeded users:

```sh
curl localhost:8080/api/links
curl -H "Authorization: Bearer $(apps/api/scripts/dev-token.sh admin)" localhost:8080/api/admin/links
```

`pnpm dev` proxies `/api` to `localhost:8080`, so the website's public pages work against the
local API. Admin pages need a real login: point the API at the shared dev Supabase project
instead (set `SUPABASE_URL` and `SUPABASE_JWT_SECRET` to the dev project's values).

Without Docker, use the Maven wrapper with Java 25 installed: `./mvnw spring-boot:run`, with the
environment variables below pointing at the dev database.

## Tests

```sh
./mvnw verify
```

The integration tests start a Supabase Postgres with Testcontainers, so they need Docker; without
it they're skipped. CI always runs them. `SecurityMatrixTest` walks every endpoint and checks that
anonymous callers get 401 and non-admins get 403, so a new endpoint is covered automatically.

## Configuration

| Variable                                           | What it is                                                                                                                                         |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DB_URL`, `DB_USER`, `DB_PASSWORD`                 | Postgres connection. Connect as `api_app` (see below), never `postgres`.                                                                           |
| `SUPABASE_URL`                                     | The project's URL, e.g. `https://<ref>.supabase.co`. Tokens must be issued by `<url>/auth/v1`.                                                     |
| `SUPABASE_JWT_SECRET`                              | Legacy HS256 JWT secret. Leave empty if the project uses signing keys (JWKS).                                                                      |
| `SUPABASE_SERVICE_ROLE_KEY`                        | Server-only key for Storage and inviting execs. Never put it in the website's env.                                                                 |
| `SITE_URL`                                         | The website's address, used for Stripe and invite redirects.                                                                                       |
| `CORS_ALLOWED_ORIGINS`                             | Comma-separated origins allowed to call the API.                                                                                                   |
| `STORAGE_MODE`                                     | `supabase` (default) or `local` (Docker dev).                                                                                                      |
| `EMAIL_MODE`, `RESEND_API_KEY`, `CONTACT_EMAIL_TO` | `resend` sends mail; `log` only logs it.                                                                                                           |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`       | Card payments. Webhook: `/api/webhooks/stripe`, sent `checkout.session.*` and `charge.refunded`.                                                   |
| `FORWARD_HEADERS_STRATEGY`                         | `native` behind a proxy, so rate limits and group code blocks see real IPs. Also set the proxy's ranges as trusted, or visitors can fake their IP. |

### The `api_app` database role

Migration `V20261026_0310__api_role.sql` creates `api_app` with grants on exactly the tables the
API uses. It has no password until you set one, once per project, in the SQL editor:

```sql
alter role api_app with password '<generate a long random one>';
```

Then connect through the session pooler as `api_app.<project ref>`.

## How a request is handled

1. CORS, security headers, and a per-IP rate limit on public writes (sign up, RSVP, contact).
2. A bearer token, if sent, must be a Supabase user access token for this project: valid
   signature, issuer, audience `authenticated`, role `authenticated`, not expired.
3. The caller's role is read from `public.profiles` on every request. Nothing in the token or
   request body can make someone an admin.
4. `SecurityConfig` decides who may call each path. Anything not listed is denied.
5. Request bodies are validated (types, sizes, formats) before any code runs.
6. Writes run in a transaction that first tells Postgres who the caller is (`ActorContext`), so the
   existing audit triggers keep recording the real person.
7. Errors come back as `{ status, code, detail }`. No stack traces, SQL or internal names.

## Endpoints

**Public** (no login):

- `GET /api/health`
- `GET /api/links`: the links page
- `GET /api/degrees`, `GET /api/degrees/{degreeId}/majors`: choices for the join form
- `POST /api/members`: join the club. An email or student ID that's already a member gets 409.
- `GET /api/events`: published events, without internal columns (sign-up sheet, bank details)
- `POST /api/events/{eventId}/rsvps`: RSVP to a free event
- `POST /api/events/{eventId}/rsvps/bank-transfer`: RSVP to a paid event by bank transfer. Multipart:
  an `rsvp` JSON part and a `proof` screenshot, saved to the private `event-payments` bucket.
- `POST /api/events/{eventId}/rsvps/checkout`: RSVP to a paid event by card. Returns a Stripe
  `checkout_url`; the RSVP is saved when the webhook says it's paid.
- `POST /api/webhooks/stripe` (Stripe-signed)
- `GET /api/files/public/{bucket}/**`: only with `STORAGE_MODE=local`, standing in for Supabase's
  public image links. Payment screenshots are never served here.

All three RSVP endpoints run the same checks (`RsvpRules`): the event is published, the leader is a
member and hasn't RSVP'd, the group size is allowed, there are enough seats, and the answers match
the event's questions. They answer 400/409 with a `code` the website switches on (`not_a_member`,
`already_rsvped`, `not_enough_spots`, `group_rsvp_disabled`, `group_too_large`, `invalid_answers`).
Others show the API's own message: `event_over`, `payment_in_progress`, `proof_reused`,
`invalid_group_code`, `code_locked`.

**Logged in:** `GET /api/me`.

**Execs** (`/api/admin/**`, any exec):

- Links: `GET`, `POST`, `PUT /{id}`, `DELETE /{id}`, `PUT /order` under `/api/admin/links`
- Uploads: `POST /api/admin/uploads/event-image`, `POST /api/admin/uploads/link-icon`
- Members: `GET /api/admin/members`, every member with their degrees and majors
- Events: `GET`, `POST`, `PUT /{id}`, `DELETE /{id}` under `/api/admin/events`. Deleting an event
  also deletes its RSVPs and to-dos, and its image.
- Group codes: `GET`/`POST /api/admin/events/{eventId}/group-codes`, `POST /api/admin/group-codes/{id}/expire`,
  `DELETE /api/admin/events/{eventId}/group-code-lockout` (clears networks blocked after wrong codes on this event)
- Attendees: `GET /api/admin/rsvps` (optional `?event_id=`; cancelled RSVPs left out), `PATCH /api/admin/rsvps/{id}/present`,
  `POST /api/admin/rsvps/{id}/cancel`,
  `GET /api/admin/rsvps/{id}/payment-proof` (the bank transfer screenshot, never cached)
- Event to-dos: `GET`/`POST /api/admin/events/{eventId}/todos` (the default items are added the
  first time), `PATCH`/`DELETE /api/admin/todos/{id}`, `GET`/`POST /api/admin/todos/{id}/comments`,
  `GET`/`PUT /api/admin/events/{eventId}/note`, `GET`/`POST /api/admin/events/{eventId}/doc-links`,
  `DELETE /api/admin/doc-links/{id}`
- Tasks: `GET`/`POST /api/admin/tasks`, `PUT /api/admin/tasks/{id}`, `POST /api/admin/tasks/{id}/archive`,
  `PUT /api/admin/tasks/lanes` (drag and drop, all or nothing), `GET`/`POST /api/admin/tasks/{id}/comments`,
  `PATCH`/`DELETE /api/admin/task-comments/{id}`, and `GET /api/admin/admins` (for the assignee list)
- Marketing requests: `POST /api/admin/marketing-requests` saves the request and adds a marketing task

Task rules: execs see and change only their own team's tasks. The `president` and `senior_advisor`
teams see and change every team's. Another team's task answers 404, and creating or moving a task
to another team gives 403. Only a comment's author can edit it; the author or a superuser can
delete it.

**Superusers:** `/api/admin/audit-log/**` (view and restore) and `/api/admin/users/invite`.

A card RSVP waits in `event_rsvp_pending_payments` until Stripe's webhook says it's paid. The webhook
then re-runs the RSVP checks and saves the RSVP. If a check fails by then (say the event filled up
while they were paying), the payment is marked `failed` with that reason (e.g. `not_enough_spots`),
so an admin can refund it. The card total is price × seats plus `STRIPE_CARD_FEE_PERCENT` and
`STRIPE_CARD_FEE_FIXED`, the same formula the RSVP popup shows.

New endpoints go on the public list in `SecurityConfig` or under `/api/admin/`. `SecurityMatrixTest`
fails for anything else.
