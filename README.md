# LendLoop

Borrow what you need. Lend what you don’t.

LendLoop is a neighborhood tool-lending board built with Next.js App Router, TypeScript, Clerk, Convex, and n8n.

## Current status

Phases 1–4 are merged into `main` (PRs #10 to #17) and the app is deployed at https://lendloop-shelf.vercel.app, including the multipage workspace (dashboard, marketplace, tool pages, listings, requests, profile, admin). Current test counts are in [docs/TESTING.md](docs/TESTING.md) and in the latest GitHub Actions run.

Implemented:
- Live, privacy-minimal public catalog and category filtering
- Clerk sign-in integration and Convex-backed user provisioning
- Owner-scoped listing create/edit/remove and date-based borrow requests
- Lender approval/decline, borrower/lender returns, and admin controls
- Convex authorization, inclusive date conflict checks, and security headers
- HSTS, a report-only Content Security Policy with a sanitized reporting sink, and best-effort per-IP throttling on the public diagnostic endpoints
- Per-account Convex write caps (50 active listings, 20 open requests) as abuse guards
- Atomic lifecycle notification events and scheduled Convex delivery actions
- Direction-specific HMAC-SHA256 signatures, five-minute timestamp validation, and per-attempt idempotent acknowledgements
- Bounded retries (five attempts), acknowledgement timeouts, and participant-visible delivery activity
- Daily n8n overdue reminder workflow, cached/idempotent daily batch requests, and expired receipt cleanup
- Sanitized n8n failure monitor and local loopback-only Docker Compose configuration

Not yet verified:
- A full signed-in session against the hosted Clerk development instance; a Clerk production instance is still needed before real launch
- A live n8n process, imported/activated workflows, and actual webhook round trips
- External notification delivery (the current workflow intentionally logs mock notifications only)
- Enforced (nonce-based) CSP after report-only tuning, managed edge rate limiting, and production secret rotation

See [docs/TESTING.md](docs/TESTING.md) for the exact tested/mocked/untested matrix.

## Prerequisites

- Node.js 22 and npm
- Docker with the Compose plugin for local n8n
- A Clerk development application with the Convex JWT integration enabled
- Either a Convex account or the anonymous local deployment flow below

## Local application setup

1. Install dependencies:

   ```sh
   npm ci
   ```

2. Create the local environment file:

   ```sh
   cp .env.example .env.local
   ```

3. Fill the Clerk values in `.env.local`. Do not paste secrets into chat, tickets, workflow JSON, or source files.

4. Configure Convex:

   **Hosted development deployment**

   ```sh
   npx convex dev
   npx convex env set CLERK_JWT_ISSUER_DOMAIN <your-clerk-frontend-api-url>
   npx convex env set ADMIN_CLERK_IDS <comma-separated-clerk-user-ids>
   ```

   **Anonymous local deployment**

   ```sh
   CONVEX_AGENT_MODE=anonymous npx convex dev
   ```

   In a second terminal, set the Clerk issuer and admin allowlist using the same `CONVEX_AGENT_MODE=anonymous` prefix. The local backend uses ports 3210 and 3211 and stores state under ignored `.convex/`. It is not a hosted deployment.

5. Start Next.js:

   ```sh
   npm run dev
   ```

Clerk sign-in requires real development keys and the matching JWT issuer. Hiding authentication UI is never an authorization boundary; protected Convex functions enforce access themselves.

## Local n8n automation

The checked-in workflows use a mock notifier: they log opaque event/loan/recipient IDs and acknowledge completion. They do not send email or contact real users.

1. Create a local n8n environment file and generate three independent secrets:

   ```sh
   cp .env.n8n.example .env.n8n
   openssl rand -hex 32
   openssl rand -hex 32
   openssl rand -hex 32
   ```

   Set the three generated values in `.env.n8n`:
   - `N8N_ENCRYPTION_KEY`: n8n's at-rest credential encryption key.
   - `LENDLOOP_WEBHOOK_SECRET`: Convex-to-n8n HMAC secret.
   - `N8N_CONVEX_HMAC_SECRET`: n8n-to-Convex HMAC secret.

2. Set the matching values in the local Convex environment. Use the same secret values as above, but map them to the opposite-side variable names:

   ```sh
   CONVEX_AGENT_MODE=anonymous npx convex env set CONVEX_TO_N8N_HMAC_SECRET <same-value-as-LENDLOOP_WEBHOOK_SECRET>
   CONVEX_AGENT_MODE=anonymous npx convex env set N8N_TO_CONVEX_HMAC_SECRET <same-value-as-N8N_CONVEX_HMAC_SECRET>
   CONVEX_AGENT_MODE=anonymous npx convex env set N8N_WEBHOOK_URL http://127.0.0.1:5678/webhook/lendloop-event
   ```

   For a hosted Convex deployment, set these without the anonymous prefix and use an HTTPS n8n URL reachable by that Convex deployment. Do not expose a local n8n editor or create a public tunnel just to make hosted callbacks work.

3. Validate and start n8n:

   ```sh
   npm run n8n:config
   npm run n8n:up
   ```

   The editor is bound to `127.0.0.1:5678`. The default `N8N_CONVEX_BASE_URL` points from the n8n container to the anonymous local Convex site URL at `http://host.docker.internal:3211`.

4. Import the three version-controlled workflows:

   ```sh
   npm run n8n:import:events
   npm run n8n:import:overdue
   npm run n8n:import:errors
   ```

   In the n8n editor, activate **LendLoop - Signed lifecycle notifications** and **LendLoop - Daily overdue reminders**. Set **LendLoop - Automation failure monitor** as the error workflow in the relevant workflow settings. Confirm each workflow's webhook path and timezone before activation.

5. Keep the event notifier and daily schedule enabled only after both HMAC secrets and the matching Convex environment variables are set. The daily workflow runs at 08:00 UTC and requests up to 100 overdue loans per day. Convex retries unacknowledged reminders through the signed event webhook as a fallback.

**Local-only security note:** the Compose file allows Code nodes to read environment variables because the self-hosted workflow uses HMAC secrets in Code nodes. This local configuration assumes a single trusted n8n administrator and a loopback-only editor. Do not expose this instance to untrusted users. A multi-user/production n8n deployment must replace this access pattern with a reviewed credential-management design, restrict editor access, use HTTPS, pin the image, and separate secrets per environment.

`N8N_SECURE_COOKIE=false` is only for loopback HTTP development. n8n data persists in ignored `.data/n8n/`. Workflow JSON contains no secret values.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Next.js with Turbopack |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run strict TypeScript checks |
| `npm test` | Run Vitest frontend and Convex projects |
| `npm run test:coverage` | Measure Convex/lib coverage with 80% thresholds |
| `npm run test:e2e` | Build and run mobile/desktop Playwright checks |
| `npm run build` | Create a production Next.js build |
| `npm run check` | Run lint, typecheck, unit tests, and build |
| `npm run convex:codegen` | Regenerate Convex bindings for the configured deployment |
| `npm run n8n:config` | Validate Docker Compose using `.env.n8n` |
| `npm run n8n:validate-workflows` | Check workflow structure, raw-body HMAC verification, and secret hygiene |
| `npm run n8n:up` | Start local n8n |
| `npm run n8n:import:events` | Import the lifecycle notification workflow |
| `npm run n8n:import:overdue` | Import the daily overdue reminder workflow |
| `npm run n8n:import:errors` | Import the sanitized error monitor workflow |

Playwright uses explicitly non-secret placeholder Clerk values to test unsigned shell behavior. It does not test a real Clerk instance or a successful sign-in.

## Documentation

- [Project handoff and current work state](docs/PROJECT_HANDOFF.md)
- [Architecture and data flows](docs/ARCHITECTURE.md)
- [Security, threat model, and data minimization](docs/SECURITY.md)
- [Testing strategy and evidence](docs/TESTING.md)
- [Production considerations](docs/PRODUCTION.md)

## Repository status

Work happens on short-lived branches from `main`; `phase-2/convex-marketplace` is old history. Environment files, local Convex state, n8n data, test artifacts, and build output are ignored. Production deploys and assignment submission need explicit approval.
