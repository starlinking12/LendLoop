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

Phase 1 foundation exists:
- Next.js/TypeScript app shell, Clerk and Convex providers, signed-in user provisioning.
- Convex schema for users, tools, borrow requests, automation events, and integration receipts.
- Server-only initial admin allowlist; email-free user records.
- Security headers, responsive public shell, test and CI scaffolding.
- Local n8n Docker Compose configuration.

Important gaps at handoff:
- Public catalog still uses hardcoded example entries; no Convex-backed catalog.
- No complete listing CRUD, borrowing lifecycle, availability conflict enforcement, or admin operations.
- No resource-level RBAC coverage for these operations.
- No n8n workflow exports, HTTP integration endpoints, HMAC verification, retry/idempotency behavior, or activity UI.
- Real Clerk sign-in and hosted Convex have not been verified.
- Production CSP/deployment remain out of scope.

## Clerk development configuration checked

A connected Clerk workspace contains a development application named `lendloop`. Public sign-up is enabled; email verification is by code; password sign-in is enabled with a 15-character minimum and HIBP enforcement; Google OAuth is enabled in development. PII protection, bulk enumeration protection, and account lockout are enabled. MFA, passkeys, and CAPTCHA are disabled; Clerk branding is visible. No production instance exists and production Google OAuth credentials are not configured.

No Clerk settings, users, or credentials were changed. Re-check current settings before relying on them; do not store secrets in this file.

## CI and dependency status

The failed GitHub Actions run for the base commit was rerun. The `verify` job still failed. Lint, TypeScript, and the 14 existing unit tests passed; the failure was the high-severity npm audit gate, so later ordered checks did not run. Run ID: `46321676159`.

The local Termux/Android ARM64 environment is not a reliable production-build verifier: Turbopack is unavailable there. A webpack build compiled and typechecked but prerendering failed when required Convex environment configuration was absent. Do not label the full production build as passed based on that partial result.

The reported audit contained four findings (one low, three high), including:
- `minimatch` GHSA-3924-r96c-gp9w; patched in 11.0.10.
- `ws` GHSA-37g9-w4hg-h9qr; patched in 8.23.0.

Do not run `npm audit fix --force`: the proposed resolution included a breaking Convex downgrade. Inspect the actual lockfile dependency paths and compatible upstream versions before applying a narrow, tested fix. Do not weaken the CI audit threshold.

## Documentation accuracy debt

At the handoff, `docs/TESTING.md` contains stale claims: it says production build passed, audit had zero vulnerabilities, and no GitHub Actions job had run. The current CI rerun contradicts at least the audit/no-run claims; the user's local environment did not complete a full production build. Correct these statements using only reproducible evidence.

## Next work sequence

1. Reconfirm the working branch head and inspect the lockfile's exact vulnerable dependency paths.
2. Fix dependency audit findings with a compatible, narrow change; regenerate lockfile and rerun CI. Never use force downgrade or suppress the audit.
3. Correct testing evidence/docs to distinguish passing unit checks from CI failure and unverified production build.
4. Implement Convex behavior with tests first: public safe catalog projection; authenticated tool CRUD; date validation and overlap checks; request creation; lender-only approve/decline; borrower/lender/admin return and admin operations as required.
5. Regenerate Convex types, then build the UI journeys against those APIs.
6. Implement n8n endpoints/workflows and signed, idempotent callbacks; test duplicate delivery, bad signatures, replay, retries, and failure visibility.
7. Finish security/accessibility/browser tests and submission documentation.

## Working preferences

The user wants practical progress, minimal repetitive manual work, and honest reporting. Prefer connected GitHub/Clerk tooling for supported work. Do not ask the user to run routine commands when an available connected workflow can do the job. Ask only when a decision or permission genuinely requires the user's input. Never claim a command, test, deployment, save, or configuration change succeeded unless the tool confirms it.
