import type { GitHubEnricher } from "../github-enrichment";
import { guard, type Violations } from "./shared";

/**
 * Verifies that a GitHubEnricher implementation returns well-formed enrichment results.
 */
export async function runGitHubEnrichmentConformance(
  name: string,
  factory: () => GitHubEnricher
): Promise<Violations> {
  const violations: Violations = [];
  const enricher = factory();

  await guard(async () => {
    if (!enricher.name) {
      violations.push("enricher must have a name");
    }

    const result = await enricher.enrich("https://github.com/octocat");
    if (!result.username) {
      violations.push("enrich() result must include a username");
    }
    if (typeof result.publicRepos !== "number" || result.publicRepos < 0) {
      violations.push("publicRepos must be a non-negative number");
    }
    if (typeof result.totalStars !== "number" || result.totalStars < 0) {
      violations.push("totalStars must be a non-negative number");
    }
    if (!Array.isArray(result.topLanguages)) {
      violations.push("topLanguages must be an array");
    }
    if (
      typeof result.recentActivityScore !== "number" ||
      result.recentActivityScore < 0 ||
      result.recentActivityScore > 100
    ) {
      violations.push("recentActivityScore must be between 0 and 100");
    }
    if (!result.summary || typeof result.summary !== "string") {
      violations.push("summary must be a non-empty string");
    }
    if (!Array.isArray(result.repos)) {
      violations.push("repos must be an array");
    }
  }, "github enrichment execution", violations);

  return violations;
}
