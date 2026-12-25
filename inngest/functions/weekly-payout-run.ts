/**
 * Durable Job: Weekly Payout Run
 */

import { inngest } from "../client";
import { prisma } from "@/lib/prisma";
import { calculateHourlyPayoutCents, computeFirstPayoutHoldUntil } from "@/lib/payouts/settlement";
import { getPayoutProvider } from "@/lib/contracts/payouts";

/* eslint-disable @typescript-eslint/no-explicit-any */
export const weeklyPayoutRun = inngest.createFunction(
  {
    id: "weekly-payout-run",
    retries: 2,
    triggers: [{ cron: "0 20 * * 3" }],
    onFailure: async ({ error }: any) => {
      console.error(
        `[DEAD LETTER] Weekly payout run permanently failed:`,
        error?.message
      );
    },
  },
  async ({ step }: any) => {
    const batchResult = await step.run("create-payout-batch", async () => {
      const periodEnd = new Date();
      const periodStart = new Date(periodEnd.getTime() - 7 * 24 * 60 * 60 * 1000);
      const batch = await prisma.payoutBatch.create({
        data: {
          periodStart,
          periodEnd,
          status: "PROCESSING",
          totalAmountCents: 0,
        },
      });
      return batch;
    });

    const activeContracts = await step.run("load-active-contracts", async () => {
      return await prisma.contract.findMany({
        where: { status: "ACTIVE" },
        include: {
          timeEntries: { where: { status: "APPROVED" } },
          deliverables: { where: { status: "APPROVED" } },
        },
      });
    });

    let totalCents = 0;
    const provider = getPayoutProvider();

    for (const contract of activeContracts) {
      await step.run(`process-contract-${contract.id}`, async () => {
        const hourly = calculateHourlyPayoutCents({
          entries: contract.timeEntries,
          hourlyRateCents: contract.hourlyRateCents ?? 0,
          weeklyHourCap: contract.weeklyHourCap,
        });
        let contractTotalCents = hourly.amountCents;

        for (const deliverable of contract.deliverables) {
          contractTotalCents += Number(deliverable.amountCents ?? 0);
        }

        if (contractTotalCents > 0) {
          totalCents += contractTotalCents;
          const priorPaid = await prisma.payoutLedger.count({
            where: { candidateId: contract.candidateId, status: "PAID" },
          });
          const holdUntil = computeFirstPayoutHoldUntil({ isFirstStripePayout: priorPaid === 0 });
          const transferId = `tr_${batchResult.id}_${contract.id}`;

          let transferStatus: string = holdUntil ? "ON_HOLD" : "SCHEDULED";
          if (!holdUntil) {
            const transfer = await provider.createTransfer({
              transferId,
              amountCents: contractTotalCents,
              currency: (contract.currency || "USD").toLowerCase(),
              destinationAccountId: `acct_${contract.candidateId}`,
            });
            transferStatus = transfer.status;
          }

          await prisma.payoutLedger.create({
            data: {
              batchId: batchResult.id,
              candidateId: contract.candidateId,
              contractId: contract.id,
              kind: contract.contractType === "DELIVERABLE_BASED" ? "DELIVERABLE" : "HOURLY",
              amountCents: contractTotalCents,
              currency: contract.currency || "USD",
              provider: provider.name === "StripeConnectPayoutProvider" ? "stripe_connect" : provider.name === "WisePayoutProvider" ? "wise" : "in_memory",
              externalTransferId: transferId,
              holdUntil,
              status: transferStatus,
              paidAt: transferStatus === "PAID" ? new Date() : null,
            },
          });
        }
      });
    }

    await step.run("settle-pending-referral-payouts", async () => {
      const pendingReferrals = await prisma.referralPayout.findMany({
        where: { status: "PENDING" },
        include: { attribution: { include: { referralLink: true } } },
      });
      for (const refPayout of pendingReferrals) {
        totalCents += refPayout.amountCents;
        const transferId = `tr_ref_${batchResult.id}_${refPayout.id}`;
        const transfer = await provider.createTransfer({
          transferId,
          amountCents: refPayout.amountCents,
          currency: "usd",
          destinationAccountId: `acct_${refPayout.attribution.referralLink.referrerId}`,
        });
        await prisma.referralPayout.update({
          where: { id: refPayout.id },
          data: { status: transfer.status === "PAID" ? "PAID" : "SCHEDULED", paidAt: transfer.status === "PAID" ? new Date() : null },
        });
      }
    });

    await step.run("finalize-payout-batch", async () => {
      await prisma.payoutBatch.update({
        where: { id: batchResult.id },
        data: {
          status: "COMPLETED",
          totalAmountCents: totalCents,
        },
      });
    });

    return { batchId: batchResult.id, totalAmountCents: totalCents };
  }
);
