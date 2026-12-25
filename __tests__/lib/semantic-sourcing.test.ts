import { describe, it, expect } from "vitest";
import {
  parseGitHubUsername,
  InMemoryGitHubEnricher,
} from "../../lib/contracts/github-enrichment";
import { runGitHubEnrichmentConformance } from "../../lib/contracts/conformance/github-enrichment";
import { parseNaturalLanguageBrief } from "../../lib/sourcing/brief-parser";
import { computeCompositeRankScore } from "../../lib/matching-engine";

describe("Semantic Sourcing & GitHub Enrichment", () => {
  it("runs GitHub enrichment conformance on InMemoryGitHubEnricher", async () => {
    const violations = await runGitHubEnrichmentConformance(
      "InMemoryGitHubEnricher",
      () => new InMemoryGitHubEnricher()
    );
    expect(violations).toEqual([]);
  });

  it("parses GitHub usernames correctly", () => {
    expect(parseGitHubUsername("https://github.com/octocat")).toBe("octocat");
    expect(parseGitHubUsername("github.com/octocat/repos")).toBe("octocat");
    expect(parseGitHubUsername("@torvalds")).toBe("torvalds");
    expect(parseGitHubUsername("johndoe")).toBe("johndoe");
    expect(parseGitHubUsername("")).toBeNull();
    expect(parseGitHubUsername("https://invalid-url.com/foo")).toBeNull();
  });

  it("parses natural language briefs correctly", () => {
    const briefText =
        "Looking for a Senior TypeScript & React developer in US with max $120/hr budget, 5+ years experience in fintech.";
    const parsed = parseNaturalLanguageBrief(briefText);

    expect(parsed.skills).toContain("TypeScript");
    expect(parsed.skills).toContain("React");
    expect(parsed.locations).toContain("US");
    expect(parsed.maxHourlyRateCents).toBe(12000);
    expect(parsed.minExperienceYears).toBe(5);
    expect(parsed.domain).toBe("Fintech");
  });

  it("computes composite rank scores correctly with weighted formula", () => {
    const result = computeCompositeRankScore({
      vectorSimilarity: 0.9, // 90
      verifiedInterviewScore: 80,
      assessmentScore: 70,
      githubActivityScore: 100,
    });

    // weights: 0.40 * 90 (36) + 0.30 * 80 (24) + 0.20 * 70 (14) + 0.10 * 100 (10) = 84
    expect(result.compositeScore).toBe(84);
    expect(result.breakdown).toEqual({
      vector: 90,
      interview: 80,
      assessment: 70,
      github: 100,
    });
  });
});
