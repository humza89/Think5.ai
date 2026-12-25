export interface GitHubRepoSummary {
  name: string;
  stars: number;
  language: string | null;
  description: string | null;
  updatedAt: string;
}

export interface GitHubEnrichmentResult {
  username: string;
  publicRepos: number;
  totalStars: number;
  topLanguages: string[];
  recentActivityScore: number; // 0-100
  summary: string;
  repos: GitHubRepoSummary[];
}

export interface GitHubEnricher {
  name: string;
  enrich(githubUrl: string): Promise<GitHubEnrichmentResult>;
}

export function parseGitHubUsername(urlOrHandle: string): string | null {
  if (!urlOrHandle || typeof urlOrHandle !== "string") return null;
  const trimmed = urlOrHandle.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.includes("github.com/")) {
    try {
      const formatted = trimmed.startsWith("http") ? trimmed : `https://${trimmed}`;
      const u = new URL(formatted);
      if (!u.hostname.includes("github.com")) return null;
      const segments = u.pathname.split("/").filter(Boolean);
      return segments[0] || null;
    } catch {
      return null;
    }
  }

  const clean = trimmed.replace(/^@/, "").split("/")[0]?.trim();
  if (!clean) return null;

  if (clean.includes(" ") || clean.includes(".")) {
    return null;
  }

  return clean;
}

export class InMemoryGitHubEnricher implements GitHubEnricher {
  name = "in-memory";

  async enrich(githubUrl: string): Promise<GitHubEnrichmentResult> {
    const username = parseGitHubUsername(githubUrl) || "mock-user";
    return {
      username,
      publicRepos: 15,
      totalStars: 128,
      topLanguages: ["TypeScript", "Python", "Rust"],
      recentActivityScore: 85,
      summary: `Active developer with strong open source contributions in TypeScript and Python.`,
      repos: [
        {
          name: "core-engine",
          stars: 95,
          language: "TypeScript",
          description: "High-performance matching engine",
          updatedAt: new Date().toISOString(),
        },
        {
          name: "rust-parser",
          stars: 33,
          language: "Rust",
          description: "Fast AST parser",
          updatedAt: new Date().toISOString(),
        },
      ],
    };
  }
}
