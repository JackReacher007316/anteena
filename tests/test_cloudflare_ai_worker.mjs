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
    OPENAI_API_KEY: "server-secret-test-only",
    OPENAI_MODEL: "gpt-4o-mini",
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

test("health reports configuration state without returning the OpenAI key", async () => {
  const response = await worker.fetch(makeRequest("/health", { method: "GET" }), env());
  const result = await response.json();
  assert.equal(response.status, 200);
  assert.equal(result.configured, true);
  assert.equal(JSON.stringify(result).includes("server-secret-test-only"), false);
});

test("rejects vision requests when the server-side OpenAI key is absent", async () => {
  const configuration = env();
  delete configuration.OPENAI_API_KEY;
  const response = await worker.fetch(makeRequest("/api/vision", { body: { question: "Review" } }), configuration);
  assert.equal(response.status, 503);
  assert.match((await response.json()).message, /shared OpenAI key is not configured/);
});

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

test("forwards a multiview request to OpenAI and never returns the server key", async t => {
  const originalFetch = globalThis.fetch;
  let providerRequest;
  globalThis.fetch = async (url, options) => {
    providerRequest = { url: String(url), options };
    return new Response(JSON.stringify({
      model: "gpt-4o-mini",
      choices: [{ message: { content: JSON.stringify(analysis) } }],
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
  assert.equal(result.provider, "OpenAI");
  assert.equal(result.model, "gpt-4o-mini");
  assert.deepEqual(result.analysis, analysis);
  assert.equal(providerRequest.url, "https://api.openai.com/v1/chat/completions");
  assert.equal(providerRequest.options.headers.Authorization, "Bearer server-secret-test-only");
  const sent = JSON.parse(providerRequest.options.body);
  assert.equal(sent.messages[0].role, "system");
  assert.equal(sent.response_format.type, "json_object");
  assert.equal(sent.messages[1].content.length, 3);
  assert.equal(sent.messages[1].content[1].image_url.url, "data:image/png;base64,aGVsbG8=");
  assert.equal(sent.messages[1].content[2].image_url.url, "data:image/jpeg;base64,d29ybGQ=");
  assert.equal(JSON.stringify(result).includes("server-secret-test-only"), false);
});

test("reports only a generic error when the OpenAI provider rejects a key", async t => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    error: { code: "invalid_api_key", message: "server-secret-test-only is invalid" },
  }), { status: 401 });
  t.after(() => { globalThis.fetch = originalFetch; });

  const response = await worker.fetch(makeRequest("/api/vision", { body: { question: "Review" } }), env());
  const result = await response.json();
  assert.equal(response.status, 502);
  assert.match(result.message, /Check the server-side key/);
  assert.equal(JSON.stringify(result).includes("server-secret-test-only"), false);
  assert.equal(JSON.stringify(result).includes("invalid_api_key"), false);
});

test("applies the configured per-IP hourly cap before contacting OpenAI", async t => {
  const originalFetch = globalThis.fetch;
  let providerCalls = 0;
  globalThis.fetch = async () => {
    providerCalls += 1;
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(analysis) } }] }), { status: 200 });
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const configuration = env();
  configuration.RATE_LIMIT_PER_HOUR = "1";
  const first = await worker.fetch(makeRequest("/api/vision", { body: { question: "Review" } }), configuration);
  const second = await worker.fetch(makeRequest("/api/vision", { body: { question: "Review again" } }), configuration);
  assert.equal(first.status, 200);
  assert.equal(second.status, 429);
  assert.equal(providerCalls, 1);
});

test("per-IP rejected requests do not consume the site-wide hourly quota", async t => {
  const originalFetch = globalThis.fetch;
  let providerCalls = 0;
  globalThis.fetch = async () => {
    providerCalls += 1;
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(analysis) } }] }), { status: 200 });
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const configuration = env();
  configuration.RATE_LIMIT_PER_HOUR = "1";
  configuration.GLOBAL_RATE_LIMIT_PER_HOUR = "10";
  const request = (ip, question) => makeRequest("/api/vision", {
    body: { question },
    headers: { "CF-Connecting-IP": ip },
  });
  assert.equal((await worker.fetch(request("203.0.113.10", "First request"), configuration)).status, 200);
  for (let attempt = 0; attempt < 9; attempt += 1) {
    assert.equal((await worker.fetch(request("203.0.113.10", "Over-limit request"), configuration)).status, 429);
  }
  assert.equal((await worker.fetch(request("203.0.113.11", "Different client"), configuration)).status, 200);
  assert.equal(providerCalls, 2);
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
