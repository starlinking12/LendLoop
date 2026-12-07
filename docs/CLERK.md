# Clerk authentication

## Current configuration

- **Clerk instance:** development instance at `desired-hedgehog-3768.clerk.accounts.dev`
  (the publishable key is `pk_test_…`; the key itself is public configuration).
- **Vercel:** `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` is set for Preview and Production.
  `CLERK_SECRET_KEY` is present for Preview only. The app does not currently call
  server-side Clerk APIs, so the secret is not required to build or render.
- **Convex:** `CLERK_JWT_ISSUER_DOMAIN` is set on each preview deployment by the
  build (`scripts/next-build.mjs`) and on the production deployment by
  `convex env set --prod`. `convex/auth.config.ts` uses `applicationID: "convex"`,
  which requires Clerk's Convex JWT template to be named `convex`.

Never commit `sk_test_…`, `sk_live_…`, `CONVEX_DEPLOY_KEY`, or a real publishable
key from a private instance.

## Sign-in lifecycle

```
Clerk session
  → Convex client receives a validated JWT (useConvexAuth.isAuthenticated)
  → users.ensureCurrentUser creates/updates the users row
  → user session status becomes "ready"
  → marketplace subscribes to tools:listMine / borrowRequests:*
```

`components/user-provisioner.tsx` owns this state machine. Private queries are
skipped until `ready`; this prevents `tools:listMine` from throwing
`Account setup required` during sign-in. Server-side authorization in Convex is
unchanged and remains the source of truth.

## Development-instance limitations

- Development keys show a “Development mode” badge and have usage limits.
- Clerk’s bot protection adds a `protect_check` requirement to sign-ups. It uses
  Cloudflare Turnstile and does not complete in automated Chromium, even with
  `+clerk_test` emails. Humans can sign up normally.
- This is why the automated E2E suite covers the signed-out shell and the
  provisioning state machine in unit tests, but cannot complete a real Clerk
  sign-up without test credentials or a testing exception.

## Production checklist (requires Clerk/Vercel dashboard access)

1. Create a **Clerk production instance** and attach a domain you control.
   Clerk production instances require a custom domain; `*.vercel.app` is not
   sufficient for a production Clerk instance.
2. Add allowed origins and redirect URLs for the production domain (and preview
   URLs if preview auth is required).
3. Confirm the **`convex` JWT template** exists in the production instance.
4. Add these Vercel **Production** environment variables:
   - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` = `pk_live_…`
   - `CLERK_SECRET_KEY` = `sk_live_…` (only if server-side Clerk APIs are used)
5. Set `CLERK_JWT_ISSUER_DOMAIN` on the Convex production deployment to the
   production Frontend API URL. The production build does this automatically
   when the production Convex key has permission; otherwise set it in the
   Convex dashboard.
6. Redeploy Production and verify: sign-up, sign-in, sign-out, refresh while
   signed in, and that Convex queries receive the JWT.
7. Remove development keys from Production once the production instance is live.

Do not weaken bot protection in production for testing. For automated auth
tests, create dedicated test users in a development instance, or use a scoped
test key, and keep those credentials out of the repository.
