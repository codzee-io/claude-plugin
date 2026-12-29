---
description: Choose the review engine, and turn automatic reviews and review-on-finish on or off, for this repository or everywhere
argument-hint: "[engine auto|claude|codzee | auto-review|review-on-finish on|off] [everywhere]"
---

Arguments: "$ARGUMENTS". Always pass `path` = the current working directory.

- With no arguments: call the Codzee `get_settings` tool and show all three settings for this
  repository, and where each comes from (`set_for`: this repository, all repositories, or the default).
  For the engine, also show `resolved_engine` and `engine_reason` when `engine` is `auto`.
- `engine auto|claude|codzee`: call `update_settings` with `engine` set to that word.
- `auto-review on|off`: call `update_settings` with `autoReview` true or false.
- `review-on-finish on|off`: call `update_settings` with `reviewOnFinish` true or false.
- Add `everywhere` at the end to change it for all repositories (`everywhere: true`);
  without it, the change is for this repository only. A repository's own setting wins
  over the all-repositories one.
- Anything else: show the usage:
  `/codzee:settings engine auto|claude|codzee [everywhere]`
  `/codzee:settings auto-review|review-on-finish on|off [everywhere]`

After a change, say whether it applies to this repository or to all repositories, show all
three settings, and explain in one line each:
- **Engine**: what `/codzee:review` uses. `codzee` (the default): Codzee's servers, 1 editor review each.
  `claude`: Claude in this Claude Code session; nothing is sent to Codzee, no editor review is used, and it
  counts toward the user's own Claude usage (or API bill, with an API key). `auto`: `claude` when Claude Code
  is signed in with a Claude plan, otherwise `codzee`.
- **Automatic reviews**: Claude may start a Codzee review by itself when you ask it to review code,
  once per task after the changes are done.
- **Review on finish**: when a task in which Claude changed code finishes, Codzee reviews
  those changes once (including any commits Claude made) and shows what it found. Never after
  each edit, never for changes only you made, never twice for the same changes. If the
  review takes more than about 2 minutes, you get its ID to check later with `/codzee:fix`.

Automatic reviews and review on finish always use Codzee, whatever the engine.
Both are off by default, because each review uses one of your monthly editor reviews
(the limit comes from the account). After changing one of those two, call `status` and show the
`reviews_left` line (if signed in).
