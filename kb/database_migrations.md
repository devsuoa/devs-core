# Database Migrations

Every change to the database (tables, columns, functions, triggers, policies, grants) is a SQL file in `db/migrations/`, run by [Flyway](https://documentation.red-gate.com/flyway). Don't change the database in the Supabase dashboard.

## How a migration ships

```mermaid
flowchart TD
    A[Write db/migrations/V..__name.sql] --> B[Open PR]
    B --> C{CI runs every migration<br/>on a fresh database}
    C -- fails --> A
    C -- passes --> D[Merge to main]
    D --> E[CI updates the dev database]
    E --> F[Tag a release v*]
    F --> G{Team lead approves}
    G -- approved --> H[CI updates production]
```

Flyway remembers which files each database has run (`flyway.flyway_schema_history`) and only runs new ones.

## Writing one

1. **Name the file** `db/migrations/V<YYYYMMDD>_<HHMM>__<what_it_does>.sql`, using the current date and 24-hour time. For example: `V20261018_1430__add_rsvp_status.sql`.
2. **Write plain SQL.** Names without a schema mean `public`.
3. **Open a PR.** CI builds a database from scratch with every migration, including yours.

## Rules

- **Never edit, rename or delete a merged migration.** Databases have already run it, and Flyway refuses changed files. To fix a mistake, add a new migration. CI blocks PRs that change merged ones.
- **Only the API touches tables.** The browser's database roles (`anon`, `authenticated`) can't read or write anything in `public`.
- **New tables:** turn on row level security, then grant the table to `api_app` and add an `api_app access` policy. `V20261026_0310__api_role.sql` shows how.
- **Never grant to `anon` or `authenticated`.** Anyone with the website's public key could read it.
- **No secrets.** Keys, passwords and webhook URLs don't go in migrations.

## Trying it locally

Optional, and needs Docker. CI tests every PR anyway. From the repo root:

```sh
docker run -d --name devs-db -e POSTGRES_PASSWORD=postgres -p 54322:5432 supabase/postgres:17.6.1.062
docker run --rm --network host -v "$PWD/db:/flyway/project" -w /flyway/project \
  -e FLYWAY_URL=jdbc:postgresql://localhost:54322/postgres -e FLYWAY_USER=postgres -e FLYWAY_PASSWORD=postgres \
  flyway/flyway:13.8.1 -configFiles=flyway.toml migrate
docker rm -f devs-db
```

## Files

| Path                                         | What it is                                                                          |
| -------------------------------------------- | ----------------------------------------------------------------------------------- |
| `db/migrations/`                             | The migrations, run in order                                                        |
| `db/migrations/V20261016_0000__baseline.sql` | The production database as it was when Flyway was added                             |
| `db/callbacks/beforeEachMigrate.sql`         | Resets `search_path` to `public` before each migration                              |
| `db/seed/dev_seed.sql`                       | Fake people and events for local Docker and tests. Never run it on a real database. |
| `db/flyway.toml`                             | Shared Flyway settings                                                              |
| `.github/workflows/database.yml`             | The CI steps above                                                                  |

## Not in migrations (yet)

These are set in each project's Supabase dashboard:

- **Storage buckets:** created by `V20261119_1035`. Their other settings are only in the dashboard.
- **Cron jobs** (`pg_cron`).
- **Auth settings and function secrets.**
- **The `marketing_webhook` on `marketing_requests`:** it contains a key, so it's not in the baseline.

## Setting up a new environment

An exec does this once per environment. Ask the internal projects lead for the connection secrets.

1. **GitHub environments:** `dev` and `production` each need the database connection secrets. Add the team lead as a required reviewer on `production`.
   - Use Supabase's **session pooler** connection, on port 5432. The direct connection only works over IPv6, which GitHub can't reach. The transaction pooler (port 6543) doesn't work with Flyway.
2. **Production baseline:** production already has the baseline schema, so it must be marked as done before the first run (Flyway's `baseline` command).
   - First check nobody has changed the database in the dashboard since 2026-10-16.
   - The production job refuses to run until this is done.
3. **Dev database:** a new, empty one needs no baseline. The first merge to `main` builds it.
4. **API login:** after `V20261026_0310` has run, give the `api_app` role a password once in the SQL editor and give it to the API's deployment. See [the API README](../apps/api/README.md).
