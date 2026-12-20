import { auth } from '../services/firebase';

export const RAZORPAY_CHECKOUT_SCRIPT_URL = 'https://checkout.razorpay.com/v1/checkout.js';

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayCheckoutOptions) => RazorpayInstance;
  }
}

export interface RazorpayCheckoutOptions {
  key: string;
  amount: number;
  currency: 'INR';
  name: string;
  description: string;
  order_id: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  notes?: Record<string, string>;
  theme?: {
    color?: string;
  };
  handler: (response: RazorpaySuccessResponse) => void | Promise<void>;
  modal?: {
    ondismiss?: () => void;
    escape?: boolean;
    backdropclose?: boolean;
  };
}

export interface RazorpayInstance {
  open: () => void;
  on: (event: string, callback: (response: any) => void) => void;
}

export interface RazorpaySuccessResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

export interface RazorpayVerifiedResult {
  success: boolean;
  verified: boolean;
  paymentId: string;
  orderId: string;
  currency: 'INR';
  amountINR: number;
  creditsAdded: number;
  tierLabel?: string;
  message: string;
}

let scriptLoadPromise: Promise<void> | null = null;

/**
 * Dynamically loads the official Razorpay Checkout script (https://checkout.razorpay.com/v1/checkout.js).
 */
export function loadRazorpayCheckoutScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Razorpay Checkout requires a browser environment.'));
  }

  if (window.Razorpay) {
    return Promise.resolve();
  }

  if (scriptLoadPromise) {
    return scriptLoadPromise;
  }

  scriptLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${RAZORPAY_CHECKOUT_SCRIPT_URL}"]`
    );

    if (existing) {
      if (window.Razorpay) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => {
          scriptLoadPromise = null;
          reject(new Error('Failed to load official Razorpay Checkout script.'));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = RAZORPAY_CHECKOUT_SCRIPT_URL;
    script.async = true;
    script.onload = () => {
      if (window.Razorpay) {
        resolve();
      } else {
        scriptLoadPromise = null;
        reject(new Error('Razorpay script loaded but window.Razorpay is unavailable.'));
      }
    };
    script.onerror = () => {
      scriptLoadPromise = null;
      reject(new Error('Unable to load Razorpay Checkout from https://checkout.razorpay.com/v1/checkout.js.'));
    };
    document.head.appendChild(script);
  });

  return scriptLoadPromise;
}

/**
 * Resolves the public Razorpay Key ID from Vite environment variables (VITE_RAZORPAY_KEY_ID)
 * or the backend /api/razorpay/config endpoint. Never reads or exposes Key Secret.
 */
export async function resolveRazorpayKeyId(): Promise<{ keyId: string; isConfigured: boolean }> {
  const clientEnvKey = import.meta.env.VITE_RAZORPAY_KEY_ID?.trim() || '';

  try {
    const res = await fetch('/api/razorpay/config');
    if (res.ok) {
      const data = await res.json();
      const keyId = clientEnvKey || String(data.keyId || '').trim();
      return {
        keyId,
        isConfigured: Boolean(keyId && data.isConfigured !== false),
      };
    }
  } catch {
    // Fall back to client env key if config fetch fails
  }

  return {
    keyId: clientEnvKey,
    isConfigured: Boolean(clientEnvKey),
  };
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    const token = await auth.currentUser?.getIdToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  } catch {
    // Proceed without bearer token if guest/dev
  }
  return headers;
}

export interface LaunchRazorpayParams {
  userId: string;
  userName?: string;
  userEmail?: string;
  userContact?: string;
  itemId: string;
  itemType: 'pack' | 'subscription' | 'storage';
  credits: number;
  description: string;
  couponCode?: string;
  onStatusChange?: (status: 'creating_order' | 'awaiting_payment' | 'verifying') => void;
}

/**
 * Creates a server-verified Razorpay Order in INR, opens the official Razorpay Checkout
 * popup for "Algoedit", and verifies the HMAC signature on the backend before resolving.
 */
export async function launchRazorpayCheckout(
  params: LaunchRazorpayParams
): Promise<RazorpayVerifiedResult | { dismissed: true }> {
  const {
    userId,
    userName,
    userEmail,
    userContact,
    itemId,
    itemType,
    credits,
    description,
    couponCode,
    onStatusChange,
  } = params;

  onStatusChange?.('creating_order');

  await loadRazorpayCheckoutScript();
  if (!window.Razorpay) {
    throw new Error('Razorpay Checkout SDK could not be initialized.');
  }

  const headers = await getAuthHeaders();
  const orderResp = await fetch('/api/razorpay/create-order', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      userId,
      userEmail: userEmail || undefined,
      userName: userName || undefined,
      itemId,
      itemType,
      credits,
      currency: 'INR',
      couponCode: couponCode || undefined,
    }),
  });

  const orderData = await orderResp.json();
  if (!orderResp.ok || !orderData.success) {
    throw new Error(orderData.message || orderData.error || 'Could not create Razorpay order.');
  }

  const envKeyId = import.meta.env.VITE_RAZORPAY_KEY_ID?.trim();
  const keyToUse = envKeyId || String(orderData.keyId || '').trim();
  if (!keyToUse) {
    throw new Error('VITE_RAZORPAY_KEY_ID is not configured.');
  }

  onStatusChange?.('awaiting_payment');

  return new Promise<RazorpayVerifiedResult | { dismissed: true }>((resolve, reject) => {
    let settled = false;

    const RazorpayConstructor = window.Razorpay!;
    const rzp = new RazorpayConstructor({
      key: keyToUse,
      amount: orderData.amount,
      currency: 'INR',
      name: 'Algoedit',
      description,
      order_id: orderData.orderId,
      prefill: {
        name: userName || 'Algoedit Member',
        email: userEmail || '',
        contact: userContact || '',
      },
      notes: {
        userId,
        itemId,
        credits: String(orderData.credits ?? credits),
      },
      theme: {
        color: '#3395ff',
      },
      handler: async (response: RazorpaySuccessResponse) => {
        if (settled) return;
        settled = true;
        onStatusChange?.('verifying');

        try {
          const verifyHeaders = await getAuthHeaders();
          const verifyResp = await fetch('/api/razorpay/verify-payment', {
            method: 'POST',
            headers: verifyHeaders,
            body: JSON.stringify({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              userId,
              userEmail: userEmail || undefined,
              userName: userName || undefined,
              itemId,
              credits: orderData.credits ?? credits,
            }),
          });

          const verifyData = await verifyResp.json();
          if (!verifyResp.ok || !verifyData.success) {
            reject(new Error(verifyData.message || verifyData.error || 'Payment verification failed.'));
            return;
          }

          resolve(verifyData as RazorpayVerifiedResult);
        } catch (err: any) {
          reject(new Error(err?.message || 'Unable to verify Razorpay payment signature.'));
        }
      },
      modal: {
        escape: true,
        backdropclose: false,
        ondismiss: () => {
          if (!settled) {
            settled = true;
            resolve({ dismissed: true });
          }
        },
      },
    });

    rzp.on('payment.failed', (failure: any) => {
      if (settled) return;
      settled = true;
      const reason =
        failure?.error?.description ||
        failure?.error?.reason ||
        'Razorpay payment was declined or cancelled.';
      reject(new Error(reason));
    });

    rzp.open();
  });
}
