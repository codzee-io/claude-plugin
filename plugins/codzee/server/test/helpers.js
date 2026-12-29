import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

export function tempDir(t, name = "codzee-test-") {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), name)));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

export function write(root, file, content) {
  const abs = path.join(root, file);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content);
}

export function git(root, ...args) {
  return execFileSync(
    "git",
    ["-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null", ...args],
    { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }
  );
}

/** A repository with one commit on main. */
export function makeRepo(t) {
  const root = tempDir(t, "codzee-repo-");
  git(root, "init", "-q", "-b", "main");
  write(root, "app.js", "one\ntwo\nthree\n");
  git(root, "add", "-A");
  git(root, "commit", "-q", "-m", "first");
  return root;
}

/** Pretend main was pushed to a remote, then start a branch from it. */
export function startBranch(root) {
  git(root, "remote", "add", "origin", "https://example.invalid/team/app.git");
  git(root, "update-ref", "refs/remotes/origin/main", "main");
  git(root, "switch", "-q", "-c", "feature");
}

/** A stand-in `claude` executable: a Node script with the given body. */
export function fakeClaude(t, body) {
  const dir = tempDir(t, "codzee-claude-");
  const file = path.join(dir, "claude");
  fs.writeFileSync(file, `#!${process.execPath}\n${body}\n`, { mode: 0o755 });
  return { dir, file };
}
