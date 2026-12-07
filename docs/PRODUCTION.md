# Production considerations

This is a forward-looking note, not a claim that LendLoop is deployed or production-ready.

- **Separate environments:** use production Clerk, Convex, Next.js, and n8n resources with different secrets, admin allowlists, callback URLs, and webhook URLs. Never share development HMAC keys with production.
- **Next.js hosting:** run a supported Node.js release with the lockfile, HTTPS, managed secret storage, health checks, and centralized sanitized logs. Remove placeholder test credentials from all non-test environments.
- **Clerk:** configure production redirect URLs, the production Convex JWT integration, MFA policy appropriate to the audience, and optional satellite/proxy settings only when required. Keep resource authorization in Convex.
- **Convex:** use reviewed schema deployments, backups/exports, dashboard alerts, and an explicit migration/backfill plan for any model change. Test scheduled-action retry behavior against the real deployment.
- **n8n hosting:** run on private infrastructure behind HTTPS and authenticated access. Pin the image to a reviewed version or digest, persist and back up workflow/credential data, restrict outbound network access where practical, and never expose the editor publicly just to make webhooks reachable.
- **Integration security:** Phase 4 uses separate HMAC secrets per direction, a five-minute timestamp window, 4 KB inbound payload limits, per-attempt acknowledgement receipts, 30-day receipt retention, and a daily batch cap of 100. Production must rotate secrets with overlap, store them in a managed secret/credential store, and review the local Code-node environment-access setting before multi-user exposure.
- **Reliability:** Phase 4 has five bounded attempts, backoff, 10-second HTTP timeouts, acknowledgement timeouts, five-minute stale-event recovery, and terminal failure visibility. Production still needs operational alerts, monitoring for unprocessed overdue events, provider-side idempotency, and recovery tests after n8n or Convex downtime.
- **Rate limiting and abuse control:** add managed IP/user throttles at public entry points and per-user write limits inside Convex. Add request-size limits and monitoring for repeated invalid signatures.
- **Content Security Policy:** self-host the General Sans files or explicitly approve the font provider, then introduce a nonce/hash-based CSP compatible with Next.js, Clerk, Convex, and the chosen hosting provider. Verify sign-in and OAuth flows before enforcement.
- **Observability:** add sanitized structured logs, uptime checks, performance monitoring, and error reporting such as Sentry. Never log HMAC secrets, session tokens, full webhook bodies, email addresses, or authorization headers.
- **Data lifecycle:** automation receipts are retained for 30 days and removed daily in batches of 500. Define listing/loan retention, account deletion, and n8n execution-retention policies. Keep exported backups encrypted and access-controlled.
- **Accessibility and UX:** repeat keyboard, screen-reader, reduced-motion, slow-network, and real-device checks with production authentication and realistic empty/error states.
- **Operational verification:** run the complete CI suite, real-service staging journeys, scheduled reminder recovery, secret rotation, restore drills, and a final security review before public release.
- **Test artifacts:** redact or disable traces, videos, and screenshots for real authenticated journeys unless their retention and access controls are explicitly reviewed. CI failure artifacts must not contain session cookies, tokens, authorization headers, or personal data.

## Performance and real-user timing

- Clerk is loaded on demand (`components/auth.tsx`). Session pages, visitors with a Clerk session cookie or redirect marker, and clicks on "Sign in" load it at once; everyone else gets it about 2.5 s after the page finished loading. Public pages therefore no longer pay for Clerk's ~350 KB and its sequential round trips before first paint. If a visitor's cookie hint is missed, the idle warm-up still loads Clerk and the session appears a moment later.
- `/speed` measures the visitor's connection to the site edge, the London function, Convex and Clerk, plus download speed, and shows the numbers on screen. It also sends them (numbers, country only) to `/api/vitals`.
- Every page view sends Web Vitals (TTFB, FCP, LCP, CLS, INP, load, Clerk-ready time, connection hints) to `/api/vitals` when the page is hidden. The route logs one line per report starting with `[LendLoop vitals]` (Vercel runtime logs). Nothing else is stored; no IP, city or user id.
- Benchmark: `node scripts/perf-bench.mjs <url> / 3` runs Chrome throttled to 200 KB/s, 300 ms latency, 4x CPU.
