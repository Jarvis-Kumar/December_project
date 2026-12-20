# 🌟 Integrated APIs Directory & Registry

This document lists **every external API and backend service** integrated into **Algoedit**, along with its exact source mapping and target environment variable names. Store all live keys and secrets securely in **AI Studio → Settings → Secrets** (never commit secrets into source files).

---

## 📋 Comprehensive API Integration Registry

| Service Name | Purpose / Functionality | Config / Adapter Files | Target Env Keys |
| :--- | :--- | :--- | :--- |
| **Google Gemini API** | Multi-modal prompt expansion, AI orchestration, and assistance (direct or via Fal.ai). | `/services/adapters/geminiAdapter.ts` | `GEMINI_API_KEY` or `FAL_KEY` |
| **Fal.ai API** | Unified generative provider for Flux, OpenAI (DALL-E), Stability AI, Pika, Runway, Polo, and Replicate models. | `/services/adapters/*Adapter.ts`<br>`/services/config.ts` | `FAL_KEY` |
| **OpenRouter API** | Unified LLM routing for DeepSeek and multi-model text workflows. | `/services/adapters/openRouterAdapter.ts`<br>`/services/config.ts` | `OPENROUTER_API_KEY` |
| **Replicate API** | Direct model prediction execution (`REPLICATE_API_TOKEN`) with Fal.ai routing fallback. | `/services/adapters/replicateAdapter.ts`<br>`/services/config.ts` | `REPLICATE_API_TOKEN` |
| **Cloudflare Account & Workers AI** | Cloudflare account ID, API token, and Turnstile bot protection. | `/services/config.ts`<br>`/services/security/securityEngine.ts` | `CLOUDFLARE_API_TOKEN`<br>`CLOUDFLARE_ACCOUNT_ID`<br>`TURNSTILE_SECRET_KEY` |
| **Cloudflare R2 Storage** | High-performance, S3-compatible cloud object storage (`algoedit2026`). | `/services/storage/storageService.ts`<br>`/services/config.ts` | `CLOUDFLARE_R2_ACCESS_KEY_ID`<br>`CLOUDFLARE_R2_SECRET_ACCESS_KEY`<br>`CLOUDFLARE_R2_BUCKET_NAME`<br>`CLOUDFLARE_R2_ENDPOINT` |
| **Upstash Redis (REST)** | Serverless REST cache client (`@upstash/redis`) and `/api/redis/ping` health check. | `/lib/redis.ts`<br>`/server.ts` | `UPSTASH_REDIS_REST_URL`<br>`UPSTASH_REDIS_REST_TOKEN`<br>`UPSTASH_REDIS_READ_ONLY_TOKEN` |
| **Upstash Redis (TCP)** | Pub-sub broker (`ioredis` + `@socket.io/redis-adapter`) for realtime collaboration. | `/services/collaboration/collaborationServer.ts`<br>`/services/config.ts` | `REDIS_URL` or `UPSTASH_REDIS_URL` |
| **Firebase (Auth, Firestore, Storage)** | User authentication, database persistence, and security rules. | `/services/firebase.ts`<br>`/firebase-applet-config.json` | Optional `VITE_FIREBASE_*` overrides |
| **Razorpay Checkout** | Live INR payment orders (`Algoedit`), modal checkout, and HMAC-SHA256 verification. | `/utils/razorpayCheckout.ts`<br>`/server.ts` | `VITE_RAZORPAY_KEY_ID`<br>`RAZORPAY_KEY_ID`<br>`RAZORPAY_KEY_SECRET`<br>`RAZORPAY_WEBHOOK_SECRET` |
| **Resend Email API** | Transactional email dispatch via `/api/email/send`. | `/server.ts`<br>`/components/EmailTestingPage.tsx` | `RESEND_API_KEY`<br>`RESEND_FROM_EMAIL` |
| **Stripe & PayPal Billing** | Additional checkout/subscription providers. | `/services/config.ts`<br>`/server.ts` | `STRIPE_SECRET_KEY`, `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET` |
| **Google Tag Manager / Analytics** | Site analytics tag (`GTM-5662BVFP`). | `/index.html`<br>`/services/config.ts` | `VITE_GTM_ID`<br>`VITE_GA_MEASUREMENT_ID` |

---

## 📋 Environment Setup Guide (AI Studio → Settings → Secrets)

Add these variable names in **Settings → Secrets** and paste your live credentials there:

```env
# Generative AI Providers
GEMINI_API_KEY=
FAL_KEY=
OPENROUTER_API_KEY=
REPLICATE_API_TOKEN=

# Cloudflare & R2 Storage
CLOUDFLARE_API_TOKEN=
CLOUDFLARE_ACCOUNT_ID=
CLOUDFLARE_R2_ACCESS_KEY_ID=
CLOUDFLARE_R2_SECRET_ACCESS_KEY=
CLOUDFLARE_R2_BUCKET_NAME=algoedit2026
CLOUDFLARE_R2_ENDPOINT=https://<account_id>.r2.cloudflarestorage.com

# Upstash Redis (REST & TCP)
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
UPSTASH_REDIS_READ_ONLY_TOKEN=
REDIS_URL=

# Razorpay Payments (INR)
VITE_RAZORPAY_KEY_ID=
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=

# Resend Email Dispatch
RESEND_API_KEY=
RESEND_FROM_EMAIL=Algoedit <onboarding@resend.dev>

# Analytics
VITE_GTM_ID=GTM-5662BVFP
```
