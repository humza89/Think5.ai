/**
 * QA Engine for Data Projects & Gold Set Evaluation
 */

import { prisma } from "@/lib/prisma";

export function scoreGoldSetSubmission(
  expected: Record<string, unknown>,
  actual: Record<string, unknown>
): number {
  const keys = Object.keys(expected);
  if (keys.length === 0) return 1.0;

  let matches = 0;
  for (const key of keys) {
    if (JSON.stringify(expected[key]) === JSON.stringify(actual[key])) {
      matches++;
    }
  }
  return Number((matches / keys.length).toFixed(4));
}

export function computeInterRaterAgreement(scores: number[]): number {
  if (scores.length <= 1) return 1.0;

  const mean = scores.reduce((sum, val) => sum + val, 0) / scores.length;
  const variance =
    scores.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) /
    scores.length;
  const stddev = Math.sqrt(variance);

  const agreement = 1 - stddev / 50;
  return Number(Math.max(0, Math.min(1, agreement)).toFixed(4));
}

export function formatBatchAsJsonl(
  items: Array<{
    id: string;
    externalRef: string | null;
    promptPayload: unknown;
    submissions: Array<{
      responsePayload: unknown;
      rubricScores: unknown;
      rationale: string | null;
      goldMatchScore: number | null;
    }>;
  }>
): string {
  return items
    .map((item) => JSON.stringify(item))
    .join("\n");
}

export async function assembleExpertPoolForProject(
  projectId: string,
  limit = 50
) {
  const project = await prisma.dataProject.findUnique({
    where: { id: projectId },
  });

  if (!project) {
    throw new Error(`DataProject ${projectId} not found`);
  }

  const candidates = await prisma.candidate.findMany({
    where: {
      OR: [
        {
          ariaOverallScore: {
            gte: project.minAriaScore ?? 0,
          },
        },
        ...(project.requiredCredentialKey
          ? [
              {
                credentials: {
                  some: {
                    credentialKey: project.requiredCredentialKey,
                  },
                },
              },
            ]
          : []),
      ],
    },
    take: limit,
  });

  return candidates;
}
