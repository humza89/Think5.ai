import { prisma } from "@/lib/prisma";

export interface UpsertCredentialInput {
  candidateId: string;
  credentialKey: string;
  sourceType: "INTERVIEW" | "ASSESSMENT" | "WORK_TRIAL";
  interviewId?: string;
  assessmentAttemptId?: string;
  score: number;
  passingScore?: number;
  retakeCount?: number;
  expiresInDays?: number;
  metadata?: Record<string, unknown>;
}

export async function upsertCandidateCredential(input: UpsertCredentialInput) {
  const now = new Date();
  const expiresAt = input.expiresInDays
    ? new Date(now.getTime() + input.expiresInDays * 24 * 60 * 60 * 1000)
    : null;

  const passingScore = input.passingScore ?? 70;
  const passed = input.score >= passingScore;

  return prisma.candidateCredential.upsert({
    where: {
      candidateId_credentialKey: {
        candidateId: input.candidateId,
        credentialKey: input.credentialKey,
      },
    },
    create: {
      candidateId: input.candidateId,
      credentialKey: input.credentialKey,
      sourceType: input.sourceType,
      interviewId: input.interviewId,
      assessmentAttemptId: input.assessmentAttemptId,
      score: input.score,
      passingScore,
      passed,
      retakeCount: input.retakeCount ?? 0,
      expiresAt,
      metadata: input.metadata ? (input.metadata as object) : undefined,
    },
    update: {
      sourceType: input.sourceType,
      interviewId: input.interviewId,
      assessmentAttemptId: input.assessmentAttemptId,
      score: input.score,
      passingScore,
      passed,
      retakeCount: input.retakeCount ?? 0,
      expiresAt,
      metadata: input.metadata ? (input.metadata as object) : undefined,
      updatedAt: now,
    },
  });
}

export interface StepItem {
  id: string;
  stepOrder: number;
  stepType: string;
  title: string;
  required: boolean;
  isCore: boolean;
  credentialKey: string | null;
}

export interface CredentialItem {
  id: string;
  credentialKey: string;
  passed: boolean;
  expiresAt: Date | null;
  score: number;
}

export interface CompletionItem {
  jobStepId: string;
  status: string;
  reusedFromCredentialId: string | null;
}

export function computeStepPrequalification(
  steps: StepItem[],
  credentials: CredentialItem[],
  existingCompletions: CompletionItem[],
  now: Date = new Date()
) {
  const credentialMap = new Map<string, CredentialItem>();
  for (const cred of credentials) {
    // Check passing and not expired
    if (cred.passed && (!cred.expiresAt || new Date(cred.expiresAt) > now)) {
      const existing = credentialMap.get(cred.credentialKey);
      if (!existing || cred.score > existing.score) {
        credentialMap.set(cred.credentialKey, cred);
      }
    }
  }

  const completedStepIds = new Set(
    existingCompletions
      .filter((c) => c.status === "COMPLETED" || c.status === "REUSED")
      .map((c) => c.jobStepId)
  );

  let completedSteps = 0;
  let reusedSteps = 0;

  const evaluatedSteps = steps.map((step) => {
    let status = "PENDING";
    let reusedFromCredentialId: string | null = null;

    if (completedStepIds.has(step.id)) {
      status = "COMPLETED";
      const existingComp = existingCompletions.find((c) => c.jobStepId === step.id);
      if (existingComp?.reusedFromCredentialId) {
        reusedFromCredentialId = existingComp.reusedFromCredentialId;
        reusedSteps++;
      }
      completedSteps++;
    } else if (step.credentialKey && credentialMap.has(step.credentialKey)) {
      const cred = credentialMap.get(step.credentialKey)!;
      status = "REUSED";
      reusedFromCredentialId = cred.id;
      reusedSteps++;
      completedSteps++;
    }

    return {
      ...step,
      status,
      reusedFromCredentialId,
    };
  });

  const remainingSteps = steps.length - completedSteps;

  return {
    totalSteps: steps.length,
    completedSteps,
    reusedSteps,
    remainingSteps,
    steps: evaluatedSteps,
  };
}

export async function checkJobStepPrequalification(candidateId: string, jobId: string) {
  const [steps, credentials, existingCompletions] = await Promise.all([
    prisma.jobStep.findMany({
      where: { jobId },
      orderBy: { stepOrder: "asc" },
    }),
    prisma.candidateCredential.findMany({
      where: { candidateId },
    }),
    prisma.candidateStepCompletion.findMany({
      where: {
        candidateId,
        jobStep: { jobId },
      },
    }),
  ]);

  const result = computeStepPrequalification(steps, credentials, existingCompletions);

  // Persist newly auto-satisfied steps
  for (const step of result.steps) {
    if (step.status === "REUSED" && step.reusedFromCredentialId) {
      const alreadyCompleted = existingCompletions.find(
        (c: { jobStepId: string; status: string }) => c.jobStepId === step.id && (c.status === "COMPLETED" || c.status === "REUSED")
      );
      if (!alreadyCompleted) {
        await prisma.candidateStepCompletion.upsert({
          where: {
            candidateId_jobStepId: {
              candidateId,
              jobStepId: step.id,
            },
          },
          create: {
            candidateId,
            jobStepId: step.id,
            status: "REUSED",
            reusedFromCredentialId: step.reusedFromCredentialId,
            completedAt: new Date(),
          },
          update: {
            status: "REUSED",
            reusedFromCredentialId: step.reusedFromCredentialId,
            completedAt: new Date(),
          },
        });
      }
    }
  }

  return result;
}
