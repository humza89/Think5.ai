"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { apiFetch } from "@/lib/api-client";

export function detectMultiMonitor(screenObj?: { isExtended?: boolean } | null): boolean {
  if (typeof window === "undefined" && !screenObj) return false;
  const s = screenObj || (typeof window !== "undefined" ? (window.screen as unknown as { isExtended?: boolean }) : null);
  if (!s) return false;
  return Boolean(s.isExtended);
}

export function validateDisplaySurface(displaySurface?: string | null): { valid: boolean; reason?: string } {
  if (!displaySurface) {
    return { valid: false, reason: "No display surface provided" };
  }
  if (displaySurface === "monitor") {
    return { valid: true };
  }
  if (displaySurface === "window" || displaySurface === "browser") {
    return { valid: false, reason: `Non-fullscreen display surface detected: ${displaySurface}` };
  }
  return { valid: false, reason: `Unknown display surface: ${displaySurface}` };
}

export function detectLatencyAnomaly(params: { responseLatencyMs: number; wordCount: number }): { flagged: boolean; reason?: string } {
  const { responseLatencyMs, wordCount } = params;
  if (responseLatencyMs > 18000 && wordCount >= 40) {
    return {
      flagged: true,
      reason: `Suspicious high latency (${responseLatencyMs}ms) followed by sudden wall of text (${wordCount} words)`,
    };
  }
  return { flagged: false };
}

export interface UseProctoringEnforcementOptions {
  interviewId: string;
  accessToken?: string;
  requireScreenShare?: boolean;
  onForcePause?: () => void;
}

export function useProctoringEnforcement({
  interviewId,
  accessToken,
  requireScreenShare = true,
  onForcePause,
}: UseProctoringEnforcementOptions) {
  const [isMultiMonitor, setIsMultiMonitor] = useState<boolean>(false);
  const [nonFullScreenWarning, setNonFullScreenWarning] = useState<string | null>(null);
  const [screenShareRequiredBlock, setScreenShareRequiredBlock] = useState<boolean>(false);

  const onForcePauseRef = useRef(onForcePause);
  useEffect(() => {
    onForcePauseRef.current = onForcePause;
  }, [onForcePause]);

  const logProctoringEvent = useCallback(
    async (violationType: string, details?: Record<string, unknown>) => {
      if (!interviewId) return;
      try {
        await apiFetch(`/api/interviews/${interviewId}/proctoring`, {
          method: "POST",
          body: JSON.stringify({
            violationType,
            details,
            accessToken,
          }),
        });
      } catch (err) {
        console.error("Failed to log proctoring violation:", err);
      }
    },
    [interviewId, accessToken]
  );

  useEffect(() => {
    const checkMonitor = () => {
      const multi = detectMultiMonitor();
      setIsMultiMonitor(multi);
      if (multi) {
        logProctoringEvent("MULTI_MONITOR_DETECTED", { isExtended: true });
      }
    };

    checkMonitor();

    const screenInstance = typeof window !== "undefined" ? (window.screen as unknown as EventTarget) : null;
    if (screenInstance && typeof screenInstance.addEventListener === "function") {
      screenInstance.addEventListener("change", checkMonitor);
      return () => {
        screenInstance.removeEventListener("change", checkMonitor);
      };
    }
  }, [logProctoringEvent]);

  const clearScreenShareBlock = useCallback(() => {
    setScreenShareRequiredBlock(false);
    setNonFullScreenWarning(null);
  }, []);

  const attachScreenTrack = useCallback(
    (track: MediaStreamTrack) => {
      const settings = track.getSettings();
      const displaySurface = settings.displaySurface;

      const validation = validateDisplaySurface(displaySurface);
      if (!validation.valid) {
        setNonFullScreenWarning(validation.reason || "Non-fullscreen sharing detected");
        logProctoringEvent("NON_FULLSCREEN_SHARE", { displaySurface });
      }

      const handleEnded = () => {
        if (requireScreenShare) {
          setScreenShareRequiredBlock(true);
          logProctoringEvent("SCREEN_SHARE_STOPPED");
          if (onForcePauseRef.current) {
            onForcePauseRef.current();
          }
        }
      };

      track.addEventListener("ended", handleEnded);
    },
    [requireScreenShare, logProctoringEvent]
  );

  const recordTurnLatency = useCallback(
    async (params: { responseLatencyMs: number; wordCount: number }) => {
      const anomaly = detectLatencyAnomaly(params);
      if (anomaly.flagged) {
        await logProctoringEvent("LATENCY_ANOMALY_DETECTED", params);
      }
    },
    [logProctoringEvent]
  );

  return {
    isMultiMonitor,
    nonFullScreenWarning,
    screenShareRequiredBlock,
    clearScreenShareBlock,
    attachScreenTrack,
    recordTurnLatency,
  };
}
