# Testing strategy and evidence

## Strategy

- **Vitest + React Testing Library:** public content and control behavior with Clerk mocked at the component boundary.
- **Vitest + convex-test:** identity, provisioning, role, ownership, state-transition, and integration function behavior.
- **Playwright:** production-build smoke checks at mobile and desktop viewports, horizontal overflow, security headers, and critical user journeys as they are implemented.
- **axe-core:** automated WCAG 2 A/AA, 2.1 AA, and 2.2 AA checks. Automated checks do not replace keyboard and screen-reader review.
- **Coverage:** 80% statement, branch, function, and line thresholds for `convex/` and `lib/`, excluding generated code and tests. UI behavior is additionally covered by component and browser tests.

New business behavior uses a RED/GREEN cycle. Evidence below records actual results, not intended commands.

## RED/GREEN evidence

| Behavior | RED evidence | GREEN evidence |
| --- | --- | --- |
| Public LendLoop shell | `app/page.test.tsx`: 2 failures against the initial “Hello world” scaffold | Same component tests pass after implementation |
| User provisioning and roles | `convex/users.test.ts`: 4 failures because provisioning exports were missing | Same 4 tests pass after implementation |
| Baseline security headers | Playwright expected `DENY`, received `SAMEORIGIN` | Production response checks pass on both projects |
| Clerk/Next integration | Production build failed on removed Clerk Core 3 `SignedOut`; browser diagnostics also exposed a middleware rewrite loop | Updated provider approach builds; all 6 browser checks pass |
| Review: clean type generation | Clean-checkout simulation lacked generated `LayoutProps` declarations | `next typegen` runs before `tsc`; clean-artifact typecheck passes |
| Review: signed-in provisioning | Direct backend tests did not prove the app invoked provisioning | 3 component tests prove signed-in triggering, single-flight behavior, and sanitized retry |
| Review: Clerk loading controls | Loading state rendered active sign-in buttons | 3 control tests cover disabled loading, active signed-out, and signed-in states |

The middleware was removed rather than kept with a test-only bypass. Authorization remains a Convex responsibility and is now exercised by the Phase 2 backend suite.

## Current verification matrix

| Area | Status | Evidence or limitation |
| --- | --- | --- |
| Public shell content and account controls | Tested with mocks | 2 page tests plus 3 loading/signed-out/signed-in control tests |
| Signed-in provisioning trigger and retry | Tested with mocked Clerk/Convex boundaries | 4 provisioner tests; real services remain untested |
| Anonymous/default/admin provisioning | Tested with convex-test | 6 backend tests |
| Email not stored | Tested with convex-test | Explicit record-shape assertion |
| Exact admin allowlist match | Tested with convex-test | Includes lookalike Clerk ID rejection |
| Production build | **Passed in GitHub Actions** | Next.js production build completed with non-secret Clerk/Convex placeholders; real hosted services remain untested |
| Signed-out shell in Chromium | Tested with non-secret placeholders | Desktop and mobile Playwright |
| Horizontal overflow | Tested at Playwright mobile/desktop viewports | Both pass |
| Automated accessibility | Tested with axe-core | Both pass in this phase |
| Baseline security headers | Tested against production server | Both pass, including HTTP 200 |
| Convex schema deployment | Tested on anonymous local backend | Indexes deployed successfully on localhost |
| Real Clerk sign-in/session | **Untested** | Requires real Clerk development credentials |
| Hosted Convex deployment | **Untested** | Only anonymous local backend used |
| Live catalog from Convex | Implemented and CI verified | Public query returns only tool ID, name, and category; marketplace UI renders query results and category filtering |
| Listing CRUD and loan lifecycle | Backend and UI implemented; CI verified | Owner-scoped CRUD, soft-delete guard, request creation, inclusive overlap checks, lender transitions, participant/admin return |
| Resource-level RBAC | Backend tests implemented | Anonymous denial, owner-only mutations, lender-only approve/decline, participant/admin return, admin-only inventory and member directory |
| n8n workflow exports | CI verified | Three inactive exports: lifecycle notifier, daily overdue reminders, sanitized error monitor. Live import/activation remains untested |
| HMAC/retry/idempotency behavior | CI verified | Web Crypto signing/verification tests, timestamp/body tamper checks, replay receipts, per-attempt acknowledgements, bounded retries, overdue batch idempotency, and receipt cleanup |
| Live n8n webhook round trip | **Untested** | Requires local n8n startup, secret configuration, workflow import and activation |
| HTTP routing and cron registration | CI verified; live deployment pending | Thin Convex router/cron wiring; request validation and internal automation functions have direct tests |
| Production CSP | **Not implemented** | Documented security gap |

## Baseline and current command results

| Check | Result |
| --- | --- |
| `npm run lint` | Pass, no warnings after generated files were excluded |
| `npm run typecheck` | Pass, including after deleting `.next` and `next-env.d.ts`; script runs `next typegen` first |
| `npm test` | 10 test files, 63 tests passed in latest Phase 4 verification |
| `npm run test:coverage` | 95.62% statements, 87.94% branches, 97.53% functions, and 97.26% lines |
| `npm run build` | Pass in GitHub Actions | Next.js production build completed with non-secret placeholders |
| `npm run test:e2e` | 6 tests passed across mobile and desktop Chromium in GitHub Actions |
| `npm audit --audit-level=high` | Pass in latest GitHub Actions run | Zero vulnerabilities after compatible `ws@8.23.0` and `minimatch@11.0.10` overrides; lockfile install and audit both pass |
| `docker compose config --quiet` | Pass with a validation-only encryption key |
| Hallmark hero/full-page sweeps | 0 FAIL / 0 WARN; one recorded Phase 1 scope waiver for section count |
| Independent design reviews | Hero and finish reviews both return `ship`, no findings |
| Secret scan | No GitHub token patterns or `dangerouslySetInnerHTML` in project source |

Vitest prints non-failing third-party circular-dependency warnings from the current test dependency graph. They are retained in the output rather than suppressed; no test is skipped or disabled.

The anonymous local Convex deployment accepted the schema and indexes. The latest CI run on `main` is [GitHub Actions run 47674434371](https://github.com/starlinking12/LendLoop/actions/runs/47674434371), for merge commit `2b0aca14340cc0a67a6ef55846b7047c657d273c`; it completed successfully, including lint, typecheck, unit tests, coverage, dependency audit, n8n workflow export validation, Docker Compose validation, production build, and all six Playwright checks. The prior Phase 4 baseline recorded 63 unit tests across 10 files and coverage of 95.62% statements, 87.94% branches, 97.53% functions, and 97.26% lines. n8n itself has not been started and no live workflow round trip has run. Convex backend tests use `convex-test`. Playwright currently covers the unsigned public shell and responsive layout; authenticated browser journeys still require real Clerk and hosted Convex configuration. CI success is not evidence of a successful production deployment.

## Browser test environment

Playwright builds and starts Next.js on isolated port 3107 and never reuses an existing server. The configured Clerk publishable and secret values are syntactically valid, explicitly non-secret placeholders; no real account is used. Tests cover unsigned shell behavior only and never click a live sign-in flow.

Browser traces and failure screenshots are retained as local ignored artifacts. CI uploads browser artifacts on failure when result files exist. The current browser suite exercises the unsigned shell only; real Clerk sessions and authenticated journeys are not covered. Before adding real authenticated journeys, review trace/video retention and redaction so session cookies, tokens, personal data, and authorization headers cannot be uploaded as artifacts.
