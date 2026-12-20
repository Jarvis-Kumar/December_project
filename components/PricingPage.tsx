import React, { useState } from 'react';
import { Currency, User } from '../types';
import { PayPalCheckoutModal } from './PayPalCheckoutModal';
import {
  launchRazorpayCheckout,
  loadRazorpayCheckoutScript,
  RazorpayVerifiedResult,
} from '../utils/razorpayCheckout';
import { authFetch } from '../utils/auth';
import {
  CREDIT_TIER_SPECS,
  CreditPackageId,
  calculateCreditPrice,
  clampCreditsToTier,
} from '../services/creditPricingEngine';
import {
  Building2,
  CheckCircle2,
  CreditCard,
  Mail,
  MessageSquare,
  Send,
  ShieldCheck,
  X,
  Loader2,
  ArrowRight,
} from 'lucide-react';

type PlanId = CreditPackageId | 'business';

export const currencySymbols: Record<string, string> = {
  USD: '$',
  INR: '₹',
};

const TIER_ORDER: CreditPackageId[] = ['pro', 'creator', 'scale'];

const getTierFeatures = (
  tierId: CreditPackageId | 'business',
  credits: number
): string[] => {
  const fmtCredits = new Intl.NumberFormat('en-US').format(credits);
  if (tierId === 'pro') {
    return [
      `${fmtCredits} credits included`,
      'Scales from 500 to 1,000 credits (+100 credit intervals)',
      'Multi-Page Blueprint Studio (8 credits/sheet)',
      'HD & 4K exports with watermark removal',
      '100 GB encrypted cloud storage vault',
      'Priority support & Commercial rights',
    ];
  }
  if (tierId === 'creator') {
    return [
      `${fmtCredits} credits included`,
      'Scales from 3,000 to 6,000 credits (+500 credit intervals)',
      'Full Cinema & Corporate Movie Studio access',
      'Batch Multi-Page Blueprint & CAD pipelines',
      '500 GB encrypted cloud storage vault',
      'Up to 15 team seats & shared project libraries',
    ];
  }
  if (tierId === 'scale') {
    return [
      `${fmtCredits} credits included`,
      'Scales from 9,000 to 12,000 credits (+500 credit intervals)',
      'Priority Cinema & 4K batch render queues',
      'Unlimited multi-page blueprint studio runs',
      '2 TB encrypted cloud storage vault',
      'Dedicated multi-seat studio collaboration',
    ];
  }
  return [
    'Custom credit pool tailored to your business workload',
    'Pricing negotiated directly based on your purpose',
    'High-volume Multi-Page Blueprint & CAD pipelines',
    'Unlimited seats, shared libraries & version control',
    'Custom Cinema Studio & API render SLAs',
    'Direct invoicing, NDA & dedicated support via algoeditofficial@gmail.com',
  ];
};

const CreditTierCard: React.FC<{
  tierId: CreditPackageId;
  credits: number;
  isSelected: boolean;
  isPayingNow: boolean;
  onSelect: () => void;
  onChangeCredits: (credits: number) => void;
  onPayNow: () => void;
  onCheckout: () => void;
}> = ({
  tierId,
  credits,
  isSelected,
  isPayingNow,
  onSelect,
  onChangeCredits,
  onPayNow,
  onCheckout,
}) => {
  const spec = CREDIT_TIER_SPECS[tierId];
  const quote = calculateCreditPrice(tierId, credits);
  const features = getTierFeatures(tierId, quote.credits);

  const primaryPriceDisplay = quote.usdRounded.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const formattedCredits = new Intl.NumberFormat('en-US').format(quote.credits);

  return (
    <div
      onClick={onSelect}
      className={`flex flex-col justify-between h-full p-5 sm:p-6 rounded-2xl border transition-all duration-200 relative cursor-pointer ${
        isSelected
          ? 'border-[#8DB8CC]/70 bg-[#10161B] shadow-[0_18px_48px_rgba(0,0,0,0.6)]'
          : 'border-zinc-800/80 bg-[#161617]/90 hover:border-zinc-700/80 hover:bg-[#1a1a1b]/95'
      }`}
    >
      <div className="space-y-4">
        {/* Card Header */}
        <div className="flex justify-between items-start gap-2">
          <div>
            <h3 className="text-lg font-bold text-white tracking-tight">{spec.name}</h3>
            <p className="text-[11px] text-zinc-400 mt-0.5">{spec.audienceLabel}</p>
          </div>
          {spec.badge && (
            <span
              className={`px-2 py-0.5 rounded text-[9px] font-mono font-bold tracking-wider uppercase border shrink-0 ${
                isSelected
                  ? 'bg-white/10 text-[#E8F0F4] border-white/20'
                  : 'bg-zinc-800 text-zinc-400 border-zinc-700'
              }`}
            >
              {spec.badge}
            </span>
          )}
        </div>

        {/* Price Summary */}
        <div>
          <div className="flex items-baseline gap-1 h-12 tabular-nums">
            <span className="text-lg font-bold text-zinc-400 align-top relative -top-2.5">
              $
            </span>
            <span className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight font-mono">
              {primaryPriceDisplay}
            </span>
          </div>
          <p className="text-[11px] font-mono font-semibold text-[#8DB8CC] tabular-nums">
            {quote.inrFormatted} INR · Razorpay Checkout
          </p>
        </div>

        {/* Purchase Actions */}
        <div className="space-y-2">
          <button
            type="button"
            disabled={isPayingNow}
            onClick={(e) => {
              e.stopPropagation();
              onPayNow();
            }}
            className={`w-full py-3 px-4 rounded-xl text-xs font-bold tracking-tight text-center transition-all duration-150 cursor-pointer flex items-center justify-center gap-2 tabular-nums disabled:opacity-60 ${
              isSelected
                ? 'bg-gradient-to-r from-[#3395ff] via-[#4ea5ff] to-[#67b5ff] hover:brightness-105 text-white shadow-lg shadow-[#3395ff]/25'
                : 'bg-[#3395ff] hover:bg-[#2284ee] text-white'
            }`}
          >
            {isPayingNow ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                <span>Opening Razorpay...</span>
              </>
            ) : (
              <>
                <CreditCard size={14} />
                <span>Pay Now · {quote.inrFormatted} INR</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onCheckout();
            }}
            className="w-full py-2 px-3 rounded-xl text-[11px] font-semibold tracking-tight text-center transition-all duration-150 cursor-pointer bg-white/5 hover:bg-white/10 text-zinc-300 border border-white/10"
          >
            Checkout Options ({formattedCredits} credits)
          </button>
        </div>

        {/* Slider Line with Circle Only */}
        <div className="py-2" onClick={(e) => e.stopPropagation()}>
          <input
            type="range"
            min={spec.minCredits}
            max={spec.maxCredits}
            step={spec.intervalStep}
            value={quote.credits}
            onChange={(e) => {
              onSelect();
              onChangeCredits(Number(e.target.value));
            }}
            aria-label={`${spec.name} credits slider`}
            className="w-full h-1 bg-zinc-700 rounded-full appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[#8DB8CC] [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:shadow-md [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-[#8DB8CC] [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white"
          />
        </div>

        {/* Features */}
        <div className="border-t border-zinc-800/80 pt-3.5">
          <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-2.5">
            Included in {spec.name}:
          </p>
          <ul className="space-y-2">
            {features.map((feature, idx) => (
              <li key={idx} className="flex items-start text-xs text-zinc-300 leading-normal">
                <CheckCircle2 size={13} className="flex-shrink-0 mr-2 mt-0.5 text-[#8DB8CC]" />
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="pt-3.5 border-t border-zinc-800/50 mt-4">
        <span className="text-[10px] text-zinc-500 font-mono block tabular-nums">
          {spec.minCredits.toLocaleString()}–{spec.maxCredits.toLocaleString()} credits · Instant allocation
        </span>
      </div>
    </div>
  );
};

const PricingPage: React.FC<{
  onPurchase: (tokens: number, tier?: string, stayOnPage?: boolean) => void;
  currency: Currency;
  setCurrency: (currency: Currency) => void;
  user: User | null;
  requireSignIn: () => boolean;
}> = ({ onPurchase, user }) => {
  const [selectedPlan, setSelectedPlan] = useState<PlanId>('creator');
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [payingTierId, setPayingTierId] = useState<CreditPackageId | null>(null);
  const [razorpayError, setRazorpayError] = useState<string | null>(null);
  const [razorpayConfirmation, setRazorpayConfirmation] = useState<RazorpayVerifiedResult | null>(null);

  const [tierCredits, setTierCredits] = useState<Record<CreditPackageId, number>>({
    pro: 500,
    creator: 3000,
    scale: 9000,
  });

  React.useEffect(() => {
    loadRazorpayCheckoutScript().catch(() => {
      // Errors surfaced when Pay Now is clicked
    });
  }, []);

  const [isDealModalOpen, setIsDealModalOpen] = useState(false);
  const [dealForm, setDealForm] = useState({
    contactName: user?.name || '',
    companyName: '',
    email: user?.email || '',
    purpose: 'Multi-Page Blueprint & CAD Automation',
    teamSize: '10 - 50 seats',
    estimatedMonthlyVolume: '500+ blueprint pages / multi-scene films',
    budgetOrDealNotes: '',
  });
  const [isSubmittingDeal, setIsSubmittingDeal] = useState(false);
  const [dealError, setDealError] = useState<string | null>(null);
  const [dealReceipt, setDealReceipt] = useState<{ id: string; message: string } | null>(null);

  const activeTierId: CreditPackageId =
    selectedPlan === 'creator'
      ? 'creator'
      : selectedPlan === 'scale'
        ? 'scale'
        : 'pro';

  const activeCheckoutQuote = calculateCreditPrice(activeTierId, tierCredits[activeTierId]);

  const handleOpenTierCheckout = (tierId: CreditPackageId) => {
    setSelectedPlan(tierId);
    setRazorpayError(null);
    setIsCheckoutOpen(true);
  };

  const handleDirectRazorpayPayNow = async (tierId: CreditPackageId) => {
    setSelectedPlan(tierId);
    setPayingTierId(tierId);
    setRazorpayError(null);
    try {
      const spec = CREDIT_TIER_SPECS[tierId];
      const quote = calculateCreditPrice(tierId, tierCredits[tierId]);
      const result = await launchRazorpayCheckout({
        userId: user?.uid || 'guest',
        userName: user?.name || 'Algoedit Member',
        userEmail: user?.email || '',
        itemId: tierId,
        itemType: 'subscription',
        credits: quote.credits,
        description: `${spec.name} (${quote.credits.toLocaleString()} Credits)`,
      });

      if ('dismissed' in result && result.dismissed) {
        return;
      }

      const verified = result as RazorpayVerifiedResult;
      setRazorpayConfirmation(verified);
      onPurchase(verified.creditsAdded || quote.credits, verified.tierLabel || spec.tierLabel, true);
    } catch (err: any) {
      setRazorpayError(err?.message || 'Unable to launch Razorpay Checkout.');
    } finally {
      setPayingTierId(null);
    }
  };

  const handleOpenBusinessContact = () => {
    setSelectedPlan('business');
    setDealReceipt(null);
    setDealError(null);
    setDealForm((prev) => ({
      ...prev,
      contactName: prev.contactName || user?.name || '',
      email: prev.email || user?.email || '',
    }));
    setIsDealModalOpen(true);
  };

  const handleSubmitDeal = async (e: React.FormEvent) => {
    e.preventDefault();
    setDealError(null);
    if (!dealForm.contactName.trim() || !dealForm.email.trim() || !dealForm.purpose.trim()) {
      setDealError('Please fill in your name, contact email, and business purpose.');
      return;
    }
    setIsSubmittingDeal(true);
    try {
      const resp = await authFetch('/api/enterprise/inquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...dealForm,
          userId: user?.uid,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.success) {
        throw new Error(data.error || 'Could not submit inquiry.');
      }
      setDealReceipt({
        id: data.inquiry?.id || `ENT-${Date.now()}`,
        message: data.message || 'Your business deal request has been logged for algoeditofficial@gmail.com.',
      });
    } catch (err: any) {
      setDealError(
        err?.message || 'Submission failed. You can also email algoeditofficial@gmail.com directly.'
      );
    } finally {
      setIsSubmittingDeal(false);
    }
  };

  const businessFeatures = getTierFeatures('business', 0);

  return (
    <div className="py-12 sm:py-16 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="max-w-screen-xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col items-center justify-center text-center">
          <p className="text-xs font-mono font-bold text-[#AFC3CF] tracking-widest uppercase mb-3">
            STUDIO CREDIT PACKAGES
          </p>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight mb-4">
            Purchase Studio Credits
          </h1>
          <p className="text-sm text-zinc-400 max-w-3xl leading-relaxed">
            Choose from Starter (500–1,000 credits), Creator (3,000–6,000 credits), or Studio (9,000–12,000 credits).
            For business entities, email{' '}
            <a
              href="mailto:algoeditofficial@gmail.com"
              className="text-[#F2D191] hover:underline font-mono"
            >
              algoeditofficial@gmail.com
            </a>
            .
          </p>
        </div>

        {/* Status Bar */}
        <div className="flex flex-col sm:flex-row justify-between items-center gap-3 text-xs font-mono text-zinc-400">
          <div className="flex items-center gap-2 bg-white/[0.02] border border-white/10 py-2 px-4 rounded-xl w-full sm:w-auto">
            <ShieldCheck size={14} className="text-[#8DB8CC]" />
            <span>Instant proportional credit settlement</span>
          </div>
          <a
            href="mailto:algoeditofficial@gmail.com?subject=Contact%20AlgoEdit%20for%20Business%20Entities"
            className="flex items-center gap-2 bg-[#E5B869]/10 border border-[#E5B869]/30 py-2 px-4 rounded-xl text-[#F2D191] hover:bg-[#E5B869]/15 transition-colors w-full sm:w-auto justify-center"
          >
            <Mail size={14} />
            <span>algoeditofficial@gmail.com</span>
          </a>
        </div>

        {razorpayConfirmation && (
          <div className="p-4 sm:p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
                <CheckCircle2 size={18} />
                <span>Payment Confirmed · Algoedit</span>
              </div>
              <p className="text-xs text-emerald-200">{razorpayConfirmation.message}</p>
              <div className="flex flex-wrap gap-x-5 gap-y-1 text-[11px] font-mono text-zinc-300 pt-1">
                <span>Amount Paid: <strong className="text-white">₹{razorpayConfirmation.amountINR.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} INR</strong></span>
                <span>Payment ID: <strong className="text-white">{razorpayConfirmation.paymentId}</strong></span>
                <span>Order ID: <strong className="text-zinc-200">{razorpayConfirmation.orderId}</strong></span>
                <span>Credits Added: <strong className="text-emerald-400">{razorpayConfirmation.creditsAdded.toLocaleString()}</strong></span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setRazorpayConfirmation(null)}
              className="self-start sm:self-center p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white cursor-pointer"
              aria-label="Dismiss confirmation"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {razorpayError && (
          <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-between gap-3">
            <span>{razorpayError}</span>
            <button
              type="button"
              onClick={() => setRazorpayError(null)}
              className="text-rose-200 hover:text-white cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* 4-Column Packages + Business Entities Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
          {TIER_ORDER.map((tierId) => {
            const isCardSelected = selectedPlan === tierId;
            return (
              <CreditTierCard
                key={tierId}
                tierId={tierId}
                credits={tierCredits[tierId]}
                isSelected={isCardSelected}
                isPayingNow={payingTierId === tierId}
                onSelect={() => setSelectedPlan(tierId)}
                onChangeCredits={(val) =>
                  setTierCredits((prev) => ({
                    ...prev,
                    [tierId]: clampCreditsToTier(tierId, val),
                  }))
                }
                onPayNow={() => handleDirectRazorpayPayNow(tierId)}
                onCheckout={() => handleOpenTierCheckout(tierId)}
              />
            );
          })}

          {/* Card 4: Business Entities */}
          <div
            onClick={() => setSelectedPlan('business')}
            className={`flex flex-col justify-between h-full p-5 sm:p-6 rounded-2xl border transition-all duration-200 relative cursor-pointer ${
              selectedPlan === 'business'
                ? 'border-[#E5B869]/65 bg-[#12100C] shadow-[0_18px_48px_rgba(0,0,0,0.65)]'
                : 'border-[#E5B869]/30 bg-[#111216] hover:border-[#E5B869]/55'
            }`}
          >
            <div className="space-y-4">
              <div className="flex justify-between items-start gap-2">
                <div>
                  <h3 className="text-lg font-bold text-white tracking-tight">Business Entities</h3>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    For organizations, agencies & studios
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded text-[9px] font-mono font-bold tracking-wider uppercase border bg-[#E5B869]/15 text-[#F2D191] border-[#E5B869]/35 shrink-0">
                  CUSTOM DEAL
                </span>
              </div>

              <div>
                <div className="h-12 flex flex-col justify-center">
                  <div className="text-3xl font-extrabold text-[#F2D191] tracking-tight leading-none">
                    Custom Deal
                  </div>
                </div>
                <div className="text-[11px] font-mono text-zinc-400 mt-1">
                  Tailored pricing based on business purpose
                </div>

                <div className="mt-2 flex items-center gap-1.5 text-[11px] font-mono text-zinc-300">
                  <Mail size={12} className="text-[#E5B869] shrink-0" />
                  <a
                    href="mailto:algoeditofficial@gmail.com?subject=Contact%20AlgoEdit%20for%20Business%20Entities"
                    onClick={(e) => e.stopPropagation()}
                    className="hover:text-[#F2D191] break-all"
                  >
                    algoeditofficial@gmail.com
                  </a>
                </div>
              </div>

              <div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleOpenBusinessContact();
                  }}
                  className="w-full py-3 px-4 rounded-xl text-xs font-bold tracking-tight text-center transition-all duration-150 cursor-pointer flex items-center justify-center gap-2 bg-gradient-to-r from-[#E5B869] via-[#F2D191] to-[#D4A24E] hover:brightness-105 text-[#050709]"
                >
                  <MessageSquare size={14} />
                  <span>Contact AlgoEdit for Business Entities</span>
                </button>
              </div>

              <div className="p-3.5 rounded-xl bg-[#0B0C10] border border-[#E5B869]/20 space-y-1.5 text-left">
                <div className="text-[11px] font-semibold text-[#F2D191] flex items-center gap-1.5">
                  <Building2 size={13} />
                  <span>Deal Negotiated Per Purpose</span>
                </div>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  Share your blueprint, cinema production, or API volume and seat count to structure a dedicated agreement.
                </p>
              </div>

              <div className="border-t border-zinc-800/80 pt-3.5">
                <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-2.5">
                  Business Entity Benefits:
                </p>
                <ul className="space-y-2">
                  {businessFeatures.map((feature, idx) => (
                    <li key={idx} className="flex items-start text-xs text-zinc-300 leading-normal">
                      <CheckCircle2 size={13} className="flex-shrink-0 mr-2 mt-0.5 text-[#E5B869]" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-3.5 border-t border-zinc-800/50 mt-4">
              <a
                href="mailto:algoeditofficial@gmail.com?subject=Contact%20AlgoEdit%20for%20Business%20Entities"
                onClick={(e) => e.stopPropagation()}
                className="text-[10px] text-zinc-400 hover:text-[#F2D191] font-mono block"
              >
                Direct mail: algoeditofficial@gmail.com
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Checkout Modal */}
      {isCheckoutOpen && selectedPlan !== 'business' && (
        <PayPalCheckoutModal
          isOpen={isCheckoutOpen}
          onClose={() => setIsCheckoutOpen(false)}
          userId={user?.uid || ''}
          email={user?.email || ''}
          itemType="subscription"
          itemId={activeTierId}
          currency="INR"
          price={activeCheckoutQuote.usdRounded}
          tokens={activeCheckoutQuote.credits}
          billingPeriod="monthly"
          onSuccess={(tokensAdded, newTier, receipt) => {
            if (receipt) {
              setRazorpayConfirmation(receipt);
            }
            onPurchase(tokensAdded, newTier, true);
          }}
        />
      )}

      {/* Business Entities Contact Modal */}
      {isDealModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setIsDealModalOpen(false)}
        >
          <div
            className="w-full max-w-xl rounded-2xl bg-[#0D1017] border border-[#E5B869]/35 p-6 sm:p-8 shadow-2xl space-y-5 text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-widest text-[#E5B869] font-bold block">
                  AlgoEdit Business Entities Desk
                </span>
                <h2 className="text-2xl font-extrabold text-white tracking-tight mt-1">
                  Contact AlgoEdit for Business Entities
                </h2>
                <p className="text-xs text-zinc-400 mt-1">
                  Custom credit allocations & enterprise agreements tailored to your purpose. Direct email:{' '}
                  <a
                    href="mailto:algoeditofficial@gmail.com"
                    className="text-[#F2D191] font-mono hover:underline"
                  >
                    algoeditofficial@gmail.com
                  </a>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsDealModalOpen(false)}
                className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {dealReceipt ? (
              <div className="p-5 rounded-xl bg-emerald-950/30 border border-emerald-500/30 space-y-3">
                <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
                  <CheckCircle2 size={18} />
                  <span>Business Entity Request Logged</span>
                </div>
                <p className="text-xs text-zinc-300 leading-relaxed">{dealReceipt.message}</p>
                <div className="text-[11px] font-mono text-zinc-400">
                  Reference ID: <strong className="text-white">{dealReceipt.id}</strong>
                </div>
                <div className="pt-2 flex flex-wrap gap-3">
                  <a
                    href={`mailto:algoeditofficial@gmail.com?subject=${encodeURIComponent(
                      `Business Entity Deal (${dealReceipt.id}) - ${dealForm.companyName || dealForm.contactName}`
                    )}&body=${encodeURIComponent(
                      `Purpose: ${dealForm.purpose}\nTeam Size: ${dealForm.teamSize}\nEstimated Volume: ${dealForm.estimatedMonthlyVolume}\nNotes: ${dealForm.budgetOrDealNotes}`
                    )}`}
                    className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-white inline-flex items-center gap-2"
                  >
                    <Mail size={14} />
                    <span>Email algoeditofficial@gmail.com</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setIsDealModalOpen(false)}
                    className="px-4 py-2 rounded-lg bg-[#E5B869] text-[#050709] text-xs font-bold cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitDeal} className="space-y-4">
                {dealError && (
                  <div className="p-3 rounded-lg bg-red-950/40 border border-red-500/30 text-xs text-red-300">
                    {dealError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="text-[11px] font-semibold text-zinc-300 block mb-1">
                      Your Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={dealForm.contactName}
                      onChange={(e) => setDealForm((f) => ({ ...f, contactName: e.target.value }))}
                      placeholder="Alex Mercer"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-[#E5B869]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-zinc-300 block mb-1">
                      Business / Entity Name
                    </label>
                    <input
                      type="text"
                      value={dealForm.companyName}
                      onChange={(e) => setDealForm((f) => ({ ...f, companyName: e.target.value }))}
                      placeholder="Apex Architecture Group"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-[#E5B869]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="text-[11px] font-semibold text-zinc-300 block mb-1">
                      Work Email *
                    </label>
                    <input
                      type="email"
                      required
                      value={dealForm.email}
                      onChange={(e) => setDealForm((f) => ({ ...f, email: e.target.value }))}
                      placeholder="alex@company.com"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-[#E5B869]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-zinc-300 block mb-1">
                      Primary Purpose *
                    </label>
                    <select
                      value={dealForm.purpose}
                      onChange={(e) => setDealForm((f) => ({ ...f, purpose: e.target.value }))}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-[#E5B869]"
                    >
                      <option>Multi-Page Blueprint & CAD Automation</option>
                      <option>Corporate Film & Cinema Movie Studio</option>
                      <option>Agency High-Volume Image & Video Suite</option>
                      <option>Custom API & Dedicated Storage Node</option>
                      <option>Full Organization All-Access Deal</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="text-[11px] font-semibold text-zinc-300 block mb-1">
                      Team Seats
                    </label>
                    <input
                      type="text"
                      value={dealForm.teamSize}
                      onChange={(e) => setDealForm((f) => ({ ...f, teamSize: e.target.value }))}
                      placeholder="e.g. 25 engineers & designers"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-[#E5B869]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-zinc-300 block mb-1">
                      Expected Monthly Volume
                    </label>
                    <input
                      type="text"
                      value={dealForm.estimatedMonthlyVolume}
                      onChange={(e) =>
                        setDealForm((f) => ({ ...f, estimatedMonthlyVolume: e.target.value }))
                      }
                      placeholder="e.g. 12,000+ credits / month"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-[#E5B869]"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-zinc-300 block mb-1">
                    Project Scope & Proposed Deal Terms
                  </label>
                  <textarea
                    rows={3}
                    value={dealForm.budgetOrDealNotes}
                    onChange={(e) =>
                      setDealForm((f) => ({ ...f, budgetOrDealNotes: e.target.value }))
                    }
                    placeholder="Describe your workflow requirements, timeline, or target deal structure..."
                    className="w-full px-3.5 py-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-[#E5B869]"
                  />
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-zinc-800">
                  <a
                    href="mailto:algoeditofficial@gmail.com?subject=Contact%20AlgoEdit%20for%20Business%20Entities"
                    className="text-xs font-mono text-zinc-300 hover:text-[#F2D191] inline-flex items-center gap-1.5"
                  >
                    <Mail size={13} />
                    <span>Email algoeditofficial@gmail.com</span>
                  </a>
                  <button
                    type="submit"
                    disabled={isSubmittingDeal}
                    className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#E5B869] via-[#F2D191] to-[#D4A24E] text-[#050709] text-xs font-black uppercase tracking-wider inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {isSubmittingDeal ? (
                      <>
                        <Loader2 size={14} className="animate-spin" />
                        <span>Sending...</span>
                      </>
                    ) : (
                      <>
                        <Send size={14} />
                        <span>Send Business Inquiry</span>
                        <ArrowRight size={14} />
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default PricingPage;