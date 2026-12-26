import { describe, it, expect } from "vitest";
import {
  detectMultiMonitor,
  validateDisplaySurface,
  detectLatencyAnomaly,
} from "../../hooks/useProctoringEnforcement";

describe("Proctoring Enforcement Helpers", () => {
  describe("detectMultiMonitor", () => {
    it("returns true when screen is extended", () => {
      expect(detectMultiMonitor({ isExtended: true })).toBe(true);
    });

    it("returns false when screen is not extended", () => {
      expect(detectMultiMonitor({ isExtended: false })).toBe(false);
    });

    it("returns false when screen object is null or undefined", () => {
      expect(detectMultiMonitor(null)).toBe(false);
      expect(detectMultiMonitor(undefined)).toBe(false);
    });
  });

  describe("validateDisplaySurface", () => {
    it("returns valid when displaySurface is monitor", () => {
      const res = validateDisplaySurface("monitor");
      expect(res.valid).toBe(true);
      expect(res.reason).toBeUndefined();
    });

    it("returns invalid when displaySurface is window or browser", () => {
      const resWindow = validateDisplaySurface("window");
      expect(resWindow.valid).toBe(false);
      expect(resWindow.reason).toBeDefined();

      const resBrowser = validateDisplaySurface("browser");
      expect(resBrowser.valid).toBe(false);
      expect(resBrowser.reason).toBeDefined();
    });

    it("returns invalid when displaySurface is missing or null", () => {
      expect(validateDisplaySurface(null).valid).toBe(false);
      expect(validateDisplaySurface(undefined).valid).toBe(false);
      expect(validateDisplaySurface("").valid).toBe(false);
    });
  });

  describe("detectLatencyAnomaly", () => {
    it("flags anomaly when latency > 18000ms and wordCount >= 40", () => {
      const result = detectLatencyAnomaly({ responseLatencyMs: 19000, wordCount: 50 });
      expect(result.flagged).toBe(true);
      expect(result.reason).toBeDefined();
    });

    it("does not flag anomaly when latency is high but wordCount is low", () => {
      const result = detectLatencyAnomaly({ responseLatencyMs: 19000, wordCount: 15 });
      expect(result.flagged).toBe(false);
    });

    it("does not flag anomaly when latency is low even if wordCount is high", () => {
      const result = detectLatencyAnomaly({ responseLatencyMs: 5000, wordCount: 100 });
      expect(result.flagged).toBe(false);
    });
  });
});
