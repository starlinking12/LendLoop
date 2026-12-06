# Architecture

## Scope

Phase 1 established the application shell and authentication plumbing. Phase 2 implements the Convex catalog, listing operations, borrow lifecycle, ownership enforcement, and admin controls. Phase 3 connects public and authenticated marketplace journeys to those functions. n8n automation remains Phase 4.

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

Stores a stable event key, kind, loan, recipient, delivery state, bounded attempt count, sanitized detail, and timestamps. It intentionally stores no email address or broad payload copy. Uniqueness must be checked transactionally by `eventKey`; Convex indexes do not themselves impose a unique constraint.

### `integrationReceipts`

Stores source, external event ID, receipt time, and expiry for replay rejection and idempotent integration handling. Receipt cleanup and HTTP handlers are Phase 4 work.

## Query exposure boundaries

The application uses separate projections:

| Query | Intended fields |
| --- | --- |
| Public available tools | Implemented: tool ID, name, category only |
| Signed-in catalog | UI integration pending; public projection remains minimal |
| Own listings | Implemented: full active listing records owned by the viewer |
| Participating requests | Implemented: borrower and lender indexes, queried separately |
| Admin loans | Implemented: admin-only all-loans query |
| Automation activity | Minimal status and timestamps for an authorized loan participant |

Returning a complete Convex document and hiding fields in React is not an acceptable public-data boundary.

## Availability and ownership rules

Phase 3 derives availability from non-deleted tools and active `pending` or `approved` requests. One active request per tool keeps the take-home model deterministic and prevents overlapping bookings without a full reservation calendar. Convex transactions must re-check this rule at write time.

Soft deletion preserves historical requests. A tool with an unresolved active request cannot be deleted until that request is resolved.

## Automation design for Phase 4

1. A request mutation inserts its domain change and minimal automation event atomically.
2. The same mutation schedules an internal Convex action with delay zero. Scheduling is atomic with the mutation.
3. The action signs a raw JSON body with HMAC SHA-256, a UNIX timestamp, and a stable event ID.
4. n8n verifies the signature against the raw body, rejects stale timestamps, processes only the required IDs, and returns a explicit result.
5. Retries reuse the same event ID and idempotency key. Convex actions are not assumed to retry automatically; bounded retry scheduling is explicit.
6. The daily n8n schedule calls a signed Convex HTTP endpoint for a bounded overdue batch, sends logged mock reminders, and writes each result back using a stable reminder key.
7. A shared n8n Error Trigger workflow exposes terminal failures. Sensitive payloads and stack traces are not copied into user-visible activity.

The default notifier is a logged mock notification addressed by opaque user and loan IDs. Real email, Slack, or Discord delivery is optional and must use n8n credentials.

## Local environments

Anonymous Convex mode provides a local backend on ports 3210 and 3211 without creating a hosted project. `.env.local` contains local deployment configuration and remains ignored. Hosted development and production deployments must use separate Clerk issuers, Convex deployments, admin allowlists, n8n credentials, and HMAC secrets.
