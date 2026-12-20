# Anteena shared Gemini Vision service

This Cloudflare Worker gives the public GitHub Pages site a shared Gemini endpoint without putting a Gemini key in website JavaScript. The Worker code is ready, but **the shared service is not live until the site owner deploys it, configures the secret, and publishes the Worker URL in `dashboard/ai-config.js`**.

## Security first

The Gemini key previously posted in chat must be revoked. Create a replacement key in Google AI Studio and enter it only into Cloudflare as a Worker secret. Never commit a key, place it in `ai-config.js`, or send it in chat. The site owner pays Gemini usage charges.

## One-time deployment

Requirements: a Cloudflare account with Workers and Durable Objects enabled, Node.js/npm, and a Gemini API key.

1. From the repository root, authenticate Wrangler:

   ```sh
   npx wrangler login
   ```

2. Put the replacement Gemini key into Cloudflare's encrypted Worker secret store. Wrangler prompts for the value; do not add it to a command line or source file:

   ```sh
   npx wrangler secret put GEMINI_API_KEY --config cloudflare/wrangler.toml
   ```

3. Deploy the Worker and its Durable Object migration:

   ```sh
   npx wrangler deploy --config cloudflare/wrangler.toml
   ```

   Wrangler prints a `workers.dev` URL. Check its health endpoint at `<worker-url>/health` (it reports configuration state but never returns the key).

4. Set `sharedVisionEndpoint` in `dashboard/ai-config.js` to `<worker-url>/api/vision`. This URL is public configuration, not a secret. Publish that change to the GitHub Pages source branch so the browser calls the Worker. The PWA cache version must be bumped when publishing static asset changes.

## Protection and data flow

- Only the official Anteena Pages origin is allowed by default; update `ALLOWED_ORIGINS` only if the site origin changes.
- POST JSON only; question and context limits; up to four PNG/JPEG/WebP/GIF images, 12 MB combined and 17 MB total request.
- Gemini API key remains a Cloudflare Worker secret and is sent upstream in the `x-goog-api-key` header.
- Durable Object transactions enforce two fixed-window caps: 15 requests/hour per client IP and 120/hour across the entire site by default. Only a SHA-256 hash of the client IP is used for the per-client object name; raw IP addresses are not stored. Change limits in `cloudflare/wrangler.toml` if needed.
- The Worker fails closed if its Durable Object binding is missing. Provider errors do not include the secret in responses or logs.
- After explicit consent, image/context data goes from the browser to the Anteena Worker and then to Google Gemini. The UI labels results unverified; geometry alone is not solver output.

The static site cannot deploy a Worker or set Cloudflare secrets on the owner's behalf. Those account steps are required to activate shared AI for visitors; until the endpoint URL is configured, the per-user key and local-bridge options remain available.
