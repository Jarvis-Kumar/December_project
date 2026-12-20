import fs from 'fs';
import path from 'path';

const loadedFromApiSources = new Set<string>();
const routedViaFalLabels = new Set<string>();
const sourceLineLabels = new Map<string, string>();
let lastLoadedMtimeMs = -1;
let detectedFirebaseProjectId = '';
let detectedFirebaseConfig: Record<string, string> = {};
let apiSourcesFileExists = false;

const IGNORED_PROSE_PATTERN = /(can be accessed through|can be get through|use cloud flare and firebase|example|placeholder)/i;

function stripSurroundingQuotes(raw: string): string {
  let value = raw.trim();
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1).trim();
  }
  return value;
}

function isUsableValue(val: string): boolean {
  const cleaned = stripSurroundingQuotes(val);
  if (!cleaned) return false;
  if (/^x{3,}$/i.test(cleaned)) return false;
  if (IGNORED_PROSE_PATTERN.test(cleaned)) return false;
  return true;
}

function assignEnvIfAllowed(parsed: Record<string, string>, key: string, rawVal: string, overwrite = true, label?: string) {
  const value = stripSurroundingQuotes(rawVal);
  if (!isUsableValue(value)) return;
  if (!overwrite && parsed[key]) return;
  parsed[key] = value;
  if (label) sourceLineLabels.set(key, label);
}

function parseApiSourcesFile(content: string): {
  envMap: Record<string, string>;
  firebaseProjectId: string;
  firebaseConfig: Record<string, string>;
  routedViaFal: Set<string>;
} {
  const parsed: Record<string, string> = {};
  const fbConfig: Record<string, string> = {};
  const routedSet = new Set<string>();
  let firebaseProjectId = '';
  const lines = content.split(/\r?\n/);

  let inJsExampleBlock = false;
  let inFirebaseBlock = false;
  let pendingLabel:
    | null
    | 'https_url'
    | 'redis_token'
    | 'redis_readonly_token'
    | 'razorpay_csv' = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line) {
      continue;
    }

    // Section header exits any example/config blocks
    if (line.startsWith('#')) {
      inJsExampleBlock = false;
      inFirebaseBlock = false;
      pendingLabel = null;
      continue;
    }

    if (/^javascript code:/i.test(line)) {
      inJsExampleBlock = true;
      pendingLabel = null;
      continue;
    }

    if (inJsExampleBlock) {
      continue;
    }

    if (/^const\s+firebaseConfig\s*=/.test(line)) {
      inFirebaseBlock = true;
      pendingLabel = null;
      continue;
    }

    if (inFirebaseBlock) {
      const kvMatch = line.match(/^([a-zA-Z0-9_]+)\s*:\s*["']([^"']+)["']/);
      if (kvMatch) {
        const [, fbKey, fbVal] = kvMatch;
        fbConfig[fbKey] = fbVal.trim();
        if (fbKey === 'projectId') {
          firebaseProjectId = fbVal.trim();
        }
      }
      if (line.includes('};')) {
        inFirebaseBlock = false;
      }
      continue;
    }

    // Handle multi-line pending markers
    if (pendingLabel === 'razorpay_csv') {
      const parts = line.split(',').map((p) => p.trim());
      if (parts.length === 2 && isUsableValue(parts[0]) && isUsableValue(parts[1])) {
        assignEnvIfAllowed(parsed, 'RAZORPAY_KEY_ID', parts[0], false, 'Razorpay CSV');
        assignEnvIfAllowed(parsed, 'VITE_RAZORPAY_KEY_ID', parts[0], false, 'Razorpay CSV');
        assignEnvIfAllowed(parsed, 'REACT_APP_RAZORPAY_KEY_ID', parts[0], false, 'Razorpay CSV');
        assignEnvIfAllowed(parsed, 'RAZORPAY_KEY_SECRET', parts[1], false, 'Razorpay CSV');
      }
      pendingLabel = null;
      continue;
    }

    if (pendingLabel === 'https_url') {
      if (/^https?:\/\//i.test(line)) {
        assignEnvIfAllowed(parsed, 'UPSTASH_REDIS_REST_URL', line, false, 'HTTPS');
      }
      pendingLabel = null;
      continue;
    }

    if (pendingLabel === 'redis_token') {
      if (!line.includes(':')) {
        assignEnvIfAllowed(parsed, 'UPSTASH_REDIS_REST_TOKEN', line, false, 'TOKEN');
      }
      pendingLabel = null;
      continue;
    }

    if (pendingLabel === 'redis_readonly_token') {
      if (!line.includes(':')) {
        assignEnvIfAllowed(parsed, 'UPSTASH_REDIS_READ_ONLY_TOKEN', line, true, 'Read only Token');
      }
      pendingLabel = null;
      continue;
    }

    // Multi-line label triggers
    if (/^key_id\s*,\s*key_secret$/i.test(line)) {
      pendingLabel = 'razorpay_csv';
      continue;
    }
    if (/^HTTPS:$/i.test(line)) {
      pendingLabel = 'https_url';
      continue;
    }
    if (/^TOKEN:$/i.test(line)) {
      pendingLabel = 'redis_token';
      continue;
    }
    if (/^Read\s*only\s*Token:$/i.test(line)) {
      pendingLabel = 'redis_readonly_token';
      continue;
    }

    // Standard ENV_VAR=VALUE lines
    const envMatch = line.match(/^([A-Z][A-Z0-9_]{2,})\s*=\s*(.+)$/);
    if (envMatch) {
      const [, envKey, envVal] = envMatch;
      assignEnvIfAllowed(parsed, envKey, envVal, true, envKey);
      if (envKey === 'REDIS_URL') {
        assignEnvIfAllowed(parsed, 'UPSTASH_REDIS_URL', envVal, false, envKey);
      }
      if (envKey === 'CLOUDFLARE_R2_BUCKET_NAME') {
        assignEnvIfAllowed(parsed, 'CLOUDFLARE_R2_BUCKET', envVal, false, envKey);
      }
      continue;
    }

    // "<source> = <value>" format
    const eqIdx = line.indexOf('=');
    if (eqIdx > 0) {
      const label = line.slice(0, eqIdx).trim().toLowerCase();
      const val = line.slice(eqIdx + 1).trim();

      if (label.includes('routed via fal') || /routed\s+via\s+fal/i.test(val)) {
        if (label.startsWith('openai')) routedSet.add('openai');
        else if (label.startsWith('stability')) routedSet.add('stability');
        else if (label.startsWith('runway')) routedSet.add('runway');
        else if (label.startsWith('pika')) routedSet.add('pika');
        else if (label.startsWith('replicate')) routedSet.add('replicate');
      }

      if (label === 'fal ai' || label === 'fal.ai' || label === 'fal') {
        assignEnvIfAllowed(parsed, 'FAL_KEY', val, true, 'fal ai');
      } else if (label === 'google gemini' || label === 'gemini') {
        assignEnvIfAllowed(parsed, 'GEMINI_API_KEY', val, true, 'google gemini');
      } else if (label === 'openrouter' || label === 'open router') {
        assignEnvIfAllowed(parsed, 'OPENROUTER_API_KEY', val, true, 'openrouter');
      } else if (label.startsWith('openai')) {
        assignEnvIfAllowed(parsed, 'OPENAI_API_KEY', val, true, 'openai');
      } else if (label.startsWith('stability ai')) {
        assignEnvIfAllowed(parsed, 'STABILITY_API_KEY', val, true, 'stability ai');
      } else if (label.startsWith('runway')) {
        assignEnvIfAllowed(parsed, 'RUNWAY_API_KEY', val, true, 'runway');
      } else if (label.startsWith('pika labs')) {
        assignEnvIfAllowed(parsed, 'PIKA_API_KEY', val, true, 'pika labs');
      } else if (label.startsWith('replicate')) {
        assignEnvIfAllowed(parsed, 'REPLICATE_API_TOKEN', val, true, 'replicate');
      } else if (label.startsWith('stripe') && label.includes('secret')) {
        assignEnvIfAllowed(parsed, 'STRIPE_SECRET_KEY', val, true, 'stripe secret');
      } else if (label.startsWith('stripe') && label.includes('publish')) {
        assignEnvIfAllowed(parsed, 'STRIPE_PUBLISHABLE_KEY', val, true, 'stripe publishable');
      } else if (label.startsWith('paypal') && label.includes('id')) {
        assignEnvIfAllowed(parsed, 'PAYPAL_CLIENT_ID', val, true, 'paypal client id');
      } else if (label.startsWith('paypal') && label.includes('secret')) {
        assignEnvIfAllowed(parsed, 'PAYPAL_CLIENT_SECRET', val, true, 'paypal client secret');
      } else if (label.startsWith('turnstile')) {
        assignEnvIfAllowed(parsed, 'TURNSTILE_SECRET_KEY', val, true, 'turnstile');
      } else if (label.startsWith('resend')) {
        assignEnvIfAllowed(parsed, 'RESEND_API_KEY', val, true, 'resend');
      }
      continue;
    }

    // "<label> - <value>" format
    const dashMatch = line.match(/^(.+?)\s+-\s+(.+)$/);
    if (dashMatch) {
      const label = dashMatch[1].trim().toLowerCase();
      const val = dashMatch[2].trim();

      if (label === 'cloud flare token value' || label === 'cloudflare token value' || label === 'cloudflare api token') {
        assignEnvIfAllowed(parsed, 'CLOUDFLARE_API_TOKEN', val, true, 'Cloudflare API Token');
      } else if (label === 'access key id' || label === 'r2 access key id') {
        assignEnvIfAllowed(parsed, 'CLOUDFLARE_R2_ACCESS_KEY_ID', val, true, 'R2 Access Key ID');
      } else if (label === 'secret access key' || label === 'r2 secret access key') {
        assignEnvIfAllowed(parsed, 'CLOUDFLARE_R2_SECRET_ACCESS_KEY', val, true, 'R2 Secret Access Key');
      } else if (label === 'link' || label === 'r2 endpoint') {
        assignEnvIfAllowed(parsed, 'CLOUDFLARE_R2_ENDPOINT', val, true, 'R2 Endpoint');
      } else if (label === 'account id' || label === 'cloudflare account id') {
        assignEnvIfAllowed(parsed, 'CLOUDFLARE_ACCOUNT_ID', val, true, 'Cloudflare Account ID');
        assignEnvIfAllowed(parsed, 'CLOUDFLARE_R2_ACCOUNT_ID', val, true, 'Cloudflare Account ID');
      } else if (label.includes('razor') && label.includes('secret')) {
        assignEnvIfAllowed(parsed, 'RAZORPAY_KEY_SECRET', val, true, 'Razorpay Secret');
      } else if (label.includes('razor') && (label.includes('key') || label.includes('api'))) {
        assignEnvIfAllowed(parsed, 'RAZORPAY_KEY_ID', val, true, 'Razorpay Key ID');
        assignEnvIfAllowed(parsed, 'VITE_RAZORPAY_KEY_ID', val, true, 'Razorpay Key ID');
        assignEnvIfAllowed(parsed, 'REACT_APP_RAZORPAY_KEY_ID', val, true, 'Razorpay Key ID');
      } else if (label.startsWith('resend')) {
        assignEnvIfAllowed(parsed, 'RESEND_API_KEY', val, true, 'Resend');
      } else if (label.startsWith('replicate')) {
        assignEnvIfAllowed(parsed, 'REPLICATE_API_TOKEN', val, true, 'Replicate API');
        routedSet.delete('replicate');
      }
    }
  }

  return { envMap: parsed, firebaseProjectId, firebaseConfig: fbConfig, routedViaFal: routedSet };
}

/**
 * Dynamically reads server credentials from API_SOURCES.txt (strictly read-only)
 * into process.env without modifying API_SOURCES.txt or hardcoding keys in source files.
 */
export function loadApiSourcesEnv(forceReload = false): { loaded: boolean; reloaded: boolean; keysCount: number } {
  if (typeof window !== 'undefined' || typeof process === 'undefined') {
    return { loaded: false, reloaded: false, keysCount: 0 };
  }

  try {
    const filePath = path.resolve(process.cwd(), 'API_SOURCES.txt');
    if (!fs.existsSync(filePath)) {
      apiSourcesFileExists = false;
      return { loaded: false, reloaded: false, keysCount: 0 };
    }
    apiSourcesFileExists = true;

    const stat = fs.statSync(filePath);
    if (!forceReload && stat.mtimeMs === lastLoadedMtimeMs) {
      return { loaded: true, reloaded: false, keysCount: loadedFromApiSources.size };
    }

    const content = fs.readFileSync(filePath, 'utf8');
    const { envMap, firebaseProjectId, firebaseConfig, routedViaFal } = parseApiSourcesFile(content);
    detectedFirebaseProjectId = firebaseProjectId;
    detectedFirebaseConfig = firebaseConfig;

    routedViaFalLabels.clear();
    routedViaFal.forEach((p) => routedViaFalLabels.add(p));

    loadedFromApiSources.clear();
    for (const [key, value] of Object.entries(envMap)) {
      process.env[key] = value;
      loadedFromApiSources.add(key);
    }

    lastLoadedMtimeMs = stat.mtimeMs;
    return { loaded: true, reloaded: true, keysCount: loadedFromApiSources.size };
  } catch (err) {
    console.warn('[ApiSourcesLoader] Failed to parse API_SOURCES.txt:', (err as Error)?.message || err);
    return { loaded: false, reloaded: false, keysCount: 0 };
  }
}

export function getApiSourcesMetadata() {
  return {
    fileExists: apiSourcesFileExists,
    loadedKeysCount: loadedFromApiSources.size,
    loadedKeyNames: Array.from(loadedFromApiSources),
    routedViaFalProviders: Array.from(routedViaFalLabels),
    detectedFirebaseProjectId: detectedFirebaseProjectId || null,
    hasFirebaseConfigBlock: Object.keys(detectedFirebaseConfig).length > 0,
    firebaseConfigKeys: Object.keys(detectedFirebaseConfig),
    lastLoadedAt: lastLoadedMtimeMs > 0 ? new Date(lastLoadedMtimeMs).toISOString() : null,
  };
}
