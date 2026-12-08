# CareerFit Worker

This Worker is **not deployed** with the GitHub Pages site. The static site stays rule-based until you deploy this Worker, put its URL in `config.js` (`workerUrl`) or in the app Settings, and opt in.

It does three jobs:

- `POST /api/ai` proxies an opt-in request to an OpenAI-compatible chat endpoint. The API key is a Worker secret. It is never in the website.
- `POST /api/insights` and `GET /api/insights` store anonymous department notes in Cloudflare D1. New notes are `pending`. `GET` returns only `published` notes.
- `POST /api/early-access` stores a name, email, and optional department in D1. It does not send email. The website’s mailto link works before this is deployed.
- `GET` and `POST /api/moderate` need the `MODERATOR_KEY` secret in the `X-Moderator-Key` header.

Free-tier pieces used: Workers and D1. No KV. Rate limits live in the `rate_limit` table (AI 15/hour, insights 8/hour, early access 5/hour, moderation 30/hour, per IP).

## 1. Install Wrangler

From this folder:

```bash
npm install wrangler@4
npx wrangler login
```

## 2. Create the D1 database

```bash
npx wrangler d1 create careerfit
```

Copy the `database_id` from that command into `wrangler.jsonc`, replacing `00000000-0000-0000-0000-000000000000`. Deploy will not attach a real database until that id is the one Wrangler printed.

Apply the schema:

```bash
npx wrangler d1 migrations apply careerfit --remote
```

For local development:

```bash
npx wrangler d1 migrations apply careerfit --local
```

## 3. Set secrets

Do not put keys in `wrangler.jsonc`, `config.js`, or the git history. `wrangler secret put` prompts for the value. Do not pass the secret as a command-line argument.

```bash
npx wrangler secret put LLM_API_KEY
npx wrangler secret put MODERATOR_KEY
```

`LLM_API_KEY` is sent as `Authorization: Bearer` to the chat completions URL. `MODERATOR_KEY` is the moderation password.

For `npx wrangler dev`, copy `.dev.vars.example` to `.dev.vars` and fill the same names there. `.dev.vars` is gitignored.

## 4. Choose the model endpoint

`wrangler.jsonc` sets:

- `LLM_BASE_URL` default `https://api.openai.com/v1`
- `LLM_MODEL` default `gpt-4o-mini`
- `ALLOWED_ORIGINS` includes `https://careerfitai.com` and local dev servers

The Worker calls `{LLM_BASE_URL}/chat/completions` unless the base URL already ends in `/chat/completions`. Any OpenAI-compatible HTTPS API works (OpenAI, Groq, OpenRouter, and similar). Change `LLM_BASE_URL` and `LLM_MODEL` in `wrangler.jsonc` before deploy if you are not using OpenAI. Redirects are not followed, so the key is not sent to a different host by a 3xx response.

Add any extra site origin to `ALLOWED_ORIGINS` (comma-separated, no spaces required). `http://localhost` and `http://127.0.0.1` with a port are allowed by the code for local testing.

## 5. Deploy

```bash
npx wrangler deploy
```

Do this only after `LLM_API_KEY` is set if you want AI calls to succeed. You can deploy earlier: `/api/health` reports `ai: false` and `/api/ai` returns 503. The website then keeps the rule-based engine.

Copy the `*.workers.dev` URL into `/config.js` as `workerUrl` if you want every visitor to be able to reach it. Leave `workerUrl` as `''` if each person should paste the URL in the app’s Settings instead. Either way, AI calls require the Settings opt-in checkbox. Insight publishing and early-access storage use the URL without the AI checkbox.

Until `workerUrl` is set, the live site must keep saying AI assist is off. Do not change the landing page to claim AI is running just because the Worker exists.

## 6. Moderate insights

List the pending queue (the header value is your moderator secret; prefer an environment variable so it is not written into a script you commit):

```bash
curl -s -H "X-Moderator-Key: $MODERATOR_KEY" https://YOUR-WORKER.workers.dev/api/moderate
```

Publish or reject:

```bash
curl -s -X POST -H "X-Moderator-Key: $MODERATOR_KEY" -H "content-type: application/json" \
  -d '{"id":"INSIGHT_ID","status":"published"}' \
  https://YOUR-WORKER.workers.dev/api/moderate
```

`status` is `published` or `rejected`. Rejected and pending notes are not returned by `GET /api/insights`.

A `ca.gov` email (including subdomains such as `dds.ca.gov`) stores only the domain in `verified_domain`. The local part is discarded. Any other address is rejected. The field is optional.

## 7. Read early-access rows

These rows contain email addresses. Do not commit the output.

```bash
npx wrangler d1 execute careerfit --remote --command "SELECT id, created_at, name, email, department FROM early_access ORDER BY created_at DESC LIMIT 20"
```

The website does not email these people. Mail to `p.bugriyev@gmail.com` is the path that works with no Worker.

## Privacy

This code logs the path, status, and record id. It does not log resume text, comments, or email addresses. The LLM provider still receives the text of an AI request when someone opts in. Insight posts do not include the resume.

## Local check

```bash
npx wrangler dev
```

Point the app Settings URL at the local `http://127.0.0.1:8787` origin (the app allows that host) and use Check connection. Health should return `{"ok":true,"ai":true,"insights":true}` once both the key and D1 are available.
