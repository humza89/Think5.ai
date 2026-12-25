export interface HourlyEntry {
  activeMinutes: number;
  vpnBlocked: boolean;
  status: string;
}

export function calculateHourlyPayoutCents(params: {
  entries: Array<HourlyEntry>;
  hourlyRateCents: number;
  weeklyHourCap?: number | null;
}): { billableMinutes: number; cappedMinutes: number; amountCents: number } {
  const { entries, hourlyRateCents, weeklyHourCap } = params;

  // 1. Filter out non-APPROVED and vpnBlocked entries
  let billableMinutes = 0;
  for (const entry of entries) {
    if (entry.status === "APPROVED" && !entry.vpnBlocked) {
      billableMinutes += Math.max(0, entry.activeMinutes);
    }
  }

  // 2. Enforce weeklyHourCap in minutes if specified
  const capMinutes = weeklyHourCap != null && weeklyHourCap > 0 ? weeklyHourCap * 60 : null;
  const cappedMinutes = capMinutes != null ? Math.min(billableMinutes, capMinutes) : billableMinutes;

  // 3. Compute amount in cents (hourlyRateCents per hour = hourlyRateCents / 60 per minute)
  const amountCents = Math.round((cappedMinutes / 60) * hourlyRateCents);

  return {
    billableMinutes,
    cappedMinutes,
    amountCents,
  };
}

export function calculateReferralBonusCents(params: {
  expertEarningsCents: number;
  referralPct?: number;
  earningsCapCents: number;
  alreadyPaidCents: number;
}): number {
  const { expertEarningsCents, referralPct = 0.20, earningsCapCents, alreadyPaidCents } = params;
  const rawBonus = Math.round(expertEarningsCents * referralPct);
  const remainingCap = Math.max(0, earningsCapCents - alreadyPaidCents);
  return Math.min(rawBonus, remainingCap);
}

export function computeReferralCapCents(params: {
  contractType: "HOURLY" | "DELIVERABLE_BASED";
  hourlyRateCents?: number | null;
  deliverableRateCents?: number | null;
  capMultiplier?: number;
}): number {
  const { contractType, hourlyRateCents, deliverableRateCents, capMultiplier = 4 } = params;
  if (contractType === "HOURLY") {
    const rate = hourlyRateCents ?? 0;
    // Assuming hourly cap multiplier applies to hourly rate (e.g., 4 hours equivalent or multiplier of rate)
    return Math.round(rate * capMultiplier);
  } else {
    return deliverableRateCents ?? 0;
  }
}

export function computeFirstPayoutHoldUntil(params: {
  isFirstStripePayout: boolean;
  now?: Date;
}): Date | null {
  const { isFirstStripePayout, now = new Date() } = params;
  if (!isFirstStripePayout) return null;
  const holdUntil = new Date(now.getTime());
  holdUntil.setUTCDate(holdUntil.getUTCDate() + 7);
  return holdUntil;
}

export function canReceiveWorkTrialPayout(existingPaidTrialsCount: number): boolean {
  return existingPaidTrialsCount === 0;
}
