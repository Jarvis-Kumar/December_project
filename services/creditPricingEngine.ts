export type CreditPackageId = 'pro' | 'creator' | 'scale';
export type PackPackageId = 'basic_pack' | 'advanced_pack' | 'premium_pack';

export interface CreditTierSpec {
  id: CreditPackageId;
  packId: PackPackageId;
  name: string;
  tierLabel: 'Pro' | 'Creator+' | 'Studio Scale';
  audienceLabel: string;
  tagline: string;
  badge: string | null;
  minCredits: number;
  maxCredits: number;
  intervalStep: number;
  basePriceUSD: number;
  usdPerCredit: number;
  inrPerCredit: number;
  basePriceINR: number;
}

export const CREDIT_TIER_SPECS: Record<CreditPackageId, CreditTierSpec> = {
  pro: {
    id: 'pro',
    packId: 'basic_pack',
    name: 'Starter 500',
    tierLabel: 'Pro',
    audienceLabel: 'For individual creators & blueprints',
    tagline: '500 to 1,000 credits · +100 step · $0.026000 / credit',
    badge: 'STARTER',
    minCredits: 500,
    maxCredits: 1000,
    intervalStep: 100,
    basePriceUSD: 13.0,
    usdPerCredit: 0.026,
    inrPerCredit: 2.450383,
    basePriceINR: Number((500 * 2.450383).toFixed(2)),
  },
  creator: {
    id: 'creator',
    packId: 'advanced_pack',
    name: 'Creator 3,000',
    tierLabel: 'Creator+',
    audienceLabel: 'For cinema reels & multi-sheet production',
    tagline: '3,000 to 6,000 credits · +500 step · $0.021667 / credit',
    badge: 'POPULAR',
    minCredits: 3000,
    maxCredits: 6000,
    intervalStep: 500,
    basePriceUSD: 65.0,
    usdPerCredit: 0.021667,
    inrPerCredit: 2.041986,
    basePriceINR: Number((3000 * 2.041986).toFixed(2)),
  },
  scale: {
    id: 'scale',
    packId: 'premium_pack',
    name: 'Studio 9,000',
    tierLabel: 'Studio Scale',
    audienceLabel: 'For high-volume studios & batch render teams',
    tagline: '9,000 to 12,000 credits · +500 step · $0.018889 / credit',
    badge: 'BEST RATE',
    minCredits: 9000,
    maxCredits: 12000,
    intervalStep: 500,
    basePriceUSD: 170.0,
    usdPerCredit: 0.018889,
    inrPerCredit: 1.780193,
    basePriceINR: Number((9000 * 1.780193).toFixed(2)),
  },
};

export interface CreditPriceQuote {
  tierId: CreditPackageId;
  credits: number;
  usdExact: number;
  usdRounded: number;
  usdFormatted: string;
  usdExactFormatted: string;
  inrExact: number;
  inrRounded: number;
  inrFormatted: string;
  usdPerCredit: number;
  inrPerCredit: number;
  deltaCreditsFromBase: number;
  deltaUsdFromBase: number;
  deltaInrFromBase: number;
}

export function clampCreditsToTier(tierId: CreditPackageId, credits: number): number {
  const spec = CREDIT_TIER_SPECS[tierId];
  if (!Number.isFinite(credits)) return spec.minCredits;
  const rounded = Math.round(credits);
  return Math.max(spec.minCredits, Math.min(spec.maxCredits, rounded));
}

export function getTierIntervalStops(tierId: CreditPackageId): number[] {
  const spec = CREDIT_TIER_SPECS[tierId];
  const stops: number[] = [];
  for (let c = spec.minCredits; c <= spec.maxCredits; c += spec.intervalStep) {
    stops.push(c);
  }
  return stops;
}

/**
 * Exact per-credit linear pricing algorithm:
 * - 500..1,000 credits: starts at $13.00, increases by exact $0.026000 (₹2.450383) per 1 credit
 * - 3,000..6,000 credits: starts at $65.00, increases by exact $0.021667 (₹2.041986) per 1 credit
 * - 9,000..12,000 credits: starts at $170.00, increases by exact $0.018889 (₹1.780193) per 1 credit
 */
export function calculateCreditPrice(tierId: CreditPackageId, requestedCredits: number): CreditPriceQuote {
  const spec = CREDIT_TIER_SPECS[tierId];
  const credits = clampCreditsToTier(tierId, requestedCredits);
  const deltaCredits = credits - spec.minCredits;

  const deltaUsd = deltaCredits * spec.usdPerCredit;
  const usdExact = Number((spec.basePriceUSD + deltaUsd).toFixed(6));
  const usdRounded = Number(usdExact.toFixed(2));

  const inrExact = Number((credits * spec.inrPerCredit).toFixed(6));
  const inrRounded = Number(inrExact.toFixed(2));
  const deltaInr = deltaCredits * spec.inrPerCredit;

  return {
    tierId,
    credits,
    usdExact,
    usdRounded,
    usdFormatted: `$${usdRounded.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    usdExactFormatted: `$${usdExact.toFixed(6)}`,
    inrExact,
    inrRounded,
    inrFormatted: `₹${inrRounded.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    usdPerCredit: spec.usdPerCredit,
    inrPerCredit: spec.inrPerCredit,
    deltaCreditsFromBase: deltaCredits,
    deltaUsdFromBase: Number(deltaUsd.toFixed(6)),
    deltaInrFromBase: Number(deltaInr.toFixed(6)),
  };
}

export function mapPackIdToTierId(packId: string): CreditPackageId {
  if (packId === 'advanced_pack' || packId === 'creator') return 'creator';
  if (packId === 'premium_pack' || packId === 'scale') return 'scale';
  return 'pro';
}

export function resolveTierByCreditsOrId(
  planOrPackId: string,
  credits?: number
): CreditPackageId {
  if (planOrPackId === 'creator' || planOrPackId === 'advanced_pack') return 'creator';
  if (planOrPackId === 'scale' || planOrPackId === 'premium_pack') return 'scale';
  if (planOrPackId === 'pro' || planOrPackId === 'basic_pack') return 'pro';
  if (typeof credits === 'number') {
    if (credits >= 9000) return 'scale';
    if (credits >= 3000) return 'creator';
  }
  return 'pro';
}
