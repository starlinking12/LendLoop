# LendLoop

Borrow what you need. Lend what you don’t.

LendLoop is a fictional neighborhood tool-lending board built with Next.js App Router, TypeScript, Clerk, Convex, and n8n.

## Current status

**Phase 1: foundation.** This is not yet the complete assignment.

Implemented now:

- Responsive public shell with a clearly in-code example catalog, not live data
- Clerk and Convex client providers with automatic signed-in user provisioning
- Convex schema and indexes for users, tools, requests, and automation records
- Tested user provisioning with server-only initial admin allowlisting
- Email-free Convex user records
- Baseline HTTP security headers
- Anonymous local Convex development support
- Loopback-only n8n Docker Compose service
- Unit, backend, browser, accessibility, and coverage tooling
- Local CI and dependency-update configuration

Not implemented yet:

- Live public catalog, listing CRUD, borrowing, approvals, returns, and admin views
- Convex HTTP endpoints and n8n workflow exports
- HMAC integration, retries, reminders, and automation activity
- Real Clerk sign-in verification and hosted Convex verification
- Production deployment and a production CSP

See [docs/TESTING.md](docs/TESTING.md) for the exact tested/mocked/untested matrix.

## Prerequisites

- Node.js 22 and npm
- Docker with the Compose plugin for local n8n
- A Clerk development application with the Convex integration enabled for live authentication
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
   CONVEX_AGENT_MODE=anonymous npx convex dev --once
   CONVEX_AGENT_MODE=anonymous npx convex env set CLERK_JWT_ISSUER_DOMAIN <your-clerk-frontend-api-url>
   CONVEX_AGENT_MODE=anonymous npx convex env set ADMIN_CLERK_IDS <comma-separated-clerk-user-ids>
   ```

   The anonymous backend listens on localhost and stores local state under `.convex/`. It is not a hosted deployment.

5. Start Next.js:

   ```sh
   npm run dev
   ```

Clerk sign-in cannot work until real Clerk development keys and the matching JWT issuer are configured. Hiding authentication UI is never an authorization boundary; protected Convex functions must reject unauthorized calls themselves.

## Local n8n

1. Create and fill the Docker environment file:

   ```sh
   cp .env.n8n.example .env.n8n
   openssl rand -hex 32
   ```

   Put the generated value in `N8N_ENCRYPTION_KEY` in `.env.n8n`.

2. Validate and start n8n:

   ```sh
   npm run n8n:config
   npm run n8n:up
   ```

3. Open `http://localhost:5678`.

The port is bound to `127.0.0.1`, telemetry and personalization are disabled, and data is stored in ignored `.data/n8n/`. `N8N_SECURE_COOKIE=false` is only for this loopback HTTP setup. Production requires HTTPS, private access control, a pinned image, backed-up persistent storage, and configured workflow credentials. No n8n workflows are included in Phase 1.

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
| `npm run n8n:up` | Start local n8n |

Playwright uses explicitly non-secret placeholder Clerk values to test unsigned shell behavior. It does not test a real Clerk instance or a successful sign-in.

## Documentation

- [Project handoff and current work state](docs/PROJECT_HANDOFF.md)

- [Architecture and data flows](docs/ARCHITECTURE.md)
- [Security, threat model, and data minimization](docs/SECURITY.md)
- [Testing strategy and evidence](docs/TESTING.md)
- [Production considerations](docs/PRODUCTION.md)

## Repository status

No GitHub remote is created by the source tree itself. Environment files, local Convex state, n8n data, test artifacts, and build output are ignored. No deployment or submission is part of Phase 1.
