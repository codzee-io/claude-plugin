---
description: Fix the findings of a Codzee review (uses no review)
argument-hint: "[review-id] [critical|major|minor]"
---

Arguments: "$ARGUMENTS". Always pass `path` = the current working directory. The first word is a review ID if it isn't a severity;
the severity word is the lowest severity to fix (default: `major`, which means critical and major).

1. Call the Codzee `get_review` tool with `path`, and the review ID, or with none to get this
   repository's latest review. This does not use a review.
   If `status` is `failed`, say the review failed and show `message`; there is nothing to fix, but never say the code
   has no issues. If it is still running, say `/codzee:fix` in a minute will get it. Stop in both cases.
2. For each finding at or above that severity:
   - Read the code at `file`, lines `startLine` (or `line`) to `line`.
   - Confirm the problem is real. If it isn't, or the code has changed since the review, skip it and say why.
   - If the finding has a `suggestion`, it is the replacement for those lines: apply it if it still fits;
     otherwise write the smallest correct fix yourself.
3. Report what you fixed, what you skipped and why, and what is still open.
4. Do not start a new Codzee review to check the fixes. A `/codzee:fix` task is not reviewed: don't write that Codzee
   is reviewing these changes, unless you were told in this task to end your answer with that line. Mention the user can run
   `/codzee:review` if they want one (it uses 1 editor review).
