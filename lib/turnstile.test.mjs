import assert from "node:assert/strict";
import { test } from "node:test";
import { verifyTurnstile } from "./turnstile.js";

const testSecret = "1x0000000000000000000000000000000AA";
const expectedHost = "demo.localhost";
const expectedAction = "siteon_tenant";
const dummyResult = { success: true, hostname: "dummy-key-pass", action: "test" };
const matchingResult = { success: true, hostname: expectedHost, action: expectedAction };

function configure(t, { environment = "development", localHosts = "1", secret = testSecret } = {}) {
  const settings = { NODE_ENV: environment, SITEON_LOCAL_HOSTS: localHosts, TURNSTILE_SECRET_KEY: secret };
  const original = Object.fromEntries(Object.keys(settings).map(key => [key, process.env[key]]));
  t.after(() => {
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  Object.assign(process.env, settings);
}

test("local development with a documented test secret accepts dummy metadata only on success", async t => {
  configure(t);
  let result = dummyResult;
  t.mock.method(globalThis, "fetch", async () => Response.json(result));

  assert.equal(await verifyTurnstile("token", expectedHost, expectedAction), true);
  assert.equal(await verifyTurnstile("token", "localhost", "siteon_start"), true);
  result = { ...dummyResult, success: false };
  assert.equal(await verifyTurnstile("token", expectedHost, expectedAction), false);
});

for (const [name, settings] of [
  ["production with local hosts and a test secret", { environment: "production" }],
  ["development without local hosts", { localHosts: "0" }],
  ["development with local hosts and a non-test secret", { secret: "non-test-secret" }],
]) {
  test(`${name} requires both hostname and action to match`, async t => {
    configure(t, settings);
    let result = matchingResult;
    t.mock.method(globalThis, "fetch", async () => Response.json(result));

    assert.equal(await verifyTurnstile("token", expectedHost, expectedAction), true);
    result = { ...matchingResult, hostname: dummyResult.hostname };
    assert.equal(await verifyTurnstile("token", expectedHost, expectedAction), false);
    result = { ...matchingResult, action: dummyResult.action };
    assert.equal(await verifyTurnstile("token", expectedHost, expectedAction), false);
  });
}
