# LendLoop Project Handoff

Last updated: 2026-12-06

This file is the durable project handoff for future work sessions. It preserves project decisions and engineering state, not private chat transcripts or credentials.

## Product and assignment

LendLoop is a neighborhood tool-lending board built with Next.js App Router, TypeScript, Clerk, Convex, and n8n. The target is a reviewer-ready, security-minded take-home: polished mobile-first UX, server-enforced authorization, reliable automation, useful tests, and honest documentation.

Required user journeys:
- Public visitors can browse a read-only catalog showing tool name and category only; no owner details.
- Signed-in users can create/manage their own listings, request date ranges, approve/decline requests for their own tools, and mark approved loans returned.
- Users can see My Listings, My Requests, and Incoming Requests and filter by category.
- Admins can remove any listing, view all loans, and mark a lender trusted.
- Availability must prevent conflicting approved loans and validate date ranges.
- n8n must notify on request lifecycle events and send daily overdue reminders, with authenticated callbacks, idempotency, retries/failure visibility, and recent activity per loan.

## Approved architecture and security invariants

- Clerk authenticates identities; Convex is the authorization boundary. Never rely on React visibility or client-supplied roles.
- Initial admin membership is allowlisted server-side through Convex `ADMIN_CLERK_IDS`.
- Users cannot set their own role. Do not store email addresses in Convex.
- Public queries project only explicitly public fields.
- Every listing/request mutation checks authenticated identity, ownership, and valid state transitions in Convex.
- n8n integration uses HMAC signatures, minimal payloads, replay/idempotency protection, bounded retries, and visible failures. Secrets stay in environment/credential stores, never source, logs, exports, or docs.
- Keep local n8n bound to loopback. No production deployment, public tunnel, or live credential changes without explicit approval.
- Use Node 22/npm. Regenerate Convex generated types after exported function changes.
- Preserve the Coral design tokens in `app/tokens.css`; do not add literal colors or font families outside its token block. Run the project's Hallmark design checks after UI changes.
- Work on `phase-2/convex-marketplace`, not `main`. Do not merge, deploy, or submit without explicit approval.

## Current repository state

Repository: `starlinking12/LendLoop`

Working branch: `phase-2/convex-marketplace`

Base commit: `a2cdd8e21fc41f350c117f289a56f909a94c0129`  
Latest verified implementation commit: `6d904a6b00618215683a08f7e7abed4ede7b0673`  
Latest verified CI/workflow commit: `8606fca2ee793bd10caff43f01b14d99900a4cb8`

Phase 1 foundation exists:
- Next.js/TypeScript app shell, Clerk and Convex providers, signed-in user provisioning.
- Convex schema for users, tools, borrow requests, automation events, and integration receipts.
- Server-only initial admin allowlist; email-free user records.
- Security headers, responsive public shell, test and CI scaffolding.
- Local n8n Docker Compose configuration.

Important gaps at handoff:
- Public catalog still uses hardcoded example entries; no Convex-backed catalog.
- UI integration for listings, borrowing lifecycle, and admin operations remains outstanding.
- Backend resource-level RBAC and lifecycle tests now cover ownership, lender-only transitions, participant returns, and admin-only operations.
- No n8n workflow exports, HTTP integration endpoints, HMAC verification, retry/idempotency behavior, or activity UI.
- Real Clerk sign-in and hosted Convex have not been verified.
- Production CSP/deployment remain out of scope.

## Clerk development configuration checked

A connected Clerk workspace contains a development application named `lendloop`. Public sign-up is enabled; email verification is by code; password sign-in is enabled with a 15-character minimum and HIBP enforcement; Google OAuth is enabled in development. PII protection, bulk enumeration protection, and account lockout are enabled. MFA, passkeys, and CAPTCHA are disabled; Clerk branding is visible. No production instance exists and production Google OAuth credentials are not configured.

No Clerk settings, users, or credentials were changed. Re-check current settings before relying on them; do not store secrets in this file.

## CI and dependency status

The initial GitHub Actions rerun failed at `npm audit`: `ws@8.21.0` (through Convex) and nested `minimatch@11.0.9` (through TypeScript ESLint) were vulnerable. `npm audit fix --force` proposed a breaking Convex downgrade and was not used.

The fix uses scoped npm overrides to select `ws@8.23.0` and `minimatch@11.0.10`. A Node 22 GitHub runner regenerated the lockfile, verified a clean `npm ci`, and captured an audit report with zero vulnerabilities. The matching lockfile entries were applied to the branch. CI then passed clean install, lint, typecheck, all 15 tests, coverage thresholds, npm audit, Docker Compose validation, production build, Chromium installation, and all 6 Playwright tests. Verified CI run: `47657088684` (commit `8606fca2ee793bd10caff43f01b14d99900a4cb8`); all pipeline steps passed.

A code scan found a React Strict Mode edge case in `UserProvisioner`: the first effect cleanup could leave the in-flight guard set, causing a failed provisioning request to be silently ignored by the second effect setup. A Strict Mode regression test was added; the component now shares the pending promise for the same Clerk user and scopes failure state to that user. CI passed this test.

The local Termux/Android ARM64 environment remains an unreliable production-build verifier because Turbopack is unavailable there. GitHub Actions is the authoritative green production-build result for the current code. Real Clerk sign-in and hosted Convex remain untested.

## Documentation accuracy debt

At the handoff, `docs/TESTING.md` contains stale claims: it says production build passed, audit had zero vulnerabilities, and no GitHub Actions job had run. The current CI rerun contradicts at least the audit/no-run claims; the user's local environment did not complete a full production build. Correct these statements using only reproducible evidence.

## Next work sequence

1. Begin Phase 2 only when explicitly approved: implement Convex behavior with tests first (public safe catalog projection; authenticated tool CRUD; date validation and overlap checks; request creation; lender-only approve/decline; return and admin operations).
2. Regenerate Convex types, then build the UI journeys against those APIs.
3. Implement n8n endpoints/workflows and signed, idempotent callbacks; test duplicate delivery, bad signatures, replay, retries, and failure visibility.
4. Finish security/accessibility/browser tests and submission documentation.

## Working preferences

The user wants practical progress, minimal repetitive manual work, and honest reporting. Prefer connected GitHub/Clerk tooling for supported work. Do not ask the user to run routine commands when an available connected workflow can do the job. Ask only when a decision or permission genuinely requires the user's input. Never claim a command, test, deployment, save, or configuration change succeeded unless the tool confirms it.
