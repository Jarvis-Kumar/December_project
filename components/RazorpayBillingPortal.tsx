import React, { useState, useEffect } from 'react';
import { 
  Sparkles, 
  HardDrive, 
  ShieldCheck, 
  Ticket, 
  RotateCcw, 
  Layout, 
  FileText, 
  ArrowRight, 
  Check, 
  X, 
  Search, 
  Shield, 
  ChevronDown, 
  Terminal, 
  Play, 
  Clipboard, 
  Mail, 
  RefreshCw, 
  BarChart2, 
  TrendingUp, 
  Users, 
  DollarSign, 
  Wallet, 
  CreditCard, 
  ChevronRight, 
  AlertCircle, 
  Send, 
  Download, 
  Printer, 
  Percent, 
  CheckCircle2, 
  AlertOctagon,
  Info,
  Lock,
  Trash2,
  Key,
  ShieldAlert,
  CheckCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { launchRazorpayCheckout, loadRazorpayCheckoutScript, RazorpayVerifiedResult } from '../utils/razorpayCheckout';
import { calculateCreditPrice, CREDIT_TIER_SPECS } from '../services/creditPricingEngine';
import { authFetch } from '../utils/auth';

interface RazorpayBillingPortalProps {
  user: any;
  onNavigate: (page: string) => void;
  onUpdateUser: (updates: any) => void;
  requireSignIn?: () => boolean;
}

const INITIAL_PAYMENTS: any[] = [];

export default function RazorpayBillingPortal({
  user,
  onNavigate,
  onUpdateUser,
  requireSignIn
}: RazorpayBillingPortalProps) {
  // Current Tab state
  const [activeTab, setActiveTab] = useState<'admin' | 'user' | 'vault' | 'dev' | 'history' | 'emails'>('user');

  // --- MOCK DATABASE STATE (Sync with User Tier & Local Override) ---
  const [userPlan, setUserPlan] = useState<'free' | 'pro' | 'creator' | 'business'>(
    (user?.userTier as any)?.toLowerCase() || 'free'
  );
  
  // Storage fields tracker
  const [usedStorage, setUsedStorage] = useState<number>(1.24); // GB
  const [totalStorageLimit, setTotalStorageLimit] = useState<number>(5.0); // GB (Upgrades auto-elevate this)
  const [extraStoragePurchased, setExtraStoragePurchased] = useState<number>(0); // GB
  const [autoRenewal, setAutoRenewal] = useState<boolean>(true);
  const [subscriptionExpiry, setSubscriptionExpiry] = useState<string>('2026-07-18');
  const [paymentsDatabase, setPaymentsDatabase] = useState<any[]>(INITIAL_PAYMENTS);

  // --- SECURE PAYMENT VAULT & AUTO-DEDUCT STATE ---
  const [vaultedCards, setVaultedCards] = useState<any[]>([]);
  const [loadingVault, setLoadingVault] = useState(false);
  const [vaultError, setVaultError] = useState<string | null>(null);
  const [vaultSuccess, setVaultSuccess] = useState<string | null>(null);

  // Tokenized card registration form state (PCI-DSS: never collects raw PAN or CVV)
  const [cardHolder, setCardHolder] = useState(user?.name || '');
  const [cardLast4, setCardLast4] = useState('');
  const [cardBrand, setCardBrand] = useState<'visa' | 'mastercard' | 'amex' | 'rupay' | 'discover' | 'jcb'>('visa');
  const [cardGateway, setCardGateway] = useState<'razorpay' | 'stripe'>('razorpay');
  const [cardProviderToken, setCardProviderToken] = useState('');
  const [cardExpMonth, setCardExpMonth] = useState(12);
  const [cardExpYear, setCardExpYear] = useState(new Date().getFullYear() + 2);
  const [cardZip, setCardZip] = useState('');
  const [cardCountry, setCardCountry] = useState('IN');
  const [cardIsDefault, setCardIsDefault] = useState(true);
  const [isVaulting, setIsVaulting] = useState(false);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);

  // Auto-deduct mandate state (Zero unauthorized deductions)
  const [autoDeductConsent, setAutoDeductConsent] = useState<boolean>(false);
  const [preferredMethodId, setPreferredMethodId] = useState<string | null>(null);
  const [monthlyBudgetLimit, setMonthlyBudgetLimit] = useState<number>(100.00);
  const [deductTrigger, setDeductTrigger] = useState<'on_plan_renewal' | 'on_low_token_balance' | 'scheduled_monthly'>('on_plan_renewal');
  const [mandateConsentTimestamp, setMandateConsentTimestamp] = useState<string | null>(null);
  const [totalDeductedThisMonth, setTotalDeductedThisMonth] = useState<number>(0);
  const [isUpdatingMandate, setIsUpdatingMandate] = useState(false);
  const [mandateFeedback, setMandateFeedback] = useState<{ status: 'success' | 'error'; message: string } | null>(null);

  // Auto-deduct simulation algorithm state
  const [simAmount, setSimAmount] = useState<number>(20.00);
  const [simPurpose, setSimPurpose] = useState<string>('Studio Pro Monthly Renewal');
  const [isSimulatingDeduct, setIsSimulatingDeduct] = useState(false);
  const [deductSimulationResult, setDeductSimulationResult] = useState<any | null>(null);
  const [billingTransactions, setBillingTransactions] = useState<any[]>([]);

  // Live Razorpay Checkout state (INR · Algoedit)
  const [rzpCheckoutPlan, setRzpCheckoutPlan] = useState<'pro' | 'creator' | 'scale'>('pro');
  const [rzpPayLoading, setRzpPayLoading] = useState(false);
  const [rzpPayError, setRzpPayError] = useState<string | null>(null);
  const [rzpPayReceipt, setRzpPayReceipt] = useState<RazorpayVerifiedResult | null>(null);

  const effectiveUserId = user?.uid || '';

  // Fetch all payment vault, email logs & live Razorpay payment history from backend
  const fetchVaultData = async () => {
    if (!effectiveUserId) return;
    setLoadingVault(true);
    try {
      const [cardsRes, mandateRes, txRes, histRes, mailRes, adminPayRes] = await Promise.all([
        authFetch(`/api/payments/vaulted-methods?userId=${encodeURIComponent(effectiveUserId)}`),
        authFetch(`/api/payments/mandate?userId=${encodeURIComponent(effectiveUserId)}`),
        authFetch(`/api/payments/transactions?userId=${encodeURIComponent(effectiveUserId)}`),
        authFetch(`/api/payments/history?userId=${encodeURIComponent(effectiveUserId)}`),
        authFetch(`/api/email/logs`),
        authFetch(`/api/admin/payments`).catch(() => null),
      ]);

      if (cardsRes.ok) {
        const data = await cardsRes.json();
        setVaultedCards(data.methods || []);
      }
      if (mandateRes.ok) {
        const data = await mandateRes.json();
        if (data.mandate) {
          setAutoDeductConsent(Boolean(data.mandate.autoDeductEnabled));
          setPreferredMethodId(data.mandate.preferredPaymentMethodId || null);
          setMonthlyBudgetLimit(data.mandate.monthlyBudgetLimitUSD || 100.00);
          setDeductTrigger(data.mandate.deductTrigger || 'on_plan_renewal');
          setMandateConsentTimestamp(data.mandate.consentTimestamp || null);
          setTotalDeductedThisMonth(data.mandate.totalDeductedThisMonthUSD || 0);
          setAutoRenewal(Boolean(data.mandate.autoDeductEnabled));
        }
      }
      if (txRes.ok) {
        const data = await txRes.json();
        setBillingTransactions(data.transactions || []);
      }
      if (histRes.ok) {
        const data = await histRes.json();
        const historyList = Array.isArray(data.history)
          ? data.history
          : Array.isArray(data.payments)
            ? data.payments
            : [];
        setPaymentsDatabase(historyList);
      }
      if (mailRes.ok) {
        const mailData = await mailRes.json();
        if (Array.isArray(mailData.logs) && mailData.logs.length > 0) {
          setOutgoingMailLogs(
            mailData.logs.map((entry: any) => ({
              subject: entry.subject || 'Transactional Email',
              body: `Status: ${entry.status || 'sent'} (${entry.provider || 'resend'})`,
              date: entry.sentAt ? new Date(entry.sentAt).toLocaleString() : '',
              invoiceAttached: entry.id || null,
            }))
          );
        }
      }
      if (adminPayRes && adminPayRes.ok) {
        const adminData = await adminPayRes.json();
        if (Array.isArray(adminData.payments)) {
          setAdminPayments(adminData.payments);
        }
      }
    } catch (err: any) {
      console.warn("[Payment Vault] Error fetching data:", err);
    } finally {
      setLoadingVault(false);
    }
  };

  // Update payment mandate (grant or revoke auto-deduct consent)
  const handleUpdateMandate = async (newConsentVal?: boolean) => {
    if (!effectiveUserId) return;
    const targetConsent = typeof newConsentVal === 'boolean' ? newConsentVal : autoDeductConsent;
    setIsUpdatingMandate(true);
    setMandateFeedback(null);
    try {
      const res = await authFetch('/api/payments/mandate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: effectiveUserId,
          autoDeductEnabled: targetConsent,
          preferredPaymentMethodId: preferredMethodId,
          monthlyBudgetLimitUSD: monthlyBudgetLimit,
          deductTrigger
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update payment mandate.');

      setAutoDeductConsent(data.mandate.autoDeductEnabled);
      setMandateConsentTimestamp(data.mandate.consentTimestamp);
      setAutoRenewal(data.mandate.autoDeductEnabled);
      setMandateFeedback({
        status: 'success',
        message: targetConsent
          ? 'Auto-Deduct consent recorded. The backend is authorized for automated renewals up to your budget cap.'
          : 'Auto-Deduct REVOKED. The algorithm is strictly blocked from making any automatic deductions.'
      });
      addEmailLog(
        targetConsent ? 'Auto-Deduct Mandate Activated' : 'Auto-Deduct Mandate Revoked',
        `Your studio payment policy was updated: Auto-deduct is now ${targetConsent ? 'ACTIVE' : 'DISABLED'}. Safety ceiling: $${monthlyBudgetLimit.toFixed(2)}.`
      );
    } catch (err: any) {
      setMandateFeedback({ status: 'error', message: err.message || 'Failed to update mandate.' });
    } finally {
      setIsUpdatingMandate(false);
    }
  };

  // Vault tokenized payment method metadata (PCI-DSS: zero raw PAN or CVV ever transmitted/stored)
  const handleVaultCard = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (requireSignIn && !requireSignIn()) return;

    const cleanLast4 = cardLast4.replace(/\D/g, '').slice(0, 4);
    if (cleanLast4.length !== 4) {
      setVaultError('Please enter the last 4 digits of your tokenized card.');
      return;
    }
    if (!cardHolder.trim()) {
      setVaultError('Please provide the cardholder name.');
      return;
    }

    setIsVaulting(true);
    setVaultError(null);
    setVaultSuccess(null);

    try {
      const res = await authFetch('/api/payments/vault-card', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: effectiveUserId,
          last4: cleanLast4,
          cardBrand,
          gateway: cardGateway,
          providerToken: cardProviderToken.trim() || undefined,
          cardholderName: cardHolder.trim(),
          expMonth: Number(cardExpMonth),
          expYear: Number(cardExpYear),
          billingPostalCode: cardZip,
          billingCountry: cardCountry,
          isDefault: cardIsDefault
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'Failed to store tokenized method.');

      setVaultSuccess(`Tokenized method ${data.method.maskedNumber} (${data.method.gateway}) encrypted (AES-256-GCM) and saved.`);
      setCardLast4('');
      setCardProviderToken('');
      setCardHolder(user?.name || '');
      await fetchVaultData();
    } catch (err: any) {
      setVaultError(err.message || 'Failed to store tokenized payment method.');
    } finally {
      setIsVaulting(false);
    }
  };

  // Delete a vaulted payment method
  const handleDeleteCard = async (methodId: string) => {
    try {
      const res = await authFetch(`/api/payments/vaulted-methods/${methodId}?userId=${encodeURIComponent(effectiveUserId)}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        setVaultedCards(prev => prev.filter(c => c.id !== methodId));
        if (preferredMethodId === methodId) setPreferredMethodId(null);
      }
    } catch (err) {
      console.error("Failed to delete card:", err);
    }
  };

  // Run the Auto-Deduct Execution Algorithm
  const handleRunAutoDeductTest = async () => {
    setIsSimulatingDeduct(true);
    setDeductSimulationResult(null);
    try {
      const res = await authFetch('/api/payments/execute-auto-deduct', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: effectiveUserId,
          amountUSD: Number(simAmount),
          purpose: simPurpose
        })
      });

      const result = await res.json();
      setDeductSimulationResult(result);
      
      if (result.success) {
        await fetchVaultData();
        addEmailLog('Automated Payment Executed', `Deducted $${simAmount} for "${simPurpose}". Receipt: ${result.transactionId}`);
      }
    } catch (err: any) {
      setDeductSimulationResult({
        success: false,
        status: 'NETWORK_ERROR',
        reason: err.message
      });
    } finally {
      setIsSimulatingDeduct(false);
    }
  };

  // Initial data load on mount or user switch
  useEffect(() => {
    fetchVaultData();
  }, [effectiveUserId]);

  // --- COUPON SYSTEM ---
  const [couponCode, setCouponCode] = useState<string>('');
  const [appliedCoupon, setAppliedCoupon] = useState<any | null>(null);
  const [couponFeedback, setCouponFeedback] = useState<{ status: 'success' | 'error'; message: string } | null>(null);

  // --- DEVELOPER PLAYGROUND LAB STATES ---
  const [orderPlanChoice, setOrderPlanChoice] = useState<'pro' | 'creator' | 'business'>('pro');
  const [orderApiLogs, setOrderApiLogs] = useState<string>('// API logs idle. Call order simulator to begin.');
  const [orderApiResponse, setOrderApiResponse] = useState<any | null>(null);
  
  const [verifyOrderId, setVerifyOrderId] = useState<string>('');
  const [verifyPaymentId, setVerifyPaymentId] = useState<string>('');
  const [verifySignature, setVerifySignature] = useState<string>('');
  const [verifyApiLogs, setVerifyApiLogs] = useState<string>('// Web Verification logs idle.');
  const [verifyApiResponse, setVerifyApiResponse] = useState<any | null>(null);
  const [isVerifyingSignature, setIsVerifyingSignature] = useState(false);

  const [isCreatingOrder, setIsCreatingOrder] = useState(false);

  // webhook logs
  const [webhookLogs, setWebhookLogs] = useState<string>('// Webhook endpoint listener ready (/api/webhooks/razorpay).');
  const [selectedWebhookEvent, setSelectedWebhookEvent] = useState<string>('payment.captured');

  // --- INVOICES VIEW MODAL ---
  const [selectedInvoice, setSelectedInvoice] = useState<any | null>(null);

  // --- MAIL TEMPLATES TRIGGERED LOGS ---
  const [outgoingMailLogs, setOutgoingMailLogs] = useState<any[]>([]);

  // Clipboard copies
  const [copiedSection, setCopiedSection] = useState<string | null>(null);

  // Live Admin revenue state (sourced from /api/admin/payments & paymentsDatabase)
  const [adminPayments, setAdminPayments] = useState<any[]>([]);
  const activeRecords = adminPayments.length > 0 ? adminPayments : paymentsDatabase;
  const totalRevenue = activeRecords
    .filter((p) => p.status === 'SUCCESS')
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const totalRefunds = activeRecords
    .filter((p) => p.status === 'REFUNDED')
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const failedCount = activeRecords.filter((p) => p.status === 'FAILED').length;
  const activeSubscribersCount = new Set(
    activeRecords.filter((p) => p.status === 'SUCCESS').map((p) => p.userId).filter(Boolean)
  ).size;

  // Update backend profile on sandbox change if user exists
  useEffect(() => {
    if (userPlan !== 'free' && onUpdateUser && user?.uid) {
      onUpdateUser({
        userTier: userPlan,
        storageLimit: totalStorageLimit * 1024 * 1024 * 1024 // Bytes
      });
    }
  }, [userPlan, totalStorageLimit]);

  // Adjust total storage default block depending on current plan selection
  useEffect(() => {
    let baseLimit = 5.0; // Free
    if (userPlan === 'pro') baseLimit = 100.0;
    else if (userPlan === 'creator') baseLimit = 500.0;
    else if (userPlan === 'business') baseLimit = 2000.0; // 2 TB
    
    setTotalStorageLimit(baseLimit + extraStoragePurchased);
  }, [userPlan, extraStoragePurchased]);

  // Handle clipboard copies helper
  const handleCopyText = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSection(id);
    setTimeout(() => setCopiedSection(null), 2000);
  };

  // --- CODE BLOCKS REFERENCE ---
  const prismaSchemaCode = `// prisma/schema.prisma

model User {
  id           String        @id @default(uuid())
  name         String?
  email        String        @unique
  currentPlan  String        @default("FREE")
  storageLimit BigInt        @default(5368709120) // 5 GB in Bytes
  createdAt    DateTime      @default(now())
  
  subscriptions Subscription[]
  payments      Payment[]
  invoices      Invoice[]
}

model Subscription {
  id                     String    @id @default(uuid())
  userId                 String
  planName               String
  amount                 Float
  status                 String    // ACTIVE, EXPIRED, CANCELLED
  startDate              DateTime
  endDate                DateTime
  razorpaySubscriptionId String?   @unique
  user                   User      @relation(fields: [userId], references: [id])
}

model Payment {
  id                 String    @id
  userId             String
  razorpayOrderId    String
  razorpayPaymentId  String    @unique
  amount             Float
  currency           String    @default("INR")
  status             String    // SUCCESS, FAILED, PENDING
  method             String?
  createdAt          DateTime  @default(now())
  user               User      @relation(fields: [userId], references: [id])
}

model Invoice {
  id            String    @id @default(uuid())
  userId        String
  paymentId     String    @unique
  invoiceNumber String    @unique
  amount        Float
  createdAt     DateTime  @default(now())
  user          User      @relation(fields: [userId], references: [id])
}`;

  // Plan amounts helper
  const planCosts = {
    pro: 13.00,
    creator: 65.00,
    business: 0
  };

  const getPlanDisplayName = (p: string) => {
    if (p === 'pro') return 'Starter 500 (Pro) Plan';
    if (p === 'creator') return 'Creator 3,000 Plan';
    if (p === 'business') return 'Business Entities (Custom Deal)';
    if (p === 'extra_storage_50') return 'Extra Storage (+50 GB)';
    if (p === 'extra_storage_100') return 'Extra Storage (+100 GB)';
    if (p === 'extra_storage_500') return 'Extra Storage (+500 GB)';
    if (p === 'extra_storage_1000') return 'Extra Storage (+1 TB)';
    return 'Free Standard';
  };

  // --- LIVE RAZORPAY DIAGNOSTIC GATEWAY CONTROLLERS ---

  // A. Create Real Razorpay Order via Backend
  const handleSimulateCreateOrder = async () => {
    if (requireSignIn && !requireSignIn()) return;
    const mappedTier = orderPlanChoice === 'business' ? 'scale' : orderPlanChoice;
    const spec = CREDIT_TIER_SPECS[mappedTier];
    const reqBody = {
      userId: effectiveUserId,
      itemId: mappedTier,
      itemType: 'subscription',
      credits: spec.minCredits,
      couponCode: appliedCoupon?.code || undefined,
    };

    setIsCreatingOrder(true);
    setOrderApiLogs(`// Sending POST /api/razorpay/create-order ...\n${JSON.stringify(reqBody, null, 2)}`);
    try {
      const res = await authFetch('/api/razorpay/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reqBody),
      });
      const data = await res.json();
      setOrderApiResponse(res.ok ? data : null);
      if (res.ok && (data.orderId || data.order_id)) {
        setVerifyOrderId(data.orderId || data.order_id);
      }
      setOrderApiLogs(
        `// POST /api/razorpay/create-order -> HTTP ${res.status}\n` +
        `// REQUEST BODY:\n${JSON.stringify(reqBody, null, 2)}\n\n` +
        `// RESPONSE DATA:\n${JSON.stringify(data, null, 2)}`
      );
    } catch (err: any) {
      setOrderApiResponse(null);
      setOrderApiLogs(`// POST /api/razorpay/create-order -> NETWORK ERROR\n// ${err?.message || 'Request failed'}`);
    } finally {
      setIsCreatingOrder(false);
    }
  };

  // B. Trigger Official Razorpay Checkout Popup
  const handleOpenRzpCheckout = async () => {
    if (requireSignIn && !requireSignIn()) return;
    const mappedTier = orderPlanChoice === 'business' ? 'scale' : orderPlanChoice;
    setRzpCheckoutPlan(mappedTier);
    await handlePortalRazorpayPayNow();
  };

  // C. Verify Real Payment Signature against Backend
  const handleSimulateVerifyAndUpgrade = async () => {
    if (requireSignIn && !requireSignIn()) return;
    if (!verifyOrderId || !verifyPaymentId || !verifySignature) {
      setVerifyApiLogs('// ERROR: Provide razorpay_order_id, razorpay_payment_id, and razorpay_signature from an authentic Razorpay Checkout callback.');
      return;
    }

    setIsVerifyingSignature(true);
    setVerifyApiLogs('// Sending HMAC-SHA256 verification payload to POST /api/razorpay/verify-payment ...');

    try {
      const res = await authFetch('/api/razorpay/verify-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: effectiveUserId,
          razorpay_order_id: verifyOrderId.trim(),
          razorpay_payment_id: verifyPaymentId.trim(),
          razorpay_signature: verifySignature.trim(),
        }),
      });
      const data = await res.json();
      setVerifyApiResponse(data);
      setVerifyApiLogs(
        `// POST /api/razorpay/verify-payment -> HTTP ${res.status}\n` +
        `${JSON.stringify(data, null, 2)}`
      );
      if (res.ok && data.success) {
        await fetchVaultData();
      }
    } catch (err: any) {
      setVerifyApiLogs(`// POST /api/razorpay/verify-payment -> NETWORK ERROR\n// ${err?.message || 'Verification failed'}`);
    } finally {
      setIsVerifyingSignature(false);
    }
  };

  // D. Send Probe to Live Webhook Endpoint (/api/webhooks/razorpay)
  const handleSimulateWebhook = async () => {
    const payload = {
      entity: 'event',
      event: selectedWebhookEvent,
      contains: ['payment'],
      payload: {
        payment: {
          entity: {
            id: verifyPaymentId || 'pay_probe_unverified',
            order_id: verifyOrderId || 'order_probe_unverified',
            email: user?.email || '',
          },
        },
      },
      created_at: Math.floor(Date.now() / 1000),
    };

    setWebhookLogs(`// Sending POST /api/webhooks/razorpay (${selectedWebhookEvent}) ...`);
    try {
      const res = await fetch('/api/webhooks/razorpay', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      const text = await res.text();
      setWebhookLogs(
        `// POST /api/webhooks/razorpay -> HTTP ${res.status}\n` +
        `// Strict signature verification enforced server-side.\n\n` +
        `// RESPONSE:\n${text}\n\n` +
        `// PAYLOAD SENT:\n${JSON.stringify(payload, null, 2)}`
      );
    } catch (err: any) {
      setWebhookLogs(`// POST /api/webhooks/razorpay -> NETWORK ERROR\n// ${err?.message || 'Request failed'}`);
    }
  };

  useEffect(() => {
    loadRazorpayCheckoutScript().catch(() => {
      // Errors surfaced when Pay Now is clicked
    });
  }, []);

  const handlePortalRazorpayPayNow = async () => {
    if (requireSignIn && !requireSignIn()) return;
    setRzpPayLoading(true);
    setRzpPayError(null);
    try {
      const spec = CREDIT_TIER_SPECS[rzpCheckoutPlan];
      const result = await launchRazorpayCheckout({
        userId: effectiveUserId,
        userName: user?.name || 'Algoedit Member',
        userEmail: user?.email || '',
        itemId: rzpCheckoutPlan,
        itemType: 'subscription',
        credits: spec.minCredits,
        description: `${spec.name} (${spec.minCredits.toLocaleString()} Credits)`,
        couponCode: appliedCoupon?.code,
      });

      if ('dismissed' in result && result.dismissed) {
        return;
      }

      const verified = result as RazorpayVerifiedResult;
      setRzpPayReceipt(verified);

      const nextPlan = rzpCheckoutPlan === 'scale' ? 'business' : rzpCheckoutPlan;
      setUserPlan(nextPlan);
      setTotalStorageLimit(rzpCheckoutPlan === 'pro' ? 100 : rzpCheckoutPlan === 'creator' ? 500 : 2000);

      const invoiceNumber = `INV-2026-${Math.floor(1000 + Math.random() * 9000)}`;
      setPaymentsDatabase((prev) => [
        {
          id: verified.paymentId,
          userId: effectiveUserId,
          plan: rzpCheckoutPlan,
          amount: verified.amountINR,
          currency: 'INR',
          status: 'SUCCESS',
          method: 'RAZORPAY',
          createdAt: new Date().toISOString().replace('T', ' ').substring(0, 19),
          invoiceNumber,
        },
        ...prev,
      ]);

      fetchVaultData();

      addEmailLog(
        'Razorpay Payment Confirmed',
        `Verified Razorpay payment (${verified.paymentId}) of ₹${verified.amountINR.toFixed(2)} INR for Algoedit. Added ${verified.creditsAdded.toLocaleString()} credits.`,
        invoiceNumber
      );
    } catch (err: any) {
      setRzpPayError(err?.message || 'Unable to complete Razorpay Checkout.');
    } finally {
      setRzpPayLoading(false);
    }
  };

  // E. Verified Storage Expansion via Razorpay Checkout
  const handleBuyStorage = async (gb: number, _cost: number) => {
    if (requireSignIn && !requireSignIn()) return;
    if (!effectiveUserId) return;
    setRzpPayLoading(true);
    setRzpPayError(null);
    const packageId = gb >= 200 ? 'addon_200gb' : gb >= 50 ? 'addon_50gb' : 'addon_10gb';
    try {
      const result = await launchRazorpayCheckout({
        userId: effectiveUserId,
        userName: user?.name || 'AlgoEdit Member',
        userEmail: user?.email || '',
        itemId: packageId,
        itemType: 'storage',
        credits: 0,
        description: `Cloudflare R2 Storage Add-On (+${gb} GB)`,
      });
      if ('dismissed' in result && result.dismissed) return;

      const verified = result as RazorpayVerifiedResult;
      setExtraStoragePurchased(prev => prev + gb);
      await fetchVaultData();
      addEmailLog('Storage Add-On Activated', `Verified Razorpay payment (${verified.paymentId}) for +${gb} GB extra Cloudflare R2 capacity.`);
    } catch (err: any) {
      setRzpPayError(err?.message || 'Unable to complete storage expansion checkout.');
    } finally {
      setRzpPayLoading(false);
    }
  };

  // Coupon apply
  const handleApplyCoupon = () => {
    const code = couponCode.trim().toUpperCase();
    if (code === 'SAVE30') {
      setAppliedCoupon({ code, type: 'percentage', value: 30 });
      setCouponFeedback({ status: 'success', message: 'Coupon applied! Enjoy 30% discount off subscription order billing.' });
    } else if (code === 'EXTRA50') {
      setExtraStoragePurchased(prev => prev + 50);
      setCouponFeedback({ status: 'success', message: 'Storage coupon applied! Added +50 GB Free extra cloud capacity instantly!' });
    } else if (code === 'NEURAL90') {
      setAppliedCoupon({ code, type: 'percentage', value: 90 });
      setCouponFeedback({ status: 'success', message: 'Hyper discount applied! Unlocked 90% discount on subscription orders.' });
    } else {
      setCouponFeedback({ status: 'error', message: 'Invalid or expired coupon credentials.' });
    }
  };

  // Admin issue refund note (only operates on server-recorded admin/user transactions)
  const handleIssueRefund = (_payId: string, _amount: number) => {
    setRzpPayError('Refunds must be executed directly from the Razorpay / Stripe merchant dashboard so gateway settlement stays synchronized.');
  };

  // Mail logs helper
  const addEmailLog = (subject: string, body: string, invNum?: string) => {
    const freshMail = {
      subject,
      body,
      date: new Date().toLocaleTimeString(),
      invoiceAttached: invNum || null
    };
    setOutgoingMailLogs(prev => [freshMail, ...prev]);
  };

  // Print raw Invoice template
  const handlePrintMockInvoice = () => {
    window.print();
  };

  return (
    <div id="razorpay-devkit-console" className="space-y-8 font-sans pb-12">
      {/* Title Header Banner Area */}
      <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-white/5 pb-8 gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="p-1 px-2 rounded-md bg-purple-500/10 text-purple-400 font-mono text-[10px] font-bold border border-purple-500/15">
              STUDIO COMPUTE &amp; INVOICING SUITE
            </span>
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
          </div>
          <h1 className="text-3xl font-black text-white tracking-tighter uppercase font-sans">
            Studio Credits &amp; Invoicing Portal
          </h1>
          <p className="text-slate-400 text-sm mt-1 max-w-2xl leading-normal">
            Manage compute credits, process secure studio transactions, review billing statements, download invoices, and configure subscription plans from a unified studio console.
          </p>
        </div>
        
        {/* Short info indicators */}
        <div className="flex items-center gap-3">
          <button 
            onClick={() => setActiveTab('user')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border font-bold text-xs transition-colors cursor-pointer ${
              userPlan !== 'free' 
                ? 'bg-[#8DB8CC]/15 text-[#8DB8CC] border-[#8DB8CC]/40' 
                : 'bg-[#10161B] border-[#26313A] text-slate-300 hover:border-[#AFC3CF]/40'
            }`}
          >
            <Wallet size={14} className="text-[#8DB8CC]" />
            Plan Status: <span className="uppercase text-white">{userPlan}</span>
          </button>
        </div>
      </div>

      {/* Primary Tab Selector Menu Buttons */}
      <div className="flex flex-wrap gap-2 border-b border-white/5 pb-4">
        <button
          onClick={() => setActiveTab('user')}
          className={`flex items-center gap-2 px-4.5 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider transition-all duration-300 cursor-pointer ${
            activeTab === 'user'
              ? 'bg-gradient-to-r from-white via-[#E8F0F4] to-[#AFC3CF] text-[#050709] shadow-[0_0_20px_rgba(255,255,255,0.25)] font-black'
              : 'text-slate-400 hover:text-white bg-[#10161B] border border-[#26313A] hover:border-[#AFC3CF]/40'
          }`}
        >
          <Wallet size={14} />
          User Subscriptions &amp; Storage
        </button>

        <button
          onClick={() => setActiveTab('vault')}
          className={`flex items-center gap-2 px-4.5 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider transition-all duration-300 cursor-pointer ${
            activeTab === 'vault'
              ? 'bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400 text-[#050709] shadow-[0_0_20px_rgba(52,211,153,0.3)] font-black'
              : 'text-slate-400 hover:text-white bg-[#10161B] border border-[#26313A] hover:border-emerald-500/40'
          }`}
        >
          <ShieldCheck size={14} className={activeTab === 'vault' ? 'text-black' : 'text-emerald-400'} />
          Zero-Leak Vault &amp; Auto-Deduct
          {autoDeductConsent ? (
            <span className="px-1.5 py-0.5 rounded text-[9px] bg-emerald-500 text-black font-black uppercase">
              Consent Active
            </span>
          ) : (
            <span className="px-1.5 py-0.5 rounded text-[9px] bg-zinc-800 text-slate-300 border border-white/10 font-mono">
              Auto-Debit Off
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('dev')}
          className={`flex items-center gap-2 px-4.5 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider transition-all duration-300 cursor-pointer ${
            activeTab === 'dev'
              ? 'bg-gradient-to-r from-white via-[#E8F0F4] to-[#AFC3CF] text-[#050709] shadow-[0_0_20px_rgba(255,255,255,0.25)] font-black'
              : 'text-slate-400 hover:text-white bg-[#10161B] border border-[#26313A] hover:border-[#AFC3CF]/40'
          }`}
        >
          <Terminal size={14} />
          Developer Sandbox API Gateway
        </button>

        <button
          onClick={() => setActiveTab('admin')}
          className={`flex items-center gap-2 px-4.5 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider transition-all duration-300 cursor-pointer ${
            activeTab === 'admin'
              ? 'bg-gradient-to-r from-white via-[#E8F0F4] to-[#AFC3CF] text-[#050709] shadow-[0_0_20px_rgba(255,255,255,0.25)] font-black'
              : 'text-slate-400 hover:text-white bg-[#10161B] border border-[#26313A] hover:border-[#AFC3CF]/40'
          }`}
        >
          <BarChart2 size={14} />
          Admin Revenue Analytics
        </button>

        <button
          onClick={() => setActiveTab('history')}
          className={`flex items-center gap-2 px-4.5 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider transition-all duration-300 cursor-pointer ${
            activeTab === 'history'
              ? 'bg-gradient-to-r from-white via-[#E8F0F4] to-[#AFC3CF] text-[#050709] shadow-[0_0_20px_rgba(255,255,255,0.25)] font-black'
              : 'text-slate-400 hover:text-white bg-[#10161B] border border-[#26313A] hover:border-[#AFC3CF]/40'
          }`}
        >
          <FileText size={14} />
          Invoice History Logs ({paymentsDatabase.length})
        </button>

        <button
          onClick={() => setActiveTab('emails')}
          className={`relative flex items-center gap-2 px-4.5 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider transition-all duration-300 cursor-pointer ${
            activeTab === 'emails'
              ? 'bg-gradient-to-r from-white via-[#E8F0F4] to-[#AFC3CF] text-[#050709] shadow-[0_0_20px_rgba(255,255,255,0.25)] font-black'
              : 'text-slate-400 hover:text-white bg-[#10161B] border border-[#26313A] hover:border-[#AFC3CF]/40'
          }`}
        >
          <Mail size={14} />
          Resend Notifications Preview
          {outgoingMailLogs.length > 0 && (
            <span className="absolute -top-1.5 -right-1.5 px-1.5 py-0.5 rounded-full bg-rose-500 text-[8px] text-white font-black animate-pulse">
              {outgoingMailLogs.length}
            </span>
          )}
        </button>
      </div>

      {/* --- RENDER ACTIVE TAB --- */}
      <AnimatePresence mode="wait">
        
        {/* TAB 1: USER SUBSCRIPTIONS & STORAGE UPGRADES */}
        {activeTab === 'user' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            {/* Split layout: Upgrade Panel and Storage controls */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              
              {/* Left card: Current subscription tier specifications */}
              <div className="lg:col-span-8 bg-[#090b11]/90 rounded-3xl border border-white/5 p-6 sm:p-8 flex flex-col justify-between relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 blur-2xl rounded-full pointer-events-none" />
                
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <div>
                      <span className="text-[10px] uppercase font-mono tracking-widest text-[#00c6ff] font-extrabold block mb-1">
                        YOUR PROFILE LIMITATIONS
                      </span>
                      <h2 className="text-2xl font-black text-white tracking-tight">
                        Active Monetization Tier
                      </h2>
                    </div>
                    
                    <span className="px-4 py-1.5 rounded-full text-[11px] font-black tracking-widest bg-emerald-500/10 text-emerald-405 text-emerald-400 border border-emerald-500/20 uppercase animate-pulse">
                      STATUS: ACTIVE
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
                    <div className="p-4 rounded-2xl bg-zinc-950/60 border border-white/[0.03]">
                      <span className="text-[10px] text-slate-500 font-mono uppercase tracking-wider block mb-1">CURRENT PLAN</span>
                      <span className="text-lg font-black text-white uppercase tracking-tight block">
                        {userPlan} Tier
                      </span>
                      <span className="text-[10px] text-slate-400 font-medium">Billed automatically</span>
                    </div>

                    <div className="p-4 rounded-2xl bg-zinc-950/60 border border-white/[0.03]">
                      <span className="text-[10px] text-slate-500 font-mono uppercase tracking-wider block mb-1">AUTO EXPIRY</span>
                      <span className="text-lg font-black text-white block">
                        {subscriptionExpiry}
                      </span>
                      <span className="text-[10px] text-slate-400 font-medium">{autoRenewal ? 'Set for Auto-Renewal' : 'Ends this period'}</span>
                    </div>

                    <div className="p-4 rounded-2xl bg-zinc-950/60 border border-white/[0.03]">
                      <span className="text-[10px] text-slate-500 font-mono uppercase tracking-wider block mb-1">STORAGE CAPACITY</span>
                      <span className="text-lg font-black text-white block">
                        {totalStorageLimit} GB
                      </span>
                      <span className="text-[10px] text-slate-400 font-medium">{usedStorage.toFixed(2)} GB applied</span>
                    </div>
                  </div>

                  {/* Dynamic Cloud Storage Capacity visual representer */}
                  <div className="space-y-2 mb-8">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-400 font-bold flex items-center gap-1.5">
                        <HardDrive size={13} className="text-cyan-400" />
                        Custom Storage Usage Metrics
                      </span>
                      <span className="font-mono text-white font-heavy">
                        {usedStorage.toFixed(2)} GB / {totalStorageLimit} GB ({((usedStorage / totalStorageLimit) * 100).toFixed(1)}%)
                      </span>
                    </div>
                    {/* Visual bar */}
                    <div className="h-2.5 bg-zinc-900 rounded-lg overflow-hidden border border-white/[0.05]">
                      <div 
                        className="h-full bg-gradient-to-r from-cyan-500 via-indigo-500 to-purple-500 rounded-lg transition-all duration-500"
                        style={{ width: `${Math.min(100, (usedStorage / totalStorageLimit) * 100)}%` }}
                      />
                    </div>
                    <div className="flex justify-between items-center text-[10px] text-slate-500 font-mono">
                      <span>Available: {(totalStorageLimit - usedStorage).toFixed(2)} GB</span>
                      <span>{extraStoragePurchased > 0 ? `Includes +${extraStoragePurchased} GB purchased extras` : 'Standard allocation limit'}</span>
                    </div>
                  </div>

                  {/* Live Razorpay Checkout Card (INR · Algoedit) */}
                  <div className="border-t border-white/5 pt-6 mb-6">
                    <div className="p-5 rounded-2xl bg-[#070b12] border border-[#3395ff]/25 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-[10px] uppercase font-mono tracking-widest text-[#3395ff] font-black block">
                            Official Razorpay Checkout · Algoedit
                          </span>
                          <h3 className="text-sm font-black text-white mt-0.5">
                            Instant Credit &amp; Plan Payment in INR
                          </h3>
                        </div>
                        <span className="px-2.5 py-1 rounded-lg bg-[#3395ff]/10 border border-[#3395ff]/25 text-[#3395ff] font-mono text-[10px] font-bold">
                          INR (₹)
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {(['pro', 'creator', 'scale'] as const).map((tierKey) => {
                          const spec = CREDIT_TIER_SPECS[tierKey];
                          const quote = calculateCreditPrice(tierKey, spec.minCredits);
                          const discountFactor = appliedCoupon?.type === 'percentage' ? (100 - appliedCoupon.value) / 100 : 1;
                          const finalInr = Number((quote.inrRounded * discountFactor).toFixed(2));
                          const active = rzpCheckoutPlan === tierKey;
                          return (
                            <button
                              key={tierKey}
                              type="button"
                              onClick={() => {
                                setRzpCheckoutPlan(tierKey);
                                setRzpPayError(null);
                              }}
                              className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                                active
                                  ? 'border-[#3395ff] bg-[#3395ff]/10'
                                  : 'border-white/5 bg-slate-950/60 hover:border-white/15'
                              }`}
                            >
                              <span className="text-[10px] font-mono uppercase text-slate-400 block">{spec.tierLabel}</span>
                              <span className="text-sm font-black text-white block">{spec.minCredits.toLocaleString()} Credits</span>
                              <span className="text-xs font-mono font-bold text-[#3395ff] block mt-0.5">
                                ₹{finalInr.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} INR
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {rzpPayError && (
                        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs flex items-center gap-2">
                          <AlertCircle size={14} className="flex-shrink-0" />
                          <span>{rzpPayError}</span>
                        </div>
                      )}

                      {rzpPayReceipt && (
                        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-xs space-y-1">
                          <div className="font-black text-emerald-400 flex items-center gap-1.5 uppercase tracking-wider">
                            <CheckCircle2 size={15} />
                            <span>Payment Confirmation</span>
                          </div>
                          <p>{rzpPayReceipt.message}</p>
                          <div className="font-mono text-[11px] text-slate-200 pt-1 flex flex-wrap gap-x-4 gap-y-1">
                            <span>Payment ID: <strong>{rzpPayReceipt.paymentId}</strong></span>
                            <span>Order ID: <strong>{rzpPayReceipt.orderId}</strong></span>
                            <span>Amount: <strong>₹{rzpPayReceipt.amountINR.toFixed(2)} INR</strong></span>
                          </div>
                        </div>
                      )}

                      <button
                        type="button"
                        id="btn-portal-razorpay-pay-now"
                        onClick={handlePortalRazorpayPayNow}
                        disabled={rzpPayLoading}
                        className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#3395ff] hover:bg-[#2284ee] text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
                      >
                        {rzpPayLoading ? (
                          <>
                            <RefreshCw size={14} className="animate-spin" />
                            <span>Opening Razorpay Checkout...</span>
                          </>
                        ) : (
                          <>
                            <CreditCard size={14} />
                            <span>Pay Now</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Storage booster list */}
                  <div className="border-t border-white/5 pt-6">
                    <h3 className="text-xs font-black text-white uppercase tracking-widest mb-3 flex items-center gap-2">
                      <Sparkles size={12} className="text-purple-400 animate-pulse" />
                      Extra Storage Add-on Boosters (Pay-as-you-go)
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <button
                        onClick={() => handleBuyStorage(50, 5.00)}
                        className="p-3 bg-slate-950/50 hover:bg-[#0c0d12] rounded-xl border border-white/5 hover:border-cyan-500/40 text-left transition-all duration-300 flex flex-col justify-between cursor-pointer"
                      >
                        <span className="text-[11px] text-slate-500 font-bold block mb-1">BOOSTER</span>
                        <span className="text-sm font-heavy text-white block">+50 GB</span>
                        <span className="text-[10px] text-cyan-400 font-semibold">$5.00</span>
                      </button>

                      <button
                        onClick={() => handleBuyStorage(100, 9.00)}
                        className="p-3 bg-slate-950/50 hover:bg-[#0c0d12] rounded-xl border border-white/5 hover:border-cyan-500/40 text-left transition-all duration-300 flex flex-col justify-between cursor-pointer"
                      >
                        <span className="text-[11px] text-slate-500 font-bold block mb-1">POPULAR</span>
                        <span className="text-sm font-heavy text-white block">+100 GB</span>
                        <span className="text-[10px] text-cyan-400 font-semibold">$9.00</span>
                      </button>

                      <button
                        onClick={() => handleBuyStorage(500, 19.00)}
                        className="p-3 bg-slate-950/50 hover:bg-[#0c0d12] rounded-xl border border-white/5 hover:border-purple-500/40 text-left transition-all duration-300 flex flex-col justify-between cursor-pointer"
                      >
                        <span className="text-[11px] text-slate-500 font-bold block mb-1">PRO CHOICE</span>
                        <span className="text-sm font-heavy text-white block">+500 GB</span>
                        <span className="text-[10px] text-purple-400 font-semibold">$19.00</span>
                      </button>

                      <button
                        onClick={() => handleBuyStorage(1000, 29.00)}
                        className="p-3 bg-slate-950/50 hover:bg-[#0c0d12] rounded-xl border border-white/5 hover:border-purple-500/40 text-left transition-all duration-300 flex flex-col justify-between cursor-pointer"
                      >
                        <span className="text-[11px] text-slate-500 font-bold block mb-1">UNLIMITED</span>
                        <span className="text-sm font-heavy text-white block">+1 TB</span>
                        <span className="text-[10px] text-purple-400 font-semibold">$29.00</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/5 pt-6 mt-8">
                  <div className="flex items-center gap-4 flex-wrap">
                    <label className="flex items-center gap-2 text-xs text-slate-400 font-bold cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={autoRenewal}
                        onChange={(e) => {
                          const val = e.target.checked;
                          setAutoRenewal(val);
                          handleUpdateMandate(val);
                          addEmailLog('Auto-Renewal Modified', `You changed your subscription auto-renewal settings to: ${val ? 'ENABLED' : 'DISABLED'}`);
                        }}
                        className="accent-emerald-400 rounded border-white/10"
                      />
                      Enable Auto-Renewal Subscription
                    </label>
                    <button
                      onClick={() => setActiveTab('vault')}
                      className="text-xs text-emerald-400 hover:text-emerald-300 flex items-center gap-1 font-bold underline underline-offset-4 cursor-pointer"
                    >
                      <ShieldCheck size={13} />
                      Zero-Leak Payment Vault &amp; Consent Rules &rarr;
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    {cancelConfirmOpen ? (
                      <>
                        <span className="text-[11px] text-rose-300 font-medium">Cancel auto-renewal &amp; revert to Free?</span>
                        <button
                          onClick={() => {
                            setCancelConfirmOpen(false);
                            setUserPlan('free');
                            setAutoRenewal(false);
                            handleUpdateMandate(false);
                            addEmailLog('Subscription Cancelled', 'Your paid subscription renewal has been disabled.');
                          }}
                          className="px-3 py-1.5 rounded-xl text-[10.5px] font-black uppercase tracking-wider bg-rose-500 text-white hover:bg-rose-400 transition-colors cursor-pointer"
                        >
                          Confirm Cancel
                        </button>
                        <button
                          onClick={() => setCancelConfirmOpen(false)}
                          className="px-3 py-1.5 rounded-xl text-[10.5px] font-bold uppercase tracking-wider text-slate-400 border border-white/10 hover:text-white transition-colors cursor-pointer"
                        >
                          Keep Plan
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={() => setCancelConfirmOpen(true)}
                        className="px-4 py-2 rounded-xl text-[10.5px] font-black uppercase tracking-wider text-rose-400 border border-rose-500/10 hover:bg-rose-500/5 transition-colors cursor-pointer"
                      >
                        Cancel Subscription Gracefully
                      </button>
                    )}
                  </div>
                </div>

              </div>

              {/* Right card: Subscription Coupon & Discount Apply Panel */}
              <div className="lg:col-span-4 bg-[#090b11]/90 rounded-3xl border border-white/5 p-6 flex flex-col justify-between">
                <div>
                  <h3 className="text-xs font-black text-[#00c6ff] uppercase tracking-widest mb-1">
                    COUPON SYSTEM CONSOLE
                  </h3>
                  <h2 className="text-lg font-black text-white tracking-tight mb-4">
                    Apply Promo Discount Codes
                  </h2>
                  <p className="text-xs text-slate-400 leading-normal mb-4">
                    Test the coupon engine with the codes below to achieve instant high-percentage discounts of matching price values.
                  </p>

                  <div className="space-y-2 mb-6">
                    <div className="p-2 px-3 rounded-lg bg-zinc-950/80 border border-white/[0.02] flex items-center justify-between text-xs font-mono">
                      <span className="text-purple-400 font-bold">SAVE30</span>
                      <span className="text-slate-500 text-[10px]">30% discount subscriptions</span>
                    </div>
                    <div className="p-2 px-3 rounded-lg bg-zinc-950/80 border border-white/[0.02] flex items-center justify-between text-xs font-mono">
                      <span className="text-[#00c6ff] font-bold">EXTRA50</span>
                      <span className="text-slate-500 text-[10px]">+50 GB storage applied instantly</span>
                    </div>
                    <div className="p-2 px-3 rounded-lg bg-zinc-950/80 border border-white/[0.02] flex items-center justify-between text-xs font-mono">
                      <span className="text-amber-400 font-bold">NEURAL90</span>
                      <span className="text-slate-500 text-[10px]">90% absolute order discount</span>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <input 
                      type="text"
                      placeholder="ENTER PROMO OR REFERRAL CODE"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value)}
                      className="w-full h-11 px-4 text-xs font-black rounded-xl bg-zinc-950 border border-white/10 text-white placeholder-slate-600 focus:outline-none focus:border-cyan-500 uppercase font-mono"
                    />

                    <button
                      onClick={handleApplyCoupon}
                      className="w-full h-11 rounded-xl bg-slate-100 hover:bg-white text-zinc-950 font-black text-xs uppercase tracking-wider transition-colors cursor-pointer"
                    >
                      Verify &amp; Apply Coupon
                    </button>
                  </div>

                  {couponFeedback && (
                    <div className={`mt-4 p-3 rounded-xl border text-xs leading-normal flex items-start gap-2 ${
                      couponFeedback.status === 'success'
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                        : 'bg-rose-500/10 border-rose-500/30 text-rose-450 text-rose-400'
                    }`}>
                      <Info size={14} className="flex-shrink-0 mt-0.5" />
                      <span>{couponFeedback.message}</span>
                    </div>
                  )}
                </div>

                {appliedCoupon && (
                  <div className="p-3 Rounded-2xl bg-zinc-950 border border-white/[0.02] mt-6 flex justify-between items-center text-xs">
                    <div className="space-y-0.5">
                      <span className="font-mono bg-indigo-650 text-white bg-indigo-500 px-2 py-0.5 rounded text-[10px] font-bold">
                        {appliedCoupon.code} ACTIVE
                      </span>
                      <span className="text-[10px] text-slate-500 block">Applied order discount: {appliedCoupon.type === 'percentage' ? `${appliedCoupon.value}%` : `$${appliedCoupon.value}`}</span>
                    </div>
                    <button
                      onClick={() => {
                        setAppliedCoupon(null);
                        setCouponFeedback(null);
                        setCouponCode('');
                      }}
                      className="p-1.5 text-slate-500 hover:text-white hover:bg-white/5 rounded-full"
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {/* TAB: ZERO-LEAK PAYMENT VAULT & AUTO-DEDUCT ALGORITHM */}
        {activeTab === 'vault' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-8"
          >
            {/* Header & Security Architecture Guarantee */}
            <div className="p-6 md:p-8 rounded-3xl bg-gradient-to-br from-[#0c1219] via-[#090e15] to-[#06080c] border border-emerald-500/20 relative overflow-hidden shadow-2xl">
              <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/5 rounded-full blur-3xl -mr-32 -mt-32 pointer-events-none" />
              
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
                <div className="space-y-2 max-w-3xl">
                  <div className="flex items-center gap-2.5">
                    <span className="p-1.5 rounded-lg bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                      <ShieldCheck size={18} />
                    </span>
                    <span className="text-xs font-mono font-bold tracking-widest text-emerald-400 uppercase">
                      PCI-DSS Level 1 &bull; AES-256-GCM Envelope Encryption
                    </span>
                  </div>
                  <h2 className="text-2xl md:text-3xl font-black text-white tracking-tight">
                    Zero-Leak Payment Vault &amp; User Consent Engine
                  </h2>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Personal payment details are encrypted before entering the database using authenticated AES-256-GCM cryptography. Security codes (CVV) are validated in transient memory and discarded immediately with zero disk retention. The system strictly adheres to your explicit consent: if you choose not to auto-deduct, the server-side algorithm unconditionally rejects any automated charges.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row lg:flex-col gap-2 min-w-[240px]">
                  <div className="p-3 rounded-2xl bg-black/40 border border-white/5 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 flex-shrink-0">
                      <Lock size={16} />
                    </div>
                    <div>
                      <div className="text-[11px] font-bold text-white">Zero Raw Card Exposure</div>
                      <div className="text-[10px] text-slate-400">Masked display only (•••• 4242)</div>
                    </div>
                  </div>

                  <div className="p-3 rounded-2xl bg-black/40 border border-white/5 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 flex-shrink-0">
                      <ShieldAlert size={16} />
                    </div>
                    <div>
                      <div className="text-[11px] font-bold text-white">Strict Consent Enforced</div>
                      <div className="text-[10px] text-slate-400">Guaranteed no auto-deduct without permission</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Main 2-Column Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              
              {/* LEFT COLUMN: CONSENT MANDATE & CARD VAULTING FORM */}
              <div className="lg:col-span-6 space-y-6">
                
                {/* 1. AUTO-DEDUCT CONSENT CONTROL PANEL */}
                <div className="p-6 rounded-3xl bg-[#090b11]/90 border border-white/10 space-y-5 shadow-xl">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-mono font-bold text-emerald-400 tracking-wider uppercase block">
                        ALGORITHM CONSENT GATE
                      </span>
                      <h3 className="text-lg font-black text-white">Auto-Deduct Permission Mandate</h3>
                    </div>
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                      autoDeductConsent 
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' 
                        : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                    }`}>
                      {autoDeductConsent ? 'Auto-Debit Active' : 'Auto-Debit Disabled'}
                    </span>
                  </div>

                  {/* Primary Toggle Switch */}
                  <div className={`p-4 rounded-2xl border transition-all duration-300 flex items-center justify-between gap-4 ${
                    autoDeductConsent 
                      ? 'bg-emerald-950/20 border-emerald-500/30' 
                      : 'bg-zinc-950/60 border-white/5'
                  }`}>
                    <div className="space-y-1">
                      <div className="text-sm font-bold text-white flex items-center gap-2">
                        <span>Allow Automatic Account Deductions</span>
                        {autoDeductConsent && <CheckCircle size={14} className="text-emerald-400" />}
                      </div>
                      <p className="text-xs text-slate-400 leading-normal">
                        {autoDeductConsent 
                          ? 'You have granted explicit consent for automated renewal charges up to your monthly limit.'
                          : 'You have chosen NOT to auto-deduct. The algorithm is strictly blocked from making any automatic deductions.'}
                      </p>
                    </div>

                    <label className="relative inline-flex items-center cursor-pointer flex-shrink-0">
                      <input 
                        type="checkbox" 
                        checked={autoDeductConsent} 
                        onChange={(e) => {
                          const val = e.target.checked;
                          setAutoDeductConsent(val);
                          handleUpdateMandate(val);
                        }}
                        className="sr-only peer"
                      />
                      <div className="w-13 h-7 bg-zinc-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[3px] after:left-[4px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
                    </label>
                  </div>

                  {/* Monthly Safety Budget & Triggers */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold text-slate-300 block">
                        Monthly Safety Budget Cap (USD)
                      </label>
                      <div className="relative">
                        <DollarSign size={14} className="absolute left-3 top-3 text-slate-500" />
                        <input 
                          type="number"
                          min="10"
                          max="5000"
                          value={monthlyBudgetLimit}
                          onChange={(e) => setMonthlyBudgetLimit(Number(e.target.value))}
                          className="w-full h-10 pl-8 pr-3 rounded-xl bg-zinc-950 border border-white/10 text-white text-xs font-mono font-bold focus:outline-none focus:border-emerald-400"
                        />
                      </div>
                      <span className="text-[10px] text-slate-500 block">
                        Charges beyond this limit are automatically blocked.
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold text-slate-300 block">
                        Deduction Trigger Policy
                      </label>
                      <select
                        value={deductTrigger}
                        onChange={(e: any) => setDeductTrigger(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl bg-zinc-950 border border-white/10 text-white text-xs font-bold focus:outline-none focus:border-emerald-400"
                      >
                        <option value="on_plan_renewal">On Plan Renewal Only</option>
                        <option value="on_low_token_balance">On Low Token Balance (&lt;10%)</option>
                        <option value="scheduled_monthly">Scheduled 1st of Each Month</option>
                      </select>
                      <span className="text-[10px] text-slate-500 block">
                        Current month deducted: ${totalDeductedThisMonth.toFixed(2)} USD
                      </span>
                    </div>
                  </div>

                  {/* Action button & feedback */}
                  <div className="pt-2 flex items-center justify-between gap-3">
                    <div className="text-[11px] text-slate-400 font-mono">
                      {mandateConsentTimestamp ? (
                        <span>Consent recorded: {new Date(mandateConsentTimestamp).toLocaleDateString()}</span>
                      ) : (
                        <span>Consent status: Pending user preference</span>
                      )}
                    </div>
                    <button
                      onClick={() => handleUpdateMandate()}
                      disabled={isUpdatingMandate}
                      className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs uppercase tracking-wider transition-all disabled:opacity-50 cursor-pointer"
                    >
                      {isUpdatingMandate ? 'Saving Mandate...' : 'Update Policy'}
                    </button>
                  </div>

                  {mandateFeedback && (
                    <div className={`p-3 rounded-xl border text-xs leading-normal flex items-start gap-2 ${
                      mandateFeedback.status === 'success'
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                        : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                    }`}>
                      <Info size={14} className="flex-shrink-0 mt-0.5" />
                      <span>{mandateFeedback.message}</span>
                    </div>
                  )}
                </div>

                {/* 2. VAULT A NEW CARD TO ENCRYPTED DATABASE */}
                <div className="p-6 rounded-3xl bg-[#090b11]/90 border border-white/10 space-y-5 shadow-xl">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-mono font-bold text-cyan-400 tracking-wider uppercase block">
                        DATABASE INGESTION
                      </span>
                      <h3 className="text-lg font-black text-white">Vault Payment Method</h3>
                    </div>
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-300 text-[10px] font-mono font-bold">
                      <Key size={12} />
                      <span>AES-256-GCM</span>
                    </div>
                  </div>

                  {/* Visual Card Preview */}
                  <div className="w-full h-44 rounded-2xl p-5 bg-gradient-to-tr from-[#051119] via-[#091f2c] to-[#042838] border border-cyan-500/30 relative flex flex-col justify-between overflow-hidden shadow-2xl">
                    <div className="absolute top-0 right-0 w-48 h-48 bg-cyan-400/10 rounded-full blur-2xl pointer-events-none" />
                    
                    <div className="flex items-center justify-between relative z-10">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-6 rounded bg-amber-400/80 border border-amber-300/50 shadow-inner flex items-center justify-center">
                          <div className="w-5 h-4 border border-amber-600/40 rounded-sm" />
                        </div>
                        <span className="text-[10px] font-mono text-cyan-300 uppercase tracking-widest">
                          VAULTED PASSKEY
                        </span>
                      </div>
                      <span className="text-xs font-black uppercase text-white font-mono tracking-wider px-2 py-0.5 rounded bg-black/40 border border-white/10">
                        {cardBrand.toUpperCase()} &bull; {cardGateway.toUpperCase()}
                      </span>
                    </div>

                    <div className="font-mono text-lg md:text-xl font-bold tracking-widest text-white relative z-10">
                      •••• •••• •••• {cardLast4.padEnd(4, '•')}
                    </div>

                    <div className="flex items-center justify-between text-xs font-mono relative z-10">
                      <div>
                        <div className="text-[9px] text-cyan-300/70 uppercase">Cardholder</div>
                        <div className="font-bold text-white uppercase tracking-wider truncate max-w-[180px]">
                          {cardHolder || 'STUDIO CREATOR'}
                        </div>
                      </div>
                      <div>
                        <div className="text-[9px] text-cyan-300/70 uppercase">Expires</div>
                        <div className="font-bold text-white">
                          {String(cardExpMonth).padStart(2, '0')}/{String(cardExpYear).slice(-2)}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Tokenized Metadata Form (Zero Raw PAN / CVV Collection) */}
                  <form onSubmit={handleVaultCard} className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold text-slate-300 block">
                        Cardholder Name (as registered with gateway)
                      </label>
                      <input 
                        type="text"
                        placeholder="ALEXANDER VANCE"
                        value={cardHolder}
                        onChange={(e) => setCardHolder(e.target.value)}
                        required
                        className="w-full h-10 px-3.5 rounded-xl bg-zinc-950 border border-white/10 text-white text-xs font-medium focus:outline-none focus:border-cyan-400 uppercase"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-slate-300 block">
                          Card Network
                        </label>
                        <select
                          value={cardBrand}
                          onChange={(e: any) => setCardBrand(e.target.value)}
                          className="w-full h-10 px-2.5 rounded-xl bg-zinc-950 border border-white/10 text-white text-xs font-mono font-bold focus:outline-none focus:border-cyan-400 uppercase"
                        >
                          <option value="visa">VISA</option>
                          <option value="mastercard">Mastercard</option>
                          <option value="rupay">RuPay</option>
                          <option value="amex">American Express</option>
                          <option value="discover">Discover</option>
                          <option value="jcb">JCB</option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-slate-300 block">
                          Last 4 Digits Only
                        </label>
                        <div className="relative">
                          <CreditCard size={15} className="absolute left-3.5 top-3 text-slate-500" />
                          <input 
                            type="text"
                            maxLength={4}
                            placeholder="4242"
                            value={cardLast4}
                            onChange={(e) => setCardLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                            required
                            className="w-full h-10 pl-10 pr-3.5 rounded-xl bg-zinc-950 border border-white/10 text-white text-xs font-mono font-bold focus:outline-none focus:border-cyan-400 tracking-widest"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-slate-300 block">Exp Month</label>
                        <select
                          value={cardExpMonth}
                          onChange={(e) => setCardExpMonth(Number(e.target.value))}
                          className="w-full h-10 px-2.5 rounded-xl bg-zinc-950 border border-white/10 text-white text-xs font-mono font-bold focus:outline-none focus:border-cyan-400"
                        >
                          {Array.from({ length: 12 }, (_, i) => i + 1).map(m => (
                            <option key={m} value={m}>{String(m).padStart(2, '0')}</option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-slate-300 block">Exp Year</label>
                        <select
                          value={cardExpYear}
                          onChange={(e) => setCardExpYear(Number(e.target.value))}
                          className="w-full h-10 px-2.5 rounded-xl bg-zinc-950 border border-white/10 text-white text-xs font-mono font-bold focus:outline-none focus:border-cyan-400"
                        >
                          {Array.from({ length: 10 }, (_, i) => new Date().getFullYear() + i).map(y => (
                            <option key={y} value={y}>{y}</option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-slate-300 block">Gateway</label>
                        <select
                          value={cardGateway}
                          onChange={(e: any) => setCardGateway(e.target.value)}
                          className="w-full h-10 px-2.5 rounded-xl bg-zinc-950 border border-white/10 text-white text-xs font-mono font-bold focus:outline-none focus:border-cyan-400 uppercase"
                        >
                          <option value="razorpay">Razorpay</option>
                          <option value="stripe">Stripe</option>
                        </select>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold text-slate-300 block">
                        Provider Token Reference (Optional, from Hosted Checkout)
                      </label>
                      <input
                        type="text"
                        placeholder="tok_... or pm_..."
                        value={cardProviderToken}
                        onChange={(e) => setCardProviderToken(e.target.value)}
                        className="w-full h-10 px-3.5 rounded-xl bg-zinc-950 border border-white/10 text-white text-xs font-mono focus:outline-none focus:border-cyan-400"
                      />
                    </div>

                    <div className="p-2.5 rounded-xl bg-black/40 border border-white/5 flex items-start gap-2 text-[10.5px] text-slate-400 leading-normal">
                      <ShieldCheck size={14} className="text-emerald-400 flex-shrink-0 mt-0.5" />
                      <span>
                        <strong className="text-white">PCI-DSS Token-Only Vault:</strong> Full card numbers and CVVs are never collected on AlgoEdit servers—use <span className="text-emerald-400 font-bold">Hosted Razorpay or Stripe Checkout</span> to tokenize instruments, or save masked last-4 metadata here.
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <label className="flex items-center gap-2 text-xs text-slate-400 font-bold cursor-pointer">
                        <input 
                          type="checkbox"
                          checked={cardIsDefault}
                          onChange={(e) => setCardIsDefault(e.target.checked)}
                          className="accent-cyan-400 rounded"
                        />
                        Set as Default Vaulted Method
                      </label>

                      <button
                        type="submit"
                        disabled={isVaulting}
                        className="px-5 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-black font-black text-xs uppercase tracking-wider transition-all disabled:opacity-50 cursor-pointer shadow-lg shadow-cyan-500/20"
                      >
                        {isVaulting ? 'Encrypting & Saving...' : 'Encrypt & Save Token'}
                      </button>
                    </div>

                    {vaultError && (
                      <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                        <AlertOctagon size={14} />
                        <span>{vaultError}</span>
                      </div>
                    )}

                    {vaultSuccess && (
                      <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
                        <CheckCircle size={14} />
                        <span>{vaultSuccess}</span>
                      </div>
                    )}
                  </form>
                </div>
              </div>

              {/* RIGHT COLUMN: VAULTED METHODS WALLET & ALGORITHM SIMULATOR */}
              <div className="lg:col-span-6 space-y-6">
                
                {/* 3. VAULTED PAYMENT METHODS WALLET (MASKED ONLY) */}
                <div className="p-6 rounded-3xl bg-[#090b11]/90 border border-white/10 space-y-4 shadow-xl">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-mono font-bold text-purple-400 tracking-wider uppercase block">
                        ENCRYPTED HARDWARE WALLET
                      </span>
                      <h3 className="text-lg font-black text-white">
                        Saved Payment Methods ({vaultedCards.length})
                      </h3>
                    </div>
                    <button
                      onClick={fetchVaultData}
                      className="p-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
                      title="Refresh Vault Records"
                    >
                      <RefreshCw size={14} className={loadingVault ? 'animate-spin' : ''} />
                    </button>
                  </div>

                  <p className="text-xs text-slate-400 leading-normal">
                    Cards stored below exist as AES-256-GCM ciphertext in Firestore. Raw numbers can never be retrieved or leaked to third parties.
                  </p>

                  <div className="space-y-3">
                    {vaultedCards.length === 0 ? (
                      <div className="p-6 rounded-2xl bg-zinc-950/50 border border-dashed border-white/10 text-center space-y-2">
                        <CreditCard size={28} className="mx-auto text-slate-600" />
                        <div className="text-xs font-bold text-slate-300">No Vaulted Payment Cards Yet</div>
                        <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
                          Use the vaulting form on the left to securely save a payment method without exposing credentials.
                        </p>
                      </div>
                    ) : (
                      vaultedCards.map((card) => (
                        <div 
                          key={card.id}
                          className="p-4 rounded-2xl bg-zinc-950/80 border border-white/5 hover:border-cyan-500/30 transition-all flex items-center justify-between gap-4"
                        >
                          <div className="flex items-center gap-3.5">
                            <div className="w-11 h-9 rounded-xl bg-gradient-to-br from-zinc-800 to-zinc-900 border border-white/10 flex items-center justify-center font-black text-[11px] text-white uppercase font-mono shadow">
                              {card.cardBrand.slice(0, 4)}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold font-mono text-white tracking-wider">
                                  {card.maskedNumber}
                                </span>
                                {card.isDefault && (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 text-[9px] font-bold uppercase">
                                    Default
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-slate-400 font-medium">
                                {card.cardholderName} &bull; Exp {String(card.expMonth).padStart(2, '0')}/{card.expYear}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleDeleteCard(card.id)}
                              className="p-2 rounded-xl text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                              title="Delete vaulted card"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* 4. LIVE AUTO-DEDUCT ALGORITHM TESTER */}
                <div className="p-6 rounded-3xl bg-[#090b11]/90 border border-white/10 space-y-4 shadow-xl">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-mono font-bold text-amber-400 tracking-wider uppercase block">
                        VERIFICATION LAB
                      </span>
                      <h3 className="text-lg font-black text-white">Auto-Deduct Algorithm Sandbox</h3>
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-400/10 text-amber-400 border border-amber-400/20">
                      Live Server Simulation
                    </span>
                  </div>

                  <p className="text-xs text-slate-400 leading-normal">
                    Test the auto-deduction algorithm to verify that it respects your consent switch. When disabled, the server will block the deduction and output a cryptographic rejection proof.
                  </p>

                  <div className="p-4 rounded-2xl bg-zinc-950 border border-white/5 space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">
                          Test Charge Amount
                        </label>
                        <div className="relative">
                          <DollarSign size={13} className="absolute left-3 top-2.5 text-slate-500" />
                          <input 
                            type="number"
                            value={simAmount}
                            onChange={(e) => setSimAmount(Number(e.target.value))}
                            className="w-full h-9 pl-7 pr-2 rounded-lg bg-black border border-white/10 text-white text-xs font-mono font-bold focus:outline-none focus:border-amber-400"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">
                          Billing Purpose
                        </label>
                        <input 
                          type="text"
                          value={simPurpose}
                          onChange={(e) => setSimPurpose(e.target.value)}
                          className="w-full h-9 px-3 rounded-lg bg-black border border-white/10 text-white text-xs font-medium focus:outline-none focus:border-amber-400"
                        />
                      </div>
                    </div>

                    <button
                      onClick={handleRunAutoDeductTest}
                      disabled={isSimulatingDeduct}
                      className="w-full h-10 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 hover:from-amber-300 hover:to-orange-300 text-black font-black text-xs uppercase tracking-wider transition-all disabled:opacity-50 cursor-pointer shadow-lg shadow-amber-500/15"
                    >
                      {isSimulatingDeduct ? 'Algorithm Processing...' : 'Execute Automated Deduction Check'}
                    </button>
                  </div>

                  {/* Simulation Algorithm Output Display */}
                  {deductSimulationResult && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.98 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className={`p-4 rounded-2xl border text-xs space-y-2.5 font-mono ${
                        deductSimulationResult.status === 'COMMITTED'
                          ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-300'
                          : deductSimulationResult.status === 'REJECTED_CONSENT_DISABLED'
                          ? 'bg-rose-950/30 border-rose-500/40 text-rose-300'
                          : 'bg-amber-950/30 border-amber-500/40 text-amber-300'
                      }`}
                    >
                      <div className="flex items-center justify-between font-sans">
                        <span className="font-black text-xs uppercase tracking-wider">
                          ALGORITHM RESULT: {deductSimulationResult.status}
                        </span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                          deductSimulationResult.success ? 'bg-emerald-500 text-black' : 'bg-rose-500 text-white'
                        }`}>
                          {deductSimulationResult.success ? 'SUCCESS' : 'BLOCKED'}
                        </span>
                      </div>

                      <p className="text-[11px] leading-relaxed font-sans text-slate-200">
                        {deductSimulationResult.reason || (
                          deductSimulationResult.success
                            ? `Successfully debited $${deductSimulationResult.amountUSD} USD from ${deductSimulationResult.maskedCard}. Transaction recorded in billing ledger.`
                            : 'Transaction was aborted.'
                        )}
                      </p>

                      <div className="pt-2 border-t border-white/10 text-[10px] space-y-1 text-slate-400">
                        {deductSimulationResult.transactionId && (
                          <div>Receipt ID: <span className="text-white">{deductSimulationResult.transactionId}</span></div>
                        )}
                        {deductSimulationResult.auditSignature && (
                          <div className="truncate">
                            Crypto Signature: <span className="text-cyan-400">{deductSimulationResult.auditSignature}</span>
                          </div>
                        )}
                        <div>Timestamp: {deductSimulationResult.timestamp || new Date().toISOString()}</div>
                      </div>
                    </motion.div>
                  )}
                </div>

                {/* 5. DATABASE BILLING TRANSACTIONS AUDIT LEDGER */}
                <div className="p-6 rounded-3xl bg-[#090b11]/90 border border-white/10 space-y-4 shadow-xl">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-mono font-bold text-slate-400 tracking-wider uppercase block">
                        AUDIT TRAIL
                      </span>
                      <h3 className="text-base font-black text-white">
                        Cryptographic Deduction Receipts ({billingTransactions.length})
                      </h3>
                    </div>
                  </div>

                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {billingTransactions.length === 0 ? (
                      <div className="text-xs text-slate-500 text-center py-4">
                        No transactions recorded yet in the database.
                      </div>
                    ) : (
                      billingTransactions.map((tx) => (
                        <div 
                          key={tx.id}
                          className="p-3 rounded-xl bg-zinc-950 border border-white/5 flex items-center justify-between text-xs font-mono"
                        >
                          <div>
                            <div className="font-bold text-white flex items-center gap-2">
                              <span>${Number(tx.amountUSD).toFixed(2)} USD</span>
                              <span className="text-[10px] text-emerald-400 font-sans font-bold">
                                {tx.purpose || 'Auto-Deduct'}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {tx.maskedCard} &bull; {new Date(tx.createdAt).toLocaleDateString()}
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 text-[10px] font-bold">
                            COMMITTED
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

              </div>
            </div>
          </motion.div>
        )}

        {/* TAB 2: DEVELOPER SANDBOX API CONTROL SUITE */}
        {activeTab === 'dev' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            {/* PRISMA SCHEMAS AND CREATE ORDER */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              
              {/* Prisma database models view block */}
              <div className="lg:col-span-6 bg-[#090b11]/90 rounded-3xl border border-white/5 p-6 flex flex-col justify-between relative">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <span className="text-[10px] uppercase font-mono tracking-widest text-purple-400 font-extrabold block">
                        DATABASE OBJECT REPRESENTATIONS
                      </span>
                      <h2 className="text-xl font-black text-white tracking-tight">
                        Prisma Blueprints (No Mock DB)
                      </h2>
                    </div>

                    <button
                      onClick={() => handleCopyText(prismaSchemaCode, 'prisma')}
                      className="p-2 text-slate-400 hover:text-white hover:bg-white/5 rounded-lg border border-white/5 text-xs flex items-center gap-1.5"
                    >
                      <Clipboard size={12} />
                      {copiedSection === 'prisma' ? 'Copied' : 'Copy Schema'}
                    </button>
                  </div>

                  {/* Preformatted code panel */}
                  <div className="bg-[#05060b] rounded-2xl border border-slate-900 overflow-hidden font-mono text-[10.5px] p-4 text-slate-300 overflow-x-auto h-[410px] custom-scrollbar relative">
                    <pre className="leading-5">{prismaSchemaCode}</pre>
                  </div>
                </div>

                <div className="mt-4 p-3.5 rounded-2xl bg-slate-950/60 border border-white/[0.02] text-xs text-slate-400 flex items-start gap-2.5 leading-relaxed">
                  <ShieldCheck size={16} className="text-emerald-500 flex-shrink-0 mt-0.5" />
                  <span>These Prisma structures support our production security requirements including dynamic cascading storage limits, relational billing keys, and unique, idempotent signature validations.</span>
                </div>
              </div>

              {/* Endpoint simulation playground: Post /api/payments/create-order */}
              <div className="lg:col-span-6 bg-[#090b11]/90 rounded-3xl border border-white/5 p-6 flex flex-col justify-between">
                <div>
                  <span className="text-[10px] uppercase font-mono tracking-widest text-[#00c6ff] font-extrabold block mb-1">
                    POST /API/PAYMENTS/CREATE-ORDER
                  </span>
                  <h3 className="text-xl font-black text-white tracking-tight mb-4">
                    Create Razorpay Order Playground
                  </h3>

                  <div className="space-y-4 mb-6">
                    <div>
                      <span className="text-[11px] font-bold text-slate-400 block mb-2">CHOOSE INTENDED UPGRADE PLAN:</span>
                      <div className="grid grid-cols-3 gap-2">
                        {['pro', 'creator', 'business'].map((p: any) => (
                          <button
                            key={p}
                            onClick={() => setOrderPlanChoice(p)}
                            className={`py-3 px-1 rounded-xl border text-xs font-black uppercase tracking-wider transition-all duration-300 cursor-pointer ${
                              orderPlanChoice === p
                                ? 'bg-purple-900/40 text-purple-200 border-purple-500 shadow-[0_0_12px_rgba(168,85,247,0.15)]'
                                : 'bg-zinc-950/60 border-white/5 text-slate-400 hover:border-white/15'
                            }`}
                          >
                            {p === 'creator' ? 'Creator+' : p} Plan
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Show subtotal price with applied promo code */}
                    <div className="p-3.5 rounded-2xl bg-zinc-950 border border-white/[0.04] flex justify-between items-center text-xs">
                      <span className="text-slate-400 font-bold">Base Price / Monthly Period:</span>
                      <span className="font-mono font-heavy text-white">
                        {orderPlanChoice === 'business' ? (
                          <span className="text-amber-300 font-bold">Contact AlgoEdit for Business Entities (algoeditofficial@gmail.com)</span>
                        ) : appliedCoupon ? (
                          <>
                            <span className="line-through text-slate-650 text-slate-500 mr-2">
                              ${planCosts[orderPlanChoice]}.00
                            </span>
                            <span className="text-emerald-400 font-black">
                              ${(planCosts[orderPlanChoice] * (100 - appliedCoupon.value) / 100).toFixed(2)} USD
                            </span>
                          </>
                        ) : (
                          `$${planCosts[orderPlanChoice]}.00 USD`
                        )}
                      </span>
                    </div>

                    <div className="flex gap-2">
                      <button
                        onClick={handleSimulateCreateOrder}
                        disabled={isCreatingOrder}
                        className="flex-grow h-11 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer"
                      >
                        <Play size={12} />
                        {isCreatingOrder ? 'Calling /api/razorpay/create-order...' : 'Create Live Razorpay Order'}
                      </button>

                      <button
                        onClick={handleOpenRzpCheckout}
                        disabled={rzpPayLoading}
                        className="px-5 h-11 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer"
                      >
                        <CreditCard size={13} />
                        {rzpPayLoading ? 'Opening...' : 'Launch Razorpay Checkout'}
                      </button>
                    </div>
                  </div>

                  {/* Terminal console */}
                  <div className="text-[11px] font-mono p-4 rounded-2xl bg-[#05060b] border border-slate-900 text-[#00ffd2] h-[250px] overflow-y-auto custom-scrollbar relative">
                    <span className="absolute top-2.5 right-3 text-[9px] font-bold text-slate-600 font-sans tracking-wide">LIVE API TERMINAL LOGGER</span>
                    <pre className="leading-5 whitespace-pre-wrap">{orderApiLogs}</pre>
                  </div>
                </div>
              </div>

            </div>

            {/* VERIFY PAYMENT GATEWAY & WEBHOOKS */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              
              {/* Verify signature interactive endpoint console */}
              <div className="lg:col-span-8 bg-[#090b11]/90 rounded-3xl border border-white/5 p-6 flex flex-col justify-between">
                <div>
                  <span className="text-[10px] uppercase font-mono tracking-widest text-[#00c6ff] font-extrabold block mb-1">
                    POST /API/PAYMENTS/VERIFY
                  </span>
                  <h3 className="text-xl font-black text-white tracking-tight mb-4">
                    Verify HMAC SHA256 Signature Sandbox
                  </h3>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 mb-6">
                    <div className="space-y-1.5">
                      <label className="text-[10.5px] font-bold text-slate-400 block uppercase">Razorpay Order ID</label>
                      <input 
                        type="text"
                        value={verifyOrderId}
                        onChange={(e) => setVerifyOrderId(e.target.value)}
                        placeholder="order_rzp_..."
                        className="w-full h-11 px-3 text-xs font-mono rounded-xl bg-zinc-950 border border-white/10 text-white placeholder-slate-700 focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10.5px] font-bold text-slate-400 block uppercase">Razorpay Payment ID</label>
                      <input 
                        type="text"
                        value={verifyPaymentId}
                        onChange={(e) => setVerifyPaymentId(e.target.value)}
                        placeholder="pay_rzp_..."
                        className="w-full h-11 px-3 text-xs font-mono rounded-xl bg-zinc-950 border border-white/10 text-white placeholder-slate-700 focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10.5px] font-bold text-slate-400 block uppercase">Generated Cryptographic Signature</label>
                      <input 
                        type="text"
                        value={verifySignature}
                        onChange={(e) => setVerifySignature(e.target.value)}
                        placeholder="sig_sha254_..."
                        className="w-full h-11 px-3 text-xs font-mono rounded-xl bg-zinc-950 border border-white/10 text-white placeholder-slate-700 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex gap-2 mb-6">
                    <button
                      onClick={handleSimulateVerifyAndUpgrade}
                      disabled={isVerifyingSignature}
                      className="w-full h-11 rounded-xl bg-[#00c6ff] hover:bg-[#00b0e0] text-zinc-950 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
                    >
                      {isVerifyingSignature ? (
                        <>
                          <RefreshCw size={13} className="animate-spin" />
                          Performing HMAC Validation...
                        </>
                      ) : (
                        <>
                          <Shield size={12} />
                          Simulate Signature Cryptography &amp; Database Transaction Block
                        </>
                      )}
                    </button>
                  </div>

                  {/* Terminal verify logger */}
                  <div className="text-[11px] font-mono p-4 rounded-2xl bg-[#05060b] border border-slate-900 text-teal-400 h-[220px] overflow-y-auto custom-scrollbar relative">
                    <span className="absolute top-2.5 right-3 text-[9px] font-bold text-slate-600 font-sans tracking-wide">VERITY CONTROLLER LOGGER</span>
                    <pre className="leading-5 whitespace-pre-wrap">{verifyApiLogs}</pre>
                  </div>
                </div>
              </div>

              {/* Webhooks simulator and triggers */}
              <div className="lg:col-span-4 bg-[#090b11]/90 rounded-3xl border border-white/5 p-6 flex flex-col justify-between">
                <div>
                  <span className="text-[10px] uppercase font-mono tracking-widest text-amber-500 font-extrabold block mb-1">
                    RAZORPAY SYSTEM WEBHOOK LISTENER
                  </span>
                  <h3 className="text-xl font-black text-white tracking-tight mb-4">
                    Emit Webhooks Gateway
                  </h3>

                  <div className="space-y-4 mb-6">
                    <div>
                      <span className="text-[11px] font-bold text-slate-400 block mb-2">SELECT WEBHOOK CALLBACK OBJECT:</span>
                      <select
                        value={selectedWebhookEvent}
                        onChange={(e) => setSelectedWebhookEvent(e.target.value)}
                        className="w-full h-11 px-3.5 text-xs font-bold rounded-xl bg-zinc-950 border border-white/10 text-white focus:outline-none cursor-pointer"
                      >
                        <option value="payment.authorized">payment.authorized</option>
                        <option value="payment.captured">payment.captured</option>
                        <option value="payment.failed">payment.failed</option>
                        <option value="refund.created">refund.created</option>
                        <option value="subscription.charged">subscription.charged</option>
                        <option value="subscription.cancelled">subscription.cancelled</option>
                      </select>
                    </div>

                    <p className="text-[11.5px] text-slate-400 leading-normal">
                      Emulate events automatically emitted by Razorpay servers straight to our webhook handler, verifying the verification signatures.
                    </p>

                    <button
                      onClick={handleSimulateWebhook}
                      className="w-full h-11 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-colors"
                    >
                      <Send size={12} />
                      Transmit Event Webhook
                    </button>
                  </div>

                  {/* Terminal webhook logger */}
                  <div className="text-[10px] font-mono p-4 rounded-xl bg-[#05060b] border border-slate-900 text-amber-400/90 h-[220px] overflow-y-auto custom-scrollbar relative">
                    <span className="absolute top-2.5 right-3 text-[8px] font-bold text-slate-600 font-sans tracking-wide">WEBHOOK SYSTEM OUT</span>
                    <pre className="leading-4 whitespace-pre-wrap">{webhookLogs}</pre>
                  </div>
                </div>
              </div>

            </div>
          </motion.div>
        )}

        {/* TAB 3: ADMIN & REVENUE HEALTH METRICS */}
        {activeTab === 'admin' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            {/* KPI overview row */}
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
              
              <div className="p-5 rounded-2xl bg-[#090b11]/90 border border-white/5 relative overflow-hidden">
                <span className="text-[10px] font-mono text-slate-500 uppercase tracking-wider block mb-1">TOTAL REVENUE (VERIFIED)</span>
                <span className="text-2xl font-black text-white block tracking-tight">
                  ₹{totalRevenue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span className="text-[10px] text-emerald-400 font-bold flex items-center gap-1 mt-1">
                  <TrendingUp size={12} /> {activeRecords.length} ledger entries
                </span>
              </div>

              <div className="p-5 rounded-2xl bg-[#090b11]/90 border border-white/5 relative overflow-hidden">
                <span className="text-[10px] font-mono text-slate-500 uppercase tracking-wider block mb-1">MONTHLY RECURRING EST.</span>
                <span className="text-2xl font-black text-white block tracking-tight">
                  ₹{totalRevenue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span className="text-[10px] text-emerald-400 font-bold flex items-center gap-1 mt-1">
                  <TrendingUp size={12} /> Live Redis settlement ledger
                </span>
              </div>

              <div className="p-5 rounded-2xl bg-[#090b11]/90 border border-white/5 relative overflow-hidden">
                <span className="text-[10px] font-mono text-slate-500 uppercase tracking-wider block mb-1">PAID ACCOUNTS</span>
                <span className="text-2xl font-black text-white block tracking-tight">
                  {activeSubscribersCount}
                </span>
                <span className="text-[10px] text-cyan-400 font-bold flex items-center gap-1 mt-1">
                  Verified unique payers
                </span>
              </div>

              <div className="p-5 rounded-2xl bg-[#090b11]/90 border border-white/5 relative overflow-hidden">
                <span className="text-[10px] font-mono text-slate-500 uppercase tracking-wider block mb-1">FAILED PAYMENTS</span>
                <span className="text-2xl font-black text-[#f43f5e] block tracking-tight">
                  {failedCount}
                </span>
                <span className="text-[10px] text-slate-400 font-medium flex items-center gap-1 mt-1">
                  Server-verified status count
                </span>
              </div>

              <div className="p-5 rounded-2xl bg-[#090b11]/90 border border-white/5 relative overflow-hidden col-span-2 md:col-span-1">
                <span className="text-[10px] font-mono text-slate-500 uppercase tracking-wider block mb-1">TOTAL REFUNDS ISSUED</span>
                <span className="text-2xl font-black text-slate-400 block tracking-tight">
                  ₹{totalRefunds.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span className="text-[10px] text-slate-400 font-bold flex items-center gap-1 mt-1">
                  Gateway-synced refunds
                </span>
              </div>

            </div>

            {/* Split row: Live Analytics Charts and Transaction console */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              
              {/* Analytics chart derived from live ledger */}
              <div className="lg:col-span-6 bg-[#090b11]/90 rounded-3xl border border-white/5 p-6 flex flex-col justify-between">
                <div>
                  <span className="text-[10px] font-mono tracking-widest text-[#00c6ff] font-extrabold uppercase block mb-1">
                    LIVE BILLING LEDGER METRICS
                  </span>
                  <h3 className="text-lg font-black text-white tracking-tight mb-4">
                    Verified Revenue Breakdown
                  </h3>

                  {activeRecords.length === 0 ? (
                    <div className="h-[230px] flex flex-col items-center justify-center text-center border border-dashed border-white/10 rounded-2xl p-6 text-slate-500 text-xs">
                      <BarChart2 size={28} className="mb-2 text-slate-600" />
                      <span>No verified payments recorded yet. Real charts populate automatically as orders settle.</span>
                    </div>
                  ) : (
                    <div className="h-[230px] flex items-end gap-5 pt-8 pb-4">
                      {activeRecords.slice(0, 6).map((p: any, idx: number) => {
                        const maxAmt = Math.max(1, ...activeRecords.slice(0, 6).map((x: any) => Number(x.amount) || 0));
                        const pct = Math.max(10, ((Number(p.amount) || 0) / maxAmt) * 100);
                        return (
                          <div key={p.id || idx} className="flex-1 flex flex-col items-center gap-2 group h-full justify-end">
                            <span className="text-[9px] font-bold text-slate-400">
                              ₹{Number(p.amount || 0).toFixed(0)}
                            </span>
                            <div
                              className="w-full rounded-t-lg transition-all duration-700 bg-gradient-to-t from-purple-600 to-indigo-500 shadow-lg"
                              style={{ height: `${pct}%` }}
                            />
                            <span className="text-[10px] font-mono text-slate-500 font-heavy uppercase truncate max-w-full">
                              {p.plan || p.itemId || `#${idx + 1}`}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 border-t border-white/5 pt-4">
                  <div className="text-center">
                    <span className="text-[9px] text-slate-500 font-bold block mb-0.5 uppercase">Net Settled</span>
                    <span className="text-sm font-black text-white font-mono">₹{totalRevenue.toFixed(0)}</span>
                  </div>
                  <div className="text-center border-x border-white/5">
                    <span className="text-[9px] text-slate-500 font-bold block mb-0.5 uppercase">Orders Recorded</span>
                    <span className="text-sm font-black text-[#00c6ff] font-mono">{activeRecords.length}</span>
                  </div>
                  <div className="text-center">
                    <span className="text-[9px] text-slate-500 font-bold block mb-0.5 uppercase">Active Payers</span>
                    <span className="text-sm font-black text-purple-400 font-mono">{activeSubscribersCount}</span>
                  </div>
                </div>
              </div>

              {/* Transactions/refunds administration panel */}
              <div className="lg:col-span-6 bg-[#090b11]/90 rounded-3xl border border-white/5 p-6 flex flex-col justify-between">
                <div>
                  <span className="text-[10px] font-mono tracking-widest text-[#f43f5e] font-extrabold uppercase block mb-1">
                    ADMIN GATEWAY OPERATIONS
                  </span>
                  <h3 className="text-lg font-black text-white tracking-tight mb-4">
                    Transaction &amp; Refunds Control Center
                  </h3>

                  <div className="space-y-3 max-h-[280px] overflow-y-auto custom-scrollbar">
                    {paymentsDatabase.filter(p => p.status === 'SUCCESS' || p.status === 'REFUNDED').map((p) => (
                      <div 
                        key={p.id}
                        className="p-3.5 rounded-2xl bg-zinc-950/80 border border-white/[0.02] flex items-center justify-between text-xs transition-all hover:bg-zinc-900/50"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-white text-[11px] font-black">{p.id}</span>
                            <span className={`px-1.5 py-0.5 rounded text-[8px] font-black tracking-wide ${
                              p.status === 'SUCCESS' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-slate-800 text-slate-400'
                            }`}>
                              {p.status}
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-500 font-medium block">
                            Plan: <strong className="text-white uppercase">{p.plan}</strong> • {p.createdAt}
                          </span>
                        </div>

                        <div className="flex items-center gap-3">
                          <span className="font-mono font-heavy text-white">${p.amount.toFixed(2)}</span>
                          {p.status === 'SUCCESS' && (
                            <button
                              onClick={() => handleIssueRefund(p.id, p.amount)}
                              className="px-3 py-1.5 rounded-lg text-[9.5px] font-black uppercase text-rose-450 text-[#f43f5e] bg-[#f43f5e]/10 border border-[#f43f5e]/20 hover:bg-[#f43f5e]/20 hover:scale-105 transition-all cursor-pointer"
                            >
                              Issue Refund
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

            </div>
          </motion.div>
        )}

        {/* TAB 4: TRANSACTION HISTORY & INVOICE PDF EXPORTER */}
        {activeTab === 'history' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            <div className="bg-[#090b11]/90 rounded-3xl border border-white/5 p-6 sm:p-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div>
                  <span className="text-[10px] uppercase font-mono tracking-widest text-[#00c6ff] font-extrabold block">
                    TRANSACTION INVOICE RECORDS
                  </span>
                  <h2 className="text-2xl font-black text-white tracking-tight">
                    Billing Payments &amp; PDFs
                  </h2>
                </div>

                <div className="text-xs text-slate-400 max-w-sm text-left sm:text-right">
                  Verify any system transactions. Click <strong className="text-white">"Download Invoice"</strong> to generate downloadable HTML &amp; PDF printable templates dynamically.
                </div>
              </div>

              {/* Payments table structure */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/5 text-[10px] font-mono uppercase text-slate-400 tracking-wider">
                      <th className="py-3 px-4 font-heavy">PAYMENT ID</th>
                      <th className="py-3 px-4 font-heavy">INVOICE NUMBER</th>
                      <th className="py-3 px-4 font-heavy">DATE</th>
                      <th className="py-3 px-4 font-heavy">METHOD</th>
                      <th className="py-3 px-4 font-heavy">UPGRADE PLAN</th>
                      <th className="py-3 px-4 font-heavy">STATUS</th>
                      <th className="py-3 px-4 font-heavy text-right">AMOUNT Paid</th>
                      <th className="py-3 px-4 text-right">PDF</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.02] text-xs">
                    {paymentsDatabase.map((row) => (
                      <tr 
                        key={row.id}
                        className="hover:bg-white/[0.015] transition-colors"
                      >
                        <td className="py-3.5 px-4 font-mono font-bold text-white">{row.id}</td>
                        <td className="py-3.5 px-4 font-mono text-slate-400">{row.invoiceNumber}</td>
                        <td className="py-3.5 px-4 text-slate-450 text-slate-400">{row.createdAt}</td>
                        <td className="py-3.5 px-4 font-mono uppercase text-[9.5px] text-slate-400">{row.method || 'Unknown'}</td>
                        <td className="py-3.5 px-4 font-black uppercase text-slate-300">{row.plan}</td>
                        <td className="py-3.5 px-4">
                          <span className={`inline-block px-2 py-0.5 rounded text-[8.5px] font-black tracking-wide uppercase ${
                            row.status === 'SUCCESS'
                              ? 'bg-emerald-500/10 text-emerald-450 text-emerald-400'
                              : row.status === 'REFUNDED'
                                ? 'bg-slate-800 text-slate-500'
                                : 'bg-rose-500/10 text-rose-450 text-rose-400'
                          }`}>
                            {row.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-mono font-heavy text-right text-white">
                          ${row.amount.toFixed(2)}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            onClick={() => setSelectedInvoice(row)}
                            className="p-1 px-2.5 rounded-lg bg-zinc-950 border border-white/5 hover:border-cyan-400/30 hover:text-cyan-400 text-[10px] font-bold tracking-wider uppercase transition-colors cursor-pointer"
                          >
                            Get PDF
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        )}

        {/* TAB 5: RESEND INTEGRATED EMAIL NOTIFICATION TEMPLATES LOGGER */}
        {activeTab === 'emails' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              
              {/* Left sidebar: Outgoing broadcast list */}
              <div className="lg:col-span-4 bg-[#090b11]/90 rounded-3xl border border-white/5 p-6 flex flex-col justify-between">
                <div>
                  <span className="text-[10px] uppercase font-mono tracking-widest text-emerald-400 font-extrabold block">
                    RESEND TRANSACTION OUTBOX
                  </span>
                  <h3 className="text-lg font-black text-white tracking-tight mb-4">
                    Mail Templates &amp; Outbox
                  </h3>

                  <div className="space-y-2 mb-6">
                    <button
                      onClick={() => addEmailLog('Payment Successful & Invoice Attached', 'Your checkout completes seamlessly. Attached PDF with custom records is delivered.', 'INV-2026-9041')}
                      className="w-full text-left p-3 rounded-2xl bg-zinc-950 hover:bg-zinc-900 border border-white/[0.02] flex items-center justify-between text-xs font-bold text-white transition-all cursor-pointer"
                    >
                      <span>✉️ Payment Successful Template</span>
                      <ChevronRight size={14} className="text-slate-500" />
                    </button>

                    <button
                      onClick={() => addEmailLog('Subscription Activated', 'Welcome aboard the cinematic creator experience. Full cloud storage allocated.')}
                      className="w-full text-left p-3 rounded-2xl bg-zinc-950 hover:bg-zinc-900 border border-white/[0.02] flex items-center justify-between text-xs font-bold text-white transition-all cursor-pointer"
                    >
                      <span>✉️ Subscription Activated Template</span>
                      <ChevronRight size={14} className="text-slate-500" />
                    </button>

                    <button
                      onClick={() => addEmailLog('Payment Failed Retries Alert', 'A decline has occurred with billing card. Retry scheduling initialized.')}
                      className="w-full text-left p-3 rounded-2xl bg-zinc-950 hover:bg-zinc-900 border border-white/[0.02] flex items-center justify-between text-xs font-bold text-white transition-all cursor-pointer"
                    >
                      <span>✉️ Payment Failed Template</span>
                      <ChevronRight size={14} className="text-slate-500" />
                    </button>
                  </div>

                  <p className="text-[11px] text-slate-500 leading-normal mb-4">
                    Broadcasting transactions directly alerts Resend APIs, deploying HTML templates to user addresses instantly.
                  </p>
                </div>

                {/* Mail logs outbox */}
                <div className="border-t border-white/5 pt-4">
                  <span className="text-[10px] uppercase font-mono text-slate-500 font-bold block mb-3">OUTBOX LOGGER HISTORY</span>
                  <div className="space-y-2 max-h-[180px] overflow-y-auto custom-scrollbar">
                    {outgoingMailLogs.length === 0 ? (
                      <span className="text-xs text-slate-600 block italic py-2">Outbox remains empty. Trigger templates above or run verify signatures to pop mail items.</span>
                    ) : (
                      outgoingMailLogs.map((m, idx) => (
                        <div key={idx} className="p-2.5 rounded-xl bg-zinc-950/80 border border-white/5 text-[11px]">
                          <span className="font-bold text-white block truncate">Subject: {m.subject}</span>
                          <span className="text-slate-500 text-[10px] block mt-1">{m.date}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* Right panel: Active Email Template Visual HTML layout view */}
              <div className="lg:col-span-8 bg-[#090b11]/90 rounded-3xl border border-white/5 p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <span className="text-[10px] font-mono tracking-widest text-[#00c6ff] font-extrabold uppercase block">
                        Visual Mail Preview
                      </span>
                      <h3 className="text-lg font-black text-white tracking-tight">
                        Compliant Render Container (HTML Mode)
                      </h3>
                    </div>
                  </div>

                  {/* Resend simulated email HTML graphic */}
                  <div className="p-6 sm:p-8 rounded-2xl bg-[#0d0f17] border border-white/[0.03] text-slate-350 text-slate-300 font-sans space-y-6 max-w-xl mx-auto shadow-2xl">
                    <div className="text-center border-b border-white/5 pb-4">
                      <h4 className="text-xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-indigo-400 inline-block uppercase tracking-tight">
                        ALGOEDIT AI STUDIO
                      </h4>
                      <p className="text-[10px] text-slate-500 font-mono tracking-wider mt-1">TRANSACTION CONFIRMATION • RESEND INC</p>
                    </div>

                    <div className="space-y-4">
                      <p className="text-sm">Hello <strong className="text-white">{user?.name || 'Neural Entity'}</strong>,</p>
                      
                      <p className="text-xs leading-relaxed">
                        This system document serves as your official confirmation regarding activities associated with your premium computer tokens and subscription database.
                      </p>

                      {/* Box for invoice summary details */}
                      <div className="p-4 rounded-xl bg-[#06080d] border border-white/5 space-y-3">
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-slate-400">Recipient Email:</span>
                          <span className="text-white font-mono font-bold">{user?.email || 'No email on file'}</span>
                        </div>
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-slate-400">Authorized Plan:</span>
                          <span className="text-purple-400 uppercase font-black">{userPlan} Plan</span>
                        </div>
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-slate-400">System Code status:</span>
                          <span className="text-emerald-400 font-extrabold">TRANSACTION_SUCCESS</span>
                        </div>
                      </div>

                      <p className="text-xs leading-relaxed text-slate-400">
                        Invoices mapping your allocated storage limits and computational weights are accessible inside your history panel. If you maintain questions regarding standard subscription renewal timelines, please contact our network help clearing.
                      </p>
                    </div>

                    <div className="text-center border-t border-white/5 pt-4 text-[10px] text-slate-500 font-mono">
                      ALGOEDIT CO • PREMIUM SECURE GATEWAY HUB
                    </div>
                  </div>
                </div>
              </div>

            </div>
          </motion.div>
        )}

      </AnimatePresence>

      {/* --- MODAL OVERLAYS --- */}

      {/* 8. INVOICE DETAILED VIEW COMPLIANT WITH RENDER SPECS */}
      {selectedInvoice && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
          <motion.div 
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-full max-w-2xl bg-white rounded-[24px] overflow-hidden text-[#1e1e1e] font-sans shadow-[0_0_60px_rgba(0,0,0,0.9)] border border-slate-200"
          >
            {/* Modal actions header bar */}
            <div className="bg-slate-100 p-4 border-b border-slate-200 flex justify-between items-center print:hidden">
              <span className="text-[11px] font-black text-slate-500 font-mono tracking-widest uppercase">
                Invoice Preview Console
              </span>

              <div className="flex gap-2">
                <button
                  onClick={handlePrintMockInvoice}
                  className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer size={13} />
                  Print / Save PDF
                </button>

                <button 
                  onClick={() => setSelectedInvoice(null)}
                  className="p-1 text-slate-400 hover:text-slate-600"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Raw HTML Invoice container */}
            <div className="p-8 sm:p-12 space-y-8 bg-white" id="printable-invoice-content">
              {/* Header details */}
              <div className="flex justify-between items-start border-b border-slate-100 pb-6">
                <div>
                  <h2 className="text-xl font-black tracking-tighter text-slate-900 uppercase">
                    ALGOEDIT AI STUDIO
                  </h2>
                  <p className="text-[10px] text-slate-500 font-mono mt-0.5">Secure Clearing Network Inc.</p>
                </div>

                <div className="text-right">
                  <h3 className="text-lg font-black text-slate-900 font-mono">INVOICE</h3>
                  <p className="text-xs text-slate-500 font-mono mt-0.5">{selectedInvoice.invoiceNumber}</p>
                </div>
              </div>

              {/* Bill layouts details */}
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-slate-400 block mb-1 font-bold">CLIENT RECIPIENT:</span>
                  <span className="font-heavy text-slate-905 font-bold text-slate-900 block">{user?.name || 'Studio Member'}</span>
                  <span className="font-mono text-slate-500 block">{user?.email || 'No email on file'}</span>
                </div>

                <div className="text-right">
                  <span className="text-slate-400 block mb-1 font-bold">TRANSACTION:</span>
                  <span className="font-mono text-slate-900 block">ID: {selectedInvoice.id}</span>
                  <span className="font-mono text-slate-500 block">Date: {selectedInvoice.createdAt}</span>
                </div>
              </div>

              {/* Invoice table list */}
              <div className="border-t border-slate-100 pt-6">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 font-bold">
                      <th className="py-2.5">SERVICE LINE ITEM</th>
                      <th className="py-2.5 text-center">QTY</th>
                      <th className="py-2.5 text-right">UNIT PRICE</th>
                      <th className="py-2.5 text-right">SUBTOTAL</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-slate-100">
                      <td className="py-4">
                        <span className="font-bold text-slate-900 block uppercase">
                          {getPlanDisplayName(selectedInvoice.plan)}
                        </span>
                        <span className="text-[10px] text-slate-400 block mt-0.5">
                          Includes customized cloud storage limits and continuous rendering weights.
                        </span>
                      </td>
                      <td className="py-4 text-center font-bold">1</td>
                      <td className="py-4 text-right font-mono">${selectedInvoice.amount.toFixed(2)}</td>
                      <td className="py-4 text-right font-mono font-bold text-slate-900">${selectedInvoice.amount.toFixed(2)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Total block */}
              <div className="flex justify-end pt-6">
                <div className="w-56 space-y-2.5 text-xs">
                  <div className="flex justify-between items-center text-slate-500">
                    <span>Tax (0% Standard GST):</span>
                    <span className="font-mono">$0.00</span>
                  </div>
                  <div className="flex justify-between items-center border-t border-slate-200 pt-2 text-sm font-black text-slate-900">
                    <span>TOTAL AMOUNT PAID:</span>
                    <span className="font-mono">${selectedInvoice.amount.toFixed(2)} USD</span>
                  </div>
                </div>
              </div>

              {/* Signature block */}
              <div className="text-center border-t border-slate-100 pt-8 text-[10px] text-slate-400 font-mono">
                Thank you for your purchase! ALGOEDIT Secure payments are validated under Razorpay API structures.
              </div>
            </div>

          </motion.div>
        </div>
      )}

    </div>
  );
}
