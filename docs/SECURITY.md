# Security and data minimization

## Implemented controls

- Clerk identities are required for user provisioning; anonymous mutations are rejected.
- New users default to `user`. Initial admins require an exact Clerk subject match in the server-only `ADMIN_CLERK_IDS` variable.
- Provisioning accepts no role, email, ownership, or trusted-lender argument from the client.
- Convex user records contain no email address.
- Response headers include `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, a strict referrer policy, a restricted permissions policy, and `Cross-Origin-Opener-Policy: same-origin-allow-popups`.
- `X-Powered-By` is disabled.
- Real environment files, local backend state, n8n data, and test artifacts are ignored.
- n8n binds to loopback only, uses a required encryption key, disables diagnostics and personalization, and mounts workflow exports read-only.
- Convex lifecycle events are inserted and scheduled atomically; delivery uses HMAC-SHA256, a five-minute timestamp window, constant-time signature comparison, and separate secrets per direction.
- n8n acknowledgements are authenticated and idempotent per event attempt. Delivery retries are capped at five, and overdue batch replays return a cached response.
- Integration receipts expire after 30 days and are removed by a daily bounded cleanup mutation.
- Loan participants and admins can read minimal notification status; arbitrary webhook bodies and credentials are not exposed in activity.
- CI configuration requests read-only repository permissions and includes dependency auditing.
- The lockfile pins patched transitive versions (`ws@8.23.0`, `minimatch@11.0.10`) through scoped npm overrides. The latest CI `npm audit --audit-level=high` reports zero vulnerabilities. This is a point-in-time result, not a continuing guarantee.

## Authorization matrix for implementation

| Capability | Anonymous | User | Admin |
| --- | --- | --- | --- |
| Read public tool name/category | Allow | Allow | Allow |
| Create listing | Deny | Allow | Allow |
| Edit/delete listing | Deny | Own records; removal blocked by unresolved loans | Own records; admin removal of any listing, also blocked by unresolved loans |
| Request tool | Deny | Others’ active listings, non-overlapping dates only | Same user rules |
| Approve/decline | Deny | Lender for their own tools only | No admin bypass |
| Mark returned | Deny | Borrower or lender participant | Any loan |
| View all loans | Deny | Deny | Allow |
| Set Trusted Lender | Deny | Deny | Allow |
| Integration write-back | Deny | Deny | Signed n8n caller only |

Every row that changes or returns protected data must be enforced in its Convex function. Client-disabled buttons and hidden routes do not count as enforcement.

## Threat model

| Threat | Control or planned control |
| --- | --- |
| Anonymous caller invokes a protected mutation | Clerk identity check inside every protected Convex function |
| User edits another neighbor’s listing or request | Database-backed ownership/participation check after identity resolution |
| Client assigns itself admin or Trusted Lender | No client role mutation; exact server allowlist and admin-only mutation |
| Public response leaks owner details | Dedicated Phase 2 projection returning ID, name, and category only |
| Stolen integration secret | Separate secrets per direction/environment, no source or workflow exports, rotation procedure |
| Webhook payload is modified | Implemented: raw-body HMAC SHA-256 and constant-time comparison |
| Signed request is replayed | Implemented: five-minute timestamp tolerance and expiring Convex receipt |
| Retry duplicates a notification or reminder | Implemented: stable event keys and per-attempt acknowledgement receipts; real providers must also honor the stable event ID as their idempotency key |
| Failed automation disappears | Implemented: bounded retries, participant-visible status, and sanitized n8n error workflow |
| Stored XSS through listing content | React text rendering, strict length/format validation, no `dangerouslySetInnerHTML` |
| n8n editor is exposed | Loopback-only local binding; private HTTPS deployment and access control in production |
| Secrets enter logs | Opaque IDs, sanitized errors, no request-body or credential logging |
| Dependency compromise | Lockfile, npm audit, scoped CI permissions, dependency update configuration |
| TLS stripping on repeat visits | Implemented: HSTS with includeSubDomains |

## Data-minimization decisions

- Store Clerk subject and an optional display name, not an email address.
- Send opaque event/loan/recipient IDs, event type, tool name, and date range to the mock notifier; never send email, Clerk IDs, addresses, or full user profiles.
- Keep automation history as minimal status, attempt count, sanitized error code, and timestamps, not full webhook payloads.
- Use date-only loan ranges rather than location, address, or precise pickup data.
- Do not add tool photos, precise location, messaging, or analytics to the take-home scope.
- Keep local n8n telemetry and personalization disabled.

## Secrets inventory

| Value | Location | Exportable |
| --- | --- | --- |
| Clerk secret key | Next.js environment | No |
| Clerk publishable key | Public Next.js environment | Public by design, still environment-managed |
| Clerk JWT issuer | Convex environment | Non-secret configuration |
| Admin Clerk IDs | Convex environment | No |
| n8n encryption key | Docker/n8n environment | No |
| Convex-to-n8n HMAC secret | Convex and n8n credential/environment | No |
| n8n-to-Convex HMAC secret | n8n credential/environment and Convex environment | No |
| Optional email/Slack/Discord credentials | n8n credentials only | No |

Exported n8n JSON may contain credential IDs or environment variable names, never credential values.

## Known gaps

- Real Clerk sign-in and hosted Convex behavior are not yet tested.
- Convex catalog, listing CRUD, borrow lifecycle, admin inventory, and trusted-lender functions are implemented and covered by Convex tests. The Next.js UI now connects these flows; real Clerk/hosted Convex verification remains outstanding.
- HMAC, replay receipts, idempotent acknowledgements, bounded retries, workflow exports, and participant activity are implemented; live n8n import/activation and end-to-end callback verification remain untested.
- The local n8n Compose setup permits Code nodes to read environment variables so workflow code can access HMAC secrets. This assumes one trusted administrator and loopback-only access; it is not an acceptable multi-tenant production configuration. Production must use a reviewed credential-access design.
- A full signed-in session against the hosted Clerk development instance remains unverified end to end, and a Clerk production instance is still required before real launch (the modal currently shows Clerk's development-mode notice).
- The Content Security Policy runs report-only until violation reports confirm nothing legitimate is blocked and nonce-based scripts replace `'unsafe-inline'`; only then should it flip to enforced.
- In-memory throttling is per serverless instance. Production should add managed edge rate limiting; the per-account Convex write caps are the durable second layer.
