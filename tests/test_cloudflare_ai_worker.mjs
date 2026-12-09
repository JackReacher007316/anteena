import assert from "node:assert/strict";
import test from "node:test";
import worker, { AiRateLimiter } from "../cloudflare/worker.mjs";

const ORIGIN = "https://jackreacher007316.github.io";
const analysis = {
  input_category: "cst_geometry",
  antenna_identification: { primary_type: "patch" },
  extracted_metrics: { min_s11_db: null },
  graphs_to_render: [],
  engineering_suggestions: [],
  cst_next_steps: ["Run CST solver with a frequency sweep."],
};

function env() {
  const counters = new Map();
  const rateLimiter = {
    idFromName(name) { return name; },
    get(id) {
      return { async fetch(_url, options) {
        const { limit } = JSON.parse(options.body);
        const next = (counters.get(id) || 0) + 1;
        if (next > limit) return Response.json({ allowed: false });
        counters.set(id, next);
        return Response.json({ allowed: true });
      } };
    },
  };
  return {
    ALLOWED_ORIGINS: ORIGIN,
    GEMINI_API_KEY: "server-secret-test-only",
    GEMINI_MODEL: "gemini-2.5-flash",
    RATE_LIMIT_PER_HOUR: "15",
    GLOBAL_RATE_LIMIT_PER_HOUR: "120",
    AI_RATE_LIMITER: rateLimiter,
  };
}

function makeRequest(path, { method = "POST", origin = ORIGIN, body, headers = {} } = {}) {
  return new Request(`https://worker.test${path}`, {
    method,
    headers: { Origin: origin, ...(body ? { "Content-Type": "application/json" } : {}), "CF-Connecting-IP": "203.0.113.10", ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
}

test("refuses untrusted website origins", async () => {
  const response = await worker.fetch(makeRequest("/api/vision", { origin: "https://attacker.example", body: { question: "test" } }), env());
  assert.equal(response.status, 403);
  assert.equal((await response.json()).status, "error");
});

test("answers CORS preflight for the public site only", async () => {
  const response = await worker.fetch(makeRequest("/api/vision", { method: "OPTIONS" }), env());
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), ORIGIN);
});

test("forwards a multiview request to Gemini and never returns the server key", async t => {
  const originalFetch = globalThis.fetch;
  let providerRequest;
  globalThis.fetch = async (url, options) => {
    providerRequest = { url: String(url), options };
    return new Response(JSON.stringify({
      modelVersion: "gemini-2.5-flash",
      candidates: [{ content: { parts: [{ text: JSON.stringify(analysis) }] } }],
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const response = await worker.fetch(makeRequest("/api/vision", { body: {
    question: "Review geometry and result plot",
    context: { note: "User target is 2.4 GHz" },
    image_data_urls: ["data:image/png;base64,aGVsbG8=", "data:image/jpeg;base64,d29ybGQ="],
  } }), env());
  const result = await response.json();
  assert.equal(response.status, 200);
  assert.equal(result.status, "ok");
  assert.equal(result.provider, "Google Gemini");
  assert.deepEqual(result.analysis, analysis);
  assert.ok(providerRequest.url.includes("gemini-2.5-flash:generateContent"));
  assert.equal(providerRequest.options.headers["x-goog-api-key"], "server-secret-test-only");
  const sent = JSON.parse(providerRequest.options.body);
  assert.equal(sent.contents[0].parts.length, 3);
  assert.equal(sent.contents[0].parts[1].inlineData.mimeType, "image/png");
  assert.equal(JSON.stringify(result).includes("server-secret-test-only"), false);
});

test("rejects malformed image data before calling the provider", async () => {
  const response = await worker.fetch(makeRequest("/api/vision", { body: {
    question: "Review", image_data_urls: ["data:image/svg+xml;base64,PHN2Zz4="]
  } }), env());
  assert.equal(response.status, 400);
  assert.match((await response.json()).message, /PNG, JPEG, WebP, or GIF/);
});

test("fails closed if Durable Object rate-limit binding is missing", async () => {
  const configuration = env();
  delete configuration.AI_RATE_LIMITER;
  const response = await worker.fetch(makeRequest("/api/vision", { body: { question: "Review" } }), configuration);
  assert.equal(response.status, 503);
  assert.match((await response.json()).message, /Durable Object rate-limit binding/);
});

test("Durable Object rate limiter caps concurrent-window requests", async () => {
  const values = new Map();
  const storage = {
    async transaction(callback) {
      const tx = { get: async key => values.get(key), put: async (key, value) => values.set(key, value) };
      return callback(tx);
    },
  };
  const limiter = new AiRateLimiter({ storage });
  const request = () => limiter.fetch(new Request("https://limiter.internal/check", {
    method: "POST", body: JSON.stringify({ limit: 1, windowSeconds: 3600 }),
  }));
  assert.deepEqual(await (await request()).json(), { allowed: true });
  assert.deepEqual(await (await request()).json(), { allowed: false });
});
