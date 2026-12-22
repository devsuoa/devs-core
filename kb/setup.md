# Project Setup

How to get the website and API running on your computer.

## What you need

- **Node.js 24**
- **pnpm**: run `corepack enable` and the right version is set up for you. Don't use npm, because it ignores `pnpm-lock.yaml`.
- **Git**
- **Docker**: runs the local database and API. Only needed for `pnpm dev`.

## Getting started

```bash
git clone https://github.com/devsuoa/devs-core.git
cd devs-core
pnpm install
pnpm dev
```

- `pnpm install` also sets up the Git hooks.
- `pnpm dev` starts the database and API in Docker, then the website at http://localhost:5173.
- Ask the internal projects lead for the `apps/web/.env` values.
- `pnpm dev:web` starts only the website (pages that load data won't work).
- `pnpm dev:stop` stops Docker.

Run every `pnpm` command from the repo root. A map of the folders is in the [Repository overview](repository_overview.md).

## Git hooks

These run on their own:

- **When you commit:** ESLint and Prettier fix your staged files.
- **When you write the message:** it must follow the [commit guidelines](commit_guidelines.md), and AI co-author lines are refused.
- **When you push:** AI agents (Claude Code, Cursor, Codex and others) are blocked from pushing by themselves. If you've told yours to push, it reruns as `ALLOW_AGENT_PUSH=1 git push`.

## Useful commands

| Command          | What it does                               |
| ---------------- | ------------------------------------------ |
| `pnpm lint`      | Lint everything (`pnpm lint:fix` fixes it) |
| `pnpm format`    | Format everything with Prettier            |
| `pnpm typecheck` | Type-check                                 |
| `pnpm test`      | Website tests                              |
| `pnpm graph`     | Redraw the dependency graph                |

The dependency graph (`kb/assets/dependency-graph.svg`) doesn't update by itself. Redraw it in its own PR, because two PRs that both change it conflict.

## Tests

**Website:** `pnpm test`. No Docker needed.

- **Where tests go:** next to the file they test, named `*.test.ts` or `*.test.tsx`.
- **Tools:** Vitest and Testing Library.
- **Page tests usually:**
  - mock `Header`, `Footer` and `BinaryBackground`;
  - mock `lib/api`, `lib/auth` and `lib/featureFlags`;
  - render the page in a `MemoryRouter`.

**API:** `./mvnw verify` in `apps/api`. Needs Docker: the tests start a real database, run every migration and load the dev seed. GitHub runs them on every PR that touches `apps/api` or `db`. More in [the API README](../apps/api/README.md#tests).

## Getting work

Tasks are on **Linear**. Pick one up there, move it along as you work, and use its branch name and ID (e.g. `DV-11`) as described in [Commits, Branches and PRs](commit_guidelines.md).
