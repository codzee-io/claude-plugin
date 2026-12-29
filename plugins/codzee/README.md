# Codzee for Claude Code

Review your changes with [Codzee](https://www.codzee.io) from Claude Code: sign in once in
the browser, then review before you push. Or let Claude do the review in your own Claude Code
session, without a Codzee account.

## Install

In Claude Code:

```
/plugin marketplace add codzee-io/claude-plugins
/plugin install codzee@codzee
```

To review with Codzee, run `/codzee:login` (a review by Claude doesn't need it). Your browser opens Codzee:

- **Device sign-in** (when codzee.io supports it): check the code shown in Claude Code matches
  the page and click **Connect**. Claude Code picks up the sign-in by itself; nothing to paste.
  Never share the code or link: Codzee will never send you one.
- **Otherwise:** sign in, choose the workspace, click Connect, copy the sign-in code and paste it
  into Claude Code. The code works once, for 10 minutes.

No API key needed. What codzee.io needs for device sign-in: [docs/device-sign-in.md](https://github.com/codzee-io/claude-plugins/blob/main/docs/device-sign-in.md).

## Commands

| Command | What it does | Uses a review? |
|---|---|---|
| `/codzee:login` | Sign in through the browser | No |
| `/codzee:logout` | Sign out, on Codzee and on this computer | No |
| `/codzee:status` | Account, editor reviews left this month, settings | No |
| `/codzee:review [all\|committed\|uncommitted] [claude\|codzee]` | Review your changes (default `all`), with the engine you type or the one in your settings | **Yes, 1** with Codzee; no with Claude |
| `/codzee:fix [review-id] [critical\|major\|minor]` | Fix the findings of the latest review, by Codzee or by Claude in this conversation (or of a given Codzee review) | No |
| `/codzee:settings engine auto\|claude\|codzee [everywhere]` | Choose the review engine, for this repo or all | No |
| `/codzee:settings [auto-review\|review-on-finish] [on\|off] [everywhere]` | Turn the automatic options on or off, for this repo or all | No |

Every Codzee review result ends with how many reviews are left, for example
*"14 of 20 editor reviews left this month, resets 1 January"*.

## Review engines

| | `codzee` (default) | `claude` |
|---|---|---|
| Who reviews | Codzee's servers | Claude, as a read-only agent in your own Claude Code session |
| What it uses | 1 editor review | Your own Claude usage: it counts toward your Claude plan's limits, or your API bill if you use an API key |
| Codzee sign-in | Needed | Not needed |
| Where your code goes | To Codzee (see [What is sent](#what-is-sent)) | To the model provider your Claude Code already uses; nothing to Codzee |
| Git remote | Needed | Only for `committed`; without one, `all` covers the uncommitted changes |

Choose one with `/codzee:settings engine auto|claude|codzee [everywhere]` (a repository's own setting
wins), or for a single run by typing it: `/codzee:review claude`. If an engine fails, you are told why
and offered the other one; the plugin never switches by itself.

**`auto`** uses `claude` when Claude Code is signed in to claude.ai with a Pro, Max, Ultra, Team or
Enterprise plan, and `codzee` in every other case: an API key, a cloud provider, or when it can't
tell. To find out, the plugin runs `claude auth status --json` on your computer and looks only at
whether you are signed in, how, with which provider and on which plan. That answer also has your email
and organization: the plugin never logs, saves or sends them. It never reads your Claude credentials.

## Limits

Editor reviews are counted per developer per calendar month. Your monthly limit comes from your
Codzee account; `/codzee:status` shows it, for example *"20 of 20 editor reviews left this month"*.
The plugin saves them:

- Changes that were already reviewed are never sent again: you get the earlier result, free.
- A review is refused before anything is sent when none are left.
- A review that fails is not counted.

## Automatic options (both off by default)

Both always use Codzee, whatever the engine setting.

Each can be turned on for one repository, or for all of them with `everywhere`
(a repository's own setting wins):

- **Automatic reviews** (`/codzee:settings auto-review on [everywhere]`): when you ask Claude to
  review your code, it may start a Codzee review itself, once per task, after the changes are done.
- **Review on finish** (`/codzee:settings review-on-finish on [everywhere]`): when a task in which
  Claude changed code finishes, Codzee reviews those changes **once**, including any commits Claude
  made during the task. Never after each edit, never for changes only you made, never twice for the
  same changes. The findings are shown to you with the reviews left; you decide whether to run
  `/codzee:fix`. If the review takes more than about 2 minutes, you get its ID to check later.

## What is sent

**With Codzee**, to Codzee: the diff of the chosen changes, the full contents of the
changed files (including new files git doesn't track yet), and the repository's remote address
with any password or token removed. Files that look like they hold secrets (`.env`, `*.pem`,
`id_rsa`, `.npmrc`, …), binary files and symlinks are never sent.

**With Claude**, nothing goes to Codzee. The agent reads the diff and the code around it, and Claude Code
sends that to your model provider like anything else in your session. The same secret-looking files, binary
files and symlinks are left out of the diff and listed in the result, and the agent is told not to open them.
To block those files completely, add
[`Read` deny rules](https://code.claude.com/docs/en/permissions) to your Claude Code settings.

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
- For Codzee reviews: a Codzee account and workspace; the repository must be connected to Codzee
  (found from the `origin` or `upstream` remote)

## Development

```bash
cd plugins/codzee/server
npm install
npm run build            # bundles src/ into dist/index.js (MCP server) and dist/hook.js (hooks); commit dist/
npm test                 # run after the build: some tests use dist/
cd ../../..
claude plugin validate ./plugins/codzee
claude --plugin-dir ./plugins/codzee
```

## License

MIT
