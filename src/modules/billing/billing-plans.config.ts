export interface PlanConfig {
  plan: 'starter' | 'growth' | 'enterprise';
  monthlyKobo: number;
  annualKobo: number;
  seatsTotal: number;
  channelsTotal: number;
}

// Prices in kobo (₦1 = 100 kobo). Annual = 10 months price (2 months free).
export const BILLING_PLANS: Record<'starter' | 'growth', PlanConfig> = {
  starter: {
    plan: 'starter',
    monthlyKobo: 25_000 * 100,
    annualKobo: 25_000 * 10 * 100,
    seatsTotal: 2,
    channelsTotal: 1,
  },
  growth: {
    plan: 'growth',
    monthlyKobo: 75_000 * 100,
    annualKobo: 75_000 * 10 * 100,
    seatsTotal: 10,
    channelsTotal: 1,
  },
};

export function getPlanAmount(
  plan: 'starter' | 'growth',
  frequency: 'monthly' | 'annual',
): number {
  const config = BILLING_PLANS[plan];
  return frequency === 'monthly' ? config.monthlyKobo : config.annualKobo;
}