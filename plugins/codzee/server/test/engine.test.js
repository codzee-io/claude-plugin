import test from "node:test";
import assert from "node:assert/strict";
import { resolveEngine } from "../src/engine.js";
import { fakeClaude } from "./helpers.js";

const windows = process.platform === "win32" && "uses an executable script";
const PRO = { loggedIn: true, authMethod: "claude.ai", apiProvider: "firstParty", subscriptionType: "pro" };
const PRIVATE = {
  email: "someone@private.example",
  orgId: "0f0f0f0f-aaaa-bbbb-cccc-121212121212",
  orgName: "Very Private Org",
};

const printing = (value) => `process.stdout.write(${JSON.stringify(typeof value === "string" ? value : JSON.stringify(value))});`;

async function auto(t, value) {
  return resolveEngine("auto", { command: fakeClaude(t, printing(value)).file });
}

for (const plan of ["pro", "max", "ultra", "team", "enterprise"]) {
  test(`auto: a claude.ai login on ${plan} means claude`, { skip: windows }, async (t) => {
    const r = await auto(t, { ...PRO, subscriptionType: plan });
    assert.equal(r.resolved, "claude");
    assert.match(r.reason, new RegExp(plan, "i"));
  });
}

const { subscriptionType, ...NO_PLAN } = PRO;
const { apiProvider, ...NO_PROVIDER } = PRO;
const codzeeCases = {
  "API key": { loggedIn: true, authMethod: "api_key", apiProvider: "firstParty" },
  "API key that still carries a plan": { ...PRO, authMethod: "api_key" },
  "auth token": { loggedIn: true, authMethod: "oauth_token", apiProvider: "firstParty" },
  "cloud provider": { loggedIn: true, authMethod: "third_party", apiProvider: "bedrock" },
  "cloud provider that still carries a plan": { ...PRO, apiProvider: "vertex" },
  "signed out": { loggedIn: false, authMethod: "none", apiProvider: "firstParty" },
  "loggedIn is not a boolean": { ...PRO, loggedIn: "true" },
  "missing subscriptionType": NO_PLAN,
  "missing apiProvider": NO_PROVIDER,
  "unknown plan": { ...PRO, subscriptionType: "free" },
  "plan named like an object property": { ...PRO, subscriptionType: "constructor" },
  "plan that is not text": { ...PRO, subscriptionType: ["pro"] },
  "bad JSON": "{ not json",
  "empty output": "",
  "JSON null": "null",
};
for (const [name, value] of Object.entries(codzeeCases)) {
  test(`auto: ${name} means codzee`, { skip: windows }, async (t) => {
    const r = await auto(t, value);
    assert.equal(r.resolved, "codzee");
    assert.ok(r.reason.length > 0);
  });
}

test("auto: a failing command means codzee, even if it printed a plan", { skip: windows }, async (t) => {
  const { file } = fakeClaude(t, `${printing(PRO)} process.exitCode = 1;`);
  assert.equal((await resolveEngine("auto", { command: file })).resolved, "codzee");
});

test("auto: a timeout means codzee, without waiting for the command", { skip: windows }, async (t) => {
  // The grandchild keeps stdout open after the command itself is killed.
  const { file } = fakeClaude(
    t,
    `require("child_process").spawn(process.execPath, ["-e", "setTimeout(() => {}, 4000)"], { stdio: "inherit" }); setTimeout(() => {}, 4000);`
  );
  const start = Date.now();
  const r = await resolveEngine("auto", { command: file, timeoutMs: 300 });
  assert.equal(r.resolved, "codzee");
  assert.match(r.reason, /in time/);
  assert.ok(Date.now() - start < 2500);
});

test("auto: claude not installed means codzee", async () => {
  const r = await resolveEngine("auto", { command: "/nonexistent/claude" });
  assert.equal(r.resolved, "codzee");
  assert.match(r.reason, /not found/);
});

test("the command is run without a shell, as claude auth status --json", { skip: windows }, async (t) => {
  const { file } = fakeClaude(
    t,
    `const ok = process.argv.slice(2).join(" ") === "auth status --json";
     process.stdout.write(JSON.stringify(ok ? ${JSON.stringify(PRO)} : {}));`
  );
  assert.equal((await resolveEngine("auto", { command: file })).resolved, "claude");
});

test("a chosen engine is used as it is, without running claude", async () => {
  for (const engine of ["claude", "codzee"]) {
    const r = await resolveEngine(engine, { command: "/nonexistent/claude" });
    assert.equal(r.resolved, engine);
    assert.doesNotMatch(r.reason, /not found/);
  }
});

test("email, organization and unknown values never appear in the result", { skip: windows }, async (t) => {
  const outputs = [
    await auto(t, { ...PRO, ...PRIVATE }),
    await auto(t, { ...PRO, ...PRIVATE, subscriptionType: PRIVATE.email }),
    await auto(t, { ...PRO, ...PRIVATE, authMethod: PRIVATE.orgName }),
    await auto(t, { ...PRO, ...PRIVATE, apiProvider: PRIVATE.orgId }),
    await auto(t, `${JSON.stringify(PRIVATE)} trailing`),
    await resolveEngine("auto", {
      command: fakeClaude(t, `process.stderr.write(${JSON.stringify(JSON.stringify(PRIVATE))}); process.exitCode = 1;`).file,
    }),
  ];
  for (const r of outputs) {
    assert.deepEqual(Object.keys(r).sort(), ["reason", "resolved"]);
    for (const secret of Object.values(PRIVATE)) assert.ok(!JSON.stringify(r).includes(secret), JSON.stringify(r));
  }
});
