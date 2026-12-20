import { Redis } from '@upstash/redis';
import { loadApiSourcesEnv } from '../services/apiSourcesLoader';
import { apiProviderRegistry } from '../services/apiProviderRegistry';

function readRedisEnv() {
  loadApiSourcesEnv();
  if (!apiProviderRegistry.isProviderEnabled('upstash_redis')) {
    return {
      restUrl: '',
      restToken: '',
      readOnlyToken: '',
    };
  }
  const fields = apiProviderRegistry.getProviderFields('upstash_redis');
  return {
    restUrl: (fields.restUrl || process.env.UPSTASH_REDIS_REST_URL || '').trim().replace(/^["']|["']$/g, ''),
    restToken: (fields.restToken || process.env.UPSTASH_REDIS_REST_TOKEN || '').trim().replace(/^["']|["']$/g, ''),
    readOnlyToken: (process.env.UPSTASH_REDIS_READ_ONLY_TOKEN || '').trim().replace(/^["']|["']$/g, ''),
  };
}

let cachedSignature = '';
let cachedRedis: Redis | null = null;
let cachedReadOnly: Redis | null = null;

function ensureClients() {
  const { restUrl, restToken, readOnlyToken } = readRedisEnv();
  const signature = `${restUrl}|${restToken}|${readOnlyToken}`;

  if (signature !== cachedSignature) {
    cachedSignature = signature;
    cachedRedis = restUrl && restToken ? new Redis({ url: restUrl, token: restToken }) : null;
    cachedReadOnly = restUrl && readOnlyToken ? new Redis({ url: restUrl, token: readOnlyToken }) : null;
  }

  return {
    restUrl,
    restToken,
    readOnlyToken,
    client: cachedRedis,
    readOnlyClient: cachedReadOnly,
  };
}

const initial = ensureClients();
export const isRedisConfigured = Boolean(initial.client);
export const redis = initial.client;
export const redisReadOnly = initial.readOnlyClient;

export function getRedisClient(): Redis | null {
  return ensureClients().client;
}

export function isUpstashRedisConfigured(): boolean {
  return Boolean(ensureClients().client);
}

export async function redisSet<T = unknown>(key: string, value: T, exSeconds?: number): Promise<boolean> {
  const { client } = ensureClients();
  if (!client) return false;
  if (typeof exSeconds === 'number' && exSeconds > 0) {
    await client.set(key, value, { ex: exSeconds });
  } else {
    await client.set(key, value);
  }
  return true;
}

export async function redisSetNx<T = unknown>(key: string, value: T, exSeconds?: number): Promise<boolean> {
  const { client } = ensureClients();
  if (!client) return false;
  const result =
    typeof exSeconds === 'number' && exSeconds > 0
      ? await client.set(key, value, { nx: true, ex: exSeconds })
      : await client.set(key, value, { nx: true });
  return result === 'OK';
}

export async function redisGet<T = unknown>(key: string): Promise<T | null> {
  const { client } = ensureClients();
  if (!client) return null;
  return client.get<T>(key);
}

export async function redisDel(...keys: string[]): Promise<number> {
  const { client } = ensureClients();
  if (!client || keys.length === 0) return 0;
  return client.del(...keys);
}

export async function redisIncrBy(key: string, amount: number): Promise<number> {
  const { client } = ensureClients();
  if (!client) throw new Error('UPSTASH_REDIS_NOT_CONFIGURED');
  return client.incrby(key, amount);
}

export async function redisDecrBy(key: string, amount: number): Promise<number> {
  const { client } = ensureClients();
  if (!client) throw new Error('UPSTASH_REDIS_NOT_CONFIGURED');
  return client.decrby(key, amount);
}

export async function redisLpush<T = unknown>(key: string, ...values: T[]): Promise<number> {
  const { client } = ensureClients();
  if (!client || values.length === 0) return 0;
  return client.lpush(key, ...values);
}

export async function redisLrange<T = unknown>(key: string, start: number, stop: number): Promise<T[]> {
  const { client } = ensureClients();
  if (!client) return [];
  return client.lrange<T>(key, start, stop);
}

export async function redisLtrim(key: string, start: number, stop: number): Promise<void> {
  const { client } = ensureClients();
  if (!client) return;
  await client.ltrim(key, start, stop);
}

export async function redisEval<T = unknown>(script: string, keys: string[], args: (string | number)[]): Promise<T> {
  const { client } = ensureClients();
  if (!client) throw new Error('UPSTASH_REDIS_NOT_CONFIGURED');
  return client.eval(script, keys, args) as Promise<T>;
}

export async function redisPing(): Promise<{ connected: boolean; result?: string; endpoint?: string }> {
  const { client, restUrl } = ensureClients();
  if (!client) {
    return { connected: false };
  }
  const result = await client.ping();
  let endpoint = '';
  try {
    endpoint = new URL(restUrl).hostname;
  } catch {
    endpoint = restUrl;
  }
  return {
    connected: result === 'PONG',
    result: String(result),
    endpoint,
  };
}
