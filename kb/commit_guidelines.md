# Commits, Branches and PRs

Every change goes through a pull request. Don't push to `main`.

## Commit messages

`type: what changed`, all lowercase, with no full stop at the end.

| Type      | Use it for                     | Example                           |
| --------- | ------------------------------ | --------------------------------- |
| `feat`    | Something new                  | `feat: add construction page`     |
| `fix`     | A bug fix                      | `fix: member signups not loading` |
| `improve` | Making something better        | `improve: refactor landing page`  |
| `chore`   | Upkeep, e.g. updating packages | `chore: update dependencies`      |
| `doc`     | Docs                           | `doc: add commit guidelines`      |

No AI co-author lines (Claude, ChatGPT, Codex): a Git hook refuses them.

## Branch names

Use the branch name Linear gives you: open the task and press `Ctrl/Cmd + Shift + .` to copy it. For example:

`baljot/dv-11-add-construction-page`

One task per branch.

## Pull requests

- Give it a clear title ending with the task ID, e.g. `feat: add construction page (DV-11)`.
- Keep it small and focused.
- Add a line to the [changelog](CHANGELOG.md) as its own commit before you push.
- Only the repo owner can approve and merge into `main`. Pushing again after approval needs a new approval.
- PRs are only ever squash merged. After yours merges, start your next branch from the latest `main`.

GitHub enforces this on `main`: no direct pushes, no force pushes and no deleting it.
