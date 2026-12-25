import { describe, it, expect } from "vitest";
import { computeStepPrequalification } from "../../lib/interview-reuse";
import { evaluateDurationAndVpnSignals } from "../../lib/proctoring-server-validator";

describe("interview-reuse and proctoring validator", () => {
  const now = new Date("2026-01-01T12:00:00Z");

  describe("computeStepPrequalification", () => {
    const steps = [
      { id: "step-1", stepOrder: 1, stepType: "INTERVIEW", title: "Intro", required: true, isCore: true, credentialKey: "python-basics" },
      { id: "step-2", stepOrder: 2, stepType: "ASSESSMENT", title: "Coding", required: true, isCore: true, credentialKey: "algorithms" },
      { id: "step-3", stepOrder: 3, stepType: "INTERVIEW", title: "System Design", required: false, isCore: false, credentialKey: null },
    ];

    it("should reuse valid passing credentials and ignore expired or failed credentials", () => {
      const credentials = [
        { id: "cred-1", credentialKey: "python-basics", passed: true, expiresAt: new Date("2027-01-01T12:00:00Z"), score: 85 },
        { id: "cred-expired", credentialKey: "algorithms", passed: true, expiresAt: new Date("2025-01-01T12:00:00Z"), score: 90 }, // Expired
        { id: "cred-failed", credentialKey: "algorithms", passed: false, expiresAt: new Date("2027-01-01T12:00:00Z"), score: 40 }, // Failed
      ];

      const result = computeStepPrequalification(steps, credentials, [], now);

      expect(result.totalSteps).toBe(3);
      expect(result.completedSteps).toBe(1);
      expect(result.reusedSteps).toBe(1);
      expect(result.remainingSteps).toBe(2);

      expect(result.steps[0].status).toBe("REUSED");
      expect(result.steps[0].reusedFromCredentialId).toBe("cred-1");

      expect(result.steps[1].status).toBe("PENDING");
      expect(result.steps[1].reusedFromCredentialId).toBeNull();
    });

    it("should mark already completed steps correctly", () => {
      const credentials: any[] = [];
      const existingCompletions = [
        { jobStepId: "step-1", status: "COMPLETED", reusedFromCredentialId: null },
      ];

      const result = computeStepPrequalification(steps, credentials, existingCompletions, now);

      expect(result.completedSteps).toBe(1);
      expect(result.steps[0].status).toBe("COMPLETED");
    });
  });

  describe("evaluateDurationAndVpnSignals", () => {
    const startedAt = new Date("2026-01-01T10:00:00Z");

    it("should flag interview too short and deduct score", () => {
      // Completed 5 minutes (300s) later, but minDurationSeconds is 600s (10 mins)
      const completedAt = new Date("2026-01-01T10:05:00Z");
      const result = evaluateDurationAndVpnSignals({
        startedAt,
        completedAt,
        minDurationSeconds: 600,
        events: [],
      });

      expect(result.flags.some(f => f.type === "INTERVIEW_TOO_SHORT")).toBe(true);
      expect(result.scoreDeduction).toBe(25);
    });

    it("should not flag normal duration", () => {
      const completedAt = new Date("2026-01-01T10:15:00Z"); // 15 mins
      const result = evaluateDurationAndVpnSignals({
        startedAt,
        completedAt,
        minDurationSeconds: 600,
        events: [],
      });

      expect(result.flags.length).toBe(0);
      expect(result.scoreDeduction).toBe(0);
    });

    it("should detect VPN or proxy via eventType or metadata", () => {
      const completedAt = new Date("2026-01-01T10:15:00Z");
      const result = evaluateDurationAndVpnSignals({
        startedAt,
        completedAt,
        minDurationSeconds: 600,
        events: [
          { eventType: "vpn_detected", metadata: { provider: "NordVPN" } },
        ],
      });

      expect(result.flags.some(f => f.type === "VPN_OR_PROXY_DETECTED")).toBe(true);
      expect(result.scoreDeduction).toBe(20);
    });
  });
});
