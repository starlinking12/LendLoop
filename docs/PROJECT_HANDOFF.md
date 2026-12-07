# LendLoop Project Handoff

Last updated: 2026-12-06

This file preserves durable project decisions and engineering state, not private chat transcripts or credentials.

## Product and assignment

LendLoop is a neighborhood tool-lending board built with Next.js App Router, TypeScript, Clerk, Convex, and n8n. The target is a reviewer-ready, security-minded take-home with polished mobile-first UX, server-enforced authorization, reliable automation, useful tests, and honest documentation.

Required journeys:
- Public visitors browse a read-only catalog showing tool name and category only; no owner details.
- Signed-in users create/manage their own listings, request date ranges, approve/decline requests for their own tools, and mark approved loans returned.
- Users see My Listings, My Requests, and Incoming Requests and filter by category.
- Admins remove any listing, view all loans, and mark a lender trusted.
- Availability prevents conflicting pending/approved date ranges and validates calendar dates.
- n8n notifies on request lifecycle events and sends daily overdue reminders, with authenticated callbacks, idempotency, retries/failure visibility, and recent activity per loan.

## Security and architecture invariants

- Clerk authenticates identities; Convex is the authorization boundary. Never rely on React visibility or client-supplied roles.
- Initial admin membership is allowlisted server-side through Convex `ADMIN_CLERK_IDS`.
- Users cannot set their own role. Do not store email addresses in Convex.
- Public queries project only explicitly public fields.
- Every listing/request mutation checks identity, ownership, and valid state transitions in Convex.
- n8n integration must use HMAC signatures, minimal payloads, replay/idempotency protection, bounded retries, and visible failures. Secrets stay in environment/credential stores.
- Keep local n8n bound to loopback. No production deployment, public tunnel, or live credential changes without explicit approval.
- Use Node 22/npm. Regenerate Convex generated types after changing exported functions when a configured deployment is available.
- Preserve Coral design tokens in `app/tokens.css`; no literal colors or font families outside its token block. Run Hallmark design checks after UI changes.
- The Phase 1–4 implementation is merged into `main`. Make further changes on a focused branch and use a pull request. Do not deploy or submit without explicit approval.

## Current repository state

Repository: `starlinking12/LendLoop`  
Release documentation branch: `docs/release-state-2026-12-06`  
Implementation is merged into `main` at `2b0aca14340cc0a67a6ef55846b7047c657d273c`.

### Phase 1 foundation
- Next.js/TypeScript app shell, Clerk and Convex providers, signed-in user provisioning.
- Convex schema for users, tools, borrow requests, automation events, and integration receipts.
- Server-only initial admin allowlist; email-free user records.
- Security headers, Coral design tokens, responsive public shell, tests and CI scaffolding.
- Local n8n Docker Compose configuration.

### Phase 2 backend
- Public catalog projection returns only tool ID, name, and category.
- Owner-scoped listing create/update/soft-delete; admin removal; unresolved loans block removal.
- Request creation with real ISO date validation, rejection of past ranges, inclusive overlap protection, and self-borrow prevention.
- Lender-only approve/decline; borrower/lender/admin return; scoped request queries and admin all-loans query.
- Admin-only minimal user directory and trusted-lender mutation.
- Convex tests cover data minimization, ownership, authorization, state transitions, date overlap, and admin operations.

### Phase 3 UI integration (complete)
- Replaced hardcoded example catalog with live Convex public query and category filter.
- Added My Listings create/edit/remove flow.
- Added date-based borrow request modal.
- Added My Requests, Incoming Requests, lender approve/decline, and mark-returned controls.
- Added admin views for listings, minimal member directory/trusted-lender status, and all loans.
- Added responsive marketplace styling using existing Coral tokens.
- Phase 3 plus Phase 4 implementation is merged into `main`; latest main CI run [47674434371](https://github.com/starlinking12/LendLoop/actions/runs/47674434371) passed on merge commit `2b0aca14340cc0a67a6ef55846b7047c657d273c`.
- CI: 63 tests pass across 10 files; coverage is 95.62% statements, 87.94% branches, 97.53% functions, and 97.26% lines. All 6 Playwright checks pass; npm audit reports zero vulnerabilities. Browser automation still tests signed-out shell/responsive behavior only; real Clerk sign-in and authenticated end-to-end flows have not been verified.

### Phase 4 automation (implemented and CI verified)
- Added atomic lifecycle event enqueueing and scheduled Convex delivery actions for request-created, approved, declined, and returned transitions.
- Added HMAC-SHA256 signing/verification in both directions, 32-character minimum secrets, five-minute timestamp window, raw-body validation, and per-attempt acknowledgement receipts.
- Added bounded five-attempt retries, backoff, 10-second HTTP timeout, 30-second acknowledgement timeout, five-minute stale-processing recovery, sanitized event detail, and participant/admin activity query/UI.
- Added signed daily overdue batch endpoint, per-loan/day idempotency keys, 30-day cached receipts, 100-loan daily batch cap, and delayed Convex push fallback.
- Added daily expired-receipt cleanup cron and three inactive n8n workflow exports (lifecycle, overdue, sanitized error monitor).
- Added workflow JSON validation script and CI step. Full CI passed, including all 63 unit tests, production build, six Playwright checks, Docker Compose validation, workflow export validation, and zero-vulnerability npm audit.
- n8n has not been started; imports, activation, HMAC round trip, and real notifications remain unverified. Current notifier only logs mock events.

### Current release status
- The implementation is merged into `main`; GitHub Actions CI run [47674434371](https://github.com/starlinking12/LendLoop/actions/runs/47674434371) completed successfully.
- The Vercel Production deployment for the merge commit failed during prerender because `NEXT_PUBLIC_CONVEX_URL` is missing from the Production environment. `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` is also required by the app provider.
- The Vercel project currently has Preview Clerk configuration, but Clerk has no production instance. Do not copy development Clerk credentials into Production.
- A production Clerk instance and production Convex deployment have not been provisioned or verified. No custom domain is currently available, so production authentication setup is on hold.
- Vercel deployment protection remains enabled. Do not disable it just to make a Preview URL public without explicit user approval.
- Real Clerk sign-in, hosted Convex sessions, live n8n workflow round trips, and external notification delivery remain unverified.
- Production CSP, rate limiting/abuse controls, production credential management, and deployment remain outstanding.

## Clerk development configuration checked

A connected Clerk workspace contains a development application named `lendloop`. Public sign-up is enabled; email verification is by code; password sign-in has a 15-character minimum and HIBP enforcement; Google OAuth is enabled in development. PII protection, bulk enumeration protection, and account lockout are enabled. MFA, passkeys, and CAPTCHA are disabled; Clerk branding is visible. No production instance exists and production Google OAuth credentials are not configured.

No Clerk settings, users, or credentials were changed. Re-check current settings before relying on them; do not store secrets here.

## Dependency security

Scoped npm overrides pin patched transitive versions `ws@8.23.0` and `minimatch@11.0.10`. Latest full CI run reports zero audit vulnerabilities after a clean lockfile install.

## Known CI caveats

- Node 22 is used in GitHub Actions.
- The local Termux/Android ARM64 environment is not a reliable production-build verifier because Turbopack is unavailable there; GitHub Actions is the authoritative build check.
- Convex code generation requires a configured deployment. CI intentionally does not run it in the unconfigured environment; current generated API declarations are maintained in `convex/_generated`.
- Non-blocking Node action/dependency deprecation warnings may appear; distinguish them from failures.

## Next work sequence

1. Review the daily overdue batch cap (100) and add pagination before scaling beyond that volume.
2. Start local n8n only after local secrets and Convex variables are configured; import and activate the three workflows, then test a signed round trip.
3. Verify real Clerk development sign-in and hosted Convex only after the environment is configured.
4. Replace the mock notifier with a real provider only if explicitly approved; keep provider credentials in n8n credentials and use provider idempotency keys.
5. Complete production CSP, rate limiting, monitoring/alerting, and production secret management.
6. Keep production deployment on hold until production Clerk and Convex configuration can be safely established; merge or submit only after explicit approval.

## Working preferences

The user wants practical progress, minimal repetitive manual work, and honest reporting. Prefer connected tooling for supported work. Ask only when a decision or permission genuinely requires input. Never claim a command, test, deployment, save, or configuration change succeeded unless confirmed.
