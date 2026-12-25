/**
 * Instant Offer Engine
 */

import { prisma } from "@/lib/prisma";

export function evaluateInstantOfferEligibility(params: {
  compositeScore: number;
  threshold?: number | null;
  allRequiredStepsCompleted: boolean;
  hasIntegrityBlock: boolean;
}): { eligible: boolean; reason: string } {
  const { compositeScore, threshold, allRequiredStepsCompleted, hasIntegrityBlock } = params;

  if (hasIntegrityBlock) {
    return { eligible: false, reason: "Integrity block active" };
  }

  if (!allRequiredStepsCompleted) {
    return { eligible: false, reason: "Required steps not completed" };
  }

  const effectiveThreshold = threshold ?? 85;
  if (compositeScore < effectiveThreshold) {
    return {
      eligible: false,
      reason: `Composite score ${compositeScore} is below threshold ${effectiveThreshold}`,
    };
  }

  return { eligible: true, reason: "Eligible for instant offer" };
}

export async function issueInstantOfferIfEligible(
  candidateId: string,
  jobId: string
) {
  const job = await prisma.job.findUnique({
    where: { id: jobId },
  });

  if (!job) {
    throw new Error(`Job ${jobId} not found`);
  }

  const interview = await prisma.interview.findFirst({
    where: { candidateId, jobId },
    orderBy: { createdAt: "desc" },
  });

  const compositeScore = interview?.overallScore ?? 0;

  const candidateJob = await prisma.candidateJob.findUnique({
    where: {
      candidateId_jobId: {
        candidateId,
        jobId,
      },
    },
  });

  const allRequiredStepsCompleted = candidateJob ? candidateJob.status !== "APPLIED" : true;
  const hasIntegrityBlock = candidateJob ? candidateJob.integrityFlag === true : false;

  const evaluation = evaluateInstantOfferEligibility({
    compositeScore,
    threshold: job.instantOfferThreshold,
    allRequiredStepsCompleted,
    hasIntegrityBlock,
  });

  if (!evaluation.eligible) {
    return { issued: false, reason: evaluation.reason };
  }

  const existingOffer = await prisma.offer.findFirst({
    where: { candidateId, jobId },
  });

  if (existingOffer) {
    return { issued: false, reason: "Offer already exists" };
  }

  const offer = await prisma.offer.create({
    data: {
      candidateId,
      jobId,
      isInstantOffer: true,
      status: "PENDING",
      salary: job.salaryMin ?? 0,
      equity: 0,
      bonus: 0,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });

  return { issued: true, offerId: offer.id };
}
