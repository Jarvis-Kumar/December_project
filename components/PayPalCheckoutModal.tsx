import React, { useEffect, useState, useRef } from 'react';
import { X, Loader2, CheckCircle2, AlertTriangle, ShieldCheck, CreditCard, Lock, Check, Ticket, Coins, Landmark, Smartphone, Globe, QrCode, Sparkles, Key, Eye, EyeOff } from 'lucide-react';
import { currencySymbols } from './PricingPage';
import { auth, db } from '../services/firebase';
import { authFetch } from '../utils/auth';
import { doc, updateDoc, onSnapshot } from 'firebase/firestore';
import { launchRazorpayCheckout, loadRazorpayCheckoutScript, RazorpayVerifiedResult } from '../utils/razorpayCheckout';
import { calculateCreditPrice, resolveTierByCreditsOrId } from '../services/creditPricingEngine';

interface PayPalCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  email: string;
  itemType: 'pack' | 'subscription';
  itemId: string;
  currency: 'INR' | 'USD';
  price: number;
  tokens: number;
  billingPeriod?: 'monthly' | 'yearly';
  onSuccess: (tokensAdded: number, newTier?: string, receipt?: RazorpayVerifiedResult) => void;
}

declare global {
  interface Window {
    paypal?: any;
  }
}

// Custom authentic payment SVGs & Brand displays styled for ALGOEDIT monochrome & silver aesthetic
const VisaLogo: React.FC = () => (
  <div className="flex items-center bg-[#10161B] border border-[#26313A] py-[4px] px-2 rounded select-none leading-none shadow-sm">
    <span className="text-[#F5F7F8] text-[9px] sm:text-[10px] uppercase font-black tracking-tighter italic font-sans">VISA</span>
  </div>
);

const MastercardLogo: React.FC = () => (
  <div className="flex items-center gap-1.5 bg-[#10161B] border border-[#26313A] py-[3px] px-2 rounded select-none shadow-sm">
    <div className="relative w-3.5 h-2 flex items-center">
      <div className="w-2.5 h-2.5 rounded-full bg-white/90 absolute left-0" />
      <div className="w-2.5 h-2.5 rounded-full bg-[#AFC3CF]/80 absolute right-0" />
    </div>
    <span className="text-[7px] font-bold text-[#A8B0B7] tracking-tight lowercase hidden sm:inline">mastercard</span>
  </div>
);

const RuPayLogo: React.FC = () => (
  <div className="flex items-center bg-[#10161B] border border-[#26313A] py-[4px] px-2 rounded select-none leading-none shadow-sm">
    <span className="text-[9px] font-black italic tracking-tighter text-white">
      RuPay
    </span>
    <span className="text-[#8DB8CC] text-[6px] not-italic font-extrabold ml-0.5">▶</span>
  </div>
);

const AmexLogo: React.FC = () => (
  <div className="bg-[#10161B] text-[#F5F7F8] px-2 py-[4px] rounded font-extrabold text-[8px] tracking-tight uppercase leading-none select-none border border-[#26313A] shadow-sm">
    AMEX
  </div>
);

const PayPalLogo: React.FC = () => (
  <div className="flex items-center gap-0.5 bg-[#10161B] border border-[#26313A] py-[4px] px-2 rounded text-white italic font-extrabold text-[9px] tracking-tighter select-none shadow-sm">
    <span className="text-white font-bold">P</span>
    <span className="text-[#AFC3CF] font-bold -ml-0.5">P</span>
    <span className="ml-[0.5px] text-[#A8B0B7] lowercase text-[9px] hidden sm:inline font-sans">paypal</span>
  </div>
);

const GooglePayLogo: React.FC = () => (
  <div className="flex items-center gap-1 bg-[#10161B] border border-[#26313A] py-[3.5px] px-2 rounded select-none shadow-sm">
    <span className="text-white font-extrabold text-[9px] tracking-tighter">G</span>
    <span className="text-[#AFC3CF] text-[9px] font-medium tracking-tight">Pay</span>
  </div>
);

const PhonePeLogo: React.FC = () => (
  <div className="bg-[#10161B] text-white px-2 py-[3.5px] rounded font-black text-[8px] tracking-wider uppercase select-none border border-[#26313A] leading-none shadow-sm flex items-center gap-1">
    <span className="text-[#8DB8CC] font-bold">पे</span>
    <span>PhonePe</span>
  </div>
);

const PaytmLogo: React.FC = () => (
  <div className="flex items-center bg-[#10161B] border border-[#26313A] py-[4px] px-2 rounded select-none shadow-sm">
    <span className="text-white font-black italic text-[9.5px] leading-none">pay</span>
    <span className="text-[#AFC3CF] font-black italic text-[9.5px] leading-none">tm</span>
  </div>
);

const UPILogo: React.FC = () => (
  <div className="flex items-center gap-1 bg-[#10161B] border border-[#26313A] py-[3px] px-2 rounded select-none font-bold italic tracking-tighter text-[9px] leading-none text-white shadow-sm">
    <span>UPI</span>
    <div className="w-1.5 h-1.5 bg-[#8DB8CC] rounded-full" />
  </div>
);

const RazorpayLogo: React.FC = () => (
  <div className="flex items-center gap-1 bg-[#10161B] border border-[#3395ff]/40 py-[3.5px] px-2 rounded select-none shadow-sm">
    <span className="text-[#3395ff] font-black text-[9.5px] tracking-tight italic">Razorpay</span>
  </div>
);

export const PayPalCheckoutModal: React.FC<PayPalCheckoutModalProps> = ({
  isOpen,
  onClose,
  userId,
  email,
  itemType,
  itemId,
  currency,
  price,
  tokens,
  billingPeriod = 'monthly',
  onSuccess
}) => {
  // Navigation grid choice - payment methods listed
  const [selectedMethodId, setSelectedMethodId] = useState<string>('razorpay');
  const [isStripeLoading, setIsStripeLoading] = useState<boolean>(false);
  const [isRazorpayLoading, setIsRazorpayLoading] = useState<boolean>(false);
  const [razorpayLoadingStep, setRazorpayLoadingStep] = useState<string | null>(null);
  const [razorpayReceipt, setRazorpayReceipt] = useState<RazorpayVerifiedResult | null>(null);

  // Billing details (non-sensitive only — raw card numbers & CVVs are never collected on AlgoEdit)
  const [cardEmail, setCardEmail] = useState(email || '');
  const [cardCountry, setCardCountry] = useState('India');
  const [cardName, setCardName] = useState('');
  const [upiId, setUpiId] = useState(email ? `${email.split('@')[0]}@okaxis` : '');
  const [upiOption, setUpiOption] = useState<'id' | 'qr'>('id');
  const [billingPhone, setBillingPhone] = useState('');

  // Real-time user tokens tracking
  const [currentBalance, setCurrentBalance] = useState<number | null>(null);

  // Script and General states
  const [scriptLoaded, setScriptLoaded] = useState(false);
  const [scriptError, setScriptError] = useState<string | null>(null);
  const [loadingPaypal, setLoadingPaypal] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<'idle' | 'processing' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [allocatedTokens, setAllocatedTokens] = useState(0);
  const [securesMessage, setSecuresMessage] = useState<string>('Securing Transaction...');

  // Active currency reflects the user's selected checkout currency (USD or INR)
  const activeCurrency: 'INR' | 'USD' = currency === 'INR' ? 'INR' : 'USD';
  const [language, setLanguage] = useState<'English' | '日本語'>('English');

  // Coupon state
  const [couponCode, setCouponCode] = useState('');
  const [isCouponApplied, setIsCouponApplied] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [discountMultiplier, setDiscountMultiplier] = useState(1.0);

  // Brand detection based on selected card method
  const getCardBrandName = () => {
    if (selectedMethodId === 'visa') return 'Visa';
    if (selectedMethodId === 'mastercard') return 'Mastercard';
    if (selectedMethodId === 'rupay') return 'RuPay';
    if (selectedMethodId === 'amex') return 'Amex';
    return 'CreditCard';
  };

  // Payment methods matching specifications
  const paymentMethodsData = [
    {
      id: 'razorpay',
      name: 'Razorpay Checkout',
      description: 'Official encrypted Razorpay popup supporting UPI, Cards, Netbanking, and Wallets in INR for Algoedit.',
      labels: ['Popular', 'Instant', 'India'],
      supportedProviders: ['Razorpay Checkout', 'UPI / Cards / Netbanking'],
      logo: <RazorpayLogo />
    },
    {
      id: 'stripe',
      name: 'Stripe Checkout',
      description: 'Official encrypted Stripe checkout page supporting Credit/Debit cards, Apple Pay, and Google Pay.',
      labels: ['Popular', 'Global', 'Secure'],
      supportedProviders: ['Stripe 256-Bit SSL', 'PCI-DSS Level 1'],
      logo: (
        <div className="flex items-center bg-[#10161B] border border-[#26313A] py-[3.5px] px-2 rounded select-none shadow-sm">
          <span className="text-[#635BFF] text-[10px] font-black italic tracking-tighter">stripe</span>
        </div>
      )
    },
    {
      id: 'paypal',
      name: 'PayPal',
      description: 'Authorize securely using your PayPal wallet balance, connected credit card, or personal bank accounts in the real world.',
      labels: ['Popular', 'World'],
      supportedProviders: ['PayPal Direct Core Network', 'PayPal Smart Buttons'],
      logo: <PayPalLogo />
    },
    {
      id: 'visa',
      name: 'Visa Card',
      description: 'Secure credit/debit card processing with verified Visa 3D Secure 2.0 system authentication.',
      labels: ['World', 'India'],
      supportedProviders: ['Visa Central Network', 'Verisign Secure Clearing'],
      logo: <VisaLogo />
    },
    {
      id: 'mastercard',
      name: 'Mastercard',
      description: 'Process payments instantly with premium global Mastercard Identity Check protocols.',
      labels: ['World', 'India'],
      supportedProviders: ['Mastercard Secured Net', 'PCI-DSS Gateway'],
      logo: <MastercardLogo />
    },
    {
      id: 'rupay',
      name: 'RuPay Card',
      description: 'Secure domestic clearing platform backed by the National Payments Corporation of India (NPCI).',
      labels: ['India', 'Instant'],
      supportedProviders: ['NPCI RuPay Switch', 'BHIM Settlement Core'],
      logo: <RuPayLogo />
    },
    {
      id: 'amex',
      name: 'American Express',
      description: 'Premium card lines routing through high-fidelity AMEX SafeKey verification networks.',
      labels: ['World', 'Premium'],
      supportedProviders: ['AMEX Centurion Engine', 'Secured Global Clearing'],
      logo: <AmexLogo />
    },
    {
      id: 'gpay',
      name: 'Google Pay',
      description: 'Instant mobile verification with credentials stored in your secure Google Account.',
      labels: ['Popular', 'Instant', 'World'],
      supportedProviders: ['GPay API Integration', 'NPCI Unified Routing'],
      logo: <GooglePayLogo />
    },
    {
      id: 'phonepe',
      name: 'PhonePe',
      description: 'Direct purple wallet transfer or BHIM UPI instant checks with registration context.',
      labels: ['India', 'Instant'],
      supportedProviders: ['PhonePe Merchant Gateway', 'YesBank Settlement VPA'],
      logo: <PhonePeLogo />
    },
    {
      id: 'paytm',
      name: 'Paytm',
      description: 'Check out with verified Paytm wallets, UPI structures, or postpaid linked records.',
      labels: ['India', 'Instant'],
      supportedProviders: ['Paytm Payments Bank Node', 'Paytm Secure PG'],
      logo: <PaytmLogo />
    },
    {
      id: 'upi',
      name: 'UPI Transfer',
      description: 'Zero-fee instant peer-to-peer bank transfers via registered Virtual Payment Address (VPA).',
      labels: ['Popular', 'Instant', 'India'],
      supportedProviders: ['NPCI Gateway Link', 'Unified UPI VPA Node'],
      logo: <UPILogo />
    }
  ];

  // Load real-time authoritative tokens balance from server / Firestore
  useEffect(() => {
    if (!userId) {
      setCurrentBalance(0);
      return;
    }
    authFetch('/api/credits/balance')
      .then(async (res) => {
        if (res.ok) {
          const data = await res.json();
          if (typeof data.balance === 'number') setCurrentBalance(data.balance);
        }
      })
      .catch(() => {});

    const unsub = onSnapshot(
      doc(db, 'users', userId),
      (docSnap) => {
        if (docSnap.exists() && typeof docSnap.data().tokens === 'number') {
          setCurrentBalance(docSnap.data().tokens);
        }
      },
      (err) => {
        console.warn('Firestore balance listener paused:', err?.message || err);
      }
    );
    return () => unsub();
  }, [userId]);

  // Reset modal transient states whenever reopened
  useEffect(() => {
    if (isOpen) {
      setPaymentStatus('idle');
      setRazorpayReceipt(null);
      setErrorMessage(null);
    }
  }, [isOpen]);

  // Preload official Razorpay checkout script when modal is open for Razorpay/UPI/Wallets/India cards
  useEffect(() => {
    if (!isOpen) return;
    if (['razorpay', 'upi', 'gpay', 'phonepe', 'paytm', 'rupay'].includes(selectedMethodId)) {
      loadRazorpayCheckoutScript().catch(() => {});
    }
  }, [isOpen, selectedMethodId]);

  // Pricing formula details
  const getFormatDetails = () => {
    let planLabel = '';
    let intervalLabel = billingPeriod === 'yearly' ? 'Yearly' : 'Monthly';
    const baseUsPrice = price;
    const finalUsdPrice = baseUsPrice * discountMultiplier;

    if (itemId === 'pro') {
      planLabel = 'Starter 500 (500–1,000 Credits)';
    } else if (itemId === 'creator') {
      planLabel = 'Creator 3,000 (3,000–6,000 Credits)';
    } else if (itemId === 'scale') {
      planLabel = 'Studio 9,000 (9,000–12,000 Credits)';
    } else if (itemId === 'business') {
      planLabel = 'Business Entities (Custom Deal)';
    } else if (itemId === 'free') {
      planLabel = 'Free Plan';
      intervalLabel = 'Lifetime Free';
    } else {
      planLabel =
        itemId === 'basic_pack'
          ? 'Starter 500 Credit Pack'
          : itemId === 'advanced_pack'
            ? 'Creator 3,000 Credit Pack'
            : itemId === 'premium_pack'
              ? 'Studio 9,000 Credit Pack'
              : 'Custom Credit Pack';
      intervalLabel = 'One-time';
    }

    const tierId = resolveTierByCreditsOrId(itemId, tokens);
    const inrQuote = calculateCreditPrice(tierId, tokens);
    const inrTotal = Number((inrQuote.inrRounded * discountMultiplier).toFixed(2));
    const isRazorpay = selectedMethodId === 'razorpay';

    const currentTotal = isRazorpay ? inrTotal : finalUsdPrice;
    const subtotal = currentTotal / 1.18;
    const tax = currentTotal - subtotal;

    return {
      planDisplay: planLabel,
      periodDisplay: intervalLabel,
      subtotal,
      tax,
      dueToday: currentTotal,
      inrTotal,
      symbol: isRazorpay ? 'INR' : (currencySymbols[activeCurrency] ? activeCurrency : 'USD')
    };
  };

  const costDetails = getFormatDetails();

  const handleApplyCoupon = () => {
    setCouponError(null);
    const upper = couponCode.trim().toUpperCase();
    if (upper === 'ALGOSTUDIO' || upper === 'WELCOME20') {
      setIsCouponApplied(true);
      setDiscountMultiplier(0.80); // 20% discount
    } else if (upper === '') {
      setCouponError('Please enter a coupon code.');
    } else {
      setCouponError('Invalid coupon code. Try "ALGOSTUDIO"');
    }
  };

  // Standard verified credit & membership completion handler (backend already committed to ledger/DB)
  const makeFirebaseCreditSuccess = async (
    methodUsed: string,
    _customDetails: any,
    verifiedReceipt?: RazorpayVerifiedResult
  ) => {
    if (userId) {
      try {
        (window as any).logUserActivity?.(userId, 'recharge', `Completed payment for ${itemId} via ${methodUsed}`);
      } catch {}
    }
    setAllocatedTokens(verifiedReceipt?.creditsAdded ?? tokens);
    setPaymentStatus('success');
    const mappedTier =
      itemId === 'pro' || itemId === 'basic_pack'
        ? 'Pro'
        : itemId === 'creator' || itemId === 'advanced_pack'
          ? 'Creator+'
          : itemId === 'scale' || itemId === 'premium_pack'
            ? 'Studio Scale'
            : itemId === 'business'
              ? 'Business'
              : undefined;
    onSuccess(tokens, mappedTier, verifiedReceipt);
  };

  // RAZORPAY CHECKOUT HANDLER (INR via Official Razorpay Script — supports Cards, UPI, QR, GPay, PhonePe, Paytm)
  const handleRazorpayPayNow = async () => {
    setIsRazorpayLoading(true);
    setRazorpayLoadingStep('Initializing Razorpay Checkout...');
    setErrorMessage(null);
    try {
      const result = await launchRazorpayCheckout({
        userId: userId || 'guest',
        userName: cardName || email?.split('@')[0] || 'Algoedit Member',
        userEmail: email || cardEmail || '',
        userContact: billingPhone,
        itemId,
        itemType,
        credits: tokens,
        description: `${costDetails.planDisplay} (${tokens.toLocaleString()} Credits)`,
        couponCode: isCouponApplied ? couponCode : undefined,
        onStatusChange: (status) => {
          if (status === 'creating_order') {
            setRazorpayLoadingStep('Creating secure INR order...');
          } else if (status === 'awaiting_payment') {
            setRazorpayLoadingStep('Complete payment in Razorpay popup...');
          } else if (status === 'verifying') {
            setRazorpayLoadingStep('Confirming payment signature...');
          }
        },
      });

      if ('dismissed' in result && result.dismissed) {
        return;
      }

      const verified = result as RazorpayVerifiedResult;
      setRazorpayReceipt(verified);
      await makeFirebaseCreditSuccess('razorpay', {
        paymentId: verified.paymentId,
        orderId: verified.orderId,
        currency: 'INR',
        amountINR: verified.amountINR,
        gateway: 'Razorpay Checkout',
      }, verified);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to launch Razorpay Checkout.');
    } finally {
      setIsRazorpayLoading(false);
      setRazorpayLoadingStep(null);
    }
  };

  // STRIPE CHECKOUT HANDLER (Global USD Cards / Apple Pay / Google Pay hosted on Stripe)
  const handleStripeCheckoutTrigger = async () => {
    setIsStripeLoading(true);
    setErrorMessage(null);
    try {
      const response = await authFetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          email: email || cardEmail || '',
          amount: price,
          currency: currency.toLowerCase(),
          planName: `${itemId.toUpperCase()} Plan (${tokens.toLocaleString()} Tokens)`,
          tokens,
          isSubscription: itemType === 'subscription',
          successUrl: `${window.location.origin}/?billing=success`,
          cancelUrl: `${window.location.origin}/?billing=cancelled`,
        }),
      });

      const data = await response.json();
      if (response.ok && data.url) {
        window.location.href = data.url;
      } else {
        setErrorMessage(data.error || data.message || 'Stripe Checkout is not configured yet on this server.');
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error connecting to Stripe checkout.');
    } finally {
      setIsStripeLoading(false);
    }
  };

  // Hosted Razorpay / Stripe routing for Card, UPI & Wallet tabs (no raw PAN/CVV or simulated callbacks)
  const handleHostedCardOrWalletSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (selectedMethodId === 'upi' && upiOption === 'id' && upiId.trim() && !upiId.includes('@')) {
      setErrorMessage('Please enter a valid UPI address (e.g., username@bankname) or switch to Razorpay QR checkout.');
      return;
    }

    if (selectedMethodId === 'visa' || selectedMethodId === 'mastercard' || selectedMethodId === 'amex') {
      if (activeCurrency === 'USD') {
        await handleStripeCheckoutTrigger();
      } else {
        await handleRazorpayPayNow();
      }
      return;
    }

    await handleRazorpayPayNow();
  };

  // PayPal official buttons SDK loader
  useEffect(() => {
    if (!isOpen || selectedMethodId !== 'paypal') return;

    setPaymentStatus('idle');
    setErrorMessage(null);
    setScriptError(null);
    setLoadingPaypal(true);

    const loadPaypalSDK = async () => {
      try {
        const configResponse = await fetch('/api/paypal/config');
        if (!configResponse.ok) {
          throw new Error('Failed to fetch PayPal configuration from server.');
        }
        const configData = await configResponse.json();
        const clientId = String(configData.clientId || '').trim();
        if (!clientId) {
          throw new Error('PayPal checkout is not configured on the server (PAYPAL_CLIENT_ID missing). Please use Razorpay Checkout or Stripe.');
        }

        if (window.paypal) {
          setScriptLoaded(true);
          setLoadingPaypal(false);
          return;
        }

        const scriptId = 'paypal-sdk-script';
        const existingScript = document.getElementById(scriptId);
        if (existingScript) {
          existingScript.remove();
        }

        const script = document.createElement('script');
        script.id = scriptId;
        const isSub = itemType === 'subscription';
        const componentsQuery = isSub ? '&components=buttons' : '';
        const vaultQuery = isSub ? '&vault=true' : '&vault=false';
        
        script.src = `https://www.paypal.com/sdk/js?client-id=${clientId}&currency=${currency}&intent=${isSub ? 'subscription' : 'capture'}${vaultQuery}${componentsQuery}`;
        script.async = true;

        script.onload = () => {
          setScriptLoaded(true);
          setLoadingPaypal(false);
        };

        script.onerror = () => {
          setScriptError('Unable to reach PayPal Smart Buttons script. Please use Razorpay Checkout or Stripe.');
          setLoadingPaypal(false);
        };

        document.head.appendChild(script);
      } catch (err: any) {
        setScriptError(err.message || 'Failed initializing PayPal official configurations.');
        setLoadingPaypal(false);
      }
    };

    loadPaypalSDK();
  }, [isOpen, selectedMethodId, currency, itemType]);

  // Official PayPal buttons rendered if requested and available
  useEffect(() => {
    if (selectedMethodId !== 'paypal' || !scriptLoaded || paymentStatus !== 'idle' || !isOpen) return;

    const renderPaypalButton = () => {
      if (paypalButtonContainerRef.current) {
        paypalButtonContainerRef.current.innerHTML = '';

        if (window.paypal && window.paypal.Buttons) {
          const isSub = itemType === 'subscription';
          const buttonConfig: any = {
            style: {
              layout: 'vertical',
              color: 'gold',
              shape: 'rect',
              label: isSub ? 'subscribe' : 'pay'
            },
            onCancel: () => setPaymentStatus('idle'),
            onError: (err: any) => {
              console.error(err);
              setPaymentStatus('error');
              setErrorMessage(err?.message || 'PayPal checkout encountered an error.');
            }
          };

          if (isSub) {
            buttonConfig.createSubscription = async () => {
              setPaymentStatus('processing');
              try {
                const response = await authFetch('/api/paypal/create-subscription', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ userId, planAlias: itemId, currency, tokens, billingPeriod })
                });
                const sub = await response.json();
                if (!response.ok || !sub.id) {
                  throw new Error(sub.error || sub.message || 'PayPal subscription setup failed.');
                }
                return sub.id;
              } catch (err: any) {
                setPaymentStatus('error');
                setErrorMessage(err.message);
                throw err;
              }
            };
            buttonConfig.onApprove = async (data: any) => {
              setPaymentStatus('processing');
              try {
                const response = await authFetch('/api/paypal/activate-subscription', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ userId, subscriptionId: data.subscriptionID, planAlias: itemId, currency, tokens, billingPeriod })
                });
                const actData = await response.json().catch(() => ({}));
                if (!response.ok || !actData.success) {
                  throw new Error(actData.error || 'PayPal subscription verification failed.');
                }
                setAllocatedTokens(tokens);
                setPaymentStatus('success');
                onSuccess(
                  tokens,
                  itemId === 'pro' ? 'Pro' : itemId === 'creator' ? 'Creator+' : itemId === 'scale' ? 'Studio Scale' : 'Business'
                );
              } catch (err: any) {
                setPaymentStatus('error');
                setErrorMessage(err.message);
              }
            };
          } else {
            buttonConfig.createOrder = async () => {
              setPaymentStatus('processing');
              try {
                const response = await authFetch('/api/paypal/create-order', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ userId, packId: itemId, currency, tokens })
                });
                const order = await response.json();
                if (!response.ok || !order.id) {
                  throw new Error(order.error || order.message || 'PayPal order creation failed.');
                }
                return order.id;
              } catch (err: any) {
                setPaymentStatus('error');
                setErrorMessage(err?.message || 'Failed to trigger PayPal order creation.');
                throw err;
              }
            };
            buttonConfig.onApprove = async (data: any) => {
              setPaymentStatus('processing');
              try {
                const response = await authFetch('/api/paypal/capture-order', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ orderId: data.orderID })
                });
                const res = await response.json();
                if (!response.ok || !res.success) {
                  throw new Error(res.error || 'PayPal capture verification failed.');
                }
                setAllocatedTokens(res.tokensAdded);
                setPaymentStatus('success');
                onSuccess(res.tokensAdded);
              } catch (err: any) {
                setPaymentStatus('error');
                setErrorMessage(err?.message || 'PayPal Capture step failed.');
              }
            };
          }

          window.paypal.Buttons(buttonConfig).render('#paypal-button-container');
        }
      }
    };

    const timer = setTimeout(renderPaypalButton, 200);
    return () => clearTimeout(timer);
  }, [scriptLoaded, paymentStatus, isOpen, selectedMethodId, itemType, itemId, currency, userId, tokens]);

  const paypalButtonContainerRef = useRef<HTMLDivElement>(null);

  if (!isOpen) return null;

  const currentActiveMethod = paymentMethodsData.find(m => m.id === selectedMethodId) || paymentMethodsData[0];

  const renderLabelDetails = (label: string) => {
    switch (label) {
      case 'Popular':
        return <span className="text-[7.5px] px-1.5 py-[0.5px] rounded bg-[#8DB8CC]/15 text-[#8DB8CC] border border-[#8DB8CC]/30 font-black uppercase tracking-tight">Popular</span>;
      case 'Instant':
        return <span className="text-[7.5px] px-1.5 py-[0.5px] rounded bg-white/10 text-[#E8F0F4] border border-white/20 font-black uppercase tracking-tight">Instant</span>;
      case 'World':
        return <span className="text-[7.5px] px-1.5 py-[0.5px] rounded bg-[#8DB8CC]/15 text-[#AFC3CF] border border-[#8DB8CC]/20 font-black uppercase tracking-tight">World</span>;
      case 'Premium':
        return <span className="text-[7.5px] px-1.5 py-[0.5px] rounded bg-white/10 text-white border border-white/20 font-black uppercase tracking-tight">Premium</span>;
      case 'India':
        return <span className="text-[7.5px] px-1.5 py-[0.5px] rounded bg-[#10161B] text-[#AFC3CF] border border-[#26313A] font-black uppercase tracking-tight">India</span>;
      default:
        return null;
    }
  };

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-2 sm:p-4 overflow-y-auto custom-scrollbar">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/95 backdrop-blur-md" onClick={paymentStatus === 'processing' ? undefined : onClose} />

      {/* Main Dual-Pane Checkout Layout */}
      <div className="relative w-full max-w-6xl overflow-hidden rounded-[32px] bg-[#0c0d0e] border border-slate-800 text-white shadow-2xl transition-all duration-300 z-10">
        
        {/* Modal Controls */}
        <div className="absolute top-6 right-6 z-50">
          {paymentStatus !== 'processing' && (
            <button 
              onClick={onClose} 
              className="p-2 text-slate-400 hover:text-white rounded-full bg-white/5 hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {paymentStatus === 'idle' && (
          <div className="grid grid-cols-1 md:grid-cols-12 max-h-[90vh] md:max-h-[92vh] overflow-y-auto md:overflow-hidden custom-scrollbar">
            
            {/* COLUMN 1: LEFT SIDEBAR of 9 Payment Methods */}
            <div className="order-2 md:order-2 md:col-span-3 bg-[#121315] p-4 sm:p-5 border-r border-[#1e2022]/40 flex flex-col overflow-y-auto md:h-[88vh] custom-scrollbar">
              <div>
                <div className="mb-4">
                  <button 
                    onClick={onClose} 
                    className="text-slate-400 hover:text-white text-[10px] flex items-center gap-1 uppercase tracking-wider font-semibold cursor-pointer mb-2.5"
                  >
                    &larr; Cancel Checkout
                  </button>
                  
                  <div className="text-[10px] font-mono tracking-widest text-[#00C6FF]/65 uppercase font-black">
                    Choose Method
                  </div>
                </div>

                {/* Vertical stack list of exactly 9 payment methods */}
                <div className="flex flex-col gap-1.5 mb-4">
                  {paymentMethodsData.map((method) => {
                    const isSelected = selectedMethodId === method.id;
                    return (
                      <button
                        key={method.id}
                        type="button"
                        id={`btn-payment-${method.id}`}
                        onClick={() => {
                          setSelectedMethodId(method.id);
                          setErrorMessage(null);
                        }}
                        className={`w-full relative rounded-xl p-2.5 border text-left flex items-center justify-between gap-1.5 cursor-pointer h-[52px] transition-all duration-300 ${
                          isSelected 
                            ? 'border-cyan-400 bg-cyan-950/20 shadow-[0_0_12px_rgba(34,211,238,0.20)]' 
                            : 'border-slate-800 bg-[#161719]/40 hover:bg-[#161719]/80 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex flex-col gap-0.5 min-w-0">
                          <span className={`text-[10.5px] font-black tracking-tight truncate ${isSelected ? 'text-white' : 'text-slate-400'}`}>
                            {method.name}
                          </span>
                          <span className="flex flex-wrap gap-1">
                            {method.labels.map((lbl, idx) => (
                              <React.Fragment key={idx}>
                                {renderLabelDetails(lbl)}
                              </React.Fragment>
                            ))}
                          </span>
                        </div>
                        <div className="flex-shrink-0 scale-90 origin-right">
                          {method.logo}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* COLUMN 2: CENTER PANEL containing Chosen Payment Method Form & Gateway resolution */}
            <div className="order-3 md:order-3 md:col-span-5 bg-[#0d0e0f] p-4 sm:p-6 border-t md:border-t-0 md:border-r-0 border-[#1e2022]/40 flex flex-col justify-between overflow-y-auto md:h-[88vh] custom-scrollbar">
              <div>
                <div className="mb-4 flex items-center justify-between">
                  <span className="text-[10px] font-mono font-black text-slate-400 uppercase tracking-wider">
                    Payment Information
                  </span>
                  <span className="text-[9px] font-black text-[#f43f5e] uppercase tracking-widest bg-[#f43f5e]/15 px-2 py-0.5 rounded border border-[#f43f5e]/20">
                    Secure Net
                  </span>
                </div>

                {/* Dynamic Resolution Description Block */}
                <div className="p-3 rounded-2xl bg-[#0f1012] border border-slate-800 space-y-2 mb-5">
                  <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-1.5">
                    <span className="text-[9px] font-mono text-slate-500 font-bold uppercase tracking-widest">Gateway Resolution Matrix</span>
                    <span className="text-[9px] font-mono font-black py-0.5 px-2 rounded uppercase border border-cyan-500/20 text-cyan-400 bg-cyan-950/15">
                      REAL WORLD CLEARED
                    </span>
                  </div>
                  <div>
                    <h5 className="text-[10px] font-black uppercase text-slate-300 tracking-wider flex items-center gap-1.5 mb-0.5">
                      <span className="w-1 h-1 rounded-full bg-cyan-400 animate-pulse" />
                      About {currentActiveMethod.name} Authentication
                    </h5>
                    <p className="text-[10.5px] text-slate-400 font-sans leading-relaxed">
                      {currentActiveMethod.description}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5 items-center pt-0.5 border-t border-white/5">
                    <span className="text-[8px] font-mono uppercase text-slate-500 font-bold">Enabled Node:</span>
                    {currentActiveMethod.supportedProviders.map((prov, i) => (
                      <span key={i} className="text-[8px] font-mono font-medium text-slate-300 bg-white/5 border border-white/5 px-2 py-0.5 rounded">
                        {prov}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Forms Section based on selected payment method */}
                <div className="space-y-4">

                  {/* Official Razorpay Checkout Option */}
                  {selectedMethodId === 'razorpay' && (
                    <div className="p-5 rounded-2xl border border-[#3395ff]/30 bg-[#3395ff]/5 space-y-4 text-left">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-black uppercase text-[#3395ff] tracking-wider flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-[#3395ff] animate-pulse" />
                          Razorpay Checkout · Algoedit
                        </span>
                        <span className="text-[10px] font-mono text-zinc-400">Currency: INR (₹)</span>
                      </div>

                      <p className="text-xs text-zinc-300 leading-relaxed">
                        Pay securely via the official Razorpay popup for <strong className="text-white">Algoedit</strong> in <strong className="text-white">INR</strong> using UPI, Credit/Debit Cards, Netbanking, or Wallets.
                      </p>

                      <div className="p-3.5 rounded-xl bg-black/40 border border-white/5 space-y-1.5 font-mono text-[11px]">
                        <div className="flex justify-between text-zinc-400">
                          <span>Merchant:</span>
                          <span className="text-white font-bold">Algoedit</span>
                        </div>
                        <div className="flex justify-between text-zinc-400">
                          <span>Amount (INR):</span>
                          <span className="text-white font-bold">
                            ₹{costDetails.inrTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} INR
                          </span>
                        </div>
                        <div className="flex justify-between text-zinc-400">
                          <span>Allocated Credits:</span>
                          <span className="text-cyan-400 font-bold">{tokens.toLocaleString()} Credits</span>
                        </div>
                        <div className="flex justify-between text-zinc-400">
                          <span>Plan:</span>
                          <span className="text-white font-bold">{costDetails.planDisplay}</span>
                        </div>
                      </div>

                      {errorMessage && (
                        <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-[11px]">
                          <AlertTriangle className="flex-shrink-0" size={14} />
                          <p>{errorMessage}</p>
                        </div>
                      )}

                      <button
                        type="button"
                        id="btn-razorpay-pay-now"
                        onClick={handleRazorpayPayNow}
                        disabled={isRazorpayLoading}
                        className="w-full text-center text-xs font-black py-3.5 px-6 rounded-2xl bg-[#3395ff] hover:bg-[#2284ee] text-white transition-all flex items-center justify-center gap-2 shadow-xl shadow-[#3395ff]/25 cursor-pointer disabled:opacity-50 uppercase tracking-wider"
                      >
                        {isRazorpayLoading ? (
                          <>
                            <Loader2 size={14} className="animate-spin text-white" />
                            <span>{razorpayLoadingStep || 'Opening Razorpay...'}</span>
                          </>
                        ) : (
                          <>
                            <Lock size={14} />
                            <span>Pay Now · ₹{costDetails.inrTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} INR</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  {/* Official PayPal Smart Buttons SDK Section */}
                  {selectedMethodId === 'paypal' && (
                    <div className="space-y-4">
                      {loadingPaypal ? (
                        <div className="flex flex-col items-center justify-center py-10 gap-2 bg-[#0d0e0f]/55 rounded-2xl border border-white/5">
                          <Loader2 className="animate-spin text-cyan-400 h-8 w-8" />
                          <p className="text-[10px] uppercase text-slate-400 tracking-widest font-black">Connecting PayPal Services...</p>
                        </div>
                      ) : scriptError ? (
                        <div className="flex items-center gap-3 p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs">
                          <AlertTriangle className="flex-shrink-0" size={16} />
                          <p>{scriptError}</p>
                        </div>
                      ) : (
                        <div className="p-4 rounded-2xl border border-white/5 bg-[#0d0e0f]/50 space-y-4">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-black uppercase text-cyan-400 tracking-wider">PayPal Smart Buttons Integration</span>
                            <PayPalLogo />
                          </div>
                          <div ref={paypalButtonContainerRef} id="paypal-button-container" className="min-h-[150px] w-full" />
                        </div>
                      )}
                    </div>
                  )}

                  {/* Stripe Dedicated Checkout Option */}
                  {selectedMethodId === 'stripe' && (
                    <div className="p-5 rounded-2xl border border-[#635BFF]/30 bg-[#635BFF]/5 space-y-4 text-left">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-black uppercase text-[#635BFF] tracking-wider flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-[#635BFF] animate-pulse" />
                          Official Stripe Gateway
                        </span>
                        <span className="text-[10px] font-mono text-zinc-400">PCI-DSS Level 1 Certified</span>
                      </div>
                      <p className="text-xs text-zinc-300 leading-relaxed">
                        Authorize your subscription or token pack securely on Stripe's encrypted payment page. Supports all major Credit Cards, Debit Cards, Apple Pay, and Google Pay.
                      </p>
                      <div className="p-3.5 rounded-xl bg-black/40 border border-white/5 space-y-1.5 font-mono text-[11px]">
                        <div className="flex justify-between text-zinc-400">
                          <span>Amount:</span>
                          <span className="text-white font-bold">${price} {currency}</span>
                        </div>
                        <div className="flex justify-between text-zinc-400">
                          <span>Allocated Tokens:</span>
                          <span className="text-cyan-400 font-bold">{tokens.toLocaleString()} Tokens</span>
                        </div>
                        <div className="flex justify-between text-zinc-400">
                          <span>Plan:</span>
                          <span className="text-white font-bold">{itemId.toUpperCase()} ({billingPeriod})</span>
                        </div>
                      </div>
                      {errorMessage && (
                        <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-[11px]">
                          <AlertTriangle className="flex-shrink-0" size={14} />
                          <p>{errorMessage}</p>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={handleStripeCheckoutTrigger}
                        disabled={isStripeLoading}
                        className="w-full text-center text-xs font-black py-3.5 px-6 rounded-2xl bg-[#635BFF] hover:bg-[#5349e4] text-white transition-all transform flex items-center justify-center gap-2 shadow-xl shadow-[#635BFF]/25 cursor-pointer disabled:opacity-50"
                      >
                        {isStripeLoading ? (
                          <>
                            <Loader2 size={14} className="animate-spin text-white" />
                            <span>Redirecting to Stripe...</span>
                          </>
                        ) : (
                          <>
                            <Lock size={14} />
                            <span>Pay ${price} with Stripe</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  {/* Visa / Mastercard / RuPay / Amex Hosted Provider Checkout */}
                  {(selectedMethodId === 'visa' || selectedMethodId === 'mastercard' || selectedMethodId === 'rupay' || selectedMethodId === 'amex') && (
                    <form onSubmit={handleHostedCardOrWalletSubmit} className="space-y-4">
                      <div className="p-4 rounded-2xl border border-slate-800 bg-[#0d0e0f]/75 space-y-3">
                        <div className="flex justify-between items-center mb-1">
                          <span className={`text-[10px] uppercase font-black tracking-widest flex items-center gap-1.5 ${
                            selectedMethodId === 'visa' ? 'text-blue-400' :
                            selectedMethodId === 'mastercard' ? 'text-amber-500' :
                            selectedMethodId === 'rupay' ? 'text-cyan-400' : 'text-cyan-300'
                          }`}>
                            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                            Hosted PCI-DSS {getCardBrandName()} Checkout
                          </span>
                          {currentActiveMethod.logo}
                        </div>

                        <p className="text-[11px] text-slate-300 leading-relaxed">
                          Card numbers and CVVs are entered strictly inside the encrypted <strong className="text-white">Razorpay</strong> or <strong className="text-white">Stripe</strong> hosted checkout overlay — never collected or stored on AlgoEdit servers.
                        </p>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-1">
                          <div>
                            <label className="block text-[9px] uppercase font-bold text-slate-500 tracking-wider mb-1">Billing Email *</label>
                            <input 
                              type="email" 
                              value={cardEmail} 
                              onChange={(e) => setCardEmail(e.target.value)}
                              required 
                              className="w-full bg-[#1c1d1f] border border-white/5 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400/20"
                              placeholder="you@example.com" 
                            />
                          </div>

                          <div>
                            <label className="block text-[9px] uppercase font-bold text-slate-500 tracking-wider mb-1">Cardholder Name *</label>
                            <input 
                              type="text" 
                              id="card-name-input"
                              value={cardName} 
                              onChange={(e) => setCardName(e.target.value)}
                              required 
                              className="w-full bg-[#1b1c1e] border border-white/5 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
                              placeholder="Name on card" 
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[9px] uppercase font-bold text-slate-500 tracking-wider mb-1">Card Region Country *</label>
                          <select 
                            value={cardCountry} 
                            onChange={(e) => setCardCountry(e.target.value)} 
                            className="w-full bg-[#1c1d1f] border border-white/5 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-cyan-400 appearance-none cursor-pointer"
                          >
                            <option value="India">India (INR via Razorpay)</option>
                            <option value="United States">United States (USD via Stripe)</option>
                            <option value="United Kingdom">United Kingdom (USD via Stripe)</option>
                            <option value="Canada">Canada (USD via Stripe)</option>
                            <option value="Singapore">Singapore (USD via Stripe)</option>
                            <option value="Japan">Japan (USD via Stripe)</option>
                          </select>
                        </div>
                      </div>

                      {errorMessage && (
                        <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-[11px] text-left leading-relaxed">
                          <AlertTriangle className="flex-shrink-0" size={14} />
                          <p>{errorMessage}</p>
                        </div>
                      )}

                      <button 
                        type="submit" 
                        id="btn-card-submit"
                        disabled={isRazorpayLoading || isStripeLoading}
                        className={`w-full text-center text-xs font-black py-3.5 px-6 rounded-2xl bg-gradient-to-r text-slate-950 focus:scale-[0.99] hover:brightness-115 active:scale-[0.98] transition-all transform flex items-center justify-center gap-2 shadow-xl cursor-pointer disabled:opacity-50 ${
                          selectedMethodId === 'visa' ? 'from-blue-400 to-cyan-400' :
                          selectedMethodId === 'mastercard' ? 'from-amber-400 to-orange-500' :
                          selectedMethodId === 'rupay' ? 'from-green-400 to-emerald-500' : 'from-cyan-400 to-teal-400'
                        }`}
                      >
                        {(isRazorpayLoading || isStripeLoading) ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Lock size={13} className="shadow-sm" />
                        )}
                        <span>PAY WITH {getCardBrandName().toUpperCase()} VIA HOSTED GATEWAY</span>
                      </button>

                      <div className="relative flex py-1 items-center">
                        <div className="flex-grow border-t border-zinc-800"></div>
                        <span className="flex-shrink mx-3 text-[10px] text-zinc-500 font-bold uppercase tracking-widest">Or</span>
                        <div className="flex-grow border-t border-zinc-800"></div>
                      </div>

                      <button
                        type="button"
                        onClick={handleStripeCheckoutTrigger}
                        disabled={isStripeLoading}
                        className="w-full text-center text-xs font-black py-3 px-6 rounded-2xl border border-[#635BFF]/40 bg-[#635BFF]/10 text-white hover:bg-[#635BFF]/20 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                      >
                        {isStripeLoading ? <Loader2 size={14} className="animate-spin text-[#635BFF]" /> : <Lock size={13} className="text-[#635BFF]" />}
                        <span>Pay via Official Stripe Checkout</span>
                      </button>
                    </form>
                  )}

                  {/* UPI Checkout routed through verified Razorpay UPI gateway */}
                  {selectedMethodId === 'upi' && (
                    <form onSubmit={handleHostedCardOrWalletSubmit} className="space-y-4">
                      <div className="grid grid-cols-2 gap-2 bg-[#0d0e0f] p-1 rounded-xl border border-white/5">
                        <button
                          type="button"
                          onClick={() => { setUpiOption('id'); setErrorMessage(null); }}
                          className={`py-1.5 text-[10px] font-black uppercase rounded-lg transition-all duration-150 cursor-pointer ${
                            upiOption === 'id' ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/20' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          UPI ID / Virtual Address
                        </button>
                        <button
                          type="button"
                          onClick={() => { setUpiOption('qr'); setErrorMessage(null); }}
                          className={`py-1.5 text-[10px] font-black uppercase rounded-lg transition-all duration-150 cursor-pointer ${
                            upiOption === 'qr' ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/20' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          Razorpay UPI QR
                        </button>
                      </div>

                      {upiOption === 'id' ? (
                        <div className="space-y-3">
                          <div>
                            <label className="block text-[9px] uppercase font-bold text-slate-400 tracking-wider mb-1 text-center">UPI Virtual Bank ID *</label>
                            <input 
                              type="text" 
                              id="upi-address-input"
                              value={upiId} 
                              onChange={(e) => setUpiId(e.target.value)}
                              required 
                              className="w-full bg-[#1b1c1e] border border-white/5 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-cyan-400 font-mono text-center tracking-wide"
                              placeholder="yourname@okhdfc" 
                            />
                            <span className="block text-[9px] text-slate-500 mt-1 text-center font-sans">
                              Launches encrypted Razorpay UPI Checkout with cryptographic HMAC verification.
                            </span>
                          </div>

                          <button 
                            type="submit" 
                            id="btn-upi-submit"
                            disabled={isRazorpayLoading}
                            className="w-full text-center text-xs font-black py-3 px-6 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 hover:brightness-110 active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-md cursor-pointer disabled:opacity-50"
                          >
                            {isRazorpayLoading ? <Loader2 size={12} className="animate-spin" /> : <Lock size={12} />}
                            <span>PAY WITH RAZORPAY UPI · ₹{costDetails.inrTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center justify-center p-4 rounded-2xl border border-dashed border-cyan-500/30 bg-[#0d0e0f]/80 text-center gap-3">
                          <QrCode size={56} className="text-cyan-400" />
                          <span className="text-[10px] uppercase font-bold text-cyan-400 tracking-widest block">Live Dynamic UPI QR</span>
                          <p className="text-[10.5px] text-slate-400 max-w-xs">
                            Generate an official live NPCI UPI QR code inside Razorpay Checkout with instant payment verification.
                          </p>
                          <button
                            type="submit"
                            disabled={isRazorpayLoading}
                            className="w-full text-center text-xs font-black py-3 px-6 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 hover:brightness-110 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                          >
                            {isRazorpayLoading ? <Loader2 size={12} className="animate-spin" /> : <QrCode size={12} />}
                            <span>OPEN RAZORPAY QR CHECKOUT</span>
                          </button>
                        </div>
                      )}

                      {errorMessage && (
                        <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-[11px]">
                          <AlertTriangle className="flex-shrink-0" size={14} />
                          <p>{errorMessage}</p>
                        </div>
                      )}
                    </form>
                  )}

                  {/* GPay / PhonePe / Paytm Wallet Checkout routed via official Razorpay Checkout */}
                  {(selectedMethodId === 'gpay' || selectedMethodId === 'phonepe' || selectedMethodId === 'paytm') && (
                    <form onSubmit={handleHostedCardOrWalletSubmit} className="space-y-4">
                      <div className="p-4 rounded-xl bg-[#0d0e0f]/85 border border-slate-800 space-y-3.5">
                        <div>
                          <label className="block text-[9.5px] uppercase font-bold text-slate-400 tracking-wider mb-1.5 text-center">
                            Registered Account Mobile No *
                          </label>
                          <input 
                            type="text" 
                            id="mobile-phone-input"
                            value={billingPhone} 
                            onChange={(e) => setBillingPhone(e.target.value)}
                            required 
                            placeholder="+91 98765 43210"
                            className="w-full bg-[#1b1c1e] border border-white/5 rounded-xl py-2.5 text-xs font-mono text-center text-white focus:outline-none focus:border-cyan-400"
                          />
                        </div>
                        
                        <div className="text-center font-sans text-slate-400 text-[10.5px]">
                          Opens official Razorpay Checkout for <strong className="text-white">{currentActiveMethod.name}</strong> with real HMAC signature confirmation.
                        </div>
                      </div>

                      {errorMessage && (
                        <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-[11px]">
                          <AlertTriangle className="flex-shrink-0" size={14} />
                          <p>{errorMessage}</p>
                        </div>
                      )}

                      <button 
                        type="submit" 
                        id="btn-wallet-submit"
                        disabled={isRazorpayLoading}
                        className="w-full text-center text-xs font-black py-3.5 px-6 rounded-2xl bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 hover:brightness-110 active:scale-[0.98] transition-all flex items-center justify-center gap-1.5 shadow-lg cursor-pointer disabled:opacity-50"
                      >
                        {isRazorpayLoading ? <Loader2 size={13} className="animate-spin" /> : <Smartphone size={13} />}
                        <span>PAY VIA {currentActiveMethod.name.toUpperCase()} (RAZORPAY)</span>
                      </button>
                    </form>
                  )}

                </div>
              </div>

              {/* Secure Trust Footer Section with exactly 9 payment logos */}
              <div className="mt-6 pt-4 border-t border-slate-800/80 flex flex-col gap-2.5 select-none text-left">
                <div className="flex flex-col sm:flex-row items-center sm:justify-between gap-1.5">
                  <div>
                    <span className="block text-[10px] uppercase font-bold tracking-widest font-mono text-slate-400 leading-none">Security Certification</span>
                    <span className="block text-[9.5px] text-slate-500 font-semibold mt-1">Clearing instantly supported by our global networks</span>
                  </div>
                  <div className="flex items-center gap-1 text-cyan-400 text-[10px] font-mono font-black tracking-wider leading-none uppercase">
                    <ShieldCheck size={13} className="text-emerald-400 fill-emerald-400/5" />
                    <span>256-Bit SSL Secured</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1 p-1 bg-black/20 rounded-xl border border-white/5">
                  <VisaLogo />
                  <MastercardLogo />
                  <AmexLogo />
                  <RuPayLogo />
                  <PayPalLogo />
                  <GooglePayLogo />
                  <PhonePeLogo />
                  <PaytmLogo />
                  <UPILogo />
                </div>
              </div>

            </div>

            {/* RIGHT COLUMN: Premium Structured Pricing breakdown */}
            <div className="order-1 md:order-1 md:col-span-4 bg-[#090a0a] p-4 sm:p-8 flex flex-col justify-between md:h-[88vh] overflow-y-auto border-b md:border-b-0 md:border-r border-[#1e2022]/40 custom-scrollbar">
              <div>
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-base font-black text-white capitalize tracking-tight">Checkout Summary</h3>
                  
                  <div className="flex items-center gap-2">
                    <select 
                      value={language}
                      onChange={(e: any) => setLanguage(e.target.value)}
                      className="bg-transparent text-[10.5px] text-slate-450 text-slate-400 hover:text-white font-bold focus:outline-none cursor-pointer"
                    >
                      <option value="English">English</option>
                      <option value="日本語">日本語</option>
                    </select>

                    <span className="text-slate-800 font-bold block">|</span>

                    <div className="bg-[#121315]/85 text-[10px] text-[#f43f5e] font-black border border-[#f43f5e]/20 px-2 py-0.5 rounded tracking-wide shadow-sm font-sans">
                      {costDetails.symbol}
                    </div>
                  </div>
                </div>

                {/* Selected Bundle Branded Details panel */}
                <div className="rounded-2xl border border-slate-800 bg-[#121315]/45 p-4">
                  <div className="flex justify-between items-start">
                    <div className="space-y-1">
                      <h4 className="text-xs font-black text-white tracking-wide uppercase">{costDetails.planDisplay}</h4>
                      <p className="text-[10px] text-slate-505 text-slate-550 uppercase tracking-widest font-black font-mono">{costDetails.periodDisplay}</p>
                    </div>
                    <div className="text-right text-xs font-black text-white">
                      {costDetails.dueToday.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {costDetails.symbol}
                    </div>
                  </div>
                </div>

                {/* Subtotal row */}
                <div className="space-y-3.5 mt-6 text-[11px] font-bold font-sans">
                  <div className="flex justify-between items-center text-slate-400">
                    <span>Subtotal Price</span>
                    <span className="text-slate-200">
                      {costDetails.subtotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {costDetails.symbol}
                    </span>
                  </div>

                  {/* Promo Coupons */}
                  <div className="py-2 border-y border-slate-800/50 my-1 flex items-center justify-between gap-3">
                    {!isCouponApplied ? (
                      <div className="flex items-center gap-1.5 w-full">
                        <input 
                          type="text" 
                          value={couponCode}
                          onChange={(e) => setCouponCode(e.target.value)}
                          placeholder="PROMO CODE" 
                          className="flex-1 bg-[#121315] text-[10px] font-mono rounded-lg px-2.5 py-1.5 focus:outline-none border border-slate-800 text-white uppercase"
                        />
                        <button 
                          type="button"
                          onClick={handleApplyCoupon} 
                          className="bg-slate-800 hover:bg-slate-700 text-slate-350 text-[10px] py-1.5 px-3 rounded-lg leading-none transition-all uppercase tracking-wider font-extrabold cursor-pointer"
                        >
                          Apply
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between text-emerald-400 text-[10.5px] w-full">
                        <span className="flex items-center gap-1"><Ticket size={13} /> 20% DISCOUNT APPLIED</span>
                        <button 
                          type="button"
                          onClick={() => { setIsCouponApplied(false); setDiscountMultiplier(1.0); }} 
                          className="text-[10.5px] font-bold text-rose-500 hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                    )}
                  </div>
                  {couponError && <p className="text-[10px] text-rose-500 text-left -mt-2">{couponError}</p>}

                  <div className="flex justify-between items-center text-slate-450 text-slate-400">
                    <span className="flex items-center gap-1">Tax Allocation (18.00%)</span>
                    <span className="text-slate-200">
                      {costDetails.tax.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {costDetails.symbol}
                    </span>
                  </div>

                  <div className="pt-3 border-t border-slate-850 border-slate-800/80 flex justify-between items-end">
                    <div>
                      <span className="block text-[10px] text-slate-500 uppercase tracking-widest font-black leading-none mb-1">Due today (Incl. tax)</span>
                    </div>
                    <div className="text-xl font-black text-[#f43f5e] tracking-tight drop-shadow-[0_0_8px_rgba(244,63,94,0.1)] font-sans">
                      {costDetails.dueToday.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {costDetails.symbol}
                    </div>
                  </div>
                </div>
              </div>

              {/* Instant Credits Token Allocations */}
              <div className="mt-6 pt-5 border-t border-slate-800/50 text-[10px] space-y-3">
                <div className="flex items-center justify-between bg-emerald-500/5 border border-emerald-500/10 p-3 rounded-xl">
                  <div className="flex items-center gap-1.5">
                    <Coins size={14} className="text-emerald-450 text-emerald-400" />
                    <span className="text-slate-400 text-[10.5px]">Credits provision index:</span>
                  </div>
                  <span className="text-emerald-400 font-bold font-mono text-[11px]">{tokens.toLocaleString()} Credits</span>
                </div>
                <p className="text-[9.5px] text-slate-500 leading-relaxed text-left">
                  Under global sandboxed safety guidelines, sensitive account data is salted, client-side masked, and never persistently recorded.
                </p>
              </div>

            </div>

          </div>
        )}



        {/* Standard Loading status backdrop */}
        {paymentStatus === 'processing' && (
          <div className="flex flex-col items-center justify-center py-20 px-8 text-center min-h-[420px]">
            <Loader2 className="animate-spin text-[#f43f5e] h-14 w-14 mb-6" />
            <h4 className="font-extrabold text-white text-lg tracking-tight mb-1">Connecting payment servers...</h4>
            <div className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-800 font-mono text-[9px] text-[#f43f5e] uppercase tracking-widest font-black">
              {securesMessage}
            </div>
          </div>
        )}

        {/* Payment SUCCESS page */}
        {paymentStatus === 'success' && (
          <div className="flex flex-col items-center justify-center py-12 px-6 text-center min-h-[420px]">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-400 ring-4 ring-emerald-500/5 mb-6 animate-bounce">
              <CheckCircle2 size={38} />
            </div>
            <h4 className="text-xl font-black text-white italic tracking-tight mb-1">
              {razorpayReceipt ? 'PAYMENT CONFIRMED' : 'TRANSACTION COMPLETE'}
            </h4>
            <p className="text-xs text-emerald-400 font-black mb-4">
              {razorpayReceipt
                ? razorpayReceipt.message
                : `Allocations dispatched & ${allocatedTokens.toLocaleString()} Credits added.`}
            </p>

            {razorpayReceipt && (
              <div className="mb-4 bg-emerald-500/5 border border-emerald-500/20 rounded-2xl p-4 max-w-sm w-full text-left font-mono text-[11px] space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-400">Merchant:</span>
                  <span className="text-white font-bold">Algoedit</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Amount Paid:</span>
                  <span className="text-emerald-400 font-bold">
                    ₹{razorpayReceipt.amountINR.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} INR
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Payment ID:</span>
                  <span className="text-white font-bold">{razorpayReceipt.paymentId}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Order ID:</span>
                  <span className="text-slate-300">{razorpayReceipt.orderId}</span>
                </div>
              </div>
            )}
            
            <div className="mb-6 bg-slate-900/60 border border-slate-800 rounded-2xl p-3.5 max-w-sm w-full flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-400">
                  <Coins size={14} />
                </div>
                <div className="text-left font-sans">
                  <p className="text-[9px] text-slate-500 uppercase tracking-widest font-black">Balance updated</p>
                  <p className="text-[10.5px] text-slate-300 font-bold leading-none">Neural Credits Balance</p>
                </div>
              </div>
              <span className="text-base font-black text-white font-mono italic">
                {(currentBalance !== null ? currentBalance : (tokens + (allocatedTokens || 0))).toLocaleString()} Credits
              </span>
            </div>

            <p className="text-[10.5px] text-slate-400 max-w-md leading-relaxed mb-6 font-sans">
              Your transaction has completed successfully. An invoice has been automatically transmitted to your checked mail profile. Enjoy templates!
            </p>
            
            <button 
              type="button"
              id="btn-success-close"
              onClick={onClose} 
              className="py-3 px-8 rounded-xl bg-gradient-to-r from-emerald-450 to-teal-500 bg-[#10b981] text-slate-950 font-black text-xs uppercase tracking-widest transition-opacity cursor-pointer block"
            >
              Back to Presets Panel
            </button>
          </div>
        )}

        {/* Payment ERROR page */}
        {paymentStatus === 'error' && (
          <div className="flex flex-col items-center justify-center py-12 px-6 text-center min-h-[420px]">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-rose-500/10 text-[#f43f5e] mb-5">
              <AlertTriangle size={32} />
            </div>
            <h4 className="text-lg font-bold text-white">Payment Unsuccessful</h4>
            <p className="text-xs text-slate-400 max-w-xs mt-1 leading-relaxed mb-6">
              {errorMessage || "The credit authorization failed. Adjust digits or try alternative channels."}
            </p>
            <div className="flex gap-2.5 w-full max-w-xs justify-center">
              <button 
                type="button"
                id="btn-error-retry"
                onClick={() => setPaymentStatus('idle')} 
                className="flex-1 py-1 px-4 rounded-xl bg-[#f43f5e] text-white font-bold hover:brightness-110 transition-all text-xs uppercase tracking-wider cursor-pointer"
              >
                Retry
              </button>
              <button 
                type="button"
                id="btn-error-close"
                onClick={onClose} 
                className="flex-1 py-2 px-4 rounded-xl bg-[#1c1d1f] border border-slate-800 text-slate-400 hover:text-white transition-all text-xs uppercase tracking-wider cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
