import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";

interface ProctoringEvent {
  interviewId: string;
  eventType: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  timestamp: number;
  metadata?: Record<string, unknown>;
}

interface ProctoringFlag {
  type: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  description: string;
  evidence: string;
}

interface ValidationResult {
  valid: boolean;
  flags: ProctoringFlag[];
  integrityScore: number;
}

export function evaluateDurationAndVpnSignals(params: {
  startedAt?: Date | null;
  completedAt?: Date | null;
  minDurationSeconds?: number | null;
  events: Array<{ eventType: string; metadata?: Record<string, unknown> }>;
}): { flags: ProctoringFlag[]; scoreDeduction: number } {
  const flags: ProctoringFlag[] = [];
  let scoreDeduction = 0;

  // Check 6: Minimum duration guard
  if (params.startedAt && params.completedAt && params.minDurationSeconds && params.minDurationSeconds > 0) {
    const elapsedSeconds = (new Date(params.completedAt).getTime() - new Date(params.startedAt).getTime()) / 1000;
    if (elapsedSeconds < params.minDurationSeconds) {
      flags.push({
        type: "INTERVIEW_TOO_SHORT",
        severity: "HIGH",
        description: `Interview completed in ${Math.round(elapsedSeconds)}s, which is below the minimum required duration of ${params.minDurationSeconds}s`,
        evidence: `Duration: ${Math.round(elapsedSeconds)}s < Required: ${params.minDurationSeconds}s`,
      });
      scoreDeduction += 25;
    }
  }

  // Check 7: VPN/Proxy risk signal
  const vpnDetectedEvent = params.events.find(
    e =>
      e.eventType === "vpn_detected" ||
      e.metadata?.vpnDetected === true ||
      e.metadata?.proxyDetected === true
  );

  if (vpnDetectedEvent) {
    flags.push({
      type: "VPN_OR_PROXY_DETECTED",
      severity: "HIGH",
      description: "VPN or anonymizing proxy detected during session",
      evidence: `Event type: ${vpnDetectedEvent.eventType}, metadata: ${JSON.stringify(vpnDetectedEvent.metadata || {})}`,
    });
    scoreDeduction += 20;
  }

  return { flags, scoreDeduction };
}

export async function validateProctoringEvents(
  interviewId: string,
  events: ProctoringEvent[]
): Promise<ValidationResult> {
  const flags: ProctoringFlag[] = [];
  let integrityScore = 100;

  // 1. Timestamp monotonicity
  for (let i = 1; i < events.length; i++) {
    if (events[i].timestamp < events[i - 1].timestamp) {
      flags.push({
        type: "TIMESTAMP_REGRESSION",
        severity: "HIGH",
        description: "Event timestamps are not monotonically increasing — possible clock manipulation",
        evidence: `Event ${i}: ${events[i].timestamp} < Event ${i - 1}: ${events[i - 1].timestamp}`,
      });
      integrityScore -= 20;
    }
  }

  // 2. Heartbeat gaps
  const heartbeats = events.filter(e => e.eventType === "heartbeat");
  const maxGap = 30000;
  for (let i = 1; i < heartbeats.length; i++) {
    const gap = heartbeats[i].timestamp - heartbeats[i - 1].timestamp;
    if (gap > maxGap) {
      flags.push({
        type: "HEARTBEAT_GAP",
        severity: "MEDIUM",
        description: `Heartbeat gap of ${Math.round(gap / 1000)}s detected`,
        evidence: `Gap between heartbeat ${i - 1} and ${i}: ${gap}ms`,
      });
      integrityScore -= 10;
    }
  }

  // 3. Excessive tab switches
  const tabSwitches = events.filter(e => e.eventType === "tab_switch");
  if (tabSwitches.length > 50) {
    flags.push({
      type: "EXCESSIVE_TAB_SWITCHES",
      severity: "CRITICAL",
      description: `${tabSwitches.length} tab switches detected — significantly above normal`,
      evidence: `Total tab switches: ${tabSwitches.length}`,
    });
    integrityScore -= 30;
  }

  // 4. Events outside session bounds & 6. Minimum duration & 7. VPN/Proxy detection
  const interview = await prisma.interview.findUnique({
    where: { id: interviewId },
    select: { startedAt: true, completedAt: true, minDurationSeconds: true },
  });

  if (interview?.startedAt) {
    const sessionStart = new Date(interview.startedAt).getTime();
    const sessionEnd = interview.completedAt
      ? new Date(interview.completedAt).getTime()
      : Date.now();

    const outOfBounds = events.filter(
      e => e.timestamp < sessionStart - 5000 || e.timestamp > sessionEnd + 5000
    );
    if (outOfBounds.length > 0) {
      flags.push({
        type: "OUT_OF_SESSION_EVENTS",
        severity: "HIGH",
        description: `${outOfBounds.length} events outside session time bounds`,
        evidence: `Session: ${sessionStart}-${sessionEnd}, OOB: ${outOfBounds.length}`,
      });
      integrityScore -= 15;
    }
  }

  // Evaluate checks 6 & 7 using pure helper
  const durationAndVpn = evaluateDurationAndVpnSignals({
    startedAt: interview?.startedAt,
    completedAt: interview?.completedAt,
    minDurationSeconds: interview?.minDurationSeconds,
    events,
  });

  if (durationAndVpn.flags.length > 0) {
    flags.push(...durationAndVpn.flags);
    integrityScore -= durationAndVpn.scoreDeduction;
  }

  // 5. Fingerprint consistency
  const fingerprints = new Set(
    events.filter(e => e.metadata?.fingerprint).map(e => e.metadata!.fingerprint as string)
  );
  if (fingerprints.size > 1) {
    flags.push({
      type: "FINGERPRINT_CHANGE",
      severity: "CRITICAL",
      description: "Browser fingerprint changed during session — possible device switch",
      evidence: `Distinct fingerprints: ${fingerprints.size}`,
    });
    integrityScore -= 25;
  }

  integrityScore = Math.max(0, integrityScore);

  if (flags.length > 0) {
    logger.info(`[proctoring-validator] Interview ${interviewId}: ${flags.length} flags, integrity=${integrityScore}`);
  }

  return { valid: flags.length === 0, flags, integrityScore };
}

export function verifyHeartbeat(
  clientTimestamp: number,
  serverTimestamp: number = Date.now()
): { valid: boolean; drift: number } {
  const drift = Math.abs(serverTimestamp - clientTimestamp);
  return { valid: drift <= 30000, drift };
}
