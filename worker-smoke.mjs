import assert from "node:assert/strict";
import worker from "../src/index.js";

const origin = "https://govprep-test.workers.dev";
const assets = { fetch: async () => new Response("static asset", { status: 200 }) };
const env = { ASSETS: assets, GEMINI_API_KEY: "test-only-key" };

async function call(path, { method = "GET", headers = {}, body } = {}, bindings = env) {
  return worker.fetch(new Request(origin + path, { method, headers, body }), bindings);
}

let res = await call("/api/health");
assert.equal(res.status, 200);
assert.equal((await res.json()).model, "gemini-3.5-flash-lite");

res = await call("/api/ai", {
  method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ messages: [{ role: "user", content: "হ্যালো" }] })
}, { ASSETS: assets });
assert.equal(res.status, 503);

res = await call("/api/ai", {
  method: "POST", headers: { "content-type": "application/json" }, body: "{"
});
assert.equal(res.status, 400);

res = await call("/api/ai", {
  method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ messages: [] })
});
assert.equal(res.status, 400);

res = await call("/api/ai", {
  method: "POST", headers: { origin: "https://attacker.example", "content-type": "application/json" },
  body: JSON.stringify({ messages: [{ role: "user", content: "হ্যালো" }] })
});
assert.equal(res.status, 403);

res = await call("/");
assert.equal(res.status, 200);
assert.equal(await res.text(), "static asset");

// Mock Gemini so the test never needs a real API key or network access.
const originalFetch = globalThis.fetch;
globalThis.fetch = async (url, options) => {
  assert.match(String(url), /models\/gemini-3\.5-flash-lite:generateContent$/);
  assert.equal(options.headers["x-goog-api-key"], "test-only-key");
  return new Response(JSON.stringify({
    candidates: [{ content: { parts: [{ text: "নমস্কার! আমি সাহায্য করতে পারি।" }] } }]
  }), { status: 200, headers: { "content-type": "application/json" } });
};
try {
  res = await call("/api/ai", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ messages: [{ role: "user", content: "হ্যালো" }] })
  });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).reply, "নমস্কার! আমি সাহায্য করতে পারি।");
} finally {
  globalThis.fetch = originalFetch;
}
console.log("Worker smoke tests passed.");
