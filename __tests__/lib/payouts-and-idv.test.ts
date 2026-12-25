import { describe, it, expect } from "vitest";
import { InMemoryIdentityVerificationProvider } from "../../lib/contracts/identity-verification";
import { runIdentityVerificationConformance } from "../../lib/contracts/conformance/identity-verification";
import { InMemoryPayoutProvider } from "../../lib/contracts/payouts";
import { runPayoutProviderConformance } from "../../lib/contracts/conformance/payouts";
import {
  calculateHourlyPayoutCents,
  calculateReferralBonusCents,
  computeReferralCapCents,
  computeFirstPayoutHoldUntil,
  canReceiveWorkTrialPayout,
} from "../../lib/payouts/settlement";

describe("Phase 4 Contracts Conformance Tests", () => {
  it("IdentityVerificationProvider conformance (InMemory)", async () => {
    const violations = await runIdentityVerificationConformance("InMemoryIdentityVerification", () => new InMemoryIdentityVerificationProvider());
    expect(violations).toEqual([]);
  });

  it("PayoutProvider conformance (InMemory)", async () => {
    const violations = await runPayoutProviderConformance("InMemoryPayout", () => new InMemoryPayoutProvider());
    expect(violations).toEqual([]);
  });
});

describe("Payout Settlement Helpers Tests", () => {
  describe("calculateHourlyPayoutCents", () => {
    it("calculates payout correctly, excluding VPN blocked and non-APPROVED entries", () => {
      const entries = [
        { activeMinutes: 120, vpnBlocked: false, status: "APPROVED" }, // 2 hrs @ $50 = $100
        { activeMinutes: 60, vpnBlocked: true, status: "APPROVED" },  // excluded (vpn)
        { activeMinutes: 60, vpnBlocked: false, status: "PENDING" }, // excluded (not approved)
        { activeMinutes: 60, vpnBlocked: false, status: "APPROVED" }, // 1 hr @ $50 = $50
      ];
      const res = calculateHourlyPayoutCents({
        entries,
        hourlyRateCents: 5000, // $50/hr
      });
      expect(res.billableMinutes).toBe(180);
      expect(res.cappedMinutes).toBe(180);
      expect(res.amountCents).toBe(15000); // 3 hours * $50 = $150
    });

    it("enforces weekly hour cap", () => {
      const entries = [
        { activeMinutes: 600, vpnBlocked: false, status: "APPROVED" }, // 10 hours
      ];
      const res = calculateHourlyPayoutCents({
        entries,
        hourlyRateCents: 6000, // $60/hr
        weeklyHourCap: 5, // 5 hours cap
      });
      expect(res.billableMinutes).toBe(600);
      expect(res.cappedMinutes).toBe(300); // capped at 5 hrs (300 mins)
      expect(res.amountCents).toBe(30000); // 5 hours * $60 = $300
    });
  });

  describe("calculateReferralBonusCents", () => {
    it("computes referral bonus correctly within earnings cap", () => {
      const bonus = calculateReferralBonusCents({
        expertEarningsCents: 100000, // $1,000 earnings
        referralPct: 0.20,          // 20% = $200
        earningsCapCents: 50000,     // $500 cap
        alreadyPaidCents: 40000,     // $400 already paid, remaining cap = $100
      });
      expect(bonus).toBe(10000); // capped at remaining $100 ($10,000 cents)
    });
  });

  describe("computeReferralCapCents", () => {
    it("computes cap for hourly contract", () => {
      const cap = computeReferralCapCents({
        contractType: "HOURLY",
        hourlyRateCents: 7500,
        capMultiplier: 4,
      });
      expect(cap).toBe(30000);
    });

    it("computes cap for deliverable contract", () => {
      const cap = computeReferralCapCents({
        contractType: "DELIVERABLE_BASED",
        deliverableRateCents: 150000,
      });
      expect(cap).toBe(150000);
    });
  });

  describe("computeFirstPayoutHoldUntil", () => {
    it("adds 7 days hold if first stripe payout", () => {
      const now = new Date("2026-01-01T00:00:00.000Z");
      const hold = computeFirstPayoutHoldUntil({ isFirstStripePayout: true, now });
      expect(hold).toBeInstanceOf(Date);
      expect(hold?.toISOString()).toBe("2026-01-08T00:00:00.000Z");
    });

    it("returns null if not first stripe payout", () => {
      const hold = computeFirstPayoutHoldUntil({ isFirstStripePayout: false });
      expect(hold).toBeNull();
    });
  });

  describe("canReceiveWorkTrialPayout", () => {
    it("allows payout if zero previous paid trials", () => {
      expect(canReceiveWorkTrialPayout(0)).toBe(true);
    });

    it("blocks payout if previous paid trials exist", () => {
      expect(canReceiveWorkTrialPayout(1)).toBe(false);
      expect(canReceiveWorkTrialPayout(2)).toBe(false);
    });
  });
});
