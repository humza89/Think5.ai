/**
 * Durable Job: Instant Offer Evaluation
 */

import { inngest } from "../client";
import { issueInstantOfferIfEligible } from "@/lib/instant-offer";

/* eslint-disable @typescript-eslint/no-explicit-any */
export const instantOfferEvaluate = inngest.createFunction(
  {
    id: "instant-offer-evaluate",
    retries: 2,
    triggers: [{ event: "vetting/completed" }],
    onFailure: async ({ error }: any) => {
      console.error(
        `[DEAD LETTER] Instant offer evaluation permanently failed:`,
        error?.message
      );
    },
  },
  async ({ event, step }: any) => {
    const { candidateId, jobId } = event.data;

    const result = await step.run("evaluate-and-issue-offer", async () => {
      return await issueInstantOfferIfEligible(candidateId, jobId);
    });

    return result;
  }
);
