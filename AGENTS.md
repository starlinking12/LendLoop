# LendLoop agent notes

## Scope and workflow

- LendLoop is a fictional neighborhood tool-lending take-home app.
- The approved stack is Next.js App Router, TypeScript, Clerk, Convex, and n8n.
- Work is phase-gated. Phase 1 is the foundation; do not implement later-phase features without user approval.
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

## Current phase status\n\nPhase 2 Convex backend modules are implemented on `phase-2/convex-marketplace`: `tools.ts`, `borrowRequests.ts`, `admin.ts`, and `lib/domain.ts`. Tests cover the public projection, ownership, listing lifecycle, date overlap, request transitions, and admin controls. The Next.js UI has not yet been connected to these APIs. Regenerate Convex API types with `npm run convex:codegen` against a configured deployment before publishing.\n\n## Structure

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
