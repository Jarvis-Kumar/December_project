import "./services/initEnv";
import express from "express";
import { createServer } from "http";
import cors from "cors";
import compression from "compression";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import { config, refreshConfigFromEnv } from "./services/config";
import { loadApiSourcesEnv, getApiSourcesMetadata } from "./services/apiSourcesLoader";
import { apiProviderRegistry, ProviderUnavailableError } from "./services/apiProviderRegistry";
import { getSafeReplicateStatus, resolveReplicateModel, runReplicatePrediction } from "./services/replicateService";
import { 
  processAdvancedWritingTask, 
  analyzeMediaForAutomation, 
  generateWallpapers, 
  remixWallpaper, 
  redesignInterior, 
  refineInterior, 
  detectInteriorObjects,
  processWritingTask,
  generateImage,
  recreateImageForAspectRatio,
  editImage,
  styleTransferImage,
  generateVideo,
  styleTransferVideo,
  enhancePrompt,
  generateIdeation,
  segmentObject,
  editImageWithMask
} from "./services/inferenceService";
import { CollaborationServer } from "./services/collaboration/collaborationServer";
import { storageService } from "./services/storage/storageService";
import { storageQuotaService, findAddonPackageById } from "./services/storage/storageQuotaService";
import { billingService } from "./services/billing/billingService";
import { paypalService } from "./services/billing/paypalService";
import { calculateCreditPrice, CREDIT_TIER_SPECS, resolveTierByCreditsOrId } from "./services/creditPricingEngine";
import { PaymentVaultService } from "./services/security/paymentVaultService";
import { CanvasProjectService, CANVAS_DIMENSION_PRESETS } from "./services/canvasProjectService";
import { WorkflowPresetService, WORKFLOW_STARTER_BLUEPRINTS } from "./services/workflowPresetService";
import { CinemaStudioService, CINEMA_PRODUCTION_TIERS, CINEMA_STARTER_BRIEFS, CINEMA_MODEL_OPTIONS, CINEMA_FRAME_PRESETS } from "./services/cinemaStudioService";
import { BlueprintService } from "./services/blueprintService";
import { BLUEPRINT_DISCIPLINES, BLUEPRINT_THEMES, BLUEPRINT_TOKENS_PER_PAGE } from "./services/blueprintTypes";
import { AlgoAssistantService } from "./services/algoAssistantService";
import { adminDb, adminAuth } from "./services/firebaseAdmin";
import { mobileAuthService } from "./services/mobile/mobileAuthService";
import { UserTier } from "./services/orchestrationConfig";
import * as fal from "@fal-ai/serverless-client";
import os from "os";
import { 
  rateLimiter, 
  configureSecurityHeaders, 
  sanitizeRequestPayload, 
  validateUploadParameters, 
  authenticateFirebaseToken, 
  enforceOwnership, 
  requireAuth,
  AuthenticatedRequest, 
  verifyCaptcha,
  csrfGuard
} from "./services/security/securityEngine";
import { logger, LogCategory } from "./services/security/logger";
import crypto from "crypto";
import { emailService, isValidEmailAddress } from "./services/billing/emailService";
import { emailAuthService } from "./services/auth/emailAuthService";
import { canUseFirestoreAdmin, markFirestoreAdminError, withFirestoreTimeout } from "./services/firestoreHealth";
import {
  redisPing,
  isRedisConfigured,
  isUpstashRedisConfigured,
  redisGet,
  redisSet,
  redisSetNx,
  redisLpush,
  redisLrange,
  redisLtrim,
  redisDel
} from "./lib/redis";
import { creditLedgerService } from "./services/billing/creditLedgerService";

async function runWithCreditDeduction<T>(
  req: express.Request,
  cost: number,
  reason: string,
  executor: () => Promise<T>
): Promise<{ data: T; balance: number; deducted: number }> {
  const authReq = req as AuthenticatedRequest;
  if (!authReq.userUid) {
    const err: any = new Error("Authentication required.");
    err.statusCode = 401;
    err.code = "UNAUTHORIZED";
    throw err;
  }
  const uid = authReq.userUid;
  const headerKey = typeof req.headers["x-idempotency-key"] === "string" ? req.headers["x-idempotency-key"].trim() : "";
  const bodyKey = typeof req.body?.requestId === "string" ? req.body.requestId.trim() : "";
  const requestId = headerKey || bodyKey || `req_${crypto.randomUUID()}`;

  const deduction = await creditLedgerService.deductCredits({
    uid,
    cost,
    reason,
    requestId,
    userEmail: authReq.userEmail,
  });

  if (!deduction.ok) {
    const err: any = new Error("Insufficient credits. Please top up credits or upgrade your plan.");
    err.statusCode = 402;
    err.code = "INSUFFICIENT_CREDITS";
    err.balance = deduction.balance;
    throw err;
  }

  try {
    const data = await executor();
    return { data, balance: deduction.balance, deducted: deduction.deducted };
  } catch (execErr) {
    if (deduction.deducted > 0) {
      await creditLedgerService.refundCredits({
        uid,
        amount: deduction.deducted,
        reason: `Automatic refund on provider failure (${reason})`,
        requestId,
      }).catch(() => {});
    }
    throw execErr;
  }
}

function sendRouteError(res: express.Response, error: any, fallbackMessage?: string) {
  const status = Number(error?.statusCode) || (error?.message === "UNAUTHORIZED_ACCESS_REQUIRED" ? 401 : error?.message === "ACCESS_DENIED_OWNERSHIP_MISMATCH" ? 403 : 500);
  return res.status(status).json({
    error: error?.code || error?.message || fallbackMessage || "INTERNAL_SERVER_ERROR",
    message: error?.message || fallbackMessage || "Request failed",
    ...(error?.balance !== undefined ? { balance: error.balance } : {}),
  });
}

async function persistGeneratedMediaBestEffort(params: {
  uid: string;
  sourceUrl?: string;
  folder: string;
  label: string;
  mediaType?: "image" | "video" | "audio";
}): Promise<{ persistedUrl?: string; storageKey?: string }> {
  const { uid, sourceUrl, folder, label, mediaType = "image" } = params;
  if (!uid || !sourceUrl || (!sourceUrl.startsWith("http") && !sourceUrl.startsWith("data:"))) {
    return {};
  }
  if (!apiProviderRegistry.isProviderAvailable('cloudflare')) {
    return {};
  }
  try {
    const ext = mediaType === "video" ? "mp4" : mediaType === "audio" ? "mp3" : undefined;
    const saved = await storageService.persistRemoteMediaToR2({
      userId: uid,
      sourceUrl,
      folder,
      extension: ext,
    });
    if (saved) {
      await storageQuotaService.registerUploadedFile(uid, {
        id: "",
        userId: uid,
        name: label,
        key: saved.key,
        size: saved.size,
        type: mediaType === "video" ? "video" : mediaType === "audio" ? "document" : "image",
        contentType: saved.contentType,
      });
      return { persistedUrl: saved.url, storageKey: saved.key };
    }
  } catch {
    // Non-fatal: still return generated provider output cleanly
  }
  return {};
}

async function startServer() {
  const app = express();
  app.use(compression());
  const httpServer = createServer(app);

  // Strict server-side guard: NEVER expose API_SOURCES.txt, .env files, rules, or backend-only modules over HTTP
  const SERVER_ONLY_PREFIXES = [
    "/services/apisourcesloader",
    "/services/apiproviderregistry",
    "/services/firebaseadmin",
    "/services/initenv",
    "/services/config",
    "/services/adapters/",
    "/services/storage/",
    "/services/billing/",
    "/services/auth/",
    "/services/security/securityengine",
    "/services/security/paymentvaultservice",
    "/services/cinemastudioservice",
    "/services/blueprintservice",
    "/services/algoassistantservice",
    "/services/canvasprojectservice",
    "/services/workflowpresetservice",
    "/services/inferencemanager",
    "/services/inferenceservice",
    "/services/replicateservice",
    "/services/collaborationserver",
  ];
  app.use((req, res, next) => {
    const cleanPath = decodeURIComponent(req.path || "").toLowerCase();
    const isServerOnlyService = SERVER_ONLY_PREFIXES.some((prefix) => cleanPath.startsWith(prefix));
    const isForbiddenFile =
      cleanPath.includes("api_sources") ||
      cleanPath.startsWith("/.env") ||
      cleanPath.includes("/.env") ||
      cleanPath === "/integrated_apis.md" ||
      cleanPath === "/security_spec.md" ||
      cleanPath === "/firestore.rules" ||
      cleanPath === "/firebase-blueprint.json" ||
      cleanPath === "/server.ts" ||
      cleanPath.startsWith("/lib/") ||
      isServerOnlyService ||
      (!config.isDev && cleanPath.startsWith("/services/"));

    if (isForbiddenFile) {
      return res.status(403).json({
        error: "FORBIDDEN_RESOURCE",
        message: "Access to protected server configuration files is strictly prohibited.",
      });
    }
    next();
  });

  // Sync API_SOURCES.txt credentials, hydrate centralized API registry, & initialize Fal Client
  const syncRuntimeApiSources = () => {
    const status = loadApiSourcesEnv();
    if (status.reloaded) {
      refreshConfigFromEnv();
    }
    apiProviderRegistry.syncSources();
    const falCred = apiProviderRegistry.getCredential('fal', 'apiKey');
    if (falCred) {
      fal.config({
        credentials: falCred,
      });
    }
  };
  syncRuntimeApiSources();
  await apiProviderRegistry.hydrate().catch((err) => {
    console.warn("[Server] Registry hydration warning:", err?.message || err);
  });
  syncRuntimeApiSources();

  console.log(`[Server] Starting in ${config.isDev ? 'DEVELOPMENT' : 'PRODUCTION'} mode`);

  // Initialize Advanced Collaboration Server
  try {
    new CollaborationServer(httpServer, {
      redisUrl: config.redis.url
    });
  } catch (err) {
    console.error("Failed to initialize Collaboration Server:", err);
  }

  // Dev server must always run on port 3000 as required by the runtime environment
  const PORT = 3000;

  // Apply visual-hardening and policy headers globally
  app.use(configureSecurityHeaders);

  const configuredAppUrl = process.env.APP_URL || '';
  app.use(cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      try {
        const parsed = new URL(origin);
        if (
          parsed.hostname === 'localhost' ||
          parsed.hostname === '127.0.0.1' ||
          parsed.hostname.endsWith('.run.app') ||
          parsed.hostname.endsWith('.ai.studio') ||
          parsed.hostname === 'ai.studio' ||
          parsed.hostname.endsWith('.googleusercontent.com') ||
          (configuredAppUrl && origin.startsWith(configuredAppUrl))
        ) {
          return callback(null, true);
        }
      } catch {
        // reject malformed origin
      }
      return callback(null, false);
    },
    credentials: true,
  }));

  // Stripe Webhook MUST be before express.json() to get raw body
  app.post("/api/billing/webhook", express.raw({ type: 'application/json' }), async (req, res) => {
    const sig = req.headers['stripe-signature'];
    try {
      const stripeCfg = apiProviderRegistry.getProviderFields('stripe');
      await billingService.handleWebhook(req.body, sig as string, stripeCfg.webhookSecret || config.stripe.webhookSecret);
      logger.info({
        category: LogCategory.PAYMENT,
        event: 'Stripe Webhook trigger received successfully',
        metadata: { sigExists: !!sig }
      });
      res.json({ received: true });
    } catch (err: any) {
      logger.error({
        category: LogCategory.PAYMENT,
        event: 'Stripe Webhook handler failed',
        errorMessage: err.message,
        exception: err
      });
      res.status(400).send(`Webhook Error: ${err.message}`);
    }
  });

  // Resend Webhook (Svix HMAC-SHA256) MUST be before express.json() to verify raw body
  app.post("/api/webhooks/resend", express.raw({ type: 'application/json' }), async (req, res) => {
    try {
      syncRuntimeApiSources();
      const svixId = typeof req.headers['svix-id'] === 'string' ? req.headers['svix-id'] : '';
      const svixTimestamp = typeof req.headers['svix-timestamp'] === 'string' ? req.headers['svix-timestamp'] : '';
      const svixSignature = typeof req.headers['svix-signature'] === 'string' ? req.headers['svix-signature'] : '';
      const resendCfg = apiProviderRegistry.getProviderFields('resend');
      const webhookSecret = resendCfg.webhookSecret || process.env.RESEND_WEBHOOK_SECRET || config.resend.webhookSecret || '';

      if (!webhookSecret) {
        return res.status(503).json({
          success: false,
          error: 'RESEND_WEBHOOK_SECRET_NOT_CONFIGURED',
          message: 'Configure RESEND_WEBHOOK_SECRET to verify Resend webhook signatures.',
        });
      }

      const isVerified = emailService.verifyResendWebhookSignature(
        req.body,
        { svixId, svixTimestamp, svixSignature },
        webhookSecret
      );

      if (!isVerified) {
        logger.warn({
          category: LogCategory.SECURITY,
          event: 'Resend webhook signature verification failed',
          ip: req.ip,
        });
        return res.status(401).json({ success: false, error: 'INVALID_WEBHOOK_SIGNATURE' });
      }

      const parsedEvent = Buffer.isBuffer(req.body)
        ? JSON.parse(req.body.toString('utf8'))
        : req.body;
      const result = await emailService.processResendWebhookEvent(parsedEvent, svixId);
      return res.json({ success: true, ...result });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'Invalid Resend webhook payload' });
    }
  });

  app.use(express.json({ limit: '50mb' }));

  // Sanitize payloads to block XSS Injection attempts
  app.use(sanitizeRequestPayload);

  // Apply CSRF Guard to shield state-changing requests
  app.use(csrfGuard);

  // Authenticate and verify session token credentials automatically if present
  app.use(authenticateFirebaseToken);

  // Mount path-specific rate limiters (Requirement 5 Rate Limiting)
  app.use("/api/ai", rateLimiter('ai', 30, 60000, 'Too many model generation requests. Please slow down and try again after a minute.'));
  app.use("/api/storage", rateLimiter('storage', 20, 60000, 'Too many storage/quota operations. Please make fewer requests.'));
  app.use("/api/paypal", rateLimiter('payment', 20, 60000, 'Too many payment requests. Please space out your attempts.'));
  app.use("/api/razorpay", rateLimiter('razorpay', 20, 60000, 'Too many Razorpay payment requests. Please space out your attempts.'));
  app.use("/api/mobile", rateLimiter('auth', 15, 60000, 'Too many mobile authentication and login attempts.'));
  app.use("/api/auth", rateLimiter('auth_email', 15, 60000, 'Too many authentication email requests. Please wait a minute.'));
  app.use("/api/email", rateLimiter('email', 20, 60000, 'Too many email requests. Please slow down.'));
  app.use("/api/support", rateLimiter('support', 10, 60000, 'Too many support submissions. Please wait before trying again.'));
  app.use("/api/team", rateLimiter('team_email', 20, 60000, 'Too many team notification requests.'));
  app.use("/api/marketplace", rateLimiter('marketplace', 20, 60000, 'Too many marketplace requests.'));
  app.use("/api/creator", rateLimiter('creator', 20, 60000, 'Too many creator payout requests.'));
  app.use("/api/credits", rateLimiter('credits', 20, 60000, 'Too many credit notification requests.'));

  // --- AUTHORITATIVE ACCOUNT, SESSION & CREDIT LEDGER ROUTES ---
  app.post("/api/user/sync-tokens", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const balance = await creditLedgerService.getBalance(authReq.userUid!);
      res.json({ success: true, tokens: balance });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/auth/sync-session", requireAuth, async (req, res) => {
    try {
      syncRuntimeApiSources();
      const authReq = req as AuthenticatedRequest;
      const uid = authReq.userUid!;
      const email = authReq.userEmail || (typeof req.body?.email === "string" ? req.body.email.trim() : "");
      const name = typeof req.body?.name === "string" ? req.body.name.trim() : undefined;
      const providerId = typeof req.body?.providerId === "string" ? req.body.providerId.trim() : undefined;
      const captchaToken = typeof req.body?.captchaToken === "string" ? req.body.captchaToken.trim() : "";

      if (captchaToken || process.env.TURNSTILE_SECRET_KEY) {
        const captchaOk = await verifyCaptcha(captchaToken, req.ip || "");
        if (!captchaOk) {
          return res.status(403).json({ success: false, error: "CAPTCHA_FAILED", message: "Turnstile verification failed." });
        }
      }

      const profile = await creditLedgerService.syncSessionAccount({
        uid,
        email,
        name,
        providerId,
        ipAddress: req.ip,
      });
      await storageQuotaService.getOrCreateQuota(uid);
      res.json({ success: true, profile });
    } catch (error: any) {
      sendRouteError(res, error, "Failed to synchronize authenticated session");
    }
  });

  app.get("/api/auth/preferences", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const preferences = await creditLedgerService.getPreferences(authReq.userUid!);
      res.json({ success: true, preferences });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/auth/preferences", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const preferences = await creditLedgerService.setPreferences(authReq.userUid!, req.body || {});
      res.json({ success: true, preferences });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.delete("/api/auth/account", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const uid = authReq.userUid!;
      await creditLedgerService.deleteAccountData(uid);
      await redisDel(
        `storage:quota:${uid}`,
        `storage:files:${uid}`,
        `storage:addons:${uid}`,
        `storage:history:${uid}`,
        `razorpay:payments:${uid}`
      );
      try {
        await adminAuth.deleteUser(uid);
      } catch {
        // Client SDK may handle Firebase Auth deleteUser directly if Admin IAM is restricted
      }
      res.json({ success: true, message: "Account data deleted cleanly." });
    } catch (error: any) {
      sendRouteError(res, error, "Failed to delete account");
    }
  });

  app.get("/api/credits/balance", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const tokens = await creditLedgerService.getBalance(authReq.userUid!);
      res.json({ success: true, tokens });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.get("/api/credits/ledger", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const limit = Math.min(200, Math.max(1, Number(req.query?.limit || 50)));
      const ledger = await creditLedgerService.getLedger(authReq.userUid!, limit);
      res.json({ success: true, ledger });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/credits/deduct", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const cost = Math.max(1, Math.floor(Number(req.body?.cost || 1)));
      const reason = String(req.body?.reason || "AI Operation").trim();
      const requestId = typeof req.body?.requestId === "string" ? req.body.requestId.trim() : undefined;
      const result = await creditLedgerService.deductCredits({
        uid: authReq.userUid!,
        cost,
        reason,
        requestId,
        userEmail: authReq.userEmail,
      });
      if (!result.ok) {
        return res.status(402).json({
          success: false,
          error: "INSUFFICIENT_CREDITS",
          balance: result.balance,
          message: "Insufficient credits.",
        });
      }
      res.json({ success: true, balance: result.balance, deducted: result.deducted });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/credits/refund", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const amount = Math.max(1, Math.floor(Number(req.body?.amount || 1)));
      const reason = String(req.body?.reason || "Operation Refund").trim();
      const requestId = typeof req.body?.requestId === "string" ? req.body.requestId.trim() : undefined;
      const balance = await creditLedgerService.refundCredits({
        uid: authReq.userUid!,
        amount,
        reason,
        requestId,
        requirePriorDeduction: true,
      });
      res.json({ success: true, balance });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  // AI Proxy Routes (Authenticated + Atomic Server Credit Deduction & Automatic Failure Refund)
  app.post("/api/ai/writing-advanced", requireAuth, async (req, res) => {
    try {
      const { text, options } = req.body;
      const { data, balance } = await runWithCreditDeduction(req, 1, "Advanced Writing AI", () =>
        processAdvancedWritingTask(text, options)
      );
      res.json({ ...data, remainingTokens: balance });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/ai/media-automation", requireAuth, async (req, res) => {
    try {
      const { mediaUrl, taskType, context } = req.body;
      const { data, balance } = await runWithCreditDeduction(req, 1, `Media Automation (${taskType || "auto"})`, () =>
        analyzeMediaForAutomation(mediaUrl, taskType, context)
      );
      res.json({ ...data, remainingTokens: balance });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/ai/wallpapers", requireAuth, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    try {
      const { vibe } = req.body;
      const { data, balance } = await runWithCreditDeduction(req, 1, "Wallpaper Generation", () =>
        generateWallpapers(vibe)
      );
      if (data && typeof (data as any).desktopUrl === "string") {
        const persistedDesktop = await persistGeneratedMediaBestEffort({
          uid: authReq.userUid!,
          sourceUrl: (data as any).desktopUrl,
          folder: "wallpapers",
          label: `wallpaper_desktop_${Date.now()}.png`,
          mediaType: "image",
        });
        if (persistedDesktop.persistedUrl) (data as any).desktopPersistedUrl = persistedDesktop.persistedUrl;
      }
      if (data && typeof (data as any).mobileUrl === "string") {
        const persistedMobile = await persistGeneratedMediaBestEffort({
          uid: authReq.userUid!,
          sourceUrl: (data as any).mobileUrl,
          folder: "wallpapers",
          label: `wallpaper_mobile_${Date.now()}.png`,
          mediaType: "image",
        });
        if (persistedMobile.persistedUrl) (data as any).mobilePersistedUrl = persistedMobile.persistedUrl;
      }
      res.json({ ...data, remainingTokens: balance });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/ai/wallpapers-remix", requireAuth, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    try {
      const { originalVibe, referenceImageUrl } = req.body;
      const { data, balance } = await runWithCreditDeduction(req, 1, "Wallpaper Remix", () =>
        remixWallpaper(originalVibe, referenceImageUrl)
      );
      if (Array.isArray(data)) {
        for (let i = 0; i < data.length; i++) {
          if (typeof data[i] === "string") {
            await persistGeneratedMediaBestEffort({
              uid: authReq.userUid!,
              sourceUrl: data[i],
              folder: "wallpapers",
              label: `wallpaper_remix_${Date.now()}_${i}.png`,
              mediaType: "image",
            });
          }
        }
      }
      res.json({ urls: data, remainingTokens: balance });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/ai/interior-redesign", requireAuth, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    try {
      const { imageUrl, style } = req.body;
      const { data, balance } = await runWithCreditDeduction(req, 1, "Interior Redesign", () =>
        redesignInterior(imageUrl, style)
      );
      const persisted = await persistGeneratedMediaBestEffort({
        uid: authReq.userUid!,
        sourceUrl: typeof data === "string" ? data : undefined,
        folder: "interior-designs",
        label: `interior_${Date.now()}.png`,
        mediaType: "image",
      });
      res.json({ url: data, ...persisted, remainingTokens: balance });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/ai/interior-refine", requireAuth, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    try {
      const { imageUrl, instruction, history } = req.body;
      const { data, balance } = await runWithCreditDeduction(req, 1, "Interior Refine", () =>
        refineInterior(imageUrl, instruction, history)
      );
      const persisted = await persistGeneratedMediaBestEffort({
        uid: authReq.userUid!,
        sourceUrl: typeof data === "string" ? data : undefined,
        folder: "interior-designs",
        label: `interior_refined_${Date.now()}.png`,
        mediaType: "image",
      });
      res.json({ url: data, ...persisted, remainingTokens: balance });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/ai/interior-detect", requireAuth, async (req, res) => {
    try {
      const { imageUrl } = req.body;
      const { data, balance } = await runWithCreditDeduction(req, 1, "Interior Object Detection", () =>
        detectInteriorObjects(imageUrl)
      );
      res.json({ items: Array.isArray(data) ? data : [], remainingTokens: balance });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/ai/writing-basic", requireAuth, async (req, res) => {
    try {
      const { text, taskType, options } = req.body;
      const { data, balance } = await runWithCreditDeduction(req, 1, "Writing Task", () =>
        processWritingTask(text, taskType, options)
      );
      res.json({ result: data, remainingTokens: balance });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/ai/image-generate", requireAuth, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    try {
      const { prompt, aspectRatio, promptEnhancer } = req.body;
      logger.info({
        category: LogCategory.AI,
        event: "Image Generation request initiated",
        userId: authReq.userUid,
        metadata: { prompt, aspectRatio, promptEnhancer },
      });

      const { data, balance } = await runWithCreditDeduction(req, 1, "AI Image Generation", () =>
        generateImage(prompt, aspectRatio, promptEnhancer)
      );
      const persisted = await persistGeneratedMediaBestEffort({
        uid: authReq.userUid!,
        sourceUrl: typeof data === "string" ? data : undefined,
        folder: "generated-images",
        label: `ai_image_${Date.now()}.png`,
        mediaType: "image",
      });
      res.json({ url: data, ...persisted, remainingTokens: balance });
    } catch (error: any) {
      logger.error({
        category: LogCategory.AI,
        event: "Image Generation request failed",
        metadata: { userId: authReq.userUid, prompt: (req.body || {}).prompt },
        exception: error,
      });
      sendRouteError(res, error);
    }
  });

  app.post("/api/ai/image-recreate", requireAuth, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    try {
      const { base64ImageData, mimeType, originalPrompt, platformName, aspectRatio } = req.body;
      const { data, balance } = await runWithCreditDeduction(req, 1, "Image Aspect Ratio Recreate", () =>
        recreateImageForAspectRatio(base64ImageData, mimeType, originalPrompt, platformName, aspectRatio)
      );
      const persisted = await persistGeneratedMediaBestEffort({
        uid: authReq.userUid!,
        sourceUrl: typeof data === "string" ? data : undefined,
        folder: "generated-images",
        label: `recreated_${Date.now()}.png`,
        mediaType: "image",
      });
      res.json({ url: data, ...persisted, remainingTokens: balance });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/ai/image-edit", requireAuth, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    try {
      const { base64ImageData, mimeType, prompt } = req.body;
      const { data, balance } = await runWithCreditDeduction(req, 1, "AI Image Edit", () =>
        editImage(base64ImageData, mimeType, prompt)
      );
      const persisted = await persistGeneratedMediaBestEffort({
        uid: authReq.userUid!,
        sourceUrl: typeof data === "string" ? data : undefined,
        folder: "edited-images",
        label: `edited_${Date.now()}.png`,
        mediaType: "image",
      });
      res.json({ url: data, ...persisted, remainingTokens: balance });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/ai/segment-object", requireAuth, async (req, res) => {
    try {
      const { imageUrl, points } = req.body;
      const { data, balance } = await runWithCreditDeduction(req, 1, "Object Segmentation", () =>
        segmentObject(imageUrl, points)
      );
      res.json({ maskUrl: data, remainingTokens: balance });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/ai/edit-image-with-mask", requireAuth, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    try {
      const { imageUrl, maskUrl, action, prompt } = req.body;
      const { data, balance } = await runWithCreditDeduction(req, 1, "Masked Image Inpainting", () =>
        editImageWithMask(imageUrl, maskUrl, action, prompt)
      );
      const persisted = await persistGeneratedMediaBestEffort({
        uid: authReq.userUid!,
        sourceUrl: typeof data === "string" ? data : undefined,
        folder: "edited-images",
        label: `inpainted_${Date.now()}.png`,
        mediaType: "image",
      });
      res.json({ url: data, ...persisted, remainingTokens: balance });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/ai/image-style-transfer", requireAuth, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    try {
      const { sourceImageBase64, sourceMimeType, styleImageBase64, styleMimeType, prompt } = req.body;
      const { data, balance } = await runWithCreditDeduction(req, 1, "Image Style Transfer", () =>
        styleTransferImage(sourceImageBase64, sourceMimeType, styleImageBase64, styleMimeType, prompt)
      );
      const persisted = await persistGeneratedMediaBestEffort({
        uid: authReq.userUid!,
        sourceUrl: typeof data === "string" ? data : undefined,
        folder: "style-transfer",
        label: `style_${Date.now()}.png`,
        mediaType: "image",
      });
      res.json({ url: data, ...persisted, remainingTokens: balance });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/ai/video-generate", requireAuth, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    try {
      const { prompt, aspectRatio, image } = req.body;
      logger.info({
        category: LogCategory.AI,
        event: "Video Generation request initiated",
        userId: authReq.userUid,
        metadata: { prompt, aspectRatio, hasImage: !!image },
      });

      const { data, balance } = await runWithCreditDeduction(req, 5, "AI Video Generation", () =>
        generateVideo(prompt, aspectRatio, image)
      );
      const persisted = await persistGeneratedMediaBestEffort({
        uid: authReq.userUid!,
        sourceUrl: typeof data === "string" ? data : undefined,
        folder: "generated-videos",
        label: `ai_video_${Date.now()}.mp4`,
        mediaType: "video",
      });
      res.json({ url: data, ...persisted, remainingTokens: balance });
    } catch (error: any) {
      logger.error({
        category: LogCategory.AI,
        event: "Video Generation request failed",
        metadata: { userId: authReq.userUid, prompt: (req.body || {}).prompt },
        exception: error,
      });
      sendRouteError(res, error);
    }
  });

  app.post("/api/ai/video-style-transfer", requireAuth, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    try {
      const { sourceFrame, styleFrame, prompt } = req.body;
      const { data, balance } = await runWithCreditDeduction(req, 3, "Video Style Transfer", () =>
        styleTransferVideo(sourceFrame, styleFrame, prompt)
      );
      const persisted = await persistGeneratedMediaBestEffort({
        uid: authReq.userUid!,
        sourceUrl: typeof data === "string" ? data : undefined,
        folder: "generated-videos",
        label: `styled_video_${Date.now()}.mp4`,
        mediaType: "video",
      });
      res.json({ url: data, ...persisted, remainingTokens: balance });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/ai/enhance-prompt", requireAuth, async (req, res) => {
    try {
      const { simplePrompt, context } = req.body;
      const { data, balance } = await runWithCreditDeduction(req, 1, "Prompt Enhancement", () =>
        enhancePrompt(simplePrompt, context)
      );
      res.json({ result: data, remainingTokens: balance });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/ai/ideation", requireAuth, async (req, res) => {
    try {
      const { concept } = req.body;
      const { data, balance } = await runWithCreditDeduction(req, 1, "Creative Ideation", () =>
        generateIdeation(concept)
      );
      res.json({ ...data, remainingTokens: balance });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/ai/neural-analyze", requireAuth, async (req, res) => {
    try {
      syncRuntimeApiSources();
      const { fileName, mediaType, width, height, sizeBytes, imageDataUrl } = req.body || {};
      const { data, balance } = await runWithCreditDeduction(req, 1, "Neural Media Analysis", async () => {
        const systemPrompt =
          'You are a Neural Media Analysis Engine. Return ONLY strict JSON with keys: sceneSummary (string), layers (array of { id, name, type ("background"|"subject"|"overlay"|"audio"), confidence (0-1), suggestedAction }), suggestedStyleTransfer (string), suggestedFilters (array of string), aspectRatio (string).';
        const promptText = `Analyze uploaded media: fileName=${fileName || "media"}, mediaType=${mediaType || "image"}, dimensions=${width || 0}x${height || 0}, sizeBytes=${sizeBytes || 0}.`;

        const geminiKey = apiProviderRegistry.getCredential("gemini", "apiKey");
        if (geminiKey) {
          const gStart = Date.now();
          try {
            const ai = new GoogleGenAI({ apiKey: geminiKey });
            const parts: any[] = [{ text: promptText }];
            if (typeof imageDataUrl === "string" && imageDataUrl.startsWith("data:image/")) {
              const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/.exec(imageDataUrl.trim());
              if (match) {
                parts.push({ inlineData: { mimeType: match[1], data: match[2] } });
              }
            }
            const gRes = await ai.models.generateContent({
              model: "gemini-3.5-flash-lite",
              contents: [{ role: "user", parts }],
              config: {
                systemInstruction: systemPrompt,
                temperature: 0.2,
                responseMimeType: "application/json",
              },
            });
            const cleaned = String(gRes?.text || "")
              .replace(/^```json\s*/i, "")
              .replace(/```$/i, "")
              .trim();
            if (cleaned) {
              apiProviderRegistry.recordSuccess("gemini", Date.now() - gStart);
              return JSON.parse(cleaned);
            }
          } catch (geminiErr: any) {
            apiProviderRegistry.recordFailure("gemini", geminiErr, Date.now() - gStart);
            console.warn("[NeuralAnalyze] Gemini call failed, trying OpenRouter fallback:", geminiErr?.message || geminiErr);
          }
        }

        const orKey = apiProviderRegistry.requireProvider("openrouter", "apiKey");
        const userContent: any[] = [{ type: "text", text: promptText }];
        if (typeof imageDataUrl === "string" && imageDataUrl.startsWith("data:image/")) {
          userContent.push({ type: "image_url", image_url: { url: imageDataUrl } });
        }

        const orStart = Date.now();
        const resp = await fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${orKey}`,
            "HTTP-Referer": process.env.APP_URL || "https://algoedit.ai",
            "X-Title": "AlgoEdit Neural Analyzer",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "google/gemini-2.5-flash",
            temperature: 0.2,
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userContent },
            ],
          }),
        });
        if (!resp.ok) {
          const errText = await resp.text();
          apiProviderRegistry.recordFailure("openrouter", `OpenRouter HTTP ${resp.status}`, Date.now() - orStart);
          throw new Error(`OpenRouter analysis failed (${resp.status}): ${errText}`);
        }
        apiProviderRegistry.recordSuccess("openrouter", Date.now() - orStart);
        const jsonResp = await resp.json() as any;
        const rawText = String(jsonResp?.choices?.[0]?.message?.content || "")
          .replace(/^```json\s*/i, "")
          .replace(/```$/i, "")
          .trim();
        return JSON.parse(rawText);
      });
      res.json({ success: true, analysis: data, remainingTokens: balance });
    } catch (error: any) {
      sendRouteError(res, error, "Neural media analysis failed");
    }
  });

  app.post("/api/ai/tts", requireAuth, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    try {
      syncRuntimeApiSources();
      const { text, voice } = req.body || {};
      if (!text || !String(text).trim()) {
        return res.status(400).json({ error: "Text is required for speech synthesis." });
      }
      const cleanText = String(text).trim();
      const cleanVoice = typeof voice === "string" && voice.trim() ? voice.trim() : "af_heart";

      const { data, balance } = await runWithCreditDeduction(req, 1, "Neural Text-to-Speech", async () => {
        const falKey = apiProviderRegistry.getCredential("fal", "apiKey");
        if (falKey) {
          fal.config({ credentials: falKey });
          const start = Date.now();
          try {
            const result = await fal.subscribe("fal-ai/kokoro/american-english", {
              input: {
                prompt: cleanText,
                voice: cleanVoice,
              },
              logs: false,
            }) as any;
            const audioUrl = result?.audio?.url || result?.url;
            if (!audioUrl) {
              throw new Error("TTS provider returned no audio output URL.");
            }
            apiProviderRegistry.recordSuccess("fal", Date.now() - start);
            return { url: audioUrl, audio: { url: audioUrl }, provider: "fal" };
          } catch (err) {
            apiProviderRegistry.recordFailure("fal", err, Date.now() - start);
          }
        }

        // Replicate Kokoro TTS fallback when Fal.ai is unavailable or fails
        const rep = await runReplicatePrediction({
          model: "jaaari/kokoro-82m",
          input: { text: cleanText, voice: cleanVoice },
          waitSeconds: 60,
          pollTimeoutMs: 90_000,
        });
        if (!rep.outputUrl) {
          throw new Error("Replicate TTS returned no audio output URL.");
        }
        return { url: rep.outputUrl, audio: { url: rep.outputUrl }, provider: "replicate" };
      });
      const persisted = await persistGeneratedMediaBestEffort({
        uid: authReq.userUid!,
        sourceUrl: data.url,
        folder: "generated-audio",
        label: `tts_${Date.now()}.mp3`,
        mediaType: "audio",
      });
      res.json({ success: true, ...data, ...persisted, remainingTokens: balance });
    } catch (error: any) {
      sendRouteError(res, error, "TTS synthesis failed");
    }
  });

  // --- REPLICATE SERVER-SIDE PROXY ROUTES (NO SECRETS EXPOSED) ---
  app.get("/api/ai/replicate/status", (_req, res) => {
    syncRuntimeApiSources();
    res.json(getSafeReplicateStatus());
  });

  app.post("/api/ai/replicate/run", requireAuth, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const { modelId, model, input } = req.body || {};
    const targetModel = typeof modelId === "string" && modelId.trim() ? modelId.trim() : typeof model === "string" ? model.trim() : "";
    if (!targetModel) {
      return res.status(400).json({ error: "MISSING_MODEL_ID", message: "modelId is required." });
    }
    try {
      syncRuntimeApiSources();
      const resolved = resolveReplicateModel(targetModel);
      const capability = resolved.spec?.capability || (/video|minimax|kling|wan|luma|veo|runway/i.test(resolved.modelId) ? "video" : /kokoro|musicgen|audio|speech|whisper/i.test(resolved.modelId) ? "audio" : "image");
      const creditCost = resolved.spec?.creditCost ?? (capability === "video" ? 5 : capability === "audio" ? 1 : 1);

      const { data, balance } = await runWithCreditDeduction(req, creditCost, `Replicate (${resolved.modelId})`, () =>
        runReplicatePrediction({
          model: resolved.modelId,
          input: input && typeof input === "object" ? input : {},
          waitSeconds: 60,
          pollTimeoutMs: capability === "video" ? 180_000 : 120_000,
        })
      );

      const mediaType: "image" | "video" | "audio" = capability === "video" ? "video" : capability === "audio" ? "audio" : "image";
      const folder = mediaType === "video" ? "generated-videos" : mediaType === "audio" ? "generated-audio" : "generated-images";
      const ext = mediaType === "video" ? "mp4" : mediaType === "audio" ? "wav" : "png";
      const persisted = await persistGeneratedMediaBestEffort({
        uid: authReq.userUid!,
        sourceUrl: data.outputUrl || undefined,
        folder,
        label: `replicate_${Date.now()}.${ext}`,
        mediaType,
      });

      res.json({
        success: true,
        id: data.id,
        model: data.model,
        status: data.status,
        url: data.outputUrl,
        urls: data.outputUrls,
        output: data.output,
        latencyMs: data.latencyMs,
        ...persisted,
        remainingTokens: balance,
      });
    } catch (error: any) {
      sendRouteError(res, error, `Replicate model ${targetModel} failed`);
    }
  });

  // --- FAL.AI PROXY ROUTE (NO MOCK FALLBACKS) ---
  app.post("/api/ai/fal-proxy", requireAuth, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const { modelId, input } = req.body || {};
    if (!modelId || typeof modelId !== "string") {
      return res.status(400).json({ error: "MISSING_MODEL_ID", message: "modelId is required." });
    }
    try {
      syncRuntimeApiSources();
      const falKey = apiProviderRegistry.requireProvider("fal", "apiKey");
      fal.config({ credentials: falKey });
      const isVideo = /video|sora|luma|svd|kling|wan|minimax|veo|runway/i.test(modelId);
      const creditCost = isVideo ? 3 : 1;

      const { data, balance } = await runWithCreditDeduction(req, creditCost, `Fal Proxy (${modelId})`, async () => {
        const start = Date.now();
        try {
          const out = await fal.subscribe(modelId, {
            input,
            pollInterval: 3000,
            logs: false,
          });
          apiProviderRegistry.recordSuccess("fal", Date.now() - start);
          return out;
        } catch (err) {
          apiProviderRegistry.recordFailure("fal", err, Date.now() - start);
          throw err;
        }
      });

      const d: any = data as any;
      const outputUrl =
        d?.video?.url ||
        d?.images?.[0]?.url ||
        d?.image?.url ||
        d?.audio?.url ||
        d?.url;
      const persisted = await persistGeneratedMediaBestEffort({
        uid: authReq.userUid!,
        sourceUrl: typeof outputUrl === "string" ? outputUrl : undefined,
        folder: isVideo ? "generated-videos" : "generated-images",
        label: `fal_${Date.now()}.${isVideo ? "mp4" : "png"}`,
        mediaType: isVideo ? "video" : "image",
      });

      res.json({ ...(data as Record<string, unknown>), ...persisted, remainingTokens: balance });
    } catch (error: any) {
      sendRouteError(res, error, `Fal.ai model ${modelId} failed`);
    }
  });

  // --- STORAGE ROUTES (R2 + REDIS AUTHORITATIVE) ---
  app.get("/api/storage/info", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = (req.query.userId as string) || authReq.userUid!;
      enforceOwnership(authReq, userId);
      const info = await storageQuotaService.getOrCreateQuota(userId);
      res.json(info);
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.get("/api/storage/upload-url", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const { userId, key, fileSize, contentType } = req.query as {
        userId: string;
        key: string;
        fileSize?: string;
        contentType: string;
      };
      const targetUserId = userId || authReq.userUid!;
      if (!key) return res.status(400).json({ error: "Missing key parameter" });

      enforceOwnership(authReq, targetUserId);
      const parsedSize = fileSize ? parseInt(fileSize, 10) : 0;
      const quota = await storageQuotaService.getOrCreateQuota(targetUserId);
      validateUploadParameters(targetUserId, key, parsedSize, contentType, quota.plan);

      const validation = await storageQuotaService.validateQuotaBeforeUpload(targetUserId, parsedSize);
      if (!validation.allowed) {
        return res.status(400).json({
          error: "OUT_OF_STORAGE",
          message: validation.message,
          quota: validation.quota,
        });
      }

      const url = await storageService.getUploadUrl(key, contentType);
      res.json({ url });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.get("/api/storage/download-url", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const { key } = req.query as { key: string };
      if (!key) return res.status(400).json({ error: "Missing key parameter" });
      if (!key.startsWith(`users/${authReq.userUid}/`) && authReq.userEmail !== "parzevelh@gmail.com") {
        return res.status(403).json({ error: "FORBIDDEN_ACCESS", message: "Access denied for storage key." });
      }
      const url = await storageService.getDownloadUrl(key);
      res.json({ url });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/storage/upload-proxy", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const { userId, key, contentType, fileName, base64Data, type } = req.body || {};
      const targetUserId = userId || authReq.userUid!;
      enforceOwnership(authReq, targetUserId);

      if (!key || !base64Data) {
        return res.status(400).json({ error: "Missing key or base64Data" });
      }

      const cleanBase64 = String(base64Data).includes(",") ? String(base64Data).split(",")[1] : String(base64Data);
      const buffer = Buffer.from(cleanBase64, "base64");
      const resolvedMime = String(contentType || "application/octet-stream");
      const quota = await storageQuotaService.getOrCreateQuota(targetUserId);

      validateUploadParameters(targetUserId, key, buffer.length, resolvedMime, quota.plan);
      const validation = await storageQuotaService.validateQuotaBeforeUpload(targetUserId, buffer.length);
      if (!validation.allowed) {
        return res.status(400).json({ error: "OUT_OF_STORAGE", message: validation.message, quota: validation.quota });
      }

      const uploaded = await storageService.uploadBuffer(key, buffer, resolvedMime);
      const fileType = type || (resolvedMime.startsWith("image/") ? "image" : resolvedMime.startsWith("video/") ? "video" : "document");
      const fileRecord = await storageQuotaService.registerUploadedFile(targetUserId, {
        id: "",
        userId: targetUserId,
        name: fileName || key.split("/").pop() || "Untitled File",
        key,
        size: buffer.length,
        type: fileType,
        contentType: resolvedMime,
      });

      res.json({ success: true, fileRecord, downloadUrl: uploaded.url });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/storage/file-uploaded", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const { userId, key, fileSize, contentType, fileName, type } = req.body;
      const targetUserId = userId || authReq.userUid!;
      if (!key || fileSize === undefined) {
        return res.status(400).json({ error: "Missing required parameters: key or fileSize" });
      }
      enforceOwnership(authReq, targetUserId);

      const parsedSize = parseInt(fileSize, 10);
      const quota = await storageQuotaService.getOrCreateQuota(targetUserId);
      validateUploadParameters(targetUserId, key, parsedSize, contentType || "application/octet-stream", quota.plan);

      const fileType = type || ((contentType && contentType.startsWith("image/")) ? "image" : (contentType && contentType.startsWith("video/")) ? "video" : "document");
      const fileRecord = await storageQuotaService.registerUploadedFile(targetUserId, {
        id: "",
        userId: targetUserId,
        name: fileName || key.split("/").pop() || "Untitled File",
        key,
        size: parsedSize,
        type: fileType,
        contentType: contentType || "application/octet-stream",
      });

      res.json({ success: true, fileRecord });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.get("/api/storage/files", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = (req.query.userId as string) || authReq.userUid!;
      enforceOwnership(authReq, userId);
      const files = await storageQuotaService.listUserFiles(userId);
      res.json({ files });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.get("/api/storage/history", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = (req.query.userId as string) || authReq.userUid!;
      enforceOwnership(authReq, userId);
      const history = await storageQuotaService.listFileHistory(userId);
      res.json({ success: true, history });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.patch("/api/storage/rename-file", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = req.body?.userId || authReq.userUid!;
      const { fileId, newName } = req.body || {};
      enforceOwnership(authReq, userId);
      if (!fileId || !newName) return res.status(400).json({ error: "Missing fileId or newName" });
      const file = await storageQuotaService.renameFileRecord(userId, fileId, String(newName));
      res.json({ success: true, file });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/storage/delete-file", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = req.body?.userId || authReq.userUid!;
      const { fileId, permanent } = req.body || {};
      if (!fileId) return res.status(400).json({ error: "Missing required parameter: fileId" });
      enforceOwnership(authReq, userId);
      if (permanent === false) {
        const file = await storageQuotaService.softDeleteFileRecord(userId, fileId);
        return res.json({ success: true, softDeleted: true, file });
      }
      await storageQuotaService.deleteFileRecord(userId, fileId);
      res.json({ success: true, softDeleted: false });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/storage/restore-file", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = req.body?.userId || authReq.userUid!;
      const { fileId } = req.body || {};
      if (!fileId) return res.status(400).json({ error: "Missing required parameter: fileId" });
      enforceOwnership(authReq, userId);
      const file = await storageQuotaService.restoreFileRecord(userId, fileId);
      res.json({ success: true, file });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/storage/permanent-delete", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = req.body?.userId || authReq.userUid!;
      const { fileId } = req.body || {};
      if (!fileId) return res.status(400).json({ error: "Missing required parameter: fileId" });
      enforceOwnership(authReq, userId);
      await storageQuotaService.deleteFileRecord(userId, fileId);
      res.json({ success: true });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  const verifyTeamMembershipForStorage = async (authReq: AuthenticatedRequest, teamId: string, r2Key: string) => {
    if (!teamId || !r2Key || r2Key.includes("..") || !r2Key.startsWith(`teams/${teamId}/assets/`)) {
      const err: any = new Error("Invalid teamId or storage key");
      err.status = 400;
      throw err;
    }
    const emailLower = (authReq.userEmail || "").toLowerCase();
    const uid = authReq.userUid || "";
    const teamSnap = await adminDb.collection("teams").doc(teamId).get();
    if (!teamSnap.exists) {
      const err: any = new Error("Team not found");
      err.status = 404;
      throw err;
    }
    const team = teamSnap.data() || {};
    const memberEmails: string[] = Array.isArray(team.memberEmails) ? team.memberEmails : [];
    const members: any[] = Array.isArray(team.members) ? team.members : [];
    const isOwner =
      (team.ownerId && (String(team.ownerId).toLowerCase() === emailLower || String(team.ownerId) === uid)) ||
      (team.ownerUid && String(team.ownerUid) === uid);
    const isMember =
      isOwner ||
      memberEmails.some((e) => String(e).toLowerCase() === emailLower) ||
      members.some((m) => String(m?.userId || "").toLowerCase() === emailLower || String(m?.uid || "") === uid);
    if (!isMember) {
      const err: any = new Error("Access denied: You are not a member of this team");
      err.status = 403;
      throw err;
    }
    return team;
  };

  app.post("/api/teams/storage/presign", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const { teamId, r2Key, contentType } = req.body || {};
      await verifyTeamMembershipForStorage(authReq, String(teamId || ""), String(r2Key || ""));
      const uploadUrl = await storageService.getUploadUrl(String(r2Key), String(contentType || "application/octet-stream"));
      const downloadUrl = await storageService.getDownloadUrl(String(r2Key));
      res.json({ success: true, uploadUrl, downloadUrl });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/teams/storage/download-url", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const { teamId, r2Key } = req.body || {};
      await verifyTeamMembershipForStorage(authReq, String(teamId || ""), String(r2Key || ""));
      const downloadUrl = await storageService.getDownloadUrl(String(r2Key));
      res.json({ success: true, downloadUrl });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/teams/storage/delete", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const { teamId, r2Key } = req.body || {};
      await verifyTeamMembershipForStorage(authReq, String(teamId || ""), String(r2Key || ""));
      await storageService.deleteFile(String(r2Key));
      res.json({ success: true });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/storage/purchase-addon", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = req.body?.userId || authReq.userUid!;
      const { packageId, paymentId } = req.body || {};
      if (!packageId) return res.status(400).json({ error: "Missing required parameter: packageId" });
      enforceOwnership(authReq, userId);

      if (!paymentId || !(await redisGet(`razorpay:verified:${paymentId}`))) {
        return res.status(402).json({
          success: false,
          error: "PAYMENT_VERIFICATION_REQUIRED",
          message: "A verified Razorpay paymentId is required before activating storage expansion.",
        });
      }

      const result = await storageQuotaService.purchaseAddonPack(userId, packageId, String(paymentId));
      res.json({ success: true, addon: result.addon, quota: result.quota });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/storage/upgrade-plan", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = req.body?.userId || authReq.userUid!;
      const { plan, paymentId } = req.body || {};
      if (!plan) return res.status(400).json({ error: "Missing required parameter: plan" });
      enforceOwnership(authReq, userId);

      if (plan !== "Free") {
        if (!paymentId || !(await redisGet(`razorpay:verified:${paymentId}`))) {
          return res.status(402).json({
            success: false,
            error: "PAYMENT_VERIFICATION_REQUIRED",
            message: "A verified Razorpay paymentId is required before upgrading storage tier.",
          });
        }
      }

      const updatedQuota = await storageQuotaService.updatePlanTier(userId, plan as any);
      res.json({ success: true, quota: updatedQuota });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  // --- BILLING ROUTES ---
  app.get("/api/billing/config", (_req, res) => {
    // Expose only the publishable key; secret & restricted keys are kept strictly on the backend
    const stripeCfg = apiProviderRegistry.getProviderFields("stripe");
    res.json({
      publishableKey: stripeCfg.publishableKey || config.stripe.publishableKey,
      isConfigured: apiProviderRegistry.isProviderAvailable("stripe"),
    });
  });

  app.post("/api/billing/checkout", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = authReq.userUid!;
      const email = authReq.userEmail || req.body?.email || "";
      const { priceId, amount, currency, planName, tokens, isSubscription, successUrl, cancelUrl } = req.body || {};
      const session = await billingService.createCheckoutSession(
        userId,
        email,
        priceId,
        successUrl,
        cancelUrl,
        { amount, currency, planName, tokens, isSubscription }
      );
      res.json({ url: session.url, id: (session as any).id || null });
    } catch (error: any) {
      console.error("[Stripe Billing Checkout Error]", error?.message || error);
      sendRouteError(res, error, error.message);
    }
  });

  // --- SECURE PAYPAL ROUTES ---
  app.get("/api/paypal/config", (_req, res) => {
    const ppCfg = apiProviderRegistry.getProviderFields("paypal");
    res.json({
      clientId: ppCfg.clientId || config.paypal.clientId,
      environment: config.paypal.environment,
      isConfigured: apiProviderRegistry.isProviderAvailable("paypal"),
    });
  });

  // --- SECURE RAZORPAY CHECKOUT ROUTES (REDIS-BACKED + REPLAY PROTECTED) ---
  interface RazorpayOrderRecord {
    orderId: string;
    userId: string;
    userEmail?: string;
    userName?: string;
    itemId: string;
    itemType: string;
    credits: number;
    tierLabel: string;
    amountPaise: number;
    amountINR: number;
    status: "created" | "paid";
    createdAt: number;
  }

  const STORAGE_INR_PRICING: Record<string, { amountINR: number; gb: number; addonPackId: string }> = {
    extra_storage_50: { amountINR: 425, gb: 50, addonPackId: "free-plus-50gb" },
    extra_storage_100: { amountINR: 765, gb: 100, addonPackId: "pro-plus-100gb" },
    extra_storage_500: { amountINR: 1615, gb: 500, addonPackId: "creator-plus-500gb" },
    extra_storage_1000: { amountINR: 2465, gb: 1024, addonPackId: "creator-plus-1tb" },
  };

  app.get("/api/razorpay/config", (_req, res) => {
    syncRuntimeApiSources();
    const rzpCfg = apiProviderRegistry.getProviderFields("razorpay");
    const isConfigured = apiProviderRegistry.isProviderAvailable("razorpay");
    res.json({
      keyId: isConfigured ? rzpCfg.keyId : "",
      isConfigured,
      currency: "INR",
      brandName: "Algoedit",
    });
  });

  app.post("/api/razorpay/create-order", requireAuth, async (req, res) => {
    try {
      syncRuntimeApiSources();
      const rzpCfg = apiProviderRegistry.requireProviderConfig("razorpay");
      const keyId = rzpCfg.keyId;
      const keySecret = rzpCfg.keySecret;

      const rawBody = req.body || {};
      const itemId = typeof rawBody.itemId === "string" ? rawBody.itemId.trim() : "pro";
      const itemType = typeof rawBody.itemType === "string" ? rawBody.itemType.trim() : "subscription";
      const requestedCredits = Number(rawBody.credits || 0);
      const couponCode = typeof rawBody.couponCode === "string" ? rawBody.couponCode.trim().toUpperCase() : "";
      const authReq = req as AuthenticatedRequest;
      const resolvedUserId = authReq.userUid!;
      const resolvedUserEmail =
        authReq.userEmail ||
        (typeof rawBody.userEmail === "string" && isValidEmailAddress(rawBody.userEmail) ? rawBody.userEmail.trim() : undefined);
      const resolvedUserName = typeof rawBody.userName === "string" ? rawBody.userName.trim() : undefined;

      let baseAmountINR = 0;
      let resolvedCredits = 0;
      let tierLabel = "Pro";

      if (itemType === "storage" && STORAGE_INR_PRICING[itemId]) {
        baseAmountINR = STORAGE_INR_PRICING[itemId].amountINR;
        resolvedCredits = 0;
        tierLabel = `Storage +${STORAGE_INR_PRICING[itemId].gb}GB`;
      } else {
        const tierId = resolveTierByCreditsOrId(itemId, Number.isFinite(requestedCredits) && requestedCredits > 0 ? requestedCredits : undefined);
        const spec = CREDIT_TIER_SPECS[tierId];
        const quote = calculateCreditPrice(tierId, requestedCredits > 0 ? requestedCredits : spec.minCredits);
        baseAmountINR = quote.inrRounded;
        resolvedCredits = quote.credits;
        tierLabel = spec.tierLabel;
      }

      let discountMultiplier = 1.0;
      if (couponCode === "ALGOSTUDIO" || couponCode === "WELCOME20") {
        discountMultiplier = 0.8;
      } else if (couponCode === "SAVE30") {
        discountMultiplier = 0.7;
      }

      const finalInr = Number((baseAmountINR * discountMultiplier).toFixed(2));
      const amountPaise = Math.max(100, Math.round(finalInr * 100));
      const receipt = `algoedit_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`.slice(0, 40);

      const authToken = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
      const rzpResponse = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          "Authorization": `Basic ${authToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: "INR",
          receipt,
          notes: {
            brand: "Algoedit",
            userId: String(resolvedUserId).slice(0, 64),
            itemId,
            credits: String(resolvedCredits),
            tierLabel,
          },
        }),
      });

      const rzpOrder = await rzpResponse.json();
      if (!rzpResponse.ok || !rzpOrder?.id) {
        const msg = rzpOrder?.error?.description || rzpOrder?.error?.reason || "Razorpay order creation failed.";
        return res.status(rzpResponse.status >= 400 ? rzpResponse.status : 502).json({
          success: false,
          error: "RAZORPAY_ORDER_FAILED",
          message: msg,
        });
      }

      const orderRecord: RazorpayOrderRecord = {
        orderId: rzpOrder.id,
        userId: String(resolvedUserId),
        userEmail: resolvedUserEmail,
        userName: resolvedUserName,
        itemId,
        itemType,
        credits: resolvedCredits,
        tierLabel,
        amountPaise: rzpOrder.amount,
        amountINR: Number((rzpOrder.amount / 100).toFixed(2)),
        status: "created",
        createdAt: Date.now(),
      };
      await redisSet(`razorpay:order:${rzpOrder.id}`, orderRecord, 60 * 60 * 24);

      return res.json({
        success: true,
        orderId: rzpOrder.id,
        amount: rzpOrder.amount,
        amountINR: orderRecord.amountINR,
        currency: "INR",
        keyId,
        receipt: rzpOrder.receipt,
        credits: resolvedCredits,
        tierLabel,
      });
    } catch (error: any) {
      return res.status(500).json({
        success: false,
        error: "RAZORPAY_INTERNAL_ERROR",
        message: error?.message || "Unable to create Razorpay order.",
      });
    }
  });

  app.post("/api/razorpay/verify-payment", requireAuth, async (req, res) => {
    try {
      syncRuntimeApiSources();
      const keySecret = apiProviderRegistry.requireProvider("razorpay", "keySecret");

      const {
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature,
        itemId,
        credits,
      } = req.body || {};

      if (
        typeof razorpay_order_id !== "string" ||
        typeof razorpay_payment_id !== "string" ||
        typeof razorpay_signature !== "string" ||
        !razorpay_order_id.trim() ||
        !razorpay_payment_id.trim() ||
        !razorpay_signature.trim()
      ) {
        return res.status(400).json({
          success: false,
          error: "MISSING_RAZORPAY_SIGNATURE_FIELDS",
          message: "Missing razorpay_order_id, razorpay_payment_id, or razorpay_signature.",
        });
      }

      const orderId = razorpay_order_id.trim();
      const paymentId = razorpay_payment_id.trim();
      const signature = razorpay_signature.trim();

      const expectedSignature = crypto
        .createHmac("sha256", keySecret)
        .update(`${orderId}|${paymentId}`)
        .digest("hex");

      const sigBuf = Buffer.from(signature, "utf8");
      const expectedBuf = Buffer.from(expectedSignature, "utf8");
      const isValid =
        sigBuf.length === expectedBuf.length && crypto.timingSafeEqual(sigBuf, expectedBuf);

      if (!isValid) {
        logger.warn({
          category: LogCategory.PAYMENT,
          event: "Razorpay payment signature verification failed",
          metadata: { orderId, paymentId },
        });
        return res.status(400).json({
          success: false,
          verified: false,
          error: "INVALID_PAYMENT_SIGNATURE",
          message: "Razorpay payment signature verification failed.",
        });
      }

      const authReq = req as AuthenticatedRequest;
      let pendingOrder = await redisGet<RazorpayOrderRecord>(`razorpay:order:${orderId}`);
      if (!pendingOrder) {
        // Fallback: fetch authoritative order directly from Razorpay API instead of trusting client-supplied credits
        const rzpCfg = apiProviderRegistry.getProviderFields("razorpay");
        if (rzpCfg.keyId && keySecret) {
          const authToken = Buffer.from(`${rzpCfg.keyId}:${keySecret}`).toString("base64");
          const orderLookup = await fetch(`https://api.razorpay.com/v1/orders/${encodeURIComponent(orderId)}`, {
            headers: { Authorization: `Basic ${authToken}` },
          }).catch(() => null);
          if (orderLookup && orderLookup.ok) {
            const remoteOrder: any = await orderLookup.json().catch(() => null);
            if (remoteOrder?.id && remoteOrder?.notes?.userId) {
              pendingOrder = {
                orderId: remoteOrder.id,
                userId: String(remoteOrder.notes.userId),
                itemId: String(remoteOrder.notes.itemId || itemId || "pro"),
                itemType: "subscription",
                credits: Math.max(0, Number(remoteOrder.notes.credits || 0)),
                tierLabel: String(remoteOrder.notes.tierLabel || "Pro"),
                amountPaise: Number(remoteOrder.amount || 0),
                amountINR: Number((Number(remoteOrder.amount || 0) / 100).toFixed(2)),
                status: "created",
                createdAt: Date.now(),
              };
            }
          }
        }
      }
      if (!pendingOrder) {
        return res.status(404).json({
          success: false,
          error: "ORDER_NOT_FOUND",
          message: "Payment order record could not be verified server-side.",
        });
      }
      if (pendingOrder.userId !== authReq.userUid) {
        return res.status(403).json({
          success: false,
          error: "FORBIDDEN_ORDER_OWNERSHIP",
          message: "Payment order belongs to another user.",
        });
      }

      const replayAcquired = await redisSetNx(
        `razorpay:verified:${paymentId}`,
        { orderId, userId: authReq.userUid, verifiedAt: new Date().toISOString() },
        60 * 60 * 24 * 365
      );
      if (!replayAcquired) {
        return res.status(409).json({
          success: false,
          error: "DUPLICATE_PAYMENT_REPLAY",
          message: `Payment ${paymentId} has already been verified and credited.`,
        });
      }

      const resolvedCredits = Math.max(0, Number(pendingOrder.credits || 0));
      const resolvedItemId = pendingOrder.itemId || String(itemId || "pro");
      const resolvedTierLabel =
        pendingOrder.tierLabel ||
        CREDIT_TIER_SPECS[resolveTierByCreditsOrId(resolvedItemId, resolvedCredits || undefined)].tierLabel;
      const resolvedAmountINR = pendingOrder.amountINR ?? 0;

      if (pendingOrder) {
        pendingOrder.status = "paid";
        await redisSet(`razorpay:order:${orderId}`, pendingOrder, 60 * 60 * 24 * 30);
      }

      const resolvedUserId = authReq.userUid!;
      let newBalance = await creditLedgerService.getBalance(resolvedUserId);

      if (pendingOrder?.itemType === "storage" && STORAGE_INR_PRICING[resolvedItemId]) {
        await storageQuotaService.purchaseAddonPack(
          resolvedUserId,
          STORAGE_INR_PRICING[resolvedItemId].addonPackId,
          paymentId
        );
      } else if (resolvedCredits > 0) {
        const planTitle = resolvedTierLabel.includes("Free")
          ? "Free"
          : resolvedTierLabel.includes("Pro")
            ? "Pro"
            : resolvedTierLabel.includes("Creator")
              ? "Creator"
              : resolvedTierLabel.includes("Business")
                ? "Business"
                : undefined;

        newBalance = await creditLedgerService.creditAccount({
          uid: resolvedUserId,
          amount: resolvedCredits,
          type: pendingOrder?.itemType === "subscription" ? "SUBSCRIPTION" : "PURCHASE",
          reason: `Razorpay payment ${paymentId} (${resolvedTierLabel})`,
          referenceId: paymentId,
          planName: planTitle,
        });

        if (planTitle && planTitle !== "Free") {
          await storageQuotaService.updatePlanTier(resolvedUserId, planTitle as any);
        }
      }

      const paymentEntry = {
        id: paymentId,
        userId: resolvedUserId,
        orderId,
        amount: resolvedAmountINR,
        currency: "INR",
        status: "SUCCESS",
        paymentMethod: "RAZORPAY",
        itemId: resolvedItemId,
        tierLabel: resolvedTierLabel,
        creditsAdded: resolvedCredits,
        createdAt: new Date().toISOString(),
      };
      await redisLpush(`razorpay:payments:${resolvedUserId}`, paymentEntry);
      await redisLtrim(`razorpay:payments:${resolvedUserId}`, 0, 199);
      await redisLpush("razorpay:all_payments", paymentEntry);
      await redisLtrim("razorpay:all_payments", 0, 499);

      const recipientEmail =
        authReq.userEmail ||
        pendingOrder?.userEmail ||
        (typeof req.body?.userEmail === "string" && isValidEmailAddress(req.body.userEmail)
          ? req.body.userEmail.trim()
          : "");
      const recipientName =
        pendingOrder?.userName ||
        (typeof req.body?.userName === "string" ? req.body.userName.trim() : "");

      if (recipientEmail && isValidEmailAddress(recipientEmail)) {
        emailService
          .sendRazorpayConfirmationEmail(recipientEmail, {
            userName: recipientName || "Customer",
            paymentId,
            orderId,
            amountINR: resolvedAmountINR,
            creditsAdded: resolvedCredits,
            tierLabel: resolvedTierLabel,
            itemType: pendingOrder?.itemType,
            idempotencyKey: `rzp_pay_${paymentId}`,
          })
          .catch(() => {});
      }

      return res.json({
        success: true,
        verified: true,
        paymentId,
        orderId,
        currency: "INR",
        amountINR: resolvedAmountINR,
        creditsAdded: resolvedCredits,
        newBalance,
        tierLabel: resolvedTierLabel,
        message: "Payment verified and credited via Razorpay for Algoedit.",
      });
    } catch (error: any) {
      return res.status(500).json({
        success: false,
        error: "RAZORPAY_VERIFY_ERROR",
        message: error?.message || "Payment verification failed.",
      });
    }
  });

  app.post("/api/paypal/create-order", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = authReq.userUid!;
      const { packId, currency, tokens } = req.body || {};
      if (!packId || !currency) {
        return res.status(400).json({ error: "Missing required parameters: packId, currency" });
      }
      if (
        packId !== 'pro' &&
        packId !== 'lite' &&
        packId !== 'scale' &&
        packId !== 'basic_pack' &&
        packId !== 'advanced_pack' &&
        packId !== 'premium_pack'
      ) {
        return res.status(400).json({ error: "Invalid packId." });
      }
      if (currency !== 'INR' && currency !== 'USD') {
        return res.status(400).json({ error: "Invalid currency. Must be 'INR' or 'USD'" });
      }

      const order = await paypalService.createOrder(
        userId,
        packId,
        currency,
        tokens ? Number(tokens) : undefined
      );
      res.json(order);
    } catch (error: any) {
      console.error("[PayPal API Error] Create Order failed:", error.message);
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/paypal/capture-order", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const { orderId } = req.body || {};
      if (!orderId) {
        return res.status(400).json({ error: "Missing orderId" });
      }

      const result = await paypalService.captureOrder(String(orderId), authReq.userUid!);
      res.json(result);
    } catch (error: any) {
      console.error("[PayPal API Error] Capture Order failed:", error.message);
      sendRouteError(res, error, error.message);
    }
  });

  app.post("/api/paypal/create-subscription", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = authReq.userUid!;
      const { planAlias, currency, tokens, billingPeriod } = req.body || {};
      if (!planAlias || !currency) {
        return res.status(400).json({ error: "Missing required parameters: planAlias, currency" });
      }
      if (
        planAlias !== 'pro' &&
        planAlias !== 'lite' &&
        planAlias !== 'free' &&
        planAlias !== 'creator' &&
        planAlias !== 'scale' &&
        planAlias !== 'business'
      ) {
        return res.status(400).json({ error: "Invalid planAlias." });
      }
      if (currency !== 'INR' && currency !== 'USD') {
        return res.status(400).json({ error: "Invalid currency. Must be 'INR' or 'USD'" });
      }

      const subscription = await paypalService.createSubscription(
        userId,
        planAlias,
        currency,
        tokens ? Number(tokens) : undefined,
        billingPeriod
      );
      res.json(subscription);
    } catch (error: any) {
      console.error("[PayPal API Error] Create Subscription failed:", error.message);
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/paypal/activate-subscription", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = authReq.userUid!;
      const { subscriptionId, planAlias, currency, tokens, billingPeriod } = req.body || {};
      if (!subscriptionId || !planAlias || !currency) {
        return res.status(400).json({ error: "Missing required parameters: subscriptionId, planAlias, currency" });
      }

      await paypalService.activateSubscription(
        userId,
        String(subscriptionId),
        planAlias,
        currency,
        tokens ? Number(tokens) : undefined,
        billingPeriod
      );
      res.json({ success: true, message: "Subscription verified and active" });
    } catch (error: any) {
      console.error("[PayPal API Error] Activate Subscription failed:", error.message);
      res.status(500).json({ error: error.message });
    }
  });

  // Secure PayPal Webhook handler verifying incoming event integrity
  app.post("/api/paypal/webhook", async (req, res) => {
    try {
      const webhookId = config.paypal.webhookId || process.env.PAYPAL_WEBHOOK_ID || 'sandbox-verified';
      const isVerified = await paypalService.verifyWebhookSignature(req.body, req.headers, webhookId);
      if (!isVerified) {
        console.warn("[PayPal Webhook] Failed signature verification. Webhook rejected.");
        return res.status(401).send("Invalid Signature");
      }

      const event = req.body;
      console.log(`[PayPal Webhook] Received verified event: ${event.event_type} (${event.id})`);
      
      await paypalService.processWebhookEvent(event);

      res.status(200).json({ received: true });
    } catch (error: any) {
      console.error("[PayPal Webhook Error]:", error.message);
      res.status(500).send(`Webhook Handler Error: ${error.message}`);
    }
  });

  // --- SECURE PAYMENT VAULT & AUTO-DEDUCT ALGORITHM ROUTES ---

  /**
   * Vault a credit/debit card with zero raw data leaks:
   * - Strips CVV permanently (never saved to database)
   * - Encrypts sensitive card number with AES-256-GCM
   * - Returns only masked representation (•••• •••• •••• 4242)
   */
  app.post("/api/payments/vault-card", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = req.body?.userId || authReq.userUid!;
      enforceOwnership(authReq, userId);
      const {
        cardNumber,
        cvv,
        last4,
        cardBrand,
        cardholderName,
        expMonth,
        expYear,
        gateway,
        providerToken,
        customerId,
        billingPostalCode,
        billingCountry,
        isDefault
      } = req.body || {};

      if (cardNumber || cvv) {
        return res.status(400).json({
          error: "PCI_RAW_CARD_DATA_REJECTED",
          message: "Raw card numbers and CVVs must never be transmitted to AlgoEdit servers. Use Stripe or Razorpay Checkout tokenization instead.",
        });
      }

      if (!last4 || !cardholderName || !expMonth || !expYear) {
        return res.status(400).json({
          error: "MISSING_TOKEN_METADATA",
          message: "Missing required tokenized metadata (cardholderName, last4, expMonth, expYear).",
        });
      }

      const method = await PaymentVaultService.vaultPaymentMethod(userId, {
        last4: String(last4),
        cardBrand,
        cardholderName: String(cardholderName),
        expMonth: Number(expMonth),
        expYear: Number(expYear),
        gateway,
        providerToken,
        customerId,
        billingPostalCode,
        billingCountry,
        isDefault: Boolean(isDefault)
      });

      res.status(201).json({ success: true, method });
    } catch (error: any) {
      sendRouteError(res, error, "Failed to save tokenized payment method.");
    }
  });

  app.get("/api/payments/vaulted-methods", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = (req.query.userId as string) || authReq.userUid!;
      enforceOwnership(authReq, userId);
      const methods = await PaymentVaultService.listVaultedMethods(userId);
      res.json({ methods });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.delete("/api/payments/vaulted-methods/:id", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = (req.query.userId as string) || (req.body?.userId as string) || authReq.userUid!;
      const methodId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      enforceOwnership(authReq, userId);
      if (!methodId) return res.status(400).json({ error: "Missing methodId" });
      await PaymentVaultService.deleteVaultedMethod(userId, methodId);
      res.json({ success: true });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.get("/api/payments/mandate", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = (req.query.userId as string) || authReq.userUid!;
      enforceOwnership(authReq, userId);
      const mandate = await PaymentVaultService.getPaymentMandate(userId);
      res.json({ mandate });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/payments/mandate", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = req.body?.userId || authReq.userUid!;
      enforceOwnership(authReq, userId);
      const {
        autoDeductEnabled,
        preferredPaymentMethodId,
        monthlyBudgetLimitUSD,
        deductTrigger
      } = req.body;

      if (typeof autoDeductEnabled !== 'boolean') {
        return res.status(400).json({ error: "Missing valid autoDeductEnabled boolean flag." });
      }

      const clientIp = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || 'unknown';
      const mandate = await PaymentVaultService.setPaymentMandate(userId, {
        autoDeductEnabled,
        preferredPaymentMethodId,
        monthlyBudgetLimitUSD: monthlyBudgetLimitUSD ? Number(monthlyBudgetLimitUSD) : undefined,
        deductTrigger,
        clientIp
      });

      res.json({ success: true, mandate });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/payments/execute-auto-deduct", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = req.body?.userId || authReq.userUid!;
      enforceOwnership(authReq, userId);
      const { amountUSD, purpose } = req.body;
      if (!amountUSD || isNaN(Number(amountUSD))) {
        return res.status(400).json({ error: "Missing valid amountUSD" });
      }

      const result = await PaymentVaultService.executeAutoDeduction(
        userId,
        Number(amountUSD),
        purpose || 'Studio Token & Compute Pack'
      );
      res.json(result);
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.get("/api/payments/transactions", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = (req.query.userId as string) || authReq.userUid!;
      enforceOwnership(authReq, userId);
      const transactions = await PaymentVaultService.listTransactions(userId);
      res.json({ transactions });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  // --- PROJECT CANVASES SPATIAL ARTBOARD & REVISION ROUTES ---
  app.get("/api/canvases/presets", (_req, res) => {
    res.json({ presets: CANVAS_DIMENSION_PRESETS });
  });

  app.get("/api/canvases", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = (req.query.userId as string) || authReq.userUid!;
      enforceOwnership(authReq, userId);
      const canvases = await CanvasProjectService.listCanvases(userId);
      res.json({ canvases });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/canvases", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = req.body?.userId || authReq.userUid!;
      enforceOwnership(authReq, userId);
      const { name, canvasType, aspectRatio, colorProfile, targetTool, width, height, dpi, artboardNotes } = req.body;
      if (!name) return res.status(400).json({ error: "Missing canvas name" });
      const canvas = await CanvasProjectService.createCanvas(userId, {
        name,
        canvasType,
        aspectRatio,
        colorProfile,
        targetTool,
        width: width ? Number(width) : undefined,
        height: height ? Number(height) : undefined,
        dpi: dpi ? Number(dpi) : undefined,
        artboardNotes,
      });
      res.status(201).json({ success: true, canvas });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.patch("/api/canvases/:id", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const canvasId = String(req.params.id);
      const existing = await CanvasProjectService.getCanvasById(canvasId);
      if (!existing) return res.status(404).json({ error: "Canvas not found" });
      if ((existing as any).ownerId) enforceOwnership(authReq, (existing as any).ownerId);
      const updated = await CanvasProjectService.updateCanvas(canvasId, req.body);
      res.json({ success: true, canvas: updated });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/canvases/:id/layers", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const canvasId = String(req.params.id);
      const existing = await CanvasProjectService.getCanvasById(canvasId);
      if (!existing) return res.status(404).json({ error: "Canvas not found" });
      if ((existing as any).ownerId) enforceOwnership(authReq, (existing as any).ownerId);
      const updated = await CanvasProjectService.mutateLayers(canvasId, req.body);
      res.json({ success: true, canvas: updated });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.get("/api/canvases/:id/revisions", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const canvasId = String(req.params.id);
      const existing = await CanvasProjectService.getCanvasById(canvasId);
      if (existing && (existing as any).ownerId) enforceOwnership(authReq, (existing as any).ownerId);
      const revisions = await CanvasProjectService.listRevisions(canvasId);
      res.json({ revisions });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/canvases/:id/revisions", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const canvasId = String(req.params.id);
      const existing = await CanvasProjectService.getCanvasById(canvasId);
      if (!existing) return res.status(404).json({ error: "Canvas not found" });
      if ((existing as any).ownerId) enforceOwnership(authReq, (existing as any).ownerId);
      const revision = await CanvasProjectService.commitRevision(canvasId, req.body?.summary || '');
      const canvas = await CanvasProjectService.getCanvasById(canvasId);
      res.status(201).json({ success: true, revision, canvas });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/canvases/:id/revisions/:revisionId/restore", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const canvasId = String(req.params.id);
      const revisionId = String(req.params.revisionId);
      const existing = await CanvasProjectService.getCanvasById(canvasId);
      if (!existing) return res.status(404).json({ error: "Canvas not found" });
      if ((existing as any).ownerId) enforceOwnership(authReq, (existing as any).ownerId);
      const canvas = await CanvasProjectService.restoreRevision(canvasId, revisionId);
      if (!canvas) return res.status(404).json({ error: "Canvas or revision not found" });
      res.json({ success: true, canvas });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/canvases/:id/fork", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = req.body?.userId || authReq.userUid!;
      enforceOwnership(authReq, userId);
      const canvas = await CanvasProjectService.forkCanvas(String(req.params.id), userId);
      if (!canvas) return res.status(404).json({ error: "Canvas not found" });
      res.status(201).json({ success: true, canvas });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.delete("/api/canvases/:id", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const canvasId = String(req.params.id);
      const existing = await CanvasProjectService.getCanvasById(canvasId);
      if (!existing) return res.status(404).json({ error: "Canvas not found" });
      if ((existing as any).ownerId) enforceOwnership(authReq, (existing as any).ownerId);
      await CanvasProjectService.deleteCanvas(canvasId);
      res.json({ success: true });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  // --- WORKFLOW PRESETS PIPELINE & EXECUTION ENGINE ROUTES ---
  app.get("/api/workflows/blueprints", (_req, res) => {
    res.json({ blueprints: WORKFLOW_STARTER_BLUEPRINTS });
  });

  app.get("/api/workflows", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = (req.query.userId as string) || authReq.userUid!;
      enforceOwnership(authReq, userId);
      const workflows = await WorkflowPresetService.listWorkflows(userId);
      res.json({ workflows });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/workflows", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = req.body?.userId || authReq.userUid!;
      enforceOwnership(authReq, userId);
      const { name, description, category, triggerMode, nodes } = req.body;
      if (!name || !Array.isArray(nodes) || nodes.length === 0) {
        return res.status(400).json({ error: "Workflow requires name and at least one processing step." });
      }
      const workflow = await WorkflowPresetService.createWorkflow(userId, {
        name,
        description,
        category,
        triggerMode,
        nodes,
      });
      res.status(201).json({ success: true, workflow });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.patch("/api/workflows/:id", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const workflowId = String(req.params.id);
      const existing = await WorkflowPresetService.getWorkflowById(workflowId);
      if (!existing) return res.status(404).json({ error: "Workflow preset not found" });
      if ((existing as any).ownerId) enforceOwnership(authReq, (existing as any).ownerId);
      const updated = await WorkflowPresetService.updateWorkflow(workflowId, req.body);
      res.json({ success: true, workflow: updated });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/workflows/:id/run", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const workflowId = String(req.params.id);
      const existing = await WorkflowPresetService.getWorkflowById(workflowId);
      if (!existing) return res.status(404).json({ error: "Workflow preset not found" });
      if ((existing as any).ownerId) enforceOwnership(authReq, (existing as any).ownerId);
      const run = await WorkflowPresetService.executeWorkflow(workflowId, req.body || {});
      const workflow = await WorkflowPresetService.getWorkflowById(workflowId);
      res.json({ success: true, run, workflow });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.get("/api/workflows/:id/runs", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const workflowId = String(req.params.id);
      const existing = await WorkflowPresetService.getWorkflowById(workflowId);
      if (existing && (existing as any).ownerId) enforceOwnership(authReq, (existing as any).ownerId);
      const runs = await WorkflowPresetService.listRuns(workflowId);
      res.json({ runs });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/workflows/import", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = req.body?.userId || authReq.userUid!;
      enforceOwnership(authReq, userId);
      const { recipe } = req.body;
      if (!recipe) return res.status(400).json({ error: "Missing recipe payload" });
      const workflow = await WorkflowPresetService.importWorkflow(userId, recipe);
      res.status(201).json({ success: true, workflow });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.delete("/api/workflows/:id", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const workflowId = String(req.params.id);
      const existing = await WorkflowPresetService.getWorkflowById(workflowId);
      if (!existing) return res.status(404).json({ error: "Workflow preset not found" });
      if ((existing as any).ownerId) enforceOwnership(authReq, (existing as any).ownerId);
      await WorkflowPresetService.deleteWorkflow(workflowId);
      res.json({ success: true });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  // --- CINEMA & ENTERPRISE MOVIE CREATOR ROUTES ---
  app.get("/api/cinema/config", (_req, res) => {
    res.json({
      tiers: CINEMA_PRODUCTION_TIERS,
      starters: CINEMA_STARTER_BRIEFS,
      models: CINEMA_MODEL_OPTIONS,
      framePresets: CINEMA_FRAME_PRESETS,
      cameraRigs: ['ARRI Alexa 35', 'RED V-Raptor XL', 'Sony VENICE 2', 'IMAX 70mm Digital'],
      lenses: ['24mm Wide', '35mm Anamorphic', '50mm Master Prime', '85mm Portrait'],
      motionRigs: ['Pan', 'Tilt', 'Dolly Zoom', 'Crane Shot', 'Orbit', 'FPV Drone', 'Steadicam Push'],
      colorLuts: ['Golden Hour', 'Cyberpunk Neon', 'Film Noir', 'Teal & Orange', 'Corporate Clean Neutral', 'Kodak 2383 Print', 'Monolith Silver B&W'],
    });
  });

  app.post("/api/cinema/route-preview", (req, res) => {
    try {
      const {
        visualPrompt,
        generationMode,
        modelPreference,
        qualityMode,
        hasStartFrame,
        hasEndFrame,
        hasMotionRef,
        hasSubjectRefs,
        hasAudioOrDialogue,
        frameWidth,
        frameHeight,
      } = req.body || {};

      const plan = CinemaStudioService.selectOptimalFalPipeline({
        visualPrompt: String(visualPrompt || ""),
        generationMode,
        modelPreference: modelPreference || "auto-router",
        qualityMode: qualityMode || "4K",
        hasStartFrame: Boolean(hasStartFrame),
        hasEndFrame: Boolean(hasEndFrame),
        hasMotionRef: Boolean(hasMotionRef),
        hasSubjectRefs: Boolean(hasSubjectRefs),
        hasAudioOrDialogue: Boolean(hasAudioOrDialogue),
        frameWidth: frameWidth ? Number(frameWidth) : undefined,
        frameHeight: frameHeight ? Number(frameHeight) : undefined,
      });

      res.json({ success: true, ...plan });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Fal.ai model routing failed" });
    }
  });

  app.post("/api/cinema/storyboard", requireAuth, async (req, res) => {
    try {
      const { title, brandName, closingCta, brief, format, tier, cameraRig, lensFocal, motionRig, colorLut, generationMode, referenceTags } = req.body || {};
      if (!brief || !String(brief).trim()) {
        return res.status(400).json({ error: "A creative brief or film concept is required to draft a shot list." });
      }
      const { data, balance } = await runWithCreditDeduction(req, 1, "Cinema Storyboard Generation", () =>
        CinemaStudioService.generateStoryboard({
          title: title || 'Untitled Feature Production',
          brandName,
          closingCta,
          brief: String(brief).trim(),
          format: format || 'corporate-film',
          tier: tier || 'corporate-120',
          cameraRig,
          lensFocal,
          motionRig,
          colorLut,
          generationMode,
          referenceTags,
        })
      );
      res.json({ success: true, ...data, remainingTokens: balance });
    } catch (error: any) {
      sendRouteError(res, error, "Storyboard generation failed");
    }
  });

  app.post("/api/cinema/ai-director", requireAuth, async (req, res) => {
    try {
      const { brief, format } = req.body || {};
      const recommendation = await CinemaStudioService.suggestDirectorSetup({
        brief: String(brief || ''),
        format: format || 'corporate-film',
      });
      res.json({ success: true, recommendation });
    } catch (error: any) {
      sendRouteError(res, error, "AI Director calibration failed");
    }
  });

  app.post("/api/cinema/continuity-check", requireAuth, async (req, res) => {
    try {
      const { shots, referenceTags, colorLut } = req.body || {};
      const report = await CinemaStudioService.analyzeContinuity({
        shots: Array.isArray(shots) ? shots : [],
        referenceTags: Array.isArray(referenceTags) ? referenceTags : [],
        colorLut,
      });
      res.json({ success: true, report });
    } catch (error: any) {
      sendRouteError(res, error, "Continuity check failed");
    }
  });

  app.post("/api/cinema/alt-endings", requireAuth, async (req, res) => {
    try {
      const { title, brief, format } = req.body || {};
      const result = await CinemaStudioService.generateAlternativeEndings({
        title: String(title || 'Untitled Production'),
        brief: String(brief || ''),
        format: format || 'corporate-film',
      });
      res.json({ success: true, ...result });
    } catch (error: any) {
      sendRouteError(res, error, "Alternative endings generation failed");
    }
  });

  app.post("/api/cinema/render-scene", requireAuth, async (req, res) => {
    try {
      const {
        visualPrompt,
        shotIndex,
        aspectRatio,
        frameWidth,
        frameHeight,
        generationMode,
        hasSubjectRefs,
        hasAudioOrDialogue,
        modelPreference,
        startFrameUrl,
        endFrameUrl,
        motionRefUrl,
        qualityMode,
      } = req.body || {};
      if (!visualPrompt) {
        return res.status(400).json({ error: "Missing visualPrompt" });
      }
      const { data, balance } = await runWithCreditDeduction(req, 3, "Cinema Scene Render", () =>
        CinemaStudioService.renderSceneClip({
          visualPrompt: String(visualPrompt),
          shotIndex: Number(shotIndex || 0),
          aspectRatio,
          frameWidth: frameWidth ? Number(frameWidth) : undefined,
          frameHeight: frameHeight ? Number(frameHeight) : undefined,
          generationMode,
          hasSubjectRefs: Boolean(hasSubjectRefs),
          hasAudioOrDialogue: Boolean(hasAudioOrDialogue),
          modelPreference: modelPreference || 'auto-router',
          startFrameUrl,
          endFrameUrl,
          motionRefUrl,
          qualityMode,
        })
      );
      res.json({ success: true, ...data, remainingTokens: balance });
    } catch (error: any) {
      sendRouteError(res, error, "Scene render failed");
    }
  });

  app.post("/api/cinema/extend-scene", requireAuth, async (req, res) => {
    try {
      const { shot, extensionPrompt, aspectRatio, frameWidth, frameHeight, modelPreference } = req.body || {};
      if (!shot) {
        return res.status(400).json({ error: "Missing shot payload" });
      }
      const { data, balance } = await runWithCreditDeduction(req, 3, "Cinema Scene Extension", () =>
        CinemaStudioService.extendSceneClip({
          shot,
          extensionPrompt,
          aspectRatio,
          frameWidth: frameWidth ? Number(frameWidth) : undefined,
          frameHeight: frameHeight ? Number(frameHeight) : undefined,
          modelPreference: modelPreference || 'auto-router',
        })
      );
      res.json({ success: true, ...data, remainingTokens: balance });
    } catch (error: any) {
      sendRouteError(res, error, "Scene extension failed");
    }
  });

  app.post("/api/cinema/inpaint-scene", requireAuth, async (req, res) => {
    try {
      const { shot, inpaintPrompt, vfxWeather, relightingPreset, aspectRatio, frameWidth, frameHeight } = req.body || {};
      if (!shot) {
        return res.status(400).json({ error: "Missing shot payload" });
      }
      const { data, balance } = await runWithCreditDeduction(req, 2, "Cinema Scene VFX Inpaint", () =>
        CinemaStudioService.inpaintSceneRegion({
          shot,
          inpaintPrompt: String(inpaintPrompt || 'Repair subject and background continuity'),
          vfxWeather,
          relightingPreset,
          aspectRatio,
          frameWidth: frameWidth ? Number(frameWidth) : undefined,
          frameHeight: frameHeight ? Number(frameHeight) : undefined,
        })
      );
      res.json({ success: true, ...data, remainingTokens: balance });
    } catch (error: any) {
      sendRouteError(res, error, "VFX inpainting failed");
    }
  });

  app.post("/api/cinema/audio-synthesize", requireAuth, async (req, res) => {
    try {
      const { text, targetLanguage, voiceActor } = req.body || {};
      const result = await CinemaStudioService.translateAndSynthesizeDialogue({
        text: String(text || ''),
        targetLanguage: String(targetLanguage || 'English'),
        voiceActor,
      });
      res.json({ success: true, ...result });
    } catch (error: any) {
      sendRouteError(res, error, "Dialogue audio synthesis failed");
    }
  });

  app.post("/api/cinema/produce", requireAuth, async (req, res) => {
    try {
      const {
        shots,
        aspectRatio,
        frameWidth,
        frameHeight,
        generationMode,
        hasSubjectRefs,
        hasAudioOrDialogue,
        modelPreference,
        qualityMode,
      } = req.body || {};
      if (!Array.isArray(shots) || shots.length === 0) {
        return res.status(400).json({ error: "Storyboard shots array is required before mastering." });
      }
      const totalCost = Math.max(3, shots.length * 3);
      const { data: renderedShots, balance } = await runWithCreditDeduction(req, totalCost, `Cinema Reel Mastering (${shots.length} shots)`, () =>
        Promise.all(
          shots.map(async (shot: any, idx: number) => {
            const clip = await CinemaStudioService.renderSceneClip({
              visualPrompt: String(shot.visualPrompt || ''),
              shotIndex: idx,
              aspectRatio,
              frameWidth: frameWidth ? Number(frameWidth) : undefined,
              frameHeight: frameHeight ? Number(frameHeight) : undefined,
              generationMode,
              hasSubjectRefs: Boolean(hasSubjectRefs),
              hasAudioOrDialogue: Boolean(hasAudioOrDialogue || shot.dialogueText),
              modelPreference: modelPreference || 'auto-router',
              startFrameUrl: shot.startFrameUrl,
              endFrameUrl: shot.endFrameUrl,
              motionRefUrl: shot.motionRefUrl,
              qualityMode: qualityMode || '4K',
            });
            return {
              ...shot,
              videoUrl: clip.videoUrl,
              engineUsed: clip.engineUsed,
              routingChain: clip.routingChain,
              routingReason: clip.routingReason,
              isPreviewDraft: qualityMode === '480p-preview',
              status: 'ready' as const,
            };
          })
        )
      );
      res.json({ success: true, shots: renderedShots, remainingTokens: balance });
    } catch (error: any) {
      sendRouteError(res, error, "Cinema reel mastering failed");
    }
  });

  app.get("/api/cinema/productions", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = (req.query.userId as string) || authReq.userUid!;
      enforceOwnership(authReq, userId);
      const productions = await CinemaStudioService.listProductions(userId);
      res.json({ productions });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/cinema/productions", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = req.body?.userId || authReq.userUid!;
      const { production } = req.body || {};
      enforceOwnership(authReq, userId);
      if (!production) return res.status(400).json({ error: "Missing production payload" });
      const saved = await CinemaStudioService.saveProduction(userId, production);
      res.status(201).json({ success: true, production: saved });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.delete("/api/cinema/productions/:id", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = (req.query.userId as string) || (req.body?.userId as string) || authReq.userUid!;
      enforceOwnership(authReq, userId);
      await CinemaStudioService.deleteProduction(userId, String(req.params.id));
      res.json({ success: true });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.get("/api/cinema/characters", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = (req.query.userId as string) || authReq.userUid!;
      enforceOwnership(authReq, userId);
      const characters = await CinemaStudioService.listCharacters(userId);
      res.json({ characters });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/cinema/characters", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = req.body?.userId || authReq.userUid!;
      const { character } = req.body || {};
      enforceOwnership(authReq, userId);
      if (!character) return res.status(400).json({ error: "Missing character payload" });
      const saved = await CinemaStudioService.saveCharacter(userId, character);
      res.status(201).json({ success: true, character: saved });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.delete("/api/cinema/characters/:id", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = (req.query.userId as string) || (req.body?.userId as string) || authReq.userUid!;
      enforceOwnership(authReq, userId);
      await CinemaStudioService.deleteCharacter(userId, String(req.params.id));
      res.json({ success: true });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  // --- MULTI-PAGE ARCHITECTURAL & ENGINEERING BLUEPRINT STUDIO ROUTES ---
  app.get("/api/blueprint/config", (_req, res) => {
    res.json({
      tokensPerPage: BLUEPRINT_TOKENS_PER_PAGE,
      disciplines: BLUEPRINT_DISCIPLINES,
      themes: BLUEPRINT_THEMES,
    });
  });

  app.post("/api/blueprint/analyze-page", requireAuth, async (req, res) => {
    try {
      const { pageNumber, fileName, imageDataUrl, discipline, customNotes, widthPx, heightPx } = req.body || {};
      if (!imageDataUrl) {
        return res.status(400).json({ error: "imageDataUrl is required to analyze a blueprint page." });
      }
      const { data, balance } = await runWithCreditDeduction(req, 2, "Blueprint Page Analysis", () =>
        BlueprintService.analyzePage({
          pageNumber: Number(pageNumber || 1),
          fileName: String(fileName || 'Sheet_01.png'),
          imageDataUrl: String(imageDataUrl),
          discipline,
          customNotes,
          widthPx: widthPx ? Number(widthPx) : undefined,
          heightPx: heightPx ? Number(heightPx) : undefined,
        })
      );
      res.json({ success: true, analysis: data, remainingTokens: balance });
    } catch (error: any) {
      sendRouteError(res, error, "Blueprint page analysis failed");
    }
  });

  app.post("/api/blueprint/analyze-batch", requireAuth, async (req, res) => {
    try {
      const { pages } = req.body || {};
      if (!Array.isArray(pages) || pages.length === 0) {
        return res.status(400).json({ error: "Upload at least one image page to generate blueprints." });
      }
      const totalCost = Math.max(2, pages.length * 2);
      const { data, balance } = await runWithCreditDeduction(req, totalCost, `Blueprint Batch (${pages.length} pages)`, () =>
        BlueprintService.analyzeBatch(pages)
      );
      res.json({ success: true, count: data.length, pages: data, remainingTokens: balance });
    } catch (error: any) {
      sendRouteError(res, error, "Multi-page blueprint batch analysis failed");
    }
  });

  app.get("/api/blueprint/projects", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = (req.query.userId as string) || authReq.userUid!;
      enforceOwnership(authReq, userId);
      const projects = await BlueprintService.listProjects(userId);
      res.json({ projects });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/blueprint/projects", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = req.body?.userId || authReq.userUid!;
      const { project } = req.body || {};
      enforceOwnership(authReq, userId);
      if (!project) return res.status(400).json({ error: "Missing project payload" });
      const saved = await BlueprintService.saveProject(userId, project);
      res.status(201).json({ success: true, project: saved });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.delete("/api/blueprint/projects/:id", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = (req.query.userId as string) || (req.body?.userId as string) || authReq.userUid!;
      enforceOwnership(authReq, userId);
      await BlueprintService.deleteProject(userId, String(req.params.id));
      res.json({ success: true });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  // --- ENTERPRISE CUSTOM DEAL INQUIRY ROUTES ---
  app.post("/api/enterprise/inquiry", async (req, res) => {
    try {
      const { contactName, companyName, email, purpose, teamSize, estimatedMonthlyVolume, budgetOrDealNotes, userId } = req.body || {};
      if (!contactName || !email || !purpose) {
        return res.status(400).json({ error: "Please provide your name, email address, and enterprise purpose." });
      }
      const inquiry = await BlueprintService.submitEnterpriseInquiry({
        contactName,
        companyName,
        email,
        purpose,
        teamSize,
        estimatedMonthlyVolume,
        budgetOrDealNotes,
        userId,
      });
      res.status(201).json({
        success: true,
        inquiry,
        message: "Enterprise deal inquiry received. Direct negotiation dispatched to algoeditofficial@gmail.com.",
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to submit enterprise inquiry" });
    }
  });

  app.get("/api/enterprise/inquiries", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      if (authReq.userEmail !== "parzevelh@gmail.com") {
        return res.status(403).json({ error: "FORBIDDEN_ACCESS" });
      }
      const inquiries = await BlueprintService.listEnterpriseInquiries();
      res.json({ inquiries });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  // --- ALGO ASSISTANT (SITE EXPERT, CREDIT GUIDE & GENERAL AI) ROUTES ---
  app.post("/api/assistant/chat", async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const { userId, threadId, message, history, currentPage, activeStudioPage, mode, userCredits } = req.body || {};
      if (!message || typeof message !== 'string' || !message.trim()) {
        return res.status(400).json({ error: "Please enter a message for Algo Assistant." });
      }
      const resolvedUid = authReq.userUid || String(userId || 'guest-default');
      const liveCredits = authReq.userUid
        ? await creditLedgerService.getBalance(authReq.userUid)
        : typeof userCredits === 'number' ? userCredits : undefined;
      const result = await AlgoAssistantService.chat({
        userId: resolvedUid,
        threadId,
        message: message.trim(),
        history,
        currentPage,
        activeStudioPage,
        mode,
        userCredits: liveCredits,
      });
      res.json({ success: true, ...result });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Algo Assistant failed to generate a response" });
    }
  });

  app.get("/api/assistant/threads", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = (req.query.userId as string) || authReq.userUid!;
      enforceOwnership(authReq, userId);
      const threads = await AlgoAssistantService.listThreads(userId);
      res.json({ threads });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/api/assistant/threads", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = req.body?.userId || authReq.userUid!;
      const { thread } = req.body || {};
      enforceOwnership(authReq, userId);
      if (!thread) return res.status(400).json({ error: "Missing thread payload" });
      const saved = await AlgoAssistantService.saveThread(userId, thread);
      res.status(201).json({ success: true, thread: saved });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.delete("/api/assistant/threads/:id", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = (req.query.userId as string) || (req.body?.userId as string) || authReq.userUid!;
      enforceOwnership(authReq, userId);
      await AlgoAssistantService.deleteThread(userId, String(req.params.id));
      res.json({ success: true });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  // --- MOBILE AUTH ROUTES ---
  app.post("/api/mobile/login", requireAuth, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const tokens = mobileAuthService.generateTokens({
      id: authReq.userUid!,
      email: authReq.userEmail || "",
      tier: UserTier.FREE,
    });
    res.json(tokens);
  });

  app.post("/api/mobile/refresh", async (req, res) => {
    try {
      const { refreshToken, user } = req.body;
      const accessToken = mobileAuthService.refreshAccessToken(refreshToken, user);
      res.json({ accessToken });
    } catch (error: any) {
      res.status(401).json({ error: error.message });
    }
  });

  // --- PRODUCTION REDIS-BACKED STORAGE, HISTORY, PAYMENTS & ADMIN ENDPOINTS ---
  app.post("/upload", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = req.body?.userId || authReq.userUid!;
      const { filename, fileType, fileSize, contentType } = req.body || {};
      if (!filename || !fileSize) {
        return res.status(400).json({ error: "Missing required arguments: filename, fileSize" });
      }
      enforceOwnership(authReq, userId);

      const quota = await storageQuotaService.getOrCreateQuota(userId);
      const parsedSize = Number(fileSize);
      const key = `users/${userId}/${fileType || "projects"}/${filename}`;
      validateUploadParameters(userId, key, parsedSize, contentType || "application/octet-stream", quota.plan);

      const validation = await storageQuotaService.validateQuotaBeforeUpload(userId, parsedSize);
      if (!validation.allowed) {
        return res.status(507).json({ error: "OUT_OF_STORAGE", message: validation.message, quota: validation.quota });
      }

      const fileRecord = await storageQuotaService.registerUploadedFile(userId, {
        id: "",
        userId,
        name: filename,
        key,
        size: parsedSize,
        type: (fileType as any) || "document",
        contentType: contentType || "application/octet-stream",
      });
      res.status(201).json({ success: true, file: fileRecord });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.get("/files", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = (req.query.userId as string) || authReq.userUid!;
      const page = Math.max(1, Number(req.query.page || 1));
      const limit = Math.max(1, Math.min(100, Number(req.query.limit || 25)));
      enforceOwnership(authReq, userId);

      const allFiles = await storageQuotaService.listUserFiles(userId);
      const start = (page - 1) * limit;
      res.json({ success: true, page, limit, total: allFiles.length, files: allFiles.slice(start, start + limit) });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.get("/files/:id", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const files = await storageQuotaService.listUserFiles(authReq.userUid!);
      const file = files.find(f => f.id === req.params.id);
      if (!file) return res.status(404).json({ error: "FILE_NOT_FOUND" });
      res.json({ success: true, file });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.delete("/files/:id", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      await storageQuotaService.deleteFileRecord(authReq.userUid!, String(req.params.id));
      res.json({ success: true, msg: "File deleted cleanly" });
    } catch (error: any) {
      if (String(error?.message || "").includes("not found")) {
        return res.status(404).json({ error: "FILE_NOT_FOUND" });
      }
      sendRouteError(res, error);
    }
  });

  app.patch("/files/:id", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const { filename } = req.body || {};
      if (!filename) return res.status(400).json({ error: "Missing filename" });
      const file = await storageQuotaService.renameFileRecord(authReq.userUid!, String(req.params.id), String(filename));
      res.json({ success: true, file });
    } catch (error: any) {
      if (String(error?.message || "").includes("not found")) {
        return res.status(404).json({ error: "FILE_NOT_FOUND" });
      }
      sendRouteError(res, error);
    }
  });

  app.get("/history", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = (req.query.userId as string) || authReq.userUid!;
      enforceOwnership(authReq, userId);
      const logs = await storageQuotaService.listFileHistory(userId);
      res.json({ success: true, logs });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.post("/storage/buy", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = req.body?.userId || authReq.userUid!;
      const { packageId, paymentId } = req.body || {};
      enforceOwnership(authReq, userId);

      if (!paymentId || !(await redisGet(`razorpay:verified:${paymentId}`))) {
        return res.status(402).json({
          success: false,
          error: "PAYMENT_VERIFICATION_REQUIRED",
          message: "Verified Razorpay payment required before adding storage.",
        });
      }

      const resolvedPack = packageId ? findAddonPackageById(String(packageId)) : null;
      const packId = resolvedPack ? resolvedPack.pack.id : "free-plus-50gb";
      const result = await storageQuotaService.purchaseAddonPack(userId, packId, String(paymentId));
      res.json({ success: true, purchase: result.addon, quota: result.quota });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.get("/storage/usage", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = (req.query.userId as string) || authReq.userUid!;
      enforceOwnership(authReq, userId);
      const quota = await storageQuotaService.getOrCreateQuota(userId);
      res.json({
        success: true,
        userId,
        usedStorage: quota.storageUsed,
        totalStorage: quota.storageLimit,
        remainingStorage: quota.remainingStorage,
        quota,
      });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.get("/storage/remaining", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = (req.query.userId as string) || authReq.userUid!;
      enforceOwnership(authReq, userId);
      const quota = await storageQuotaService.getOrCreateQuota(userId);
      res.json({ remainingBytes: quota.remainingStorage });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.get("/storage/purchases", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = (req.query.userId as string) || authReq.userUid!;
      enforceOwnership(authReq, userId);
      const purchases = await storageQuotaService.listAddonPurchases(userId);
      res.json({ success: true, purchases });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.get("/api/payments/history", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = (req.query.userId as string) || authReq.userUid!;
      enforceOwnership(authReq, userId);
      const history = await redisLrange(`razorpay:payments:${userId}`, 0, 99);
      res.json({ success: true, history });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  // Creator Leaderboard & Showcase (Redis-backed, zero mock fixtures)
  app.get("/api/creators/leaderboard", async (_req, res) => {
    try {
      const creators = (await redisGet<any[]>("platform:creators:leaderboard")) || [];
      res.json({ success: true, creators });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/creators/leaderboard", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const creators = (await redisGet<any[]>("platform:creators:leaderboard")) || [];
      const entry = {
        ...(req.body || {}),
        userId: authReq.userUid,
        updatedAt: new Date().toISOString(),
      };
      const filtered = creators.filter(c => c.userId !== authReq.userUid);
      filtered.unshift(entry);
      await redisSet("platform:creators:leaderboard", filtered.slice(0, 100));
      res.json({ success: true, entry });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  app.get("/api/showcase", async (_req, res) => {
    try {
      const items = (await redisGet<any[]>("platform:showcase:items")) || [];
      res.json({ success: true, items });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/showcase", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const items = (await redisGet<any[]>("platform:showcase:items")) || [];
      const item = {
        id: `show_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
        ...(req.body || {}),
        userId: authReq.userUid,
        createdAt: new Date().toISOString(),
      };
      items.unshift(item);
      await redisSet("platform:showcase:items", items.slice(0, 120));
      res.status(201).json({ success: true, item });
    } catch (error: any) {
      sendRouteError(res, error);
    }
  });

  // 12. Razorpay Webhooks Post (Strict HMAC-SHA256 verification required)
  app.post("/api/webhooks/razorpay", async (req, res) => {
    const signature = typeof req.headers["x-razorpay-signature"] === "string" ? req.headers["x-razorpay-signature"] : "";
    const rzpCfg = apiProviderRegistry.getProviderFields("razorpay");
    const secret = rzpCfg.webhookSecret || process.env.RAZORPAY_WEBHOOK_SECRET || config.razorpay.webhookSecret || "";

    if (!secret) {
      return res.status(503).json({
        success: false,
        error: "RAZORPAY_WEBHOOK_SECRET_NOT_CONFIGURED",
        message: "Configure RAZORPAY_WEBHOOK_SECRET to verify webhook payloads.",
      });
    }

    if (!signature) {
      return res.status(401).send("Missing Razorpay Webhook Signature");
    }

    const digest = crypto.createHmac("sha256", secret).update(JSON.stringify(req.body)).digest("hex");
    const sigBuf = Buffer.from(signature, "utf8");
    const digBuf = Buffer.from(digest, "utf8");
    const isVerified = sigBuf.length === digBuf.length && crypto.timingSafeEqual(sigBuf, digBuf);

    if (!isVerified) {
      logger.warn({
        category: LogCategory.PAYMENT,
        event: "Razorpay webhook signature verification failed",
        ip: req.ip,
      });
      return res.status(401).send("Invalid Razorpay Webhook Signature");
    }

    const event = String(req.body?.event || "payment.captured");
    const webhookLogId = `wh_log_${crypto.randomBytes(4).toString("hex")}`;
    const paymentEntity = req.body?.payload?.payment?.entity;
    const subscriptionEntity = req.body?.payload?.subscription?.entity;
    const refundEntity = req.body?.payload?.refund?.entity;
    const entityId = String(paymentEntity?.id || subscriptionEntity?.id || refundEntity?.id || webhookLogId);
    const webhookEmail = String(
      paymentEntity?.email ||
      subscriptionEntity?.notes?.email ||
      paymentEntity?.notes?.email ||
      ""
    ).trim();

    if (webhookEmail && isValidEmailAddress(webhookEmail)) {
      const amountINR = Number((paymentEntity?.amount || refundEntity?.amount || 0) / 100);
      const idemKey = `rzp_wh_${event}_${entityId}`;

      if (event === "payment.captured" || event === "order.paid") {
        emailService
          .sendRazorpayConfirmationEmail(webhookEmail, {
            paymentId: String(paymentEntity?.id || entityId),
            orderId: String(paymentEntity?.order_id || entityId),
            amountINR,
            tierLabel: String(paymentEntity?.notes?.tierLabel || "AlgoEdit Credits"),
            creditsAdded: Number(paymentEntity?.notes?.credits || 0) || undefined,
            idempotencyKey: idemKey,
          })
          .catch(() => {});
      } else if (event === "payment.failed") {
        emailService
          .sendSubscriptionStatusEmail(webhookEmail, {
            planName: String(paymentEntity?.notes?.tierLabel || "AlgoEdit Subscription"),
            status: "PAYMENT_FAILED",
            amount: amountINR,
            currency: "INR",
            reason: String(paymentEntity?.error_description || "Payment authorization declined"),
            idempotencyKey: idemKey,
          })
          .catch(() => {});
      } else if (event === "subscription.activated" || event === "subscription.charged") {
        emailService
          .sendSubscriptionStatusEmail(webhookEmail, {
            planName: String(subscriptionEntity?.notes?.tierLabel || "AlgoEdit Pro"),
            status: event === "subscription.activated" ? "PURCHASED" : "RENEWED",
            amount: amountINR,
            currency: "INR",
            idempotencyKey: idemKey,
          })
          .catch(() => {});
      } else if (event === "subscription.cancelled" || event === "subscription.halted") {
        emailService
          .sendSubscriptionStatusEmail(webhookEmail, {
            planName: String(subscriptionEntity?.notes?.tierLabel || "AlgoEdit Pro"),
            status: event === "subscription.cancelled" ? "CANCELLED" : "SUSPENDED",
            idempotencyKey: idemKey,
          })
          .catch(() => {});
      } else if (event === "refund.processed" || event === "refund.created") {
        emailService.sendRefundEmail(webhookEmail, amountINR, "INR", idemKey).catch(() => {});
      }
    }

    res.json({
      success: true,
      received: true,
      id: webhookLogId,
      signatureVerified: true,
      processed: true,
      event,
    });
  });

  // Strict Admin Authorization Guard (Zero Dev Bypasses)
  const enforceAdmin = async (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const authReq = req as AuthenticatedRequest;
    if (!authReq.userUid) {
      return res.status(401).json({ error: "UNAUTHORIZED_ADMIN_REQUIRED", message: "Admin session required." });
    }
    const emailLower = (authReq.userEmail || "").trim().toLowerCase();
    const extraAdmins = (process.env.ADMIN_EMAILS || "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const allowedEmails = new Set([
      "dineshkumarp9701@gmail.com",
      "parzevelh@gmail.com",
      ...extraAdmins,
    ]);

    if (allowedEmails.has(emailLower)) {
      return next();
    }

    if (canUseFirestoreAdmin()) {
      try {
        const adminDoc = await withFirestoreTimeout(adminDb.collection("admins").doc(authReq.userUid).get(), 1000);
        if (adminDoc.exists) {
          return next();
        }
      } catch {
        // Ignore and reject
      }
    }

    return res.status(403).json({ error: "FORBIDDEN_ACCESS", message: "Access restricted to platform administrators only." });
  };

  // --- CENTRALIZED API KEY & PROVIDER REGISTRY ADMIN ROUTES ---
  app.get("/api/admin/api-registry", enforceAdmin, async (_req, res) => {
    await apiProviderRegistry.hydrate();
    res.json({
      success: true,
      apiSourcesMetadata: getApiSourcesMetadata(),
      providers: apiProviderRegistry.listProviderStatuses(true),
    });
  });

  app.patch("/api/admin/api-registry/:providerId", enforceAdmin, async (req, res) => {
    try {
      const { providerId } = req.params;
      const enabled = Boolean(req.body?.enabled);
      const status = await apiProviderRegistry.setProviderEnabled(providerId, enabled);
      syncRuntimeApiSources();
      res.json({ success: true, provider: status });
    } catch (error: any) {
      res.status(400).json({ success: false, error: error?.message || "Failed to update provider state." });
    }
  });

  app.post("/api/admin/api-registry", enforceAdmin, async (req, res) => {
    try {
      const { id, name, category, description, baseUrl, enabled, supportsFallback, credentials } = req.body || {};
      if (!id || typeof id !== "string") {
        return res.status(400).json({ success: false, error: "Provider ID is required." });
      }
      const status = await apiProviderRegistry.upsertProvider({
        id,
        name,
        category,
        description,
        baseUrl,
        enabled,
        supportsFallback,
        credentials,
      });
      syncRuntimeApiSources();
      res.json({ success: true, provider: status });
    } catch (error: any) {
      res.status(400).json({ success: false, error: error?.message || "Failed to save API provider." });
    }
  });

  app.delete("/api/admin/api-registry/:providerId", enforceAdmin, async (req, res) => {
    try {
      const { providerId } = req.params;
      const result = await apiProviderRegistry.removeProvider(providerId);
      syncRuntimeApiSources();
      res.json({ success: true, ...result });
    } catch (error: any) {
      res.status(400).json({ success: false, error: error?.message || "Failed to remove API provider." });
    }
  });

  app.post("/api/admin/api-registry/:providerId/test", enforceAdmin, async (req, res) => {
    try {
      const { providerId } = req.params;
      const testResult = await apiProviderRegistry.testProviderConnection(providerId);
      res.status(testResult.success ? 200 : 503).json(testResult);
    } catch (error: any) {
      res.status(500).json({ success: false, error: error?.message || "Provider connection test failed." });
    }
  });

  // 13. Revenue, Subscribers, Payments, Refunds Admin Dashboard APIs (Real Redis Data)
  app.get("/api/admin/revenue", enforceAdmin, async (_req, res) => {
    const payments = await redisLrange<any>("razorpay:all_payments", 0, 499);
    const totalRevenue = payments
      .filter(p => p.status === "SUCCESS")
      .reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
    res.json({
      success: true,
      totalRevenue: Number(totalRevenue.toFixed(2)),
      transactionsCount: payments.length,
    });
  });

  app.get("/api/admin/subscribers", enforceAdmin, async (_req, res) => {
    const payments = await redisLrange<any>("razorpay:all_payments", 0, 499);
    const activeSet = new Set(payments.filter(p => p.status === "SUCCESS").map(p => p.userId));
    res.json({
      success: true,
      activeSubscribers: activeSet.size,
      totalPayments: payments.length,
    });
  });

  app.get("/api/admin/payments", enforceAdmin, async (_req, res) => {
    const payments = await redisLrange<any>("razorpay:all_payments", 0, 499);
    res.json({ success: true, count: payments.length, payments });
  });

  app.get("/api/admin/refunds", enforceAdmin, async (_req, res) => {
    const refunds = (await redisGet<any[]>("razorpay:refunds")) || [];
    res.json({ success: true, refunds });
  });

  app.get("/api/admin/transactions", enforceAdmin, async (_req, res) => {
    const payments = await redisLrange<any>("razorpay:all_payments", 0, 499);
    res.json({ success: true, transactionsCount: payments.length, data: payments });
  });

  // Health and Live Runtime Metrics endpoints
  app.get("/health", async (_req, res) => {
    const redisOk = isUpstashRedisConfigured();
    const r2Ok = apiProviderRegistry.isProviderAvailable("cloudflare");
    res.json({
      status: "healthy",
      redis: redisOk ? "configured" : "unconfigured",
      r2: r2Ok ? "configured" : "unconfigured",
      timestamp: new Date().toISOString(),
    });
  });

  app.get("/metrics", (_req, res) => {
    const mem = process.memoryUsage();
    const loadAvg = os.loadavg();
    res.json({
      uptimeSeconds: Math.round(process.uptime()),
      loadAverage1m: Number(loadAvg[0].toFixed(2)),
      memoryRssMB: Number((mem.rss / (1024 * 1024)).toFixed(1)),
      memoryHeapUsedMB: Number((mem.heapUsed / (1024 * 1024)).toFixed(1)),
      r2Configured: apiProviderRegistry.isProviderAvailable("cloudflare"),
      redisConfigured: isUpstashRedisConfigured(),
    });
  });

  // API routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  app.get("/api/integrations/status", (_req, res) => {
    syncRuntimeApiSources();
    const apiSourcesMeta = getApiSourcesMetadata();
    const cfFields = apiProviderRegistry.getProviderFields("cloudflare");
    const providers = apiProviderRegistry.listProviderStatuses(false);
    res.json({
      apiSourcesLoaded: apiSourcesMeta.loadedKeysCount > 0,
      loadedKeysCount: apiSourcesMeta.loadedKeysCount,
      ai: {
        fal: apiProviderRegistry.isProviderAvailable("fal"),
        gemini: apiProviderRegistry.isProviderAvailable("gemini"),
        openrouter: apiProviderRegistry.isProviderAvailable("openrouter"),
        replicate: apiProviderRegistry.isProviderAvailable("replicate"),
      },
      storage: {
        cloudflareR2: apiProviderRegistry.isProviderAvailable("cloudflare"),
        bucket: cfFields.bucket || config.r2.bucket,
        cloudflareAccountConfigured: Boolean(
          apiProviderRegistry.isProviderEnabled("cloudflare") && cfFields.accountId && cfFields.apiToken
        ),
      },
      cache: {
        upstashRedisRest: apiProviderRegistry.isProviderAvailable("upstash_redis") && isUpstashRedisConfigured(),
        upstashRedisTcp: apiProviderRegistry.isProviderEnabled("upstash_redis") && Boolean(config.redis.url),
      },
      payments: {
        razorpay: apiProviderRegistry.isProviderAvailable("razorpay"),
        stripe: apiProviderRegistry.isProviderAvailable("stripe"),
        paypal: apiProviderRegistry.isProviderAvailable("paypal"),
      },
      email: {
        resend: apiProviderRegistry.isProviderAvailable("resend"),
      },
      analytics: {
        gtmId: config.analytics.gtmId,
      },
      providers,
    });
  });

  // --- AUTHENTICATION EMAIL ENDPOINTS (RESEND) ---
  app.post("/api/auth/send-verification", async (req, res) => {
    try {
      syncRuntimeApiSources();
      const authReq = req as AuthenticatedRequest;
      const email = authReq.userEmail || String(req.body?.email || '').trim();
      const uid = authReq.userUid || (typeof req.body?.uid === 'string' ? req.body.uid.trim() : undefined);
      const userName = typeof req.body?.userName === 'string' ? req.body.userName.trim() : undefined;

      if (!isValidEmailAddress(email)) {
        return res.status(400).json({ success: false, error: 'INVALID_EMAIL', message: 'Please provide a valid email address.' });
      }

      const originUrl = req.headers.origin || (req.headers.host ? `https://${req.headers.host}` : undefined);
      const result = await emailAuthService.sendVerificationEmail({
        email,
        uid,
        userName,
        originUrl: typeof originUrl === 'string' ? originUrl : undefined,
      });

      return res.json(result);
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'Unable to send verification email.' });
    }
  });

  app.get("/api/auth/verify-email", async (req, res) => {
    const token = String(req.query?.token || '');
    const result = await emailAuthService.verifyEmailToken(token);
    const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const title = result.verified ? 'Email Verified — AlgoEdit' : 'Verification Error — AlgoEdit';
    const heading = result.verified ? 'Email Address Verified' : 'Verification Link Invalid';
    const copy = esc(
      result.verified
        ? `Your email (${result.email || 'account'}) has been verified. You can close this window and return to AlgoEdit Studio.`
        : result.error || 'This verification link is invalid or has already been used.'
    );

    res.status(result.verified ? 200 : 400).send(
      `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${title}</title></head>` +
      `<body style="margin:0;background:#03050C;color:#E2E8F0;font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;">` +
      `<div style="max-width:440px;padding:36px;background:#0B0F19;border:1px solid #1E293B;border-radius:16px;text-align:center;">` +
      `<h1 style="margin:0 0 12px;font-size:20px;color:#fff;">${heading}</h1>` +
      `<p style="margin:0 0 24px;font-size:14px;color:#94A3B8;line-height:1.6;">${copy}</p>` +
      `<a href="/" style="display:inline-block;padding:12px 24px;background:#fff;color:#050709;border-radius:8px;text-decoration:none;font-weight:700;font-size:13px;">Return to AlgoEdit</a>` +
      `</div></body></html>`
    );
  });

  app.post("/api/auth/verify-email", async (req, res) => {
    const token = String(req.body?.token || '');
    const result = await emailAuthService.verifyEmailToken(token);
    return res.status(result.verified ? 200 : 400).json(result);
  });

  app.post("/api/auth/otp/request", async (req, res) => {
    try {
      syncRuntimeApiSources();
      const email = String(req.body?.email || '').trim();
      const userName = typeof req.body?.userName === 'string' ? req.body.userName.trim() : undefined;
      const captchaToken = typeof req.body?.captchaToken === 'string' ? req.body.captchaToken.trim() : '';
      if (captchaToken || process.env.TURNSTILE_SECRET_KEY) {
        const captchaOk = await verifyCaptcha(captchaToken, req.ip || '');
        if (!captchaOk) {
          return res.status(403).json({ success: false, error: 'CAPTCHA_FAILED', message: 'Bot protection verification failed.' });
        }
      }
      if (!isValidEmailAddress(email)) {
        return res.status(400).json({ success: false, error: 'INVALID_EMAIL', message: 'Please provide a valid email address.' });
      }
      const result = await emailAuthService.requestLoginOtp({
        email,
        userName,
        ipAddress: req.ip,
      });
      return res.json(result);
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'Unable to send OTP.' });
    }
  });

  app.post("/api/auth/otp/verify", async (req, res) => {
    const email = String(req.body?.email || '').trim();
    const code = String(req.body?.code || '').trim();
    const result = await emailAuthService.verifyLoginOtp({ email, code, ipAddress: req.ip });
    return res.status(result.verified ? 200 : 400).json(result);
  });

  app.post("/api/auth/password-reset/request", async (req, res) => {
    try {
      syncRuntimeApiSources();
      const authReq = req as AuthenticatedRequest;
      const email = String(req.body?.email || authReq.userEmail || '').trim();
      const userName = typeof req.body?.userName === 'string' ? req.body.userName.trim() : undefined;
      const captchaToken = typeof req.body?.captchaToken === 'string' ? req.body.captchaToken.trim() : '';
      if (captchaToken || process.env.TURNSTILE_SECRET_KEY) {
        const captchaOk = await verifyCaptcha(captchaToken, req.ip || '');
        if (!captchaOk) {
          return res.status(403).json({ success: false, error: 'CAPTCHA_FAILED', message: 'Bot protection verification failed.' });
        }
      }
      if (!isValidEmailAddress(email)) {
        return res.status(400).json({ success: false, error: 'INVALID_EMAIL', message: 'Please provide a valid email address.' });
      }
      const originUrl = req.headers.origin || (req.headers.host ? `https://${req.headers.host}` : undefined);
      const result = await emailAuthService.requestPasswordReset({
        email,
        userName,
        ipAddress: req.ip,
        originUrl: typeof originUrl === 'string' ? originUrl : undefined,
      });
      return res.json({
        ...result,
        message: 'If an account matches that email, a password reset link has been sent via Resend.',
      });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'Unable to process password reset.' });
    }
  });

  app.post("/api/auth/password-reset/confirm", async (req, res) => {
    const token = String(req.body?.token || '');
    const newPassword = String(req.body?.newPassword || '');
    const result = await emailAuthService.confirmPasswordReset({
      token,
      newPassword,
      ipAddress: req.ip,
    });
    return res.status(result.success ? 200 : 400).json(result);
  });

  app.post("/api/auth/login-alert", requireAuth, async (req, res) => {
    try {
      syncRuntimeApiSources();
      const authReq = req as AuthenticatedRequest;
      const uid = authReq.userUid!;
      const email = authReq.userEmail || "";
      if (!email || !isValidEmailAddress(email)) {
        return res.status(400).json({ success: false, error: "VALID_AUTHENTICATED_EMAIL_REQUIRED" });
      }
      const prefs = await creditLedgerService.getPreferences(uid);
      if (!prefs.loginAlerts || !prefs.transactional) {
        return res.json({ success: true, skippedPreference: true });
      }
      const cooldownMs = Math.max(60_000, Number(process.env.LOGIN_INACTIVITY_COOLDOWN_MS || 86_400_000));
      const cooldownSec = Math.ceil(cooldownMs / 1000);
      const acquired = await redisSetNx(`email:login_cooldown:${uid}`, { at: new Date().toISOString() }, cooldownSec);
      if (!acquired) {
        return res.json({ success: true, skippedCooldown: true });
      }
      const provider = typeof req.body?.provider === "string" ? req.body.provider.trim() : "AlgoEdit Auth";
      const userName = typeof req.body?.userName === "string" ? req.body.userName.trim() : undefined;
      const result = await emailService.sendLoginAlertEmail(email, {
        userName,
        provider,
        ipAddress: req.ip,
        idempotencyKey: `login_${uid}_${Math.floor(Date.now() / cooldownMs)}`,
      });
      return res.json(result);
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Failed to send login alert." });
    }
  });

  // --- SUPPORT / CONTACT, TEAM INVITES, MARKETPLACE, PAYOUTS & CREDITS EMAILS ---
  app.post("/api/support/contact", async (req, res) => {
    try {
      syncRuntimeApiSources();
      const name = String(req.body?.name || "").trim();
      const email = String(req.body?.email || "").trim();
      const subjectText = String(req.body?.subject || "General Support Inquiry").trim();
      const message = String(req.body?.message || "").trim();

      if (!name || !isValidEmailAddress(email) || !message) {
        return res.status(400).json({
          success: false,
          error: "INVALID_SUPPORT_PAYLOAD",
          message: "Please provide a valid name, email address, and message.",
        });
      }

      const ticketId = `SUP-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;

      if (canUseFirestoreAdmin()) {
        try {
          await withFirestoreTimeout(
            adminDb.collection("contact_messages").doc(ticketId).set({
              ticketId,
              name,
              email,
              subject: subjectText,
              message,
              status: "new",
              createdAt: new Date().toISOString(),
            }),
            1500
          );
        } catch (err) {
          markFirestoreAdminError(err);
        }
      }

      const delivery = await emailService.sendSupportNotifications({
        ticketId,
        fromName: name,
        fromEmail: email,
        subjectText,
        messageText: message,
      });

      return res.status(201).json({
        success: true,
        ticketId,
        emailDispatched: delivery.userConfirmation.success,
        message: delivery.userConfirmation.success
          ? "Support inquiry recorded and confirmation sent via Resend."
          : "Support inquiry recorded cleanly.",
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Failed to submit support inquiry." });
    }
  });

  app.post("/api/team/invite-email", requireAuth, async (req, res) => {
    try {
      syncRuntimeApiSources();
      const { recipientEmail, senderName, teamName, role, inviteCode } = req.body || {};
      if (!isValidEmailAddress(String(recipientEmail || "")) || !teamName || !inviteCode) {
        return res.status(400).json({ success: false, error: "INVALID_TEAM_INVITE_PAYLOAD" });
      }
      const originUrl = req.headers.origin || (req.headers.host ? `https://${req.headers.host}` : "https://algoedit.ai");
      const result = await emailService.sendTeamInvitationEmail(String(recipientEmail).trim(), {
        senderName: String(senderName || "Workspace Owner").trim(),
        teamName: String(teamName).trim(),
        role: String(role || "Member").trim(),
        inviteCode: String(inviteCode).trim(),
        joinUrl: `${String(originUrl).replace(/\/+$/, "")}/?invite=${encodeURIComponent(String(inviteCode))}`,
        idempotencyKey: `team_inv_${String(inviteCode).trim()}`,
      });
      return res.json(result);
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Failed to send team invitation." });
    }
  });

  app.post("/api/marketplace/notify-order", requireAuth, async (req, res) => {
    try {
      syncRuntimeApiSources();
      const { buyerEmail, buyerName, creatorEmail, creatorName, itemName, amount, currency, transactionId } = req.body || {};
      if (!itemName || !transactionId || (!isValidEmailAddress(buyerEmail || "") && !isValidEmailAddress(creatorEmail || ""))) {
        return res.status(400).json({ success: false, error: "INVALID_MARKETPLACE_NOTIFICATION" });
      }
      const result = await emailService.sendMarketplaceOrderNotifications({
        buyerEmail,
        buyerName,
        creatorEmail,
        creatorName,
        itemName: String(itemName),
        amount: Number(amount || 0),
        currency: String(currency || "INR"),
        transactionId: String(transactionId),
      });
      return res.json({ success: true, ...result });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Failed to dispatch marketplace email." });
    }
  });

  app.post("/api/creator/payout-notify", requireAuth, async (req, res) => {
    try {
      syncRuntimeApiSources();
      const { email, creatorName, payoutId, amount, currency, status, destinationLabel, eta } = req.body || {};
      if (!isValidEmailAddress(String(email || "")) || !payoutId) {
        return res.status(400).json({ success: false, error: "INVALID_PAYOUT_NOTIFICATION" });
      }
      const allowedStatuses = ["INITIATED", "PROCESSING", "PAID", "FAILED"] as const;
      const normalizedStatus = allowedStatuses.includes(status) ? status : "INITIATED";
      const result = await emailService.sendCreatorPayoutEmail(String(email).trim(), {
        creatorName,
        payoutId: String(payoutId),
        amount: Number(amount || 0),
        currency: String(currency || "INR"),
        status: normalizedStatus,
        destinationLabel,
        eta,
      });
      return res.json(result);
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Failed to dispatch payout email." });
    }
  });

  app.post("/api/credits/notify-balance", requireAuth, async (req, res) => {
    try {
      syncRuntimeApiSources();
      const authReq = req as AuthenticatedRequest;
      const email = String(req.body?.email || authReq.userEmail || "").trim();
      const { userName, creditsDelta, newBalance, eventType, reason, idempotencyKey } = req.body || {};
      if (!isValidEmailAddress(email)) {
        return res.status(400).json({ success: false, error: "INVALID_EMAIL" });
      }
      const allowedTypes = ["PURCHASE", "BONUS", "LOW_BALANCE", "EXHAUSTED", "ADJUSTMENT"] as const;
      const resolvedType = allowedTypes.includes(eventType) ? eventType : "PURCHASE";
      const result = await emailService.sendCreditBalanceNotificationEmail(email, {
        userName,
        creditsDelta: Number(creditsDelta || 0),
        newBalance: Number(newBalance || 0),
        eventType: resolvedType,
        reason,
        idempotencyKey,
      });
      return res.json(result);
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Failed to dispatch credit alert." });
    }
  });

  app.get("/api/email/status", (_req, res) => {
    syncRuntimeApiSources();
    const resendFields = apiProviderRegistry.getProviderFields("resend");
    res.json({
      provider: "Resend",
      configured: apiProviderRegistry.isProviderAvailable("resend"),
      enabled: apiProviderRegistry.isProviderEnabled("resend"),
      webhookConfigured: Boolean(resendFields.webhookSecret || config.resend.webhookSecret),
      fromEmail: resendFields.fromEmail || process.env.RESEND_FROM_EMAIL || config.resend.fromEmail,
    });
  });

  app.post("/api/email/send", requireAuth, async (req, res) => {
    try {
      syncRuntimeApiSources();
      const { to, subject, html, text, category, idempotencyKey } = req.body || {};

      if (!to || typeof to !== "string" || !isValidEmailAddress(to)) {
        return res.status(400).json({ success: false, error: "INVALID_RECIPIENT", message: "Please provide a valid recipient email address." });
      }
      if (!subject || typeof subject !== "string" || !subject.trim()) {
        return res.status(400).json({ success: false, error: "MISSING_SUBJECT", message: "Email subject is required." });
      }
      if (!html && !text) {
        return res.status(400).json({ success: false, error: "MISSING_CONTENT", message: "Email HTML or text content is required." });
      }

      const result = await emailService.sendTransactionalEmail({
        to: to.trim(),
        subject: subject.trim(),
        html: html ? String(html) : `<p>${String(text || "").replace(/\n/g, "<br/>")}</p>`,
        text: text ? String(text) : undefined,
        category: typeof category === "string" && category.trim() ? category.trim() : "CUSTOM_DISPATCH",
        idempotencyKey: typeof idempotencyKey === "string" ? idempotencyKey.trim() : undefined,
      });

      if (!result.success) {
        const statusCode =
          result.status === "RESEND_NOT_CONFIGURED"
            ? 503
            : result.suppressed
              ? 422
              : 502;
        return res.status(statusCode).json({
          success: false,
          provider: result.provider,
          error: result.status,
          message: result.error || "Failed to dispatch email via Resend.",
        });
      }

      return res.json({
        success: true,
        provider: result.provider,
        id: result.id,
        status: result.status,
        skippedDuplicate: Boolean(result.skippedDuplicate),
        to: to.trim(),
      });
    } catch (error: any) {
      return res.status(500).json({
        success: false,
        error: "EMAIL_INTERNAL_ERROR",
        message: error?.message || "Failed to send email.",
      });
    }
  });

  app.get("/api/email/logs", requireAuth, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const logs = await emailService.getEmailLogs(authReq.userEmail || "", 20);
      return res.json({ success: true, logs });
    } catch (error: any) {
      return res.status(500).json({ success: false, error: error?.message || "Failed to load email logs." });
    }
  });

  app.get("/api/redis/ping", async (_req, res) => {
    try {
      syncRuntimeApiSources();
      if (!apiProviderRegistry.isProviderEnabled("upstash_redis")) {
        return res.status(503).json({ connected: false, error: "PROVIDER_DISABLED", message: "Upstash Redis is currently disabled in the API Registry." });
      }
      if (!isUpstashRedisConfigured()) {
        return res.json({ connected: false, message: "Upstash Redis REST credentials (UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN) not configured." });
      }
      const start = Date.now();
      const pingResult = await redisPing();
      if (pingResult.connected) {
        apiProviderRegistry.recordSuccess("upstash_redis", Date.now() - start);
      } else {
        apiProviderRegistry.recordFailure("upstash_redis", "Ping returned disconnected", Date.now() - start);
      }
      res.json({
        connected: pingResult.connected,
        provider: "Upstash Redis",
        endpoint: pingResult.endpoint,
        tls: true,
        result: pingResult.result,
      });
    } catch (err: any) {
      apiProviderRegistry.recordFailure("upstash_redis", err);
      res.status(500).json({ connected: false, error: err.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Production static serving with performance-optimized Cache-Control headers
    app.use(express.static("dist", {
      maxAge: '1y',
      etag: true,
      lastModified: true,
      setHeaders: (res, path) => {
        if (path.endsWith('.html')) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        } else {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      }
    }));
  }

  // Global Exception interceptor to prevent crash loop and hide internal stacks
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    logger.error({
      category: LogCategory.SERVER,
      event: 'Unhandled server exception occurred',
      ip: req.ip,
      metadata: { method: req.method, path: req.path },
      exception: err
    });

    const statusCode = err.status || err.statusCode || 500;
    res.status(statusCode).json({
      error: err.code || 'INTERNAL_SERVER_ERROR',
      message: (process.env.NODE_ENV !== "production") ? err.message : 'An unexpected security or runtime failure occurred. Please contact administrator.'
    });
  });

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch(err => {
  console.error("CRITICAL: Failed to start server:", err);
  process.exit(1);
});
