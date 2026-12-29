import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const home = fs.mkdtempSync(path.join(os.tmpdir(), "codzee-home-"));
process.env.CODZEE_HOME = home;
const { getSettings, updateSettings } = await import("../src/store.js");
const file = path.join(home, "settings.json");
const save = (s) => fs.writeFileSync(file, JSON.stringify(s));

test.beforeEach(() => fs.rmSync(file, { force: true }));
test.after(() => fs.rmSync(home, { recursive: true, force: true }));

test("engine defaults to codzee", () => {
  const s = getSettings("/repo");
  assert.equal(s.engine, "codzee");
  assert.equal(s.source.engine, "default");
  assert.equal(s.autoReview, false);
  assert.equal(s.reviewOnFinish, false);
});

test("settings saved by an older version keep working", () => {
  save({ autoReview: true, repos: { "/repo": { reviewOnFinish: true } } });
  const s = getSettings("/repo");
  assert.deepEqual([s.autoReview, s.reviewOnFinish, s.engine], [true, true, "codzee"]);
});

test("everywhere applies to every repository; a repository's own engine wins", () => {
  updateSettings({ engine: "auto" });
  updateSettings({ engine: "claude" }, "/repo");
  assert.equal(getSettings("/repo").engine, "claude");
  assert.equal(getSettings("/repo").source.engine, "this repository");
  assert.equal(getSettings("/other").engine, "auto");
  assert.equal(getSettings("/other").source.engine, "all repositories");
  updateSettings({ engine: "codzee" });
  assert.equal(getSettings("/repo").engine, "claude");
});

test("a repository can go back to codzee when everywhere is claude", () => {
  updateSettings({ engine: "claude" });
  updateSettings({ engine: "codzee" }, "/repo");
  assert.equal(getSettings("/repo").engine, "codzee");
  assert.equal(getSettings("/repo").source.engine, "this repository");
});

test("changing one setting leaves the others alone", () => {
  updateSettings({ autoReview: true }, "/repo");
  updateSettings({ engine: "claude" }, "/repo");
  const s = getSettings("/repo");
  assert.deepEqual([s.autoReview, s.engine], [true, "claude"]);
});

test("an invalid engine is ignored, in the file and in an update", () => {
  save({ engine: "auto", repos: { "/repo": { engine: "gpt" } } });
  assert.equal(getSettings("/repo").engine, "auto");
  updateSettings({ engine: "other" }, "/repo");
  assert.equal(getSettings("/repo").engine, "auto");
  save({ engine: true });
  assert.equal(getSettings("/repo").engine, "codzee");
});
