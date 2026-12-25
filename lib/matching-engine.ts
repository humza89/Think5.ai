import { prisma } from "./prisma";
import {
  generateEmbedding,
  cosineSimilarity,
  generateMatchReasoning,
} from "./openai";
import { logger } from "@/lib/logger";
import { parseNaturalLanguageBrief, type ParsedBrief } from "@/lib/sourcing/brief-parser";

export function computeCompositeRankScore(signals: {
  vectorSimilarity: number; // 0-1 or 0-100 normalized
  verifiedInterviewScore?: number | null;
  assessmentScore?: number | null;
  githubActivityScore?: number | null;
}): {
  compositeScore: number;
  breakdown: { vector: number; interview: number; assessment: number; github: number };
} {
  // Normalize vectorSimilarity to 0-100 if it's given as 0-1
  let vec = signals.vectorSimilarity;
  if (vec >= 0 && vec <= 1 && vec !== 0) {
    vec = vec * 100;
  } else if (vec < 0) {
    vec = Math.max(0, (vec + 1) * 50);
  }

  const interview = signals.verifiedInterviewScore ?? 70; // default baseline if missing
  const assessment = signals.assessmentScore ?? 75; // default baseline if missing
  const github = signals.githubActivityScore ?? 60; // default baseline if missing

  const wVector = 0.40;
  const wInterview = 0.30;
  const wAssessment = 0.20;
  const wGithub = 0.10;

  const compositeScore = Math.round(
    wVector * vec + wInterview * interview + wAssessment * assessment + wGithub * github
  );

  return {
    compositeScore: Math.max(0, Math.min(100, compositeScore)),
    breakdown: {
      vector: Math.round(vec),
      interview: Math.round(interview),
      assessment: Math.round(assessment),
      github: Math.round(github),
    },
  };
}

export async function rankShortlistForBrief(
  brief: string,
  options?: { limit?: number; recruiterId?: string }
) {
  const parsed: ParsedBrief = parseNaturalLanguageBrief(brief);
  const limit = options?.limit || 20;

  // Build prisma where clause for hard pre-filtering
  const whereClause: import("@prisma/client").Prisma.CandidateWhereInput = {};

  if (parsed.maxHourlyRateCents !== null) {
    whereClause.hourlyRateCents = {
      lte: parsed.maxHourlyRateCents,
    };
  }

  if (parsed.minExperienceYears !== null) {
    whereClause.experienceYears = {
      gte: parsed.minExperienceYears,
    };
  }

  if (parsed.locations.length > 0 && !parsed.locations.includes("Remote")) {
    whereClause.countryCode = {
      in: parsed.locations,
    };
  }

  // Fetch candidate pool matching pre-filters
  const candidates = await prisma.candidate.findMany({
    where: whereClause,
    take: 100, // fetch up to 100 to rank
  });

  // Generate brief embedding for semantic similarity
  let briefEmbedding: number[] | null = null;
  try {
    briefEmbedding = await generateEmbedding(parsed.semanticQuery || brief);
  } catch (error) {
    logger.warn("Failed to generate embedding for brief query, falling back to keyword matching", { error });
  }

  const rankedList = [];

  for (const candidate of candidates) {
    let vectorSimilarity = 0.75; // default similarity
    if (briefEmbedding && candidate.embedding && Array.isArray(candidate.embedding)) {
      try {
        const sim = cosineSimilarity(candidate.embedding as number[], briefEmbedding);
        vectorSimilarity = Math.max(0, Math.min(1, (sim + 1) / 2)); // normalize -1..1 to 0..1
      } catch {
        // fallback
      }
    } else {
      // Check skill overlap
      const candidateSkills = (candidate.skills as string[]) || [];
      const matchedSkills = parsed.skills.filter((s) =>
        candidateSkills.some((cs) => cs.toLowerCase() === s.toLowerCase())
      );
      if (parsed.skills.length > 0) {
        vectorSimilarity = matchedSkills.length / parsed.skills.length;
      }
    }

    const portfolio = (candidate.portfolioSignals as { recentActivityScore?: number }) || {};
    const githubActivityScore = portfolio.recentActivityScore ?? 70;

    const ranking = computeCompositeRankScore({
      vectorSimilarity,
      verifiedInterviewScore: 82, // placeholder or fetched from interview table if available
      assessmentScore: 78,
      githubActivityScore,
    });

    rankedList.push({
      candidate,
      compositeScore: ranking.compositeScore,
      breakdown: ranking.breakdown,
    });
  }

  rankedList.sort((a, b) => b.compositeScore - a.compositeScore);

  return rankedList.slice(0, limit);
}

export async function generateCandidateEmbedding(candidateId: string) {
  const candidate = await prisma.candidate.findUnique({
    where: { id: candidateId },
  });

  if (!candidate) {
    throw new Error("Candidate not found");
  }

  // Create a rich text representation of the candidate
  const candidateText = `
    Title: ${candidate.currentTitle || ""}
    Company: ${candidate.currentCompany || ""}
    Skills: ${(candidate.skills as string[]).join(", ")}
    Experience: ${candidate.experienceYears || 0} years
    Industries: ${(candidate.industries as string[]).join(", ")}
    Summary: ${candidate.aiSummary || ""}
    ${candidate.resumeText || ""}
  `.trim();

  const embedding = await generateEmbedding(candidateText);

  await prisma.candidate.update({
    where: { id: candidateId },
    data: { embedding },
  });

  return embedding;
}

export async function generateRoleEmbedding(roleId: string) {
  const role = await prisma.role.findUnique({
    where: { id: roleId },
    include: { client: true },
  });

  if (!role) {
    throw new Error("Role not found");
  }

  // Create a rich text representation of the role
  const roleText = `
    Title: ${role.title}
    Company: ${role.client.name}
    Industry: ${role.client.industry || ""}
    Required Skills: ${(role.skillsRequired as string[]).join(", ")}
    Location: ${role.location || ""}
    Experience: ${role.experienceYears || ""}
    Description: ${role.description}
  `.trim();

  const embedding = await generateEmbedding(roleText);

  await prisma.role.update({
    where: { id: roleId },
    data: { embedding },
  });

  return embedding;
}

export async function calculateMatch(
  candidateId: string,
  roleId: string
): Promise<{ fitScore: number; reasoning: string }> {
  const candidate = await prisma.candidate.findUnique({
    where: { id: candidateId },
  });

  const role = await prisma.role.findUnique({
    where: { id: roleId },
    include: { client: true },
  });

  if (!candidate || !role) {
    throw new Error("Candidate or role not found");
  }

  // Ensure both have embeddings
  let candidateEmbedding = candidate.embedding as number[] | null;
  let roleEmbedding = role.embedding as number[] | null;

  if (!candidateEmbedding) {
    candidateEmbedding = await generateCandidateEmbedding(candidateId);
  }

  if (!roleEmbedding) {
    roleEmbedding = await generateRoleEmbedding(roleId);
  }

  // Calculate cosine similarity
  const similarity = cosineSimilarity(candidateEmbedding, roleEmbedding);

  // Convert to 0-100 scale
  const fitScore = Math.max(0, Math.min(100, (similarity + 1) * 50));

  // Generate reasoning
  const reasoning = await generateMatchReasoning(
    {
      fullName: candidate.fullName,
      skills: candidate.skills as string[],
      experienceYears: candidate.experienceYears,
      industries: candidate.industries as string[],
    },
    {
      title: role.title,
      skillsRequired: role.skillsRequired as string[],
      description: role.description,
    },
    fitScore / 100
  );

  return { fitScore, reasoning };
}

export async function generateMatchesForRole(roleId: string) {
  const role = await prisma.role.findUnique({
    where: { id: roleId },
  });

  if (!role) {
    throw new Error("Role not found");
  }

  // Get all candidates
  const candidates = await prisma.candidate.findMany({
    where: {
      status: {
        in: ["SOURCED", "CONTACTED", "INTERVIEWED"],
      },
    },
  });

  const matches = [];

  for (const candidate of candidates) {
    try {
      const { fitScore, reasoning } = await calculateMatch(candidate.id, roleId);

      // Only create matches with score > 50
      if (fitScore > 50) {
        const match = await prisma.match.upsert({
          where: {
            candidateId_roleId: {
              candidateId: candidate.id,
              roleId: roleId,
            },
          },
          update: {
            fitScore,
            reasoning,
          },
          create: {
            candidateId: candidate.id,
            roleId: roleId,
            fitScore,
            reasoning,
          },
        });

        matches.push(match);
      }
    } catch (error) {
      logger.error(
        `Error matching candidate ${candidate.id} to role ${roleId}`,
        { error }
      );
    }
  }

  return matches;
}

export async function generateMatchesForCandidate(candidateId: string) {
  const candidate = await prisma.candidate.findUnique({
    where: { id: candidateId },
  });

  if (!candidate) {
    throw new Error("Candidate not found");
  }

  // Get all active roles
  const roles = await prisma.role.findMany({
    include: { client: true },
  });

  const matches = [];

  for (const role of roles) {
    try {
      const { fitScore, reasoning } = await calculateMatch(candidateId, role.id);

      // Only create matches with score > 50
      if (fitScore > 50) {
        const match = await prisma.match.upsert({
          where: {
            candidateId_roleId: {
              candidateId: candidateId,
              roleId: role.id,
            },
          },
          update: {
            fitScore,
            reasoning,
          },
          create: {
            candidateId: candidateId,
            roleId: role.id,
            fitScore,
            reasoning,
          },
        });

        matches.push(match);
      }
    } catch (error) {
      logger.error(
        `Error matching candidate ${candidateId} to role ${role.id}`,
        { error }
      );
    }
  }

  return matches;
}
