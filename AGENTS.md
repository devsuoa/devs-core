# Notes for AI agents

Read [kb/home.md](kb/home.md) first, and follow [kb/commit_guidelines.md](kb/commit_guidelines.md).

**Before every push**, add a line to [kb/CHANGELOG.md](kb/CHANGELOG.md) under the current month, as its own commit (`doc: update the changelog`). Say what the PR changed in 2 sentences at most, and end with its Linear task ID, e.g. `(DV-11)`.

**Comments:** only add one if it is critical for a future agent to understand the code or its context. Explain why, never what: if deleting it wouldn't lead someone to break something, leave it out. When you change code, update or delete the comments about it.
