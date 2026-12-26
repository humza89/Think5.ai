import { describe, it, expect } from "vitest";
import {
  formatVideoOffset,
  normalizeDepthRating,
  anchorEvidenceHighlights,
  extractInterviewArtifacts,
} from "../../lib/report-timestamps";

describe("report-timestamps", () => {
  describe("formatVideoOffset", () => {
    it("formats normal timestamp offset in seconds", () => {
      const started = new Date("2026-01-01T10:00:00Z");
      const event = new Date("2026-01-01T10:04:15Z");
      expect(formatVideoOffset(event, started)).toBe("04:15");
    });

    it("clamps negative offset to 00:00", () => {
      const started = new Date("2026-01-01T10:05:00Z");
      const event = new Date("2026-01-01T10:00:00Z");
      expect(formatVideoOffset(event, started)).toBe("00:00");
    });

    it("normalizes already-formatted MM:SS string", () => {
      expect(formatVideoOffset("03:45", null)).toBe("03:45");
      expect(formatVideoOffset("3:5", null)).toBe("03:05");
    });

    it("handles invalid inputs safely", () => {
      expect(formatVideoOffset(null, null)).toBe("00:00");
      expect(formatVideoOffset(undefined, undefined)).toBe("00:00");
      expect(formatVideoOffset("invalid", "invalid")).toBe("00:00");
    });
  });

  describe("normalizeDepthRating", () => {
    it("derives depth rating correctly based on score", () => {
      expect(normalizeDepthRating(90)).toBe("Principal");
      expect(normalizeDepthRating(70)).toBe("Practical");
      expect(normalizeDepthRating(40)).toBe("Surface");
    });

    it("respects explicit valid rawDepth override", () => {
      expect(normalizeDepthRating(40, "Principal")).toBe("Principal");
      expect(normalizeDepthRating(90, "Surface")).toBe("Surface");
    });

    it("handles invalid scores safely", () => {
      expect(normalizeDepthRating(NaN as any)).toBe("Surface");
    });
  });

  describe("anchorEvidenceHighlights", () => {
    it("anchors ISO timestamps against startedAt and adds depthRating", () => {
      const startedAt = "2026-01-01T10:00:00Z";
      const highlights = [
        { type: "strength", summary: "Good architecture", timestamp: "2026-01-01T10:02:30Z", score: 90 },
      ];
      const anchored = anchorEvidenceHighlights(highlights, [], startedAt);
      expect(anchored).toHaveLength(1);
      expect(anchored[0].timestamp).toBe("02:30");
      expect(anchored[0].depthRating).toBe("Principal");
      expect(anchored[0].quote).toBe("Good architecture");
    });
  });

  describe("extractInterviewArtifacts", () => {
    it("extracts code and whiteboard artifacts correctly", () => {
      const interview = {
        metadata: {
          codeSnapshot: { language: "python", code: "print('hello')", testOutput: "PASSED" },
          whiteboardUrl: "https://example.com/board.png",
        },
      };
      const artifacts = extractInterviewArtifacts(interview);
      expect(artifacts.codeSnapshot?.language).toBe("python");
      expect(artifacts.codeSnapshot?.code).toBe("print('hello')");
      expect(artifacts.codeSnapshot?.testOutput).toBe("PASSED");
      expect(artifacts.whiteboardUrl).toBe("https://example.com/board.png");
    });
  });
});
