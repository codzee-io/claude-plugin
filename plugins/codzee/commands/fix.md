---
description: Fix the findings of the latest review, by Codzee or by Claude (uses no review)
argument-hint: "[review-id] [critical|major|minor]"
---

Arguments: "$ARGUMENTS". The first word is a review ID if it isn't a severity;
the severity word is the lowest severity to fix (default: `major`, which means critical and major).

1. Find the review to fix. This does not use a review.
   - With a review ID: call the Codzee `get_review` tool with it.
   - With no ID, and no Claude review (`/codzee:review` with the claude engine) of this repository in
     this conversation: call `get_review` with none to get this repository's latest Codzee review.
   - With no ID, and a Claude review in this conversation: call `get_settings` with `path` set to the
     current working directory and compare `last_codzee_review.reviewed_at` with the Claude review's
     `collected_at`. If there is no Codzee review, or it is older, use the findings of the latest Claude
     review as they are in this conversation, and don't call `get_review`. If the Codzee review is
     newer, call `get_review` with its `review_id`.
   - Say in one line which review you are fixing: Claude's or Codzee's (with its ID), and, when both
     exist, that it is the most recent.
2. For each finding at or above that severity:
   - Read the code at `file`, lines `startLine` (or `line`) to `line`
     (in a Claude review, the `file:line` it gives).
   - Confirm the problem is real. If it isn't, or the code has changed since the review, skip it and say why.
   - If a Codzee finding has a `suggestion`, it is the replacement for those lines: apply it if it still fits.
     A Claude finding's suggested fix may be a description: follow it if it is right. Otherwise write the smallest correct fix yourself.
3. Report what you fixed, what you skipped and why, and what is still open.
4. Do not start a new review to check the fixes. Mention the user can run
   `/codzee:review` if they want one (with Codzee it uses 1 editor review, with Claude none).
