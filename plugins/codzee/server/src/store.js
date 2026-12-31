// Local state: the sign-in token, settings, last review per repository,
// and the change snapshot taken when each task starts.
// Everything lives in ~/.codzee/claude-code (or $CODZEE_HOME), readable only by the user.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";

export const HOME = process.env.CODZEE_HOME || path.join(os.homedir(), ".codzee", "claude-code");

const TOKEN_RE = /^czed_[A-Za-z0-9_-]{40,60}$/;

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
}

function readJSON(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return fallback;
  }
}

function writeFile(file, text) {
  ensureDir(path.dirname(file));
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, text, { mode: 0o600 });
  fs.renameSync(tmp, file);
}

const writeJSON = (file, data) => writeFile(file, JSON.stringify(data, null, 2));
const key = (text) => crypto.createHash("sha256").update(text).digest("hex").slice(0, 24);

// Token -------------------------------------------------------------------
const tokenFile = () => path.join(HOME, "token");

export function getToken() {
  try {
    const t = fs.readFileSync(tokenFile(), "utf8").trim();
    return TOKEN_RE.test(t) ? t : null;
  } catch {
    return null;
  }
}

export function setToken(token) {
  if (!TOKEN_RE.test(token)) throw new Error("Codzee sent a sign-in token in an unexpected format.");
  writeFile(tokenFile(), token);
}

export function clearToken() {
  fs.rmSync(tokenFile(), { force: true });
}

// Settings ----------------------------------------------------------------
// Each option can be set for one repository or for all repositories.
// A repository's own value wins; otherwise the all-repositories value; otherwise off.
const settingsFile = () => path.join(HOME, "settings.json");
const OPTIONS = ["autoReview", "reviewOnFinish"];

function readSettings() {
  const s = readJSON(settingsFile(), {});
  const all = {};
  for (const o of OPTIONS) if (typeof s[o] === "boolean") all[o] = s[o];
  const repos = s.repos && typeof s.repos === "object" ? s.repos : {};
  return { all, repos };
}

/** Effective settings for a repository root (or for all repositories when root is null). */
// `root` is the repository's main checkout (the same for all its worktrees). `checkout`, when it
// differs, is this worktree's own folder: settings saved for it before 1.1.0 still count.
export function getSettings(root = null, checkout = null) {
  const { all, repos } = readSettings();
  const own = { ...((checkout && checkout !== root && repos[checkout]) || {}), ...((root && repos[root]) || {}) };
  const out = {};
  const source = {};
  for (const o of OPTIONS) {
    if (typeof own[o] === "boolean") {
      out[o] = own[o];
      source[o] = "this repository";
    } else if (typeof all[o] === "boolean") {
      out[o] = all[o];
      source[o] = "all repositories";
    } else {
      out[o] = false;
      source[o] = "default";
    }
  }
  return { ...out, source };
}

/** Change settings for one repository (root) or for all repositories (root null). */
export function updateSettings(patch, root = null) {
  const { all, repos } = readSettings();
  const target = root ? { ...(repos[root] || {}) } : all;
  for (const o of OPTIONS) if (typeof patch[o] === "boolean") target[o] = patch[o];
  if (root) repos[root] = target;
  writeJSON(settingsFile(), { ...all, repos });
  return getSettings(root);
}

// Last review per repository ----------------------------------------------
const reviewFile = (root) => path.join(HOME, "reviews", `${key(root)}.json`);

export function getLastReview(root) {
  return readJSON(reviewFile(root), null);
}

export function saveLastReview(root, record) {
  writeJSON(reviewFile(root), { ...record, root, savedAt: new Date().toISOString() });
}

// State of the current task, per Claude session ------------------------------
// { root, fingerprint, head, edited, ranBash, at }
const turnFile = (sessionId) =>
  path.join(HOME, "sessions", `${key(String(sessionId || "default"))}.json`);

export function getTurn(sessionId) {
  return readJSON(turnFile(sessionId), null);
}

export function saveTurn(sessionId, state) {
  writeJSON(turnFile(sessionId), { ...state, at: Date.now() });
}

// No reviews left -----------------------------------------------------------------
// { account, until }: the signed-in account had none left, until its monthly reset. Lets the
// prompt hook skip asking Claude to announce a review, without asking Codzee. Kept per account (a hash of its token), so another sign-in isn't affected.
const noneLeftFile = () => path.join(HOME, "no-reviews-left.json");

export function noteReviewsLeft(token, me) {
  if (!token || !me) return;
  const until = Date.parse(me.resetsAt);
  if (me.left <= 0 && Number.isFinite(until)) writeJSON(noneLeftFile(), { account: key(token), until });
  else if (me.left > 0) fs.rmSync(noneLeftFile(), { force: true });
}

export function noReviewsLeft(token) {
  const n = readJSON(noneLeftFile(), null);
  return Boolean(token && n && n.account === key(token) && n.until > Date.now());
}

// Device sign-in in progress ---------------------------------------------------
// { deviceCode, userCode, url, interval, expiresAt }. The device code is a secret: 0600 file.
const pendingFile = () => path.join(HOME, "pending-sign-in.json");

export function getPendingSignIn() {
  const p = readJSON(pendingFile(), null);
  return p && typeof p.deviceCode === "string" && p.expiresAt > Date.now() ? p : null;
}

export function savePendingSignIn(pending) {
  writeJSON(pendingFile(), pending);
}

export function clearPendingSignIn() {
  fs.rmSync(pendingFile(), { force: true });
}
