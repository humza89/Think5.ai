import {
  type GitHubEnricher,
  type GitHubEnrichmentResult,
  type GitHubRepoSummary,
  parseGitHubUsername,
  InMemoryGitHubEnricher,
} from "../contracts/github-enrichment";
import { prisma } from "../prisma";
import { logger } from "../logger";

export class RestGitHubEnricher implements GitHubEnricher {
  name = "rest-github";

  async enrich(githubUrl: string): Promise<GitHubEnrichmentResult> {
    const username = parseGitHubUsername(githubUrl);
    if (!username) {
      throw new Error(`Invalid GitHub URL or handle: ${githubUrl}`);
    }

    const headers: Record<string, string> = {
      "Accept": "application/vnd.github+json",
      "User-Agent": "Think5-AI-Recruiting",
    };

    const token = process.env.GITHUB_TOKEN;
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    try {
      const userRes = await fetch(`https://api.github.com/users/${username}`, {
        headers,
      });

      if (!userRes.ok) {
        if (userRes.status === 404) {
          throw new Error(`GitHub user not found: ${username}`);
        }
        throw new Error(`GitHub API error: ${userRes.status} ${userRes.statusText}`);
      }

      const userData = (await userRes.json()) as {
        public_repos?: number;
        name?: string;
        bio?: string;
      };

      const reposRes = await fetch(
        `https://api.github.com/users/${username}/repos?sort=updated&per_page=10`,
        { headers }
      );

      let repos: GitHubRepoSummary[] = [];
      let totalStars = 0;
      const langCounts: Record<string, number> = {};

      if (reposRes.ok) {
        const reposData = (await reposRes.json()) as Array<{
          name: string;
          stargazers_count?: number;
          language?: string | null;
          description?: string | null;
          updated_at?: string;
        }>;

        repos = reposData.map((repo) => {
          const stars = repo.stargazers_count || 0;
          totalStars += stars;
          if (repo.language) {
            langCounts[repo.language] = (langCounts[repo.language] || 0) + 1;
          }
          return {
            name: repo.name,
            stars,
            language: repo.language || null,
            description: repo.description || null,
            updatedAt: repo.updated_at || new Date().toISOString(),
          };
        });
      }

      const topLanguages = Object.entries(langCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([lang]) => lang);

      // Compute activity score based on recent repo updates
      let recentActivityScore = 50;
      if (repos.length > 0) {
        const now = Date.now();
        const mostRecent = new Date(repos[0].updatedAt).getTime();
        const daysAgo = (now - mostRecent) / (1000 * 60 * 60 * 24);
        if (daysAgo < 7) recentActivityScore = 95;
        else if (daysAgo < 30) recentActivityScore = 80;
        else if (daysAgo < 90) recentActivityScore = 65;
        else recentActivityScore = 40;
      }

      const publicRepos = userData.public_repos ?? repos.length;
      const summary = `GitHub profile for ${username} with ${publicRepos} public repositories, ${totalStars} total stars, and top languages: ${topLanguages.join(", ") || "N/A"}.`;

      return {
        username,
        publicRepos,
        totalStars,
        topLanguages,
        recentActivityScore,
        summary,
        repos,
      };
    } catch (error) {
      logger.error(`Failed to enrich GitHub user ${username}`, { error });
      // Fallback or rethrow depending on mode
      throw error;
    }
  }
}

export function getGitHubEnricher(): GitHubEnricher {
  if (
    process.env.NODE_ENV === "test" ||
    process.env.GITHUB_ENRICHMENT_MODE === "memory"
  ) {
    return new InMemoryGitHubEnricher();
  }
  return new RestGitHubEnricher();
}

export async function enrichCandidateGitHub(candidateId: string) {
  const candidate = await prisma.candidate.findUnique({
    where: { id: candidateId },
  });

  if (!candidate || !candidate.githubUrl) {
    throw new Error("Candidate not found or missing githubUrl");
  }

  const enricher = getGitHubEnricher();
  const result = await enricher.enrich(candidate.githubUrl);

  const updated = await prisma.candidate.update({
    where: { id: candidateId },
    data: {
      githubProfile: result as unknown as import("@prisma/client").Prisma.InputJsonValue,
      portfolioSignals: {
        totalStars: result.totalStars,
        topLanguages: result.topLanguages,
        recentActivityScore: result.recentActivityScore,
        publicRepos: result.publicRepos,
      } as unknown as import("@prisma/client").Prisma.InputJsonValue,
    },
  });

  return updated;
}
