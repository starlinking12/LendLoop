# Architecture

## Scope

Phase 1 established the application shell and authentication plumbing. Phase 2 implements the Convex catalog, listing operations, borrow lifecycle, ownership enforcement, and admin controls. Phase 3 connects public and authenticated marketplace journeys to those functions. Phase 4 implements signed n8n lifecycle notifications, daily overdue reminders, replay receipts, retries, and activity visibility. Live n8n execution remains to be verified.

## Routes

| Route | Access | Purpose |
| --- | --- | --- |
| `/` | Public | Landing page with a shelf preview that links to the marketplace |
| `/marketplace` | Public | Browse the shelf; the category filter lives in `?category=` |
| `/tools/[id]` | Public | One tool, same minimal projection as the catalog (`tools.getPublic`) |
| `/dashboard` | Signed in | Welcome, counts, listings, pending and incoming requests, recent activity |
| `/list-tool` | Signed in | Create a listing, or edit one with `?edit=<id>` |
| `/my-tools` | Signed in | Manage your listings |
| `/requests` | Signed in | Your borrowing requests |
| `/incoming` | Signed in | Requests for your tools: approve, decline, mark returned |
| `/profile` | Signed in | Your profile |
| `/admin` | Admins | Members, listings, all loans |

All routes except `/` share the `app/(workspace)` layout (header, workspace navigation, query error boundary). Signed-in pages are wrapped in `RequireAuth`, which never redirects: a signed-out visitor sees an in-place sign-in prompt, and private queries only mount after `useUserSession()` reports the Convex user record is ready. Clerk sends users to `/dashboard` after sign-in or sign-up. The admin page checks the role only to avoid showing an empty page; Convex enforces admin access on every call.

## System context

```mermaid
flowchart LR
  Browser[Next.js browser UI]
  Clerk[Clerk]
  Convex[Convex functions and data]
  N8N[n8n on localhost or private hosting]

  Browser <-->|Session and sign-in| Clerk
  Browser <-->|Clerk JWT and typed function calls| Convex
  Convex -->|Phase 4: signed automation event| N8N
  N8N -->|Phase 4: signed overdue fetch and idempotent write-back| Convex
```

The Next.js UI uses a client-side `ClerkProvider` and `ConvexProviderWithClerk`. There is deliberately no Next.js middleware. Authentication state shown by React is a convenience only. Every protected Convex query or mutation must authenticate the Clerk identity and authorize the requested resource.

This avoids an unnecessary request-rewrite layer and follows the resource-level authorization model. It does not mean protected routes trust the client.

## Implemented backend model

### `users`

- `clerkId`: Clerk subject, indexed by `by_clerk_id`
- `role`: `admin` or `user`
- `displayName`: optional, trimmed to 80 characters
- `trustedLender`: defaults to `false`
- `createdAt`, `updatedAt`

No email address is accepted into or stored in this table. `ensureCurrentUser` is idempotent per Clerk identity and is called by the client `UserProvisioner` only after Clerk has loaded a signed-in session. Provisioning failures show a sanitized retry control. Initial admin status comes only from exact matches in the Convex `ADMIN_CLERK_IDS` environment variable. Re-running provisioning reconciles role and display name without accepting a client-supplied role.

### `tools`

Contains owner, name, category, condition, short description, soft-deletion timestamp, and audit timestamps. Indexes support owner and category queries. Implemented in Phase 2: safe public projection, owner-scoped listing reads and CRUD, soft deletion, and admin removal. Pending or approved requests prevent removal so loan history and active commitments remain consistent.

### `borrowRequests`

One table represents a request through its loan lifecycle:

```mermaid
stateDiagram-v2
  [*] --> pending
  pending --> approved: lender approves
  pending --> declined: lender declines
  approved --> returned: lender or authorized participant marks returned
```

It stores immutable tool, borrower, and lender references, inclusive ISO date-only strings, status, and timestamps. Indexes support tool, borrower, lender, and overdue-status queries. Implemented in Phase 2: authenticated request creation, real ISO date validation, rejection of past ranges, inclusive overlap checks against pending/approved requests, lender-only approval/decline, participant/admin return, and admin-only all-loans query. Convex mutation transactions re-check conflicts at write time.

### `automationEvents`

Stores a stable event key, lifecycle event type, loan, recipient, delivery state (`pending`, `processing`, `sent`, `failed`), bounded attempt count, sanitized detail, and timestamps. It intentionally stores no email address or broad payload copy. Uniqueness is checked transactionally by `eventKey`; Convex indexes do not themselves impose a unique constraint. Lifecycle mutations create events and schedule delivery actions atomically.

### `integrationReceipts`

Stores source, external event ID, receipt time, expiry, and a cached response for idempotent daily batch replays. A daily Convex cron deletes expired receipts in bounded batches.

## Query exposure boundaries

The application uses separate projections:

| Query | Intended fields |
| --- | --- |
| Public available tools | Implemented: tool ID, name, category only |
| Signed-in catalog | UI integration pending; public projection remains minimal |
| Own listings | Implemented: full active listing records owned by the viewer |
| Participating requests | Implemented: borrower and lender indexes, queried separately |
| Admin loans | Implemented: admin-only all-loans query |
| Automation activity | Implemented: status, attempt count, sanitized detail, and timestamps for a loan participant/admin |

Returning a complete Convex document and hiding fields in React is not an acceptable public-data boundary.

## Availability and ownership rules

The public catalog excludes soft-deleted tools. Multiple future requests are allowed when their inclusive date ranges do not overlap active `pending` or `approved` requests. Convex mutations check conflicts transactionally at request creation and again at approval.

Soft deletion preserves historical requests. A tool with an unresolved active request cannot be deleted until that request is resolved.

## Automation design and current implementation

1. Each borrow-request lifecycle mutation inserts the corresponding minimal `automationEvents` record and schedules an internal Convex action in the same transaction. Events cover request created, approved, declined, and returned.
2. Convex signs the exact JSON request body with HMAC-SHA256 over `timestamp.eventId.rawBody`. The timestamp is UNIX seconds; the event ID and timestamp are sent in dedicated headers. The secret is `CONVEX_TO_N8N_HMAC_SECRET`.
3. The n8n Webhook node preserves raw request bytes. Its Code node verifies the HMAC, uses constant-time comparison, and rejects timestamps outside a five-minute window. The matching n8n secret is `LENDLOOP_WEBHOOK_SECRET`.
4. n8n logs a mock notification and posts a signed acknowledgement to `/n8n/ack`; its HTTP nodes retry transient errors up to three times. The acknowledgement uses the separate `N8N_TO_CONVEX_HMAC_SECRET` / `N8N_CONVEX_HMAC_SECRET` secret pair. Convex validates the event ID, attempt number, outcome, and signature before changing state.
5. A receipt key includes the event ID and attempt number. Duplicate callbacks for one attempt are no-ops; a later retry attempt has its own receipt, so an earlier failed acknowledgement cannot block a later success.
6. Delivery attempts are capped at five. Backoff is 1, 5, 30, and 120 seconds; a successful HTTP handoff without an acknowledgement is retried after 30 seconds. Requests time out after 10 seconds. A five-minute Convex cron requeues events stuck in `processing` for more than two minutes, or marks them failed at the retry limit. The UI exposes the latest event state to loan participants and admins.
7. The n8n daily schedule runs at 08:00 UTC and calls signed `POST /n8n/overdue`. Convex selects approved loans whose end date is before the current UTC date, creates one stable reminder event per loan/recipient/day, and caches the batch response for idempotent same-day replay. A batch holds up to 500 reminders and reports `hasMore` when loans remain; a further call with a new batch id the same day continues with the loans that have no reminder yet. A delayed Convex push is scheduled as a fallback for reminders that remain unacknowledged.
8. A daily Convex cron removes expired integration receipts in batches of 500. Receipt retention is 30 days. The n8n Error Trigger workflow logs only sanitized workflow/execution metadata; stack traces, bodies, headers, and secrets are not copied into user-visible activity.

The default notifier is intentionally a mock logger. No email, SMS, Slack, or Discord provider is configured. A real provider must use n8n-managed credentials and a provider-supported idempotency key derived from the stable event ID.

## Local environments

Anonymous Convex mode provides a local backend on ports 3210 and 3211 without creating a hosted project. `.env.local` contains local deployment configuration and remains ignored. Hosted development and production deployments must use separate Clerk issuers, Convex deployments, admin allowlists, n8n credentials, and HMAC secrets.
