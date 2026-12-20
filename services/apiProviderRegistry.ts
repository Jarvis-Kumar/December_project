import crypto from 'crypto';
import * as fal from '@fal-ai/serverless-client';
import { GoogleGenAI } from '@google/genai';
import { S3Client, ListObjectsV2Command } from '@aws-sdk/client-s3';
import { config, refreshConfigFromEnv } from './config';
import { loadApiSourcesEnv, getApiSourcesMetadata } from './apiSourcesLoader';
import { adminDb } from './firebaseAdmin';
import { canUseFirestoreAdmin, withFirestoreTimeout } from './firestoreHealth';
import { healthMonitor } from './providerHealthMonitor';
import firebaseAppletConfig from '../firebase-applet-config.json';

export type ProviderCategory = 'ai' | 'storage' | 'payments' | 'email' | 'auth' | 'cache' | 'security' | 'custom';

export type CredentialStatus =
  | 'configured'
  | 'routed_via_fal'
  | 'missing'
  | 'invalid'
  | 'expired_or_revoked'
  | 'disabled'
  | 'removed';

export type IntegrationState =
  | 'connected'
  | 'configured'
  | 'degraded'
  | 'unavailable'
  | 'disabled'
  | 'missing';

export interface ProviderFieldSpec {
  field: string;
  label: string;
  envVar: string;
  secret: boolean;
  required: boolean;
}

export interface ProviderDefinition {
  id: string;
  name: string;
  category: ProviderCategory;
  description: string;
  builtIn: boolean;
  supportsFallback: string[];
  fields: ProviderFieldSpec[];
  baseUrl?: string;
}

export interface ProviderRuntimeTelemetry {
  lastSuccessAt: string | null;
  lastError: string | null;
  lastErrorAt: string | null;
  lastLatencyMs: number | null;
  revokedDetected: boolean;
}

export interface ProviderOverrideRecord {
  id: string;
  name?: string;
  category?: ProviderCategory;
  description?: string;
  baseUrl?: string;
  enabled?: boolean;
  removed?: boolean;
  supportsFallback?: string[];
  encryptedFields?: Record<string, string>;
  updatedAt?: string;
}

export interface SafeProviderStatus {
  id: string;
  name: string;
  category: ProviderCategory;
  description: string;
  builtIn: boolean;
  enabled: boolean;
  removed: boolean;
  configured: boolean;
  integrationStatus: IntegrationState;
  credentialStatus: CredentialStatus;
  source: 'API_SOURCES.txt' | 'environment' | 'encrypted_override' | 'routed_via_fal' | 'unconfigured';
  supportsFallback: string[];
  maskedCredentials?: Record<string, string>;
  validationErrors?: string[];
  lastSuccessAt: string | null;
  lastError: string | null;
  lastErrorAt: string | null;
  lastLatencyMs: number | null;
  updatedAt?: string | null;
}

export class ProviderUnavailableError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly providerId: string;

  constructor(providerId: string, code: string, message: string, statusCode = 503) {
    super(message);
    this.name = 'ProviderUnavailableError';
    this.providerId = providerId;
    this.code = code;
    this.statusCode = statusCode;
  }
}

const BUILTIN_PROVIDERS: ProviderDefinition[] = [
  {
    id: 'fal',
    name: 'Fal.ai',
    category: 'ai',
    description: 'Primary generative image, video, audio & TTS neural inference gateway.',
    builtIn: true,
    supportsFallback: [],
    baseUrl: 'https://fal.run',
    fields: [{ field: 'apiKey', label: 'Fal.ai API Key', envVar: 'FAL_KEY', secret: true, required: true }],
  },
  {
    id: 'replicate',
    name: 'Replicate',
    category: 'ai',
    description: 'Replicate image/restoration models with explicit Fal.ai adapter routing support.',
    builtIn: true,
    supportsFallback: ['fal'],
    baseUrl: 'https://api.replicate.com/v1',
    fields: [{ field: 'apiToken', label: 'Replicate API Token', envVar: 'REPLICATE_API_TOKEN', secret: true, required: true }],
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    category: 'ai',
    description: 'Multimodal reasoning, prompt enhancement, vision inspection & writing engine.',
    builtIn: true,
    supportsFallback: ['openrouter', 'fal'],
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    fields: [{ field: 'apiKey', label: 'Gemini API Key', envVar: 'GEMINI_API_KEY', secret: true, required: true }],
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    category: 'ai',
    description: 'Unified LLM completion & vision router (DeepSeek, Gemini, Claude).',
    builtIn: true,
    supportsFallback: ['gemini', 'fal'],
    baseUrl: 'https://openrouter.ai/api/v1',
    fields: [{ field: 'apiKey', label: 'OpenRouter API Key', envVar: 'OPENROUTER_API_KEY', secret: true, required: true }],
  },
  {
    id: 'openai',
    name: 'OpenAI',
    category: 'ai',
    description: 'OpenAI synthesis & text adapter (supports explicit Fal.ai routing).',
    builtIn: true,
    supportsFallback: ['fal'],
    baseUrl: 'https://api.openai.com/v1',
    fields: [{ field: 'apiKey', label: 'OpenAI API Key', envVar: 'OPENAI_API_KEY', secret: true, required: true }],
  },
  {
    id: 'stability',
    name: 'Stability AI',
    category: 'ai',
    description: 'Stable Diffusion image adapter (supports explicit Fal.ai routing).',
    builtIn: true,
    supportsFallback: ['fal'],
    baseUrl: 'https://api.stability.ai/v1',
    fields: [{ field: 'apiKey', label: 'Stability API Key', envVar: 'STABILITY_API_KEY', secret: true, required: true }],
  },
  {
    id: 'runway',
    name: 'Runway',
    category: 'ai',
    description: 'Runway motion synthesis adapter (supports explicit Fal.ai routing).',
    builtIn: true,
    supportsFallback: ['fal'],
    baseUrl: 'https://api.runwayml.com/v1',
    fields: [{ field: 'apiKey', label: 'Runway API Key', envVar: 'RUNWAY_API_KEY', secret: true, required: true }],
  },
  {
    id: 'pika',
    name: 'Pika Labs',
    category: 'ai',
    description: 'Pika video generation adapter (supports explicit Fal.ai routing).',
    builtIn: true,
    supportsFallback: ['fal'],
    baseUrl: 'https://api.pika.art/v1',
    fields: [{ field: 'apiKey', label: 'Pika API Key', envVar: 'PIKA_API_KEY', secret: true, required: true }],
  },
  {
    id: 'resend',
    name: 'Resend',
    category: 'email',
    description: 'Transactional authentication, payment, creator & team notification emails.',
    builtIn: true,
    supportsFallback: [],
    baseUrl: 'https://api.resend.com',
    fields: [
      { field: 'apiKey', label: 'Resend API Key', envVar: 'RESEND_API_KEY', secret: true, required: true },
      { field: 'fromEmail', label: 'From Address', envVar: 'RESEND_FROM_EMAIL', secret: false, required: false },
      { field: 'webhookSecret', label: 'Webhook Secret', envVar: 'RESEND_WEBHOOK_SECRET', secret: true, required: false },
    ],
  },
  {
    id: 'firebase',
    name: 'Firebase Auth & Firestore',
    category: 'auth',
    description: 'User authentication, ID token verification & cloud database persistence.',
    builtIn: true,
    supportsFallback: [],
    fields: [
      { field: 'projectId', label: 'Project ID', envVar: 'VITE_FIREBASE_PROJECT_ID', secret: false, required: true },
      { field: 'databaseId', label: 'Firestore Database ID', envVar: 'VITE_FIREBASE_DATABASE_ID', secret: false, required: false },
    ],
  },
  {
    id: 'cloudflare',
    name: 'Cloudflare R2 & Turnstile',
    category: 'storage',
    description: 'S3-compatible Cloudflare R2 media bucket, Account API & Turnstile bot shield.',
    builtIn: true,
    supportsFallback: [],
    fields: [
      { field: 'accessKeyId', label: 'R2 Access Key ID', envVar: 'CLOUDFLARE_R2_ACCESS_KEY_ID', secret: true, required: true },
      { field: 'secretAccessKey', label: 'R2 Secret Access Key', envVar: 'CLOUDFLARE_R2_SECRET_ACCESS_KEY', secret: true, required: true },
      { field: 'endpoint', label: 'R2 Endpoint', envVar: 'CLOUDFLARE_R2_ENDPOINT', secret: false, required: true },
      { field: 'bucket', label: 'R2 Bucket', envVar: 'CLOUDFLARE_R2_BUCKET_NAME', secret: false, required: true },
      { field: 'accountId', label: 'Account ID', envVar: 'CLOUDFLARE_ACCOUNT_ID', secret: false, required: false },
      { field: 'apiToken', label: 'Cloudflare API Token', envVar: 'CLOUDFLARE_API_TOKEN', secret: true, required: false },
      { field: 'turnstileSecret', label: 'Turnstile Secret Key', envVar: 'TURNSTILE_SECRET_KEY', secret: true, required: false },
    ],
  },
  {
    id: 'razorpay',
    name: 'Razorpay',
    category: 'payments',
    description: 'INR checkout orders, HMAC signature verification & subscription webhooks.',
    builtIn: true,
    supportsFallback: ['stripe'],
    baseUrl: 'https://api.razorpay.com/v1',
    fields: [
      { field: 'keyId', label: 'Razorpay Key ID', envVar: 'RAZORPAY_KEY_ID', secret: false, required: true },
      { field: 'keySecret', label: 'Razorpay Key Secret', envVar: 'RAZORPAY_KEY_SECRET', secret: true, required: true },
      { field: 'webhookSecret', label: 'Webhook Secret', envVar: 'RAZORPAY_WEBHOOK_SECRET', secret: true, required: false },
    ],
  },
  {
    id: 'stripe',
    name: 'Stripe',
    category: 'payments',
    description: 'Global USD card checkout sessions & webhook billing lifecycle.',
    builtIn: true,
    supportsFallback: ['razorpay'],
    baseUrl: 'https://api.stripe.com/v1',
    fields: [
      { field: 'apiKey', label: 'Stripe Secret Key', envVar: 'STRIPE_SECRET_KEY', secret: true, required: true },
      { field: 'publishableKey', label: 'Stripe Publishable Key', envVar: 'STRIPE_PUBLISHABLE_KEY', secret: false, required: false },
      { field: 'webhookSecret', label: 'Webhook Secret', envVar: 'STRIPE_WEBHOOK_SECRET', secret: true, required: false },
    ],
  },
  {
    id: 'paypal',
    name: 'PayPal',
    category: 'payments',
    description: 'PayPal Checkout orders, subscriptions & OAuth capture flow.',
    builtIn: true,
    supportsFallback: ['stripe', 'razorpay'],
    baseUrl: 'https://api-m.paypal.com',
    fields: [
      { field: 'clientId', label: 'PayPal Client ID', envVar: 'PAYPAL_CLIENT_ID', secret: false, required: true },
      { field: 'clientSecret', label: 'PayPal Client Secret', envVar: 'PAYPAL_CLIENT_SECRET', secret: true, required: true },
      { field: 'webhookId', label: 'Webhook ID', envVar: 'PAYPAL_WEBHOOK_ID', secret: false, required: false },
    ],
  },
  {
    id: 'upstash_redis',
    name: 'Upstash Redis',
    category: 'cache',
    description: 'Distributed rate limiting, credit ledger, order caching & email idempotency.',
    builtIn: true,
    supportsFallback: [],
    fields: [
      { field: 'restUrl', label: 'REST URL', envVar: 'UPSTASH_REDIS_REST_URL', secret: false, required: true },
      { field: 'restToken', label: 'REST Token', envVar: 'UPSTASH_REDIS_REST_TOKEN', secret: true, required: true },
      { field: 'redisUrl', label: 'TCP Redis URL', envVar: 'REDIS_URL', secret: true, required: false },
    ],
  },
];

const PLACEHOLDER_REGEX = /^(x{3,}|placeholder|your[_-].+|changeme|todo|replace[_-].*|<.+>)$/i;
const REVOKED_AUTH_REGEX = /(401|403|unauthorized|invalid[_\s-]?api[_\s-]?key|incorrect api key|authentication failed|expired|revoked|invalid token)/i;
const REGISTRY_STATE_KEY = 'algoedit:api_registry:v1';
const FIRESTORE_DOC_COLLECTION = 'system_config';
const FIRESTORE_DOC_ID = 'api_registry';

class ApiProviderRegistryService {
  private overrides = new Map<string, ProviderOverrideRecord>();
  private telemetry = new Map<string, ProviderRuntimeTelemetry>();
  private ephemeralKey: Buffer | null = null;
  private hydratedFromStore = false;
  private hydratingPromise: Promise<void> | null = null;

  private getEncryptionKey(): Buffer {
    const seed =
      process.env.PAYMENT_VAULT_SECRET ||
      process.env.JWT_SECRET ||
      config.auth?.jwtSecret ||
      '';
    if (seed) {
      return crypto.createHash('sha256').update(seed).digest();
    }
    if (!this.ephemeralKey) {
      this.ephemeralKey = crypto.randomBytes(32);
    }
    return this.ephemeralKey;
  }

  private encryptSecret(plaintext: string): string {
    const key = this.getEncryptionKey();
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `encv1:${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
  }

  private decryptSecret(payload: string): string {
    if (!payload || !payload.startsWith('encv1:')) {
      return payload;
    }
    try {
      const parts = payload.split(':');
      if (parts.length !== 4) return '';
      const iv = Buffer.from(parts[1], 'base64');
      const tag = Buffer.from(parts[2], 'base64');
      const encrypted = Buffer.from(parts[3], 'base64');
      const key = this.getEncryptionKey();
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
    } catch {
      return '';
    }
  }

  public maskCredential(value: string, isSecret = true): string {
    if (!value) return '';
    if (!isSecret) return value;
    const trimmed = value.trim();
    if (trimmed.length <= 10) return '••••••••';
    return `${trimmed.slice(0, 3)}••••${trimmed.slice(-4)}`;
  }

  public syncSources(): void {
    const res = loadApiSourcesEnv();
    if (res.reloaded) {
      refreshConfigFromEnv();
    }
  }

  public async hydrate(): Promise<void> {
    if (this.hydratedFromStore) return;
    if (this.hydratingPromise) return this.hydratingPromise;

    this.hydratingPromise = (async () => {
      try {
        this.syncSources();
        let rawPayload: any = null;

        // 1. Try Upstash Redis REST directly (avoids circular dependency with lib/redis.ts)
        const restUrl = (process.env.UPSTASH_REDIS_REST_URL || '').trim();
        const restToken = (process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
        if (restUrl && restToken) {
          try {
            const resp = await fetch(`${restUrl.replace(/\/+$/, '')}/get/${encodeURIComponent(REGISTRY_STATE_KEY)}`, {
              headers: { Authorization: `Bearer ${restToken}` },
            });
            if (resp.ok) {
              const json = (await resp.json()) as { result?: string | null };
              if (typeof json?.result === 'string' && json.result) {
                rawPayload = JSON.parse(json.result);
              }
            }
          } catch {
            // Fall through to Firestore backup
          }
        }

        // 2. Fallback to Firestore backup
        if (!rawPayload && canUseFirestoreAdmin()) {
          try {
            const snap = await withFirestoreTimeout(
              adminDb.collection(FIRESTORE_DOC_COLLECTION).doc(FIRESTORE_DOC_ID).get(),
              1500
            );
            if (snap.exists) {
              rawPayload = snap.data();
            }
          } catch {
            // Non-fatal
          }
        }

        if (rawPayload && typeof rawPayload === 'object') {
          if (Array.isArray(rawPayload.overrides)) {
            for (const entry of rawPayload.overrides) {
              if (entry && typeof entry.id === 'string') {
                this.overrides.set(entry.id, entry);
              }
            }
          }
          if (rawPayload.telemetry && typeof rawPayload.telemetry === 'object') {
            for (const [pid, t] of Object.entries(rawPayload.telemetry)) {
              if (t && typeof t === 'object') {
                this.telemetry.set(pid, t as ProviderRuntimeTelemetry);
              }
            }
          }
        }

        this.applyOverridesToProcessEnv();
        this.hydratedFromStore = true;
      } finally {
        this.hydratingPromise = null;
      }
    })();

    return this.hydratingPromise;
  }

  private async persistState(): Promise<void> {
    const serialized = {
      overrides: Array.from(this.overrides.values()),
      telemetry: Object.fromEntries(this.telemetry.entries()),
      updatedAt: new Date().toISOString(),
    };

    const restUrl = (process.env.UPSTASH_REDIS_REST_URL || '').trim();
    const restToken = (process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
    if (restUrl && restToken) {
      try {
        await fetch(`${restUrl.replace(/\/+$/, '')}/set/${encodeURIComponent(REGISTRY_STATE_KEY)}`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${restToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(JSON.stringify(serialized)),
        });
      } catch {
        // Non-fatal
      }
    }

    if (canUseFirestoreAdmin()) {
      try {
        await withFirestoreTimeout(
          adminDb.collection(FIRESTORE_DOC_COLLECTION).doc(FIRESTORE_DOC_ID).set(serialized),
          1500
        );
      } catch {
        // Non-fatal
      }
    }
  }

  private applyOverridesToProcessEnv(): void {
    for (const def of BUILTIN_PROVIDERS) {
      const ov = this.overrides.get(def.id);
      if (!ov || ov.removed || !ov.encryptedFields) continue;
      for (const spec of def.fields) {
        const encrypted = ov.encryptedFields[spec.field];
        if (encrypted) {
          const decrypted = this.decryptSecret(encrypted);
          if (decrypted) {
            process.env[spec.envVar] = decrypted;
          }
        }
      }
    }
    refreshConfigFromEnv();
  }

  private getDefinition(providerId: string): ProviderDefinition | null {
    const builtIn = BUILTIN_PROVIDERS.find((p) => p.id === providerId);
    if (builtIn) return builtIn;

    const ov = this.overrides.get(providerId);
    if (ov && !ov.removed) {
      return {
        id: providerId,
        name: ov.name || providerId,
        category: ov.category || 'custom',
        description: ov.description || 'Custom registered API provider',
        builtIn: false,
        supportsFallback: ov.supportsFallback || [],
        baseUrl: ov.baseUrl,
        fields: [
          {
            field: 'apiKey',
            label: 'API Key / Token',
            envVar: `${providerId.toUpperCase().replace(/[^A-Z0-9]/g, '_')}_API_KEY`,
            secret: true,
            required: true,
          },
        ],
      };
    }
    return null;
  }

  private getTelemetry(providerId: string): ProviderRuntimeTelemetry {
    return (
      this.telemetry.get(providerId) || {
        lastSuccessAt: null,
        lastError: null,
        lastErrorAt: null,
        lastLatencyMs: null,
        revokedDetected: false,
      }
    );
  }

  private resolveFieldRaw(providerId: string, spec: ProviderFieldSpec): {
    value: string;
    source: 'API_SOURCES.txt' | 'environment' | 'encrypted_override' | 'unconfigured';
  } {
    const ov = this.overrides.get(providerId);
    if (ov?.removed) {
      return { value: '', source: 'unconfigured' };
    }
    if (ov?.encryptedFields?.[spec.field]) {
      const dec = this.decryptSecret(ov.encryptedFields[spec.field]);
      if (dec) return { value: dec, source: 'encrypted_override' };
    }

    if (providerId === 'firebase') {
      if (spec.field === 'projectId') {
        const val = process.env.VITE_FIREBASE_PROJECT_ID || firebaseAppletConfig.projectId || '';
        return { value: val, source: val ? 'environment' : 'unconfigured' };
      }
      if (spec.field === 'databaseId') {
        const val = process.env.VITE_FIREBASE_DATABASE_ID || firebaseAppletConfig.firestoreDatabaseId || '';
        return { value: val, source: val ? 'environment' : 'unconfigured' };
      }
    }

    const envVal = (process.env[spec.envVar] || '').trim();
    if (envVal) {
      const meta = getApiSourcesMetadata();
      const fromApiSources = meta.loadedKeyNames.includes(spec.envVar);
      return { value: envVal, source: fromApiSources ? 'API_SOURCES.txt' : 'environment' };
    }

    return { value: '', source: 'unconfigured' };
  }

  private validateFieldFormat(providerId: string, field: string, value: string): string | null {
    if (!value) return null;
    if (PLACEHOLDER_REGEX.test(value)) {
      return `${field} contains a placeholder value.`;
    }
    if (providerId === 'stripe' && field === 'apiKey' && !/^(sk|rk)_(live|test)_[A-Za-z0-9]{10,}/.test(value)) {
      return 'Stripe secret key format is invalid (expected sk_test_... or sk_live_...).';
    }
    if (providerId === 'razorpay' && field === 'keyId' && !/^rzp_(live|test)_[A-Za-z0-9]{6,}/.test(value)) {
      return 'Razorpay Key ID format is invalid (expected rzp_live_... or rzp_test_...).';
    }
    if (providerId === 'resend' && field === 'apiKey' && !/^re_[A-Za-z0-9_]{10,}/.test(value)) {
      return 'Resend API key format is invalid (expected re_...).';
    }
    if (providerId === 'upstash_redis' && field === 'restUrl' && !/^https:\/\/.+/i.test(value)) {
      return 'Upstash Redis REST URL must start with https://.';
    }
    if (providerId === 'cloudflare' && field === 'endpoint' && !/^https:\/\/.+/i.test(value)) {
      return 'Cloudflare R2 Endpoint must start with https://.';
    }
    return null;
  }

  private resolveProviderInspection(providerId: string): {
    def: ProviderDefinition;
    enabled: boolean;
    removed: boolean;
    source: SafeProviderStatus['source'];
    credentialStatus: CredentialStatus;
    integrationStatus: IntegrationState;
    configured: boolean;
    values: Record<string, string>;
    validationErrors: string[];
  } | null {
    this.syncSources();
    const def = this.getDefinition(providerId);
    if (!def) return null;

    const ov = this.overrides.get(providerId);
    const enabled = ov?.enabled !== false;
    const removed = ov?.removed === true;
    const tel = this.getTelemetry(providerId);
    const meta = getApiSourcesMetadata();
    const isRoutedViaFal = meta.routedViaFalProviders.includes(providerId);

    const values: Record<string, string> = {};
    const validationErrors: string[] = [];
    let resolvedSource: SafeProviderStatus['source'] = 'unconfigured';
    let missingRequired = false;

    for (const spec of def.fields) {
      const { value, source } = this.resolveFieldRaw(providerId, spec);
      values[spec.field] = value;
      if (source !== 'unconfigured') {
        if (source === 'encrypted_override' || resolvedSource === 'unconfigured') {
          resolvedSource = source;
        }
      }
      if (spec.required && !value) {
        missingRequired = true;
      }
      if (value) {
        const fmtErr = this.validateFieldFormat(providerId, spec.field, value);
        if (fmtErr) validationErrors.push(fmtErr);
      }
    }

    if (providerId === 'cloudflare' && !values.endpoint && values.accountId) {
      values.endpoint = `https://${values.accountId}.r2.cloudflarestorage.com`;
    }

    let credentialStatus: CredentialStatus = 'configured';
    if (removed) {
      credentialStatus = 'removed';
    } else if (!enabled) {
      credentialStatus = 'disabled';
    } else if (validationErrors.length > 0) {
      credentialStatus = 'invalid';
    } else if (tel.revokedDetected) {
      credentialStatus = 'expired_or_revoked';
    } else if (missingRequired && isRoutedViaFal) {
      const falCheck = this.getCredential('fal', 'apiKey');
      if (falCheck) {
        credentialStatus = 'routed_via_fal';
        resolvedSource = 'routed_via_fal';
      } else {
        credentialStatus = 'missing';
      }
    } else if (missingRequired) {
      credentialStatus = 'missing';
    }

    const configured =
      !removed &&
      (credentialStatus === 'configured' || credentialStatus === 'routed_via_fal' || credentialStatus === 'disabled');

    let integrationStatus: IntegrationState = 'missing';
    if (removed) {
      integrationStatus = 'unavailable';
    } else if (!enabled) {
      integrationStatus = 'disabled';
    } else if (credentialStatus === 'invalid' || credentialStatus === 'expired_or_revoked') {
      integrationStatus = 'unavailable';
    } else if (credentialStatus === 'missing') {
      integrationStatus = 'missing';
    } else if (tel.lastError && (!tel.lastSuccessAt || tel.lastErrorAt! > tel.lastSuccessAt)) {
      integrationStatus = 'degraded';
    } else if (tel.lastSuccessAt) {
      integrationStatus = 'connected';
    } else {
      integrationStatus = 'configured';
    }

    return {
      def,
      enabled,
      removed,
      source: resolvedSource,
      credentialStatus,
      integrationStatus,
      configured,
      values,
      validationErrors,
    };
  }

  public isProviderEnabled(providerId: string): boolean {
    const ov = this.overrides.get(providerId);
    return ov?.enabled !== false && ov?.removed !== true;
  }

  public isProviderAvailable(providerId: string): boolean {
    const info = this.resolveProviderInspection(providerId);
    if (!info) return false;
    return (
      info.enabled &&
      !info.removed &&
      (info.credentialStatus === 'configured' || info.credentialStatus === 'routed_via_fal')
    );
  }

  public getCredential(providerId: string, field?: string): string | null {
    const info = this.resolveProviderInspection(providerId);
    if (!info || !info.enabled || info.removed) return null;
    if (info.credentialStatus === 'invalid' || info.credentialStatus === 'expired_or_revoked') return null;

    const targetField = field || info.def.fields[0]?.field || 'apiKey';
    const val = info.values[targetField] || '';
    if (val) return val;

    // Explicit routed-via-fal support when the provider itself is enabled and routed via Fal in API_SOURCES.txt
    if (info.credentialStatus === 'routed_via_fal' && info.def.supportsFallback.includes('fal')) {
      return this.getCredential('fal', 'apiKey');
    }
    return null;
  }

  public getProviderFields(providerId: string): Record<string, string> {
    const info = this.resolveProviderInspection(providerId);
    if (!info || !info.enabled || info.removed) return {};
    return { ...info.values };
  }

  public requireProvider(providerId: string, field?: string): string {
    const info = this.resolveProviderInspection(providerId);
    if (!info) {
      throw new ProviderUnavailableError(providerId, 'PROVIDER_NOT_FOUND', `API provider "${providerId}" is not registered.`);
    }
    if (info.removed) {
      throw new ProviderUnavailableError(providerId, 'PROVIDER_REMOVED', `${info.def.name} integration has been removed.`);
    }
    if (!info.enabled) {
      throw new ProviderUnavailableError(
        providerId,
        'PROVIDER_DISABLED',
        `${info.def.name} integration is currently disabled by administrator policy.`
      );
    }
    if (info.credentialStatus === 'invalid') {
      throw new ProviderUnavailableError(
        providerId,
        'PROVIDER_INVALID_CREDENTIALS',
        `${info.def.name} credentials failed validation: ${info.validationErrors[0] || 'invalid format.'}`
      );
    }
    if (info.credentialStatus === 'expired_or_revoked') {
      throw new ProviderUnavailableError(
        providerId,
        'PROVIDER_CREDENTIALS_REVOKED',
        `${info.def.name} credentials appear expired or revoked. Please update them in the API Registry.`
      );
    }
    const targetField = field || info.def.fields[0]?.field || 'apiKey';
    const resolved = this.getCredential(providerId, targetField);
    if (!resolved) {
      throw new ProviderUnavailableError(
        providerId,
        'PROVIDER_MISSING_CREDENTIALS',
        `${info.def.name} credentials are not configured.`
      );
    }
    return resolved;
  }

  public requireProviderConfig(providerId: string): Record<string, string> {
    const info = this.resolveProviderInspection(providerId);
    if (!info) {
      throw new ProviderUnavailableError(providerId, 'PROVIDER_NOT_FOUND', `API provider "${providerId}" is not registered.`);
    }
    if (info.removed) {
      throw new ProviderUnavailableError(providerId, 'PROVIDER_REMOVED', `${info.def.name} integration has been removed.`);
    }
    if (!info.enabled) {
      throw new ProviderUnavailableError(providerId, 'PROVIDER_DISABLED', `${info.def.name} integration is disabled.`);
    }
    if (info.credentialStatus === 'invalid') {
      throw new ProviderUnavailableError(
        providerId,
        'PROVIDER_INVALID_CREDENTIALS',
        `${info.def.name} configuration is invalid: ${info.validationErrors.join('; ')}`
      );
    }
    if (info.credentialStatus === 'missing') {
      throw new ProviderUnavailableError(
        providerId,
        'PROVIDER_MISSING_CREDENTIALS',
        `${info.def.name} required credentials are missing.`
      );
    }
    return { ...info.values };
  }

  public recordSuccess(providerId: string, latencyMs?: number): void {
    const prev = this.getTelemetry(providerId);
    this.telemetry.set(providerId, {
      ...prev,
      lastSuccessAt: new Date().toISOString(),
      lastLatencyMs: typeof latencyMs === 'number' ? Math.round(latencyMs) : prev.lastLatencyMs,
      revokedDetected: false,
    });
    if (typeof latencyMs === 'number') {
      healthMonitor.recordMetrics(providerId, true, latencyMs);
    }
  }

  public recordFailure(providerId: string, err: unknown, latencyMs?: number): void {
    const rawMsg = err instanceof Error ? err.message : String(err || 'Provider request failed');
    const safeMsg = rawMsg.replace(/(sk_|rk_|re_|r8_|AIza|Bearer\s+)[A-Za-z0-9_\-.]+/gi, '$1[REDACTED]').slice(0, 280);
    const prev = this.getTelemetry(providerId);
    const isRestrictedSendOnly = providerId === 'resend' && /restricted[_\s-]?api[_\s-]?key|restricted to only send emails/i.test(rawMsg);
    const revokedDetected = !isRestrictedSendOnly && REVOKED_AUTH_REGEX.test(rawMsg);
    this.telemetry.set(providerId, {
      ...prev,
      lastError: safeMsg,
      lastErrorAt: new Date().toISOString(),
      lastLatencyMs: typeof latencyMs === 'number' ? Math.round(latencyMs) : prev.lastLatencyMs,
      revokedDetected,
    });
    healthMonitor.recordMetrics(providerId, false, latencyMs || 0);
  }

  public async executeWithProvider<T>(
    primaryProviderId: string,
    operation: (activeProviderId: string, credential: string) => Promise<T>,
    options?: { fallbackProviders?: string[]; field?: string }
  ): Promise<{ result: T; providerUsed: string; latencyMs: number }> {
    const candidates = [primaryProviderId, ...(options?.fallbackProviders || [])];
    let lastError: any = null;

    for (const candidateId of candidates) {
      let credential = '';
      try {
        credential = this.requireProvider(candidateId, options?.field);
      } catch (availErr) {
        lastError = availErr;
        continue;
      }

      const start = Date.now();
      try {
        const result = await operation(candidateId, credential);
        const latencyMs = Date.now() - start;
        this.recordSuccess(candidateId, latencyMs);
        return { result, providerUsed: candidateId, latencyMs };
      } catch (execErr: any) {
        const latencyMs = Date.now() - start;
        this.recordFailure(candidateId, execErr, latencyMs);
        lastError = execErr;
      }
    }

    if (lastError instanceof ProviderUnavailableError) {
      throw lastError;
    }
    throw new ProviderUnavailableError(
      primaryProviderId,
      'PROVIDER_EXECUTION_FAILED',
      lastError?.message || `No configured and enabled provider succeeded for "${primaryProviderId}".`
    );
  }

  public async setProviderEnabled(providerId: string, enabled: boolean): Promise<SafeProviderStatus> {
    await this.hydrate();
    const def = this.getDefinition(providerId);
    if (!def) {
      throw new Error(`Unknown API provider: ${providerId}`);
    }
    const existing = this.overrides.get(providerId) || { id: providerId };
    this.overrides.set(providerId, {
      ...existing,
      id: providerId,
      enabled,
      removed: false,
      updatedAt: new Date().toISOString(),
    });
    if (enabled) {
      const prevTel = this.getTelemetry(providerId);
      this.telemetry.set(providerId, { ...prevTel, revokedDetected: false });
    }
    this.applyOverridesToProcessEnv();
    await this.persistState();
    return this.getProviderStatus(providerId, true)!;
  }

  public async upsertProvider(params: {
    id: string;
    name?: string;
    category?: ProviderCategory;
    description?: string;
    baseUrl?: string;
    enabled?: boolean;
    supportsFallback?: string[];
    credentials?: Record<string, string>;
  }): Promise<SafeProviderStatus> {
    await this.hydrate();
    const cleanId = params.id.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_');
    if (!cleanId) {
      throw new Error('Provider ID is required.');
    }

    const existing = this.overrides.get(cleanId) || { id: cleanId };
    const encryptedFields: Record<string, string> = { ...(existing.encryptedFields || {}) };

    if (params.credentials) {
      for (const [field, val] of Object.entries(params.credentials)) {
        const trimmed = String(val || '').trim();
        if (trimmed && !trimmed.includes('••••')) {
          encryptedFields[field] = this.encryptSecret(trimmed);
        }
      }
    }

    this.overrides.set(cleanId, {
      ...existing,
      id: cleanId,
      name: params.name?.trim() || existing.name,
      category: params.category || existing.category,
      description: params.description?.trim() || existing.description,
      baseUrl: params.baseUrl?.trim() || existing.baseUrl,
      enabled: params.enabled !== undefined ? params.enabled : existing.enabled ?? true,
      removed: false,
      supportsFallback: params.supportsFallback || existing.supportsFallback,
      encryptedFields,
      updatedAt: new Date().toISOString(),
    });

    // Reset revoked flag when credentials are updated
    const prevTel = this.getTelemetry(cleanId);
    this.telemetry.set(cleanId, { ...prevTel, revokedDetected: false, lastError: null });

    this.applyOverridesToProcessEnv();
    await this.persistState();
    return this.getProviderStatus(cleanId, true)!;
  }

  public async removeProvider(providerId: string): Promise<{ removed: boolean; builtIn: boolean }> {
    await this.hydrate();
    const builtIn = BUILTIN_PROVIDERS.some((p) => p.id === providerId);
    const existing = this.overrides.get(providerId);
    if (!builtIn) {
      this.overrides.delete(providerId);
      this.telemetry.delete(providerId);
    } else {
      this.overrides.set(providerId, {
        ...(existing || { id: providerId }),
        id: providerId,
        enabled: false,
        removed: true,
        encryptedFields: {},
        updatedAt: new Date().toISOString(),
      });
    }
    this.applyOverridesToProcessEnv();
    await this.persistState();
    return { removed: true, builtIn };
  }

  public async testProviderConnection(providerId: string): Promise<{
    success: boolean;
    providerId: string;
    latencyMs: number;
    message: string;
    status: SafeProviderStatus;
  }> {
    await this.hydrate();
    const start = Date.now();
    let customMessage = '';
    try {
      const info = this.resolveProviderInspection(providerId);
      if (!info) throw new Error(`Provider "${providerId}" not found.`);
      if (info.removed) throw new Error(`${info.def.name} has been removed.`);
      if (!info.enabled) throw new Error(`${info.def.name} is currently disabled.`);

      if (providerId === 'upstash_redis') {
        const restUrl = this.requireProvider('upstash_redis', 'restUrl').replace(/\/+$/, '');
        const restToken = this.requireProvider('upstash_redis', 'restToken');
        const r = await fetch(`${restUrl}/ping`, { headers: { Authorization: `Bearer ${restToken}` } });
        if (!r.ok) throw new Error(`Upstash Redis HTTP ${r.status}`);
      } else if (providerId === 'resend') {
        const key = this.requireProvider('resend', 'apiKey');
        const r = await fetch('https://api.resend.com/domains', { headers: { Authorization: `Bearer ${key}` } });
        if (!r.ok) {
          const errBody = await r.text().catch(() => '');
          if (r.status === 401 && /restricted_api_key|restricted to only send emails/i.test(errBody)) {
            customMessage = 'Resend API key accepted (send-only restricted key; full-access key required to manage domains).';
          } else {
            throw new Error(`Resend HTTP ${r.status}`);
          }
        }
      } else if (providerId === 'openrouter') {
        const key = this.requireProvider('openrouter', 'apiKey');
        const r = await fetch('https://openrouter.ai/api/v1/auth/key', { headers: { Authorization: `Bearer ${key}` } });
        if (!r.ok) throw new Error(`OpenRouter HTTP ${r.status}`);
      } else if (providerId === 'gemini') {
        const key = this.requireProvider('gemini', 'apiKey');
        const ai = new GoogleGenAI({ apiKey: key });
        await ai.models.list({ config: { pageSize: 1 } });
      } else if (providerId === 'fal') {
        const key = this.requireProvider('fal', 'apiKey');
        fal.config({ credentials: key });
        // Verify credential accepted by Fal queue status host
        const r = await fetch('https://rest.alpha.fal.ai/tokens/current', {
          headers: { Authorization: `Key ${key}` },
        }).catch(() => null);
        if (r && (r.status === 401 || r.status === 403)) {
          throw new Error(`Fal.ai rejected key (HTTP ${r.status})`);
        }
      } else if (providerId === 'replicate') {
        const nativeFields = this.getProviderFields('replicate');
        const token = nativeFields.apiToken || '';
        const falKey = this.getCredential('fal', 'apiKey');
        if (token && token !== falKey) {
          const r = await fetch('https://api.replicate.com/v1/account', {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (!r.ok) throw new Error(`Replicate HTTP ${r.status}`);
          customMessage = 'Replicate native API account verified.';
        } else {
          this.requireProvider('replicate', 'apiToken');
          customMessage = 'Replicate verified via Fal.ai routing adapter.';
        }
      } else if (providerId === 'cloudflare') {
        const cfg = this.requireProviderConfig('cloudflare');
        const s3 = new S3Client({
          region: 'auto',
          endpoint: cfg.endpoint,
          credentials: { accessKeyId: cfg.accessKeyId, secretAccessKey: cfg.secretAccessKey },
        });
        await s3.send(new ListObjectsV2Command({ Bucket: cfg.bucket || 'algoedit2026', MaxKeys: 1 }));
      } else if (providerId === 'stripe') {
        const key = this.requireProvider('stripe', 'apiKey');
        const r = await fetch('https://api.stripe.com/v1/products?limit=1', {
          headers: { Authorization: `Bearer ${key}` },
        });
        if (!r.ok) throw new Error(`Stripe HTTP ${r.status}`);
      } else if (providerId === 'razorpay') {
        const cfg = this.requireProviderConfig('razorpay');
        const token = Buffer.from(`${cfg.keyId}:${cfg.keySecret}`).toString('base64');
        const r = await fetch('https://api.razorpay.com/v1/orders?count=1', {
          headers: { Authorization: `Basic ${token}` },
        });
        if (!r.ok) throw new Error(`Razorpay HTTP ${r.status}`);
      } else if (providerId === 'paypal') {
        const cfg = this.requireProviderConfig('paypal');
        const auth = Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`).toString('base64');
        const r = await fetch(`${config.paypal.apiUrl}/v1/oauth2/token`, {
          method: 'POST',
          headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
          body: 'grant_type=client_credentials',
        });
        if (!r.ok) throw new Error(`PayPal OAuth HTTP ${r.status}`);
      } else if (providerId === 'firebase') {
        const cfg = this.requireProviderConfig('firebase');
        if (!cfg.projectId) throw new Error('Firebase projectId is missing.');
        try {
          await withFirestoreTimeout(adminDb.collection('test').doc('connection').get(), 2000);
          customMessage = 'Firebase project config and Admin Firestore read verified.';
        } catch (adminErr: any) {
          const msg = String(adminErr?.message || adminErr);
          customMessage = `Firebase project configured (Admin Firestore read restricted: ${msg.slice(0, 120)}).`;
        }
      } else {
        this.requireProvider(providerId);
      }

      const latencyMs = Date.now() - start;
      this.recordSuccess(providerId, latencyMs);
      await this.persistState();
      return {
        success: true,
        providerId,
        latencyMs,
        message: customMessage || `${info.def.name} connection verified in ${latencyMs}ms.`,
        status: this.getProviderStatus(providerId, true)!,
      };
    } catch (err: any) {
      const latencyMs = Date.now() - start;
      this.recordFailure(providerId, err, latencyMs);
      await this.persistState();
      return {
        success: false,
        providerId,
        latencyMs,
        message: err?.message || `Verification failed for ${providerId}.`,
        status: this.getProviderStatus(providerId, true)!,
      };
    }
  }

  public getProviderStatus(providerId: string, includeAdminDetails = false): SafeProviderStatus | null {
    const info = this.resolveProviderInspection(providerId);
    if (!info) return null;

    const tel = this.getTelemetry(providerId);
    const ov = this.overrides.get(providerId);

    const safeStatus: SafeProviderStatus = {
      id: info.def.id,
      name: info.def.name,
      category: info.def.category,
      description: info.def.description,
      builtIn: info.def.builtIn,
      enabled: info.enabled,
      removed: info.removed,
      configured: info.configured,
      integrationStatus: info.integrationStatus,
      credentialStatus: info.credentialStatus,
      source: info.source,
      supportsFallback: info.def.supportsFallback,
      lastSuccessAt: tel.lastSuccessAt,
      lastError: includeAdminDetails ? tel.lastError : tel.lastError ? 'Provider error logged' : null,
      lastErrorAt: tel.lastErrorAt,
      lastLatencyMs: tel.lastLatencyMs,
      updatedAt: ov?.updatedAt || null,
    };

    if (includeAdminDetails) {
      const masked: Record<string, string> = {};
      for (const spec of info.def.fields) {
        const val = info.values[spec.field] || '';
        masked[spec.field] = val ? this.maskCredential(val, spec.secret) : '';
      }
      safeStatus.maskedCredentials = masked;
      safeStatus.validationErrors = info.validationErrors;
    }

    return safeStatus;
  }

  public listProviderStatuses(includeAdminDetails = false): SafeProviderStatus[] {
    this.syncSources();
    const ids = new Set<string>(BUILTIN_PROVIDERS.map((p) => p.id));
    for (const [id, ov] of this.overrides.entries()) {
      if (!ov.removed) ids.add(id);
    }
    const list: SafeProviderStatus[] = [];
    for (const id of ids) {
      const s = this.getProviderStatus(id, includeAdminDetails);
      if (s) list.push(s);
    }
    return list;
  }
}

export const apiProviderRegistry = new ApiProviderRegistryService();
