// Which engine does a review: Claude, in the user's own Claude Code session, or Codzee's servers.
// "auto" asks Claude Code how it is signed in. Only four fields of the answer are looked at;
// it also holds the user's email and organization, which must never be logged, saved,
// returned or sent. So nothing from the answer, stderr or an error message is ever passed on:
// every reason below is fixed text, and a plan is named only from PLANS.
import { execFile } from "node:child_process";

const TIMEOUT_MS = 5_000;

// Claude plans that include Claude Code.
const PLANS = ["pro", "max", "ultra", "team", "enterprise"];

const codzee = (reason) => ({ resolved: "codzee", reason });

// Runs `claude auth status --json`. Returns { stdout } or { failure }.
function readAuthStatus(command, timeoutMs) {
  return new Promise((resolve) => {
    let child;
    // A timer of our own: execFile's waits for the output to close, which another process can hold open.
    const timer = setTimeout(() => {
      resolve({ failure: "Claude Code didn't say how it is signed in in time" });
      child?.kill("SIGKILL");
      child?.stdout?.destroy();
      child?.stderr?.destroy();
    }, timeoutMs);
    const finish = (result) => {
      clearTimeout(timer);
      resolve(result);
    };
    try {
      child = execFile(
        command,
        ["auth", "status", "--json"],
        { encoding: "utf8", maxBuffer: 1024 * 1024, windowsHide: true, shell: false },
        (err, stdout) => {
          if (!err) return finish({ stdout });
          finish({
            failure:
              err.code === "ENOENT"
                ? "the claude command was not found"
                : "Claude Code isn't signed in, or couldn't say how it is",
          });
        }
      );
      child.stdin?.end();
    } catch {
      finish({ failure: "the claude command couldn't be run" });
    }
  });
}

function fromAuthStatus(stdout) {
  let status;
  try {
    status = JSON.parse(stdout);
  } catch {
    status = null;
  }
  if (!status || typeof status !== "object") return codzee("Claude Code's sign-in status couldn't be read");
  const { loggedIn, authMethod, apiProvider, subscriptionType } = status;
  if (loggedIn !== true) return codzee("Claude Code isn't signed in with a Claude plan");
  if (authMethod !== "claude.ai" || apiProvider !== "firstParty") {
    return codzee("Claude Code uses an API key, a token or a cloud provider, not a Claude plan");
  }
  // subscriptionType is undocumented: anything unexpected means codzee.
  const plan = PLANS.find((p) => p === subscriptionType);
  if (!plan) return codzee("Claude Code didn't report a Claude plan this plugin knows");
  return { resolved: "claude", reason: `Claude Code is signed in with a Claude ${plan} plan` };
}

/** The engine a review will use for the `engine` setting: { resolved, reason }. */
export async function resolveEngine(engine, { command = "claude", timeoutMs = TIMEOUT_MS } = {}) {
  if (engine !== "auto") return { resolved: engine, reason: `the engine setting is ${engine}` };
  const { stdout, failure } = await readAuthStatus(command, timeoutMs);
  return failure ? codzee(failure) : fromAuthStatus(stdout);
}
