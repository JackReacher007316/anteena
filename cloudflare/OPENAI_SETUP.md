# Shared OpenAI vision service

The Image Review Desk can call this Cloudflare Worker so the OpenAI API key stays on the server. The Worker accepts image-review requests only from the configured Anteena Pages origin. The public website URL is configuration, not a secret.

Use this OpenAI setup for the current Worker. The sibling `README.md` contains older Gemini-specific instructions.

## Activate the service

Requirements: a Cloudflare account with Workers and Durable Objects enabled, an OpenAI API key with access to the configured vision-capable model, and Node.js/npm.

1. Authenticate Wrangler:

   ```sh
   npx wrangler login
   ```

2. Add the key directly to Cloudflare's encrypted Worker secret store. Wrangler prompts for the value; do not put the key on a command line, in a file, or in chat:

   ```sh
   npx wrangler secret put OPENAI_API_KEY --config cloudflare/wrangler.toml
   ```

3. Deploy the Worker and Durable Object migration:

   ```sh
   npx wrangler deploy --config cloudflare/wrangler.toml
   ```

   Wrangler prints the public Worker URL. Check `<worker-url>/health`; the response reports whether the key and rate limiter are configured but never returns the key.

4. Set `sharedVisionEndpoint` in `dashboard/ai-config.js` to the Worker URL ending in `/api/vision`, then publish the dashboard files to the GitHub Pages source branch. Bump the service-worker cache version when publishing static asset changes.

## Safeguards and data flow

- The Worker checks the exact allowed website origin and rejects cross-origin requests from other sites.
- Durable Object limits remain 15 requests per client IP per hour and 120 requests total per hour. Client IPs are SHA-256 hashed for per-IP limiter identifiers; raw IP addresses are not stored.
- Inputs are limited to four PNG/JPEG/WebP/GIF images, 12 MB combined, 16,000 characters of context, and a 17 MB request body.
- Requests are sent to OpenAI only after the user enables the Image Review Desk's explicit consent. The shared key is never sent to or stored in the browser.
- The service has an owner-paid OpenAI quota. These public endpoints are rate-limited but not user-authenticated; set appropriate billing limits in the OpenAI account and monitor usage.
- The model's analysis is an inference, not a CST solver result. The Worker rejects malformed or incomplete JSON output and does not return provider error bodies or secrets.

## Local verification

Run the Worker contract tests from the repository root:

```sh
node --test tests/test_cloudflare_ai_worker.mjs
```

The GitHub Pages site cannot securely hold or proxy the shared API key by itself. A deployed Worker, the server-side secret, and the public endpoint URL are all required before shared AI becomes active.
