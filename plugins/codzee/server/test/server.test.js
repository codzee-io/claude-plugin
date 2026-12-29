// Runs the built server (dist/), as Claude Code does. Run `npm run build` first.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { fakeClaude, makeRepo, tempDir, write } from "./helpers.js";

const SERVER = fileURLToPath(new URL("../dist/index.js", import.meta.url));
const windows = process.platform === "win32" && "uses an executable script";
const PRIVATE = { email: "someone@private.example", orgId: "0f0f-private-id", orgName: "Very Private Org" };
const PRO = { loggedIn: true, authMethod: "claude.ai", apiProvider: "firstParty", subscriptionType: "pro", ...PRIVATE };

// Starts the server signed out of Codzee, with a listener in place of Codzee's address.
async function start(t, auth = PRO) {
  const requests = [];
  const codzee = http.createServer((req, res) => {
    requests.push(req.url);
    res.writeHead(500).end();
  });
  await new Promise((r) => codzee.listen(0, "127.0.0.1", r));
  t.after(() => codzee.close());
  const home = tempDir(t, "codzee-home-");
  const { dir } = fakeClaude(t, `process.stdout.write(${JSON.stringify(JSON.stringify(auth))});`);
  const url = `http://127.0.0.1:${codzee.address().port}`;
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [SERVER],
    stderr: "pipe",
    env: { PATH: `${dir}${path.delimiter}${process.env.PATH}`, CODZEE_HOME: home, CODZEE_API_URL: url, CODZEE_WEB_URL: url, CODZEE_OPEN_BROWSER: "0" },
  });
  let output = "";
  transport.stderr.on("data", (d) => (output += d));
  const client = new Client({ name: "test", version: "0" });
  await client.connect(transport);
  t.after(() => client.close());
  const call = async (name, args) => {
    const r = await client.callTool({ name, arguments: args });
    output += JSON.stringify(r);
    return { error: r.isError === true, text: r.content.map((c) => c.text), json: () => JSON.parse(r.content[0].text) };
  };
  return { client, call, home, requests, output: () => output };
}

const filesIn = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? filesIn(p) : [fs.readFileSync(p, "utf8")];
  });

test("signed out of Codzee: engine settings, status and local changes all work, with no request", { skip: windows }, async (t) => {
  const s = await start(t);
  const root = makeRepo(t);
  write(root, "app.js", "one\nchanged\nthree\n");
  write(root, ".env", "KEY=SECRET_VALUE_123\n");

  let r = (await s.call("get_settings", { path: root })).json();
  assert.deepEqual([r.engine, r.resolved_engine, r.set_for.engine], ["codzee", "codzee", "default"]);

  await s.call("update_settings", { engine: "codzee", everywhere: true, path: root });
  await s.call("update_settings", { engine: "auto", path: root });
  r = (await s.call("get_settings", { path: root })).json();
  assert.deepEqual([r.engine, r.resolved_engine, r.set_for.engine], ["auto", "claude", "this repository"]);
  assert.match(r.engine_reason, /pro plan/);

  r = (await s.call("status", { path: root })).json();
  assert.equal(r.signed_in, false);
  assert.equal(r.settings.resolved_engine, "claude");

  const changes = await s.call("local_changes", { path: root, scope: "uncommitted" });
  assert.equal(changes.error, false);
  assert.deepEqual(changes.json().skipped.secrets, [".env"]);
  assert.match(changes.text[1], /^\s*2 \+changed$/m);
  assert.equal((await s.call("local_changes", { path: root, scope: "uncommitted", page: 9 })).error, true);

  assert.deepEqual(s.requests, []);
  assert.ok(!s.output().includes("SECRET_VALUE_123"));
  // Nor is anything private from `claude auth status` returned, logged or saved.
  const everything = [s.output(), ...filesIn(s.home)].join("\n");
  for (const secret of Object.values(PRIVATE)) assert.ok(!everything.includes(secret));
});

test("an API key resolves auto to codzee", { skip: windows }, async (t) => {
  const s = await start(t, { loggedIn: true, authMethod: "api_key", apiProvider: "firstParty", ...PRIVATE });
  const root = makeRepo(t);
  const r = (await s.call("update_settings", { engine: "auto", path: root })).json();
  assert.deepEqual([r.settings.engine, r.settings.resolved_engine], ["auto", "codzee"]);
});

test("get_settings gives the time of the last Codzee review, without a request", { skip: windows }, async (t) => {
  const s = await start(t);
  const root = makeRepo(t);
  const { createHash } = await import("node:crypto");
  const name = createHash("sha256").update(root).digest("hex").slice(0, 24);
  write(s.home, `reviews/${name}.json`, JSON.stringify({ id: "rev1", status: "done", savedAt: "2026-12-01T10:00:00.000Z" }));
  const r = (await s.call("get_settings", { path: root })).json();
  assert.deepEqual(r.last_codzee_review, { review_id: "rev1", status: "done", reviewed_at: "2026-12-01T10:00:00.000Z" });
  assert.deepEqual(s.requests, []);
});

test("the versions agree", async (t) => {
  const s = await start(t);
  const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), "utf8"));
  const { version } = read("../package.json");
  assert.equal(s.client.getServerVersion().version, version);
  assert.equal(read("../package-lock.json").version, version);
  assert.equal(read("../../.claude-plugin/plugin.json").version, version);
  assert.equal(read("../../../../.claude-plugin/marketplace.json").plugins[0].version, version);
});
