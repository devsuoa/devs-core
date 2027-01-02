# Notes for AI agents

Read [kb/home.md](kb/home.md) first, and follow [kb/commit_guidelines.md](kb/commit_guidelines.md).

**Before every push**, add a line to [kb/CHANGELOG.md](kb/CHANGELOG.md) under the current month, as its own commit (`doc: update the changelog`). Follow the format at the top of that file: date, type, what changed in 2 sentences at most, then the Linear task ID. Also add the PR number and commit hash to older lines that are missing them.

**Comments:** only add one if it is critical for a future agent to understand the code or its context. Explain why, never what: if deleting it wouldn't lead someone to break something, leave it out. When you change code, update or delete the comments about it.
