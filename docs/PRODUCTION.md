# Production considerations

This is a forward-looking note, not a claim that LendLoop is deployed or production-ready.

- **Separate environments:** use production Clerk, Convex, Next.js, and n8n resources with different secrets, admin allowlists, callback URLs, and webhook URLs. Never share development HMAC keys with production.
- **Next.js hosting:** run a supported Node.js release with the lockfile, HTTPS, managed secret storage, health checks, and centralized sanitized logs. Remove placeholder test credentials from all non-test environments.
- **Clerk:** configure production redirect URLs, the production Convex JWT integration, MFA policy appropriate to the audience, and optional satellite/proxy settings only when required. Keep resource authorization in Convex.
- **Convex:** use reviewed schema deployments, backups/exports, dashboard alerts, and an explicit migration/backfill plan for any model change. Test scheduled-action retry behavior against the real deployment.
- **n8n hosting:** run on private infrastructure behind HTTPS and authenticated access. Pin the image to a reviewed version or digest, persist and back up workflow/credential data, restrict outbound network access where practical, and never expose the editor publicly just to make webhooks reachable.
- **Integration security:** use separate high-entropy HMAC secrets per direction, rotate them with overlap, enforce short timestamp windows and payload limits, keep receipt retention longer than the retry window, and cap daily batch sizes.
- **Reliability:** preserve stable idempotency keys across all retries, add dead-letter/terminal-failure visibility, alert on repeated failures and overdue unprocessed events, and test recovery after n8n or Convex downtime.
- **Rate limiting and abuse control:** add managed IP/user throttles at public entry points and per-user write limits inside Convex. Add request-size limits and monitoring for repeated invalid signatures.
- **Content Security Policy:** self-host the General Sans files or explicitly approve the font provider, then introduce a nonce/hash-based CSP compatible with Next.js, Clerk, Convex, and the chosen hosting provider. Verify sign-in and OAuth flows before enforcement.
- **Observability:** add sanitized structured logs, uptime checks, performance monitoring, and error reporting such as Sentry. Never log HMAC secrets, session tokens, full webhook bodies, email addresses, or authorization headers.
- **Data lifecycle:** define listing/loan retention, automation-receipt cleanup, account deletion, and n8n execution-retention policies. Keep exported backups encrypted and access-controlled.
- **Accessibility and UX:** repeat keyboard, screen-reader, reduced-motion, slow-network, and real-device checks with production authentication and realistic empty/error states.
- **Operational verification:** run the complete CI suite, real-service staging journeys, scheduled reminder recovery, secret rotation, restore drills, and a final security review before public release.
- **Test artifacts:** redact or disable traces, videos, and screenshots for real authenticated journeys unless their retention and access controls are explicitly reviewed. CI failure artifacts must not contain session cookies, tokens, authorization headers, or personal data.
