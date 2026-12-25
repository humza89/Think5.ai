import { describe, it, expect } from "vitest";
import {
  scoreGoldSetSubmission,
  computeInterRaterAgreement,
  formatBatchAsJsonl,
} from "../../lib/forge/qa-engine";
import { evaluateInstantOfferEligibility } from "../../lib/instant-offer";

describe("QA Engine & Instant Offer Unit Tests", () => {
  describe("scoreGoldSetSubmission", () => {
    it("returns 1.0 when all keys match", () => {
      const expected = { a: 1, b: "hello" };
      const actual = { a: 1, b: "hello" };
      expect(scoreGoldSetSubmission(expected, actual)).toBe(1.0);
    });

    it("returns correct ratio when some keys match", () => {
      const expected = { a: 1, b: "hello", c: true };
      const actual = { a: 1, b: "world", c: true };
      expect(scoreGoldSetSubmission(expected, actual)).toBe(0.6667);
    });

    it("handles empty expected object", () => {
      expect(scoreGoldSetSubmission({}, { a: 1 })).toBe(1.0);
    });
  });

  describe("computeInterRaterAgreement", () => {
    it("returns 1.0 for 1 or 0 scores", () => {
      expect(computeInterRaterAgreement([90])).toBe(1.0);
      expect(computeInterRaterAgreement([])).toBe(1.0);
    });

    it("computes correct agreement based on stddev", () => {
      const scores = [80, 90, 85, 85];
      const agreement = computeInterRaterAgreement(scores);
      expect(agreement).toBeGreaterThan(0);
      expect(agreement).toBeLessThanOrEqual(1);
    });
  });

  describe("formatBatchAsJsonl", () => {
    it("formats items as newline-delimited JSON", () => {
      const items = [
        {
          id: "1",
          externalRef: "ext-1",
          promptPayload: { q: 1 },
          submissions: [],
        },
        {
          id: "2",
          externalRef: null,
          promptPayload: { q: 2 },
          submissions: [],
        },
      ];
      const jsonl = formatBatchAsJsonl(items);
      const lines = jsonl.split("\n");
      expect(lines.length).toBe(2);
      expect(JSON.parse(lines[0]).id).toBe("1");
      expect(JSON.parse(lines[1]).id).toBe("2");
    });
  });

  describe("evaluateInstantOfferEligibility", () => {
    it("returns eligible true when score meets threshold and steps completed without block", () => {
      const result = evaluateInstantOfferEligibility({
        compositeScore: 90,
        threshold: 85,
        allRequiredStepsCompleted: true,
        hasIntegrityBlock: false,
      });
      expect(result.eligible).toBe(true);
    });

    it("returns eligible false when integrity block is active", () => {
      const result = evaluateInstantOfferEligibility({
        compositeScore: 95,
        threshold: 85,
        allRequiredStepsCompleted: true,
        hasIntegrityBlock: true,
      });
      expect(result.eligible).toBe(false);
      expect(result.reason).toContain("Integrity block");
    });

    it("returns eligible false when score is below threshold", () => {
      const result = evaluateInstantOfferEligibility({
        compositeScore: 80,
        threshold: 85,
        allRequiredStepsCompleted: true,
        hasIntegrityBlock: false,
      });
      expect(result.eligible).toBe(false);
      expect(result.reason).toContain("below threshold");
    });
  });
});
