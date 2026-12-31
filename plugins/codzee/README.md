# Codzee for Claude Code

Review your changes with [Codzee](https://www.codzee.io) from Claude Code: sign in once in
the browser, then review before you push.

## Install

In Claude Code:

```
/plugin marketplace add codzee-io/claude-plugin
/plugin install codzee@codzee
```

Then run `/codzee:login`. Your browser opens Codzee:

- **Device sign-in** (when codzee.io supports it): check the code shown in Claude Code matches
  the page and click **Connect**. Claude Code picks up the sign-in by itself; nothing to paste.
  Never share the code or link: Codzee will never send you one.
- **Otherwise:** sign in, choose the workspace, click Connect, copy the sign-in code and paste it
  into Claude Code. The code works once, for 10 minutes.

No API key needed. What codzee.io needs for device sign-in: [docs/device-sign-in.md](https://github.com/codzee-io/claude-plugin/blob/main/docs/device-sign-in.md).

## Commands

| Command | What it does | Uses a review? |
|---|---|---|
| `/codzee:login` | Sign in through the browser | No |
| `/codzee:logout` | Sign out, on Codzee and on this computer | No |
| `/codzee:status` | Account, editor reviews left this month, settings | No |
| `/codzee:review [all\|committed\|uncommitted]` | Review your changes (default `all`) | **Yes, 1** |
| `/codzee:show [review-id]` | Show every finding of the latest (or a given) review in full | No |
| `/codzee:fix [review-id] [critical\|major\|minor]` | Fix the findings of the latest (or a given) review | No |
| `/codzee:settings [auto-review\|review-on-finish] [on\|off] [everywhere]` | Turn the automatic options on or off, for this repo or all | No |

Every review result ends with how many reviews are left, for example
*"14 of 20 editor reviews left this month, resets 1 January"*.

## Limits

Editor reviews are counted per developer per calendar month. Your monthly limit comes from your
Codzee account; `/codzee:status` shows it, for example *"20 of 20 editor reviews left this month"*.
The plugin saves them:

- Changes that were already reviewed are never sent again: you get the earlier result, free.
- A review is refused before anything is sent when none are left.
- A review that fails is not counted.

## Automatic options (both off by default)

Each can be turned on for one repository, or for all of them with `everywhere`
(a repository's own setting wins):

- **Automatic reviews** (`/codzee:settings auto-review on [everywhere]`): when you ask Claude to
  review your code, it may start a Codzee review itself, once per task, after the changes are done.
- **Review on finish** (`/codzee:settings review-on-finish on [everywhere]`): when a task in which
  Claude changed code finishes, Codzee reviews the files that task changed **once**, including any
  commits Claude made during the task, and shows a short list: one line per finding on the lines the
  task changed (findings elsewhere in those files are counted, and `/codzee:show` lists them all).
  Claude ends its answer with a line saying the review is running, since the findings arrive about a
  minute after it answers. Never after each edit, never for changes you made before the task (unless
  Claude commits them), never for a branch switch or pull, never twice for the same changes, and never for the fixes
  `/codzee:fix` makes. You decide whether to run `/codzee:fix`. If the review takes more than about 2 minutes, `/codzee:show` shows it later.

## What is sent

The diff of the chosen changes, the full contents of the
changed files (including new files git doesn't track yet), and the repository's remote address
with any password or token removed. Files whose names show they usually hold secrets (`.env`,
`prod.env`, `*.pem`, `id_rsa`, `.npmrc`, `secrets.yml`, `*.tfvars`, …), binary files and symlinks are
never sent. The filter goes by file name only: a password written into a normal source file is sent
with that file. A file over 5 MB, or with a diff over 100,000 characters, is left out and named, and
the rest is reviewed.

For review on finish, the plugin also stores a copy of each file that differs from HEAD when a task starts or ends (your own uncommitted files too) in the repository's
own git object store (as `git stash` does; not for secret-looking files, files over 5 MB, or past
200 files or 20 MB per task), so it can tell which lines the task changed. Nothing from it is sent.

The sign-in token is stored in `~/.codzee/claude-code/token`, readable only by you, and is never
shown to Claude. You can see and revoke each signed-in editor in Codzee under
Settings → Your account.

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `CODZEE_API_URL` | `https://api.codzee.io` | API address |
| `CODZEE_WEB_URL` | `https://www.codzee.io` | Sign-in page address |
| `CODZEE_SIGNIN_SCHEME` | `claude-code` | Editor name sent to the sign-in page |
| `CODZEE_OPEN_BROWSER` | on | `0` never opens a browser for sign-in (for SSH or headless machines) |
| `CODZEE_HOME` | `~/.codzee/claude-code` | Where the token, settings and last reviews are kept |

## Requirements

- Node.js 18 or newer, and git, on your `PATH`
- A Codzee account and workspace; the repository must be connected to Codzee
  (found from its git remotes: `origin` first, then `upstream`, then any other)

## Development

```bash
cd plugins/codzee/server
npm install
npm run build            # bundles src/ into dist/index.js (MCP server) and dist/hook.js (hooks); commit dist/
cd ../../..
claude plugin validate ./plugins/codzee
claude --plugin-dir ./plugins/codzee
```

## License

MIT
