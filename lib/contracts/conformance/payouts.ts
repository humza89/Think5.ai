import type { PayoutProvider } from "../payouts";
import { guard, expectRejects, type Violations } from "./shared";

/**
 * Verifies that a PayoutProvider correctly generates onboarding links,
 * creates transfers, and retrieves transfer statuses.
 */
export async function runPayoutProviderConformance(name: string, factory: () => PayoutProvider): Promise<Violations> {
  const violations: Violations = [];
  const provider = factory();

  await guard(async () => {
    if (!provider.name) violations.push(`${name}: provider must have a name`);

    const onboarding = await provider.createOnboardingLink({
      userId: "u-test-1",
      email: "expert@think5.ai",
      returnUrl: "https://think5.ai/return",
      refreshUrl: "https://think5.ai/refresh",
    });

    if (!onboarding.url) violations.push(`${name}: createOnboardingLink must return a url`);
    if (!onboarding.accountId) violations.push(`${name}: createOnboardingLink must return an accountId`);

    const transferRes = await provider.createTransfer({
      transferId: `tr_req_${Date.now()}`,
      amountCents: 5000,
      currency: "usd",
      destinationAccountId: onboarding.accountId,
    });

    if (!transferRes.transferId) violations.push(`${name}: createTransfer must return transferId`);
    if (!transferRes.status) violations.push(`${name}: createTransfer must return status`);

    const statusRes = await provider.getTransferStatus(transferRes.transferId);
    if (statusRes.transferId !== transferRes.transferId) {
      violations.push(`${name}: getTransferStatus returned mismatched transferId`);
    }
  }, "payout provider lifecycle", violations);

  return violations;
}
