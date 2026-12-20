const env = typeof process !== 'undefined' ? process.env : {
  NODE_ENV: 'development',
};

export const isDev = env.NODE_ENV === 'development' || !env.NODE_ENV;

// Safe JWT Secret Generation for Development
const getDevSecret = (name: string) => {
  if (env[name]) return env[name]!;
  
  if (isDev) {
    let tempSecret = '';
    // Use globalThis.crypto if available (both modern Node and Browser)
    if (typeof globalThis !== 'undefined' && globalThis.crypto && globalThis.crypto.getRandomValues) {
      const arr = new Uint8Array(32);
      globalThis.crypto.getRandomValues(arr);
      tempSecret = Array.from(arr).map(b => b.toString(16).padStart(2, '0')).join('');
    } else {
      // Simple pseudo-random fallback just in case
      tempSecret = Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
    }
    console.warn(`[Config] WARNING: ${name} is missing. Generated temporary secret for development: ${tempSecret.substring(0, 8)}...`);
    return tempSecret;
  }
  
  return '';
};

const cleanEnvString = (val?: string): string => {
  if (!val) return '';
  let trimmed = val.trim();

  // 1. Strip leading and trailing urlencoded quotes before decoding
  trimmed = trimmed
    .replace(/^%22|%22$/gi, '')
    .replace(/^%27|%27$/gi, '');

  // 2. Unescape common escape patterns
  trimmed = trimmed
    .replace(/\\"/g, '"')
    .replace(/\\'/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");

  try {
    trimmed = decodeURIComponent(trimmed);
  } catch (e) {
    // Fallback if decodeURIComponent fails
  }

  // 3. Strip nested quotes
  let prev = '';
  while (prev !== trimmed) {
    prev = trimmed;
    trimmed = trimmed.trim();
    if (
      (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'"))
    ) {
      trimmed = trimmed.substring(1, trimmed.length - 1);
    }
  }

  // 4. Exact match of redis:// or rediss:// connection URI if embedded
  const redisMatch = trimmed.match(/(rediss?:\/\/[^\s"'\\]+)/i);
  if (redisMatch) {
    let matchedUrl = redisMatch[1];
    // Strip trailing percent encoded quotes or residual quotes
    matchedUrl = matchedUrl.replace(/%22$/gi, '').replace(/%27$/gi, '');
    return matchedUrl;
  }

  return trimmed;
};

const buildDynamicConfig = () => {
  const currentEnv: Record<string, string | undefined> =
    typeof process !== 'undefined' && process.env ? process.env : env;
  const resolvedRedisUrl = cleanEnvString(currentEnv.REDIS_URL || currentEnv.UPSTASH_REDIS_URL || '');
  const accountId = currentEnv.CLOUDFLARE_ACCOUNT_ID || currentEnv.CLOUDFLARE_R2_ACCOUNT_ID || '';
  const r2Endpoint =
    currentEnv.CLOUDFLARE_R2_ENDPOINT ||
    (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : '');

  return {
    isDev,
    gemini: {
      apiKey: currentEnv.GEMINI_API_KEY || '',
    },
    fal: {
      apiKey: currentEnv.FAL_KEY || '',
    },
    replicate: {
      apiToken: currentEnv.REPLICATE_API_TOKEN || '',
    },
    stripe: {
      apiKey: currentEnv.STRIPE_SECRET_KEY || '',
      publishableKey: currentEnv.STRIPE_PUBLISHABLE_KEY || '',
      restrictedKey: currentEnv.STRIPE_RESTRICTED_KEY || '',
      webhookSecret: currentEnv.STRIPE_WEBHOOK_SECRET || '',
      developmentBillingMode: false,
    },
    paypal: {
      clientId: currentEnv.PAYPAL_CLIENT_ID || '',
      clientSecret: currentEnv.PAYPAL_CLIENT_SECRET || '',
      environment: currentEnv.PAYPAL_ENVIRONMENT || 'live',
      webhookId: currentEnv.PAYPAL_WEBHOOK_ID || '',
      apiUrl: (currentEnv.PAYPAL_ENVIRONMENT || 'live') === 'live'
        ? 'https://api-m.paypal.com'
        : 'https://api-m.sandbox.paypal.com',
    },
    razorpay: {
      keyId: currentEnv.RAZORPAY_KEY_ID || currentEnv.VITE_RAZORPAY_KEY_ID || currentEnv.REACT_APP_RAZORPAY_KEY_ID || '',
      keySecret: currentEnv.RAZORPAY_KEY_SECRET || '',
      webhookSecret: currentEnv.RAZORPAY_WEBHOOK_SECRET || '',
    },
    r2: {
      bucket: currentEnv.CLOUDFLARE_R2_BUCKET_NAME || currentEnv.CLOUDFLARE_R2_BUCKET || 'algoedit2026',
      endpoint: r2Endpoint,
      accessKeyId: currentEnv.CLOUDFLARE_R2_ACCESS_KEY_ID || '',
      secretAccessKey: currentEnv.CLOUDFLARE_R2_SECRET_ACCESS_KEY || '',
      region: 'auto',
      useMockStorage: false,
    },
    cloudflare: {
      apiToken: currentEnv.CLOUDFLARE_API_TOKEN || '',
      accountId,
    },
    openrouter: {
      apiKey: currentEnv.OPENROUTER_API_KEY || '',
    },
    redis: {
      url: resolvedRedisUrl,
      useMockRedis: false,
      restUrl: cleanEnvString(currentEnv.UPSTASH_REDIS_REST_URL || ''),
      restToken: cleanEnvString(currentEnv.UPSTASH_REDIS_REST_TOKEN || ''),
      readOnlyToken: cleanEnvString(currentEnv.UPSTASH_REDIS_READ_ONLY_TOKEN || ''),
    },
    resend: {
      apiKey: currentEnv.RESEND_API_KEY || '',
      fromEmail: currentEnv.RESEND_FROM_EMAIL || 'Algoedit <onboarding@resend.dev>',
      webhookSecret: currentEnv.RESEND_WEBHOOK_SECRET || '',
    },
    analytics: {
      gtmId: currentEnv.VITE_GTM_ID || 'GTM-5662BVFP',
      measurementId: currentEnv.VITE_GA_MEASUREMENT_ID || '',
    },
  };
};

export const config = {
  ...buildDynamicConfig(),
  auth: {
    jwtSecret: getDevSecret('JWT_SECRET'),
    jwtRefreshSecret: getDevSecret('JWT_REFRESH_SECRET'),
  }
};

export function refreshConfigFromEnv() {
  const next = buildDynamicConfig();
  Object.assign(config.gemini, next.gemini);
  Object.assign(config.fal, next.fal);
  Object.assign(config.replicate, next.replicate);
  Object.assign(config.stripe, next.stripe);
  Object.assign(config.paypal, next.paypal);
  Object.assign(config.razorpay, next.razorpay);
  Object.assign(config.r2, next.r2);
  Object.assign(config.cloudflare, next.cloudflare);
  Object.assign(config.openrouter, next.openrouter);
  Object.assign(config.redis, next.redis);
  Object.assign(config.resend, next.resend);
  Object.assign(config.analytics, next.analytics);
  return config;
}

// Validation for production
if (typeof window === 'undefined' && !isDev) {
  if (!config.fal.apiKey) console.warn("[Config] FAL_KEY is missing in production.");
  if (!config.stripe.apiKey) console.warn("[Config] STRIPE_SECRET_KEY is missing in production.");
  if (!config.r2.accessKeyId) console.warn("[Config] Cloudflare R2 credentials missing in production.");
}
