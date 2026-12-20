# Security Summary

During the pre-testing audit of AlgoEdit, the following security and integrity issues were identified and patched without modifying the existing UI design or `API_SOURCES.txt`:

- **Unverified Credit Refund Endpoint (`/api/credits/refund`)**: Previously accepted arbitrary `amount` values from any authenticated user without checking for a prior committed deduction. Updated `CreditLedgerService.refundCredits` to support `requirePriorDeduction: true` and enforced it on `POST /api/credits/refund`, verifying a matching `COMMITTED` deduction record in Redis and capping the refund to the original deducted amount.
- **Razorpay Order Verification Fallback (`/api/razorpay/verify-payment`)**: Previously fell back to client-supplied `credits` if the pending order record was absent from Redis. Now performs an authoritative server-side lookup against Razorpay's `/v1/orders/:id` API and fails closed with HTTP `404` if the order cannot be verified, while enforcing `pendingOrder.userId === req.userUid`.
- **HTML Injection / Style Bleed in Email Preview (`components/EmailTestingPage.tsx`)**: Replaced `dangerouslySetInnerHTML` email preview containers with sandboxed `<iframe sandbox="" srcDoc={...} />` frames so user-entered preview variables cannot execute scripts or leak global CSS rules.
- **Protected Configuration Files**: Confirmed `server.ts` blocks HTTP access to `/API_SOURCES.txt`, `.env*`, `/firestore.rules`, `/server.ts`, `/lib/*`, and server-only `/services/*` modules with HTTP `403`. `API_SOURCES.txt` remained untouched (`3754` bytes).
- **Dependency Audit Findings (`npm audit --omit=dev`)**: Reported `41` total vulnerabilities (`4` critical, `15` high, `20` moderate, `2` low), including direct packages `vite` (critical) and `lodash` (high). Dependency upgrades were deferred to avoid breaking changes without explicit approval.

### Additional Functional Fixes Applied
- **R2 Recycle Bin Endpoints**: Added `POST /api/storage/restore-file` and `POST /api/storage/permanent-delete`, updated `POST /api/storage/delete-file` to honor `permanent: false` as a soft delete (retaining the R2 object for restore), and added `softDeleteFileRecord` and `restoreFileRecord` in `services/storage/storageQuotaService.ts`.
- **Resend Restricted Key Handling**: Updated `services/apiProviderRegistry.ts` so a valid send-only restricted Resend key (`401 restricted_api_key` on `/domains`) is recognized accurately instead of being falsely flagged as revoked or degraded.
- **Replicate & Firebase Verification**: Updated `testProviderConnection` in `services/apiProviderRegistry.ts` to ping `https://api.replicate.com/v1/account` when a native Replicate token is present, and to surface Admin Firestore IAM status transparently without blocking client-side Firebase usage.
- **Homepage Console Noise**: Updated `services/algoAssistantClient.ts` to skip authenticated `/api/assistant/threads` requests while signed out, eliminating unauthenticated `401` console errors on page load.

## PoC Verification

- **Unauthenticated Storage Recycle Bin Protection**: Verified `POST /api/storage/restore-file` and `POST /api/storage/permanent-delete` enforce `requireAuth` and `enforceOwnership` (unauthenticated requests return HTTP `401`).
- **Protected Resource Guard**: Verified `GET /API_SOURCES.txt` returns HTTP `403`.
- **Type Check & Production Build**: Verified sequentially via `lint_applet` (`tsc --noEmit`) and `compile_applet` (`vite build`), followed by dev server restart and live provider/endpoint verification.
- **External Blockers Remaining (Require User Action)**:
  - **Razorpay Live Key (`400 Access Denied`)**: Live Razorpay API calls return `BAD_REQUEST_ERROR: Access Denied` even with accurately parsed credentials from `API_SOURCES.txt` (verify live account activation, KYC status, IP allowlist, or key permissions in Razorpay Dashboard).
  - **Replicate Native Token (`401 Unauthorized`)**: Direct `GET https://api.replicate.com/v1/account` returns HTTP `401` with the native token parsed from `API_SOURCES.txt` (runtime requests automatically fall back to Fal.ai, so generation still works via Fal, or replace the token with an active Replicate token).
  - **Firebase Admin SDK (`7 PERMISSION_DENIED`)**: Server-side Admin Firestore reads fail with `PERMISSION_DENIED` on project `pivotal-brace-qbcxw` (requires IAM role `roles/datastore.user` if full Admin SDK access is needed; Redis currently serves as the active backend ledger/state store).
  - **PayPal Unconfigured**: `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, and `PAYPAL_WEBHOOK_ID` are not set.
  - **Resend Sender Domain**: Current sender is `onboarding@resend.dev` (deliverable only to the verified Resend account email until a custom domain is verified).
  - **Missing Optional/Production Env Vars**: `TURNSTILE_SECRET_KEY`, `RAZORPAY_WEBHOOK_SECRET`, `RESEND_WEBHOOK_SECRET`, `STRIPE_WEBHOOK_SECRET`, `RESEND_FROM_EMAIL`, `JWT_SECRET`, and `JWT_REFRESH_SECRET` (random dev secrets are generated on every restart).
  - **Stripe Mode Mismatch**: Running server reports Stripe configured via environment using a `pk_test_...` test publishable key, while Razorpay is configured with a `rzp_live_...` key.
