# LendLoop agent notes

## Scope and workflow

- LendLoop is a fictional neighborhood tool-lending take-home app.
- The approved stack is Next.js App Router, TypeScript, Clerk, Convex, and n8n.
- Work is phase-gated. Do not implement a later phase without explicit user approval.
- Do not create a GitHub remote, commit, push, deploy, open a tunnel, or submit the assignment without explicit permission.

## Commands

- Install: `npm ci`
- Develop: `npm run dev`
- Verify: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`
- Coverage: `npm run test:coverage`
- Browser tests: `npm run test:e2e`
- Local Convex: `CONVEX_AGENT_MODE=anonymous npx convex dev`
- Validate n8n Compose after creating `.env.n8n`: `npm run n8n:config`

Use Node 22 and npm. Generated Convex types belong in `convex/_generated`; regenerate them after changing exported Convex functions.

## Current phase status

Phases 1 to 4 are merged into `main` (PRs #10 to #17); `phase-2/convex-marketplace` is old history, so branch new work from `main`. The app is a multipage App Router workspace: `/` is the public landing page, `/marketplace` and `/tools/[id]` are public, and `/dashboard`, `/list-tool`, `/my-tools`, `/requests`, `/incoming`, `/profile` and `/admin` require sign-in (see `docs/ARCHITECTURE.md`). The marketplace UI uses Convex queries and mutations for public browse/filter, personal listings, loan requests, incoming decisions, returns, and admin listing/member/loan controls. Phase 4 automation is implemented and passed full GitHub Actions verification: signed HMAC lifecycle callbacks, idempotent receipts, bounded retries, overdue reminders, receipt cleanup, activity visibility, and three n8n workflow exports. Live n8n import/activation and real Clerk/hosted Convex sessions are not yet verified.

## Structure

- `app/`: App Router pages, global design tokens, and component tests.
- `components/`: shared client providers and UI controls.
- `convex/`: schema, authorization, user provisioning, and backend tests.
- `tests/e2e/`: Playwright browser and accessibility checks.
- `docs/`: architecture, security, testing evidence, and production notes.
- `compose.yaml`: loopback-only local n8n service.

## Invariants

- Enforce authorization and ownership in Convex, never only in React.
- Clients cannot supply roles. Initial admins come only from `ADMIN_CLERK_IDS` on Convex.
- Do not store email addresses in Convex. Public queries must project only permitted fields.
- Keep secrets out of source, logs, tests, exported workflows, and documentation. Real `.env*` files are ignored; examples must stay blank or contain explicitly non-secret placeholders.
- Use strict TypeScript and small modules. Write behavior tests before implementation and record real RED/GREEN results.
- Keep the mobile-first Coral design system in `app/tokens.css`. Do not add literal colors or font families outside the token block. Run Hallmark sloplint after UI changes.
- Update relevant docs and this file whenever commands, structure, security boundaries, or workflows change.
