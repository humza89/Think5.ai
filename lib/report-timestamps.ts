/**
 * Video timestamp formatting and evidence anchoring for recruiter reports.
 */

export function formatVideoOffset(
  eventTimestamp: string | number | Date | null | undefined,
  startedAt: string | number | Date | null | undefined
): string {
  if (!eventTimestamp && eventTimestamp !== 0) {
    return "00:00";
  }

  // If already an MM:SS or M:SS string (e.g. "04:15", "3:05"), normalize and return
  if (typeof eventTimestamp === "string" && /^\d{1,3}:\d{1,2}$/.test(eventTimestamp)) {
    const parts = eventTimestamp.split(":");
    const mm = parts[0].padStart(2, "0");
    const ss = parts[1].padStart(2, "0");
    return `${mm}:${ss}`;
  }

  let eventMs = 0;
  if (eventTimestamp instanceof Date) {
    eventMs = eventTimestamp.getTime();
  } else if (typeof eventTimestamp === "number") {
    // If number is small (< 10000000000), treat as seconds offset from start
    eventMs = eventTimestamp < 10000000000 ? eventTimestamp * 1000 : eventTimestamp;
  } else if (typeof eventTimestamp === "string") {
    const parsed = Date.parse(eventTimestamp);
    if (!isNaN(parsed)) {
      eventMs = parsed;
    } else {
      const num = Number(eventTimestamp);
      if (!isNaN(num)) {
        eventMs = num < 10000000000 ? num * 1000 : num;
      }
    }
  }

  let startedMs = 0;
  if (startedAt instanceof Date) {
    startedMs = startedAt.getTime();
  } else if (typeof startedAt === "number") {
    startedMs = startedAt;
  } else if (typeof startedAt === "string") {
    const parsed = Date.parse(startedAt);
    if (!isNaN(parsed)) {
      startedMs = parsed;
    } else {
      const num = Number(startedAt);
      if (!isNaN(num)) startedMs = num;
    }
  }

  const diffSeconds = startedMs > 0 ? Math.max(0, Math.floor((eventMs - startedMs) / 1000)) : Math.max(0, Math.floor(eventMs / 1000));

  const minutes = Math.floor(diffSeconds / 60);
  const seconds = diffSeconds % 60;

  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");

  return `${mm}:${ss}`;
}

export function normalizeDepthRating(
  score: number,
  rawDepth?: string
): "Surface" | "Practical" | "Principal" {
  if (rawDepth && ["Surface", "Practical", "Principal"].includes(rawDepth)) {
    return rawDepth as "Surface" | "Practical" | "Principal";
  }

  if (typeof score !== "number" || isNaN(score)) {
    return "Surface";
  }

  if (score >= 85) {
    return "Principal";
  } else if (score >= 60) {
    return "Practical";
  } else {
    return "Surface";
  }
}

export function anchorEvidenceHighlights(
  highlights: any[] | null | undefined,
  transcript: Array<{ role?: string; content?: string; timestamp?: string }> | null | undefined,
  startedAt: Date | string | number | null | undefined
): Array<{
  type: string;
  summary: string;
  timestamp: string;
  depthRating: "Surface" | "Practical" | "Principal";
  quote?: string;
  evidence?: string;
  transcriptRange?: { startIdx: number; endIdx: number };
}> {
  if (!Array.isArray(highlights)) {
    return [];
  }

  return highlights.map((h, idx) => {
    let ts = h.timestamp;
    if (!ts && h.transcriptRange && transcript && Array.isArray(transcript)) {
      const startIdx = h.transcriptRange.startIdx ?? idx;
      const turn = transcript[startIdx];
      if (turn && turn.timestamp) {
        ts = turn.timestamp;
      }
    }

    const formattedTs = formatVideoOffset(ts, startedAt);
    const scoreVal = typeof h.score === "number" ? h.score : (h.type === "strength" || h.type === "impressive" ? 85 : 65);
    const depthRating = normalizeDepthRating(scoreVal, h.depthRating);
    const quote = h.quote || h.evidence || h.summary || "";

    return {
      ...h,
      timestamp: formattedTs,
      depthRating,
      quote,
      evidence: h.evidence || quote,
    };
  });
}

export function extractInterviewArtifacts(interview: {
  transcript?: any;
  metadata?: any;
  whiteboardSnapshot?: any;
  codeSnapshot?: any;
}) {
  let codeSnapshot = interview.codeSnapshot || interview.metadata?.codeSnapshot || null;
  let whiteboardUrl = interview.whiteboardSnapshot || interview.metadata?.whiteboardUrl || interview.metadata?.whiteboardSnapshot || null;

  // Search transcript if not found in metadata
  if (!codeSnapshot && Array.isArray(interview.transcript)) {
    for (const turn of interview.transcript) {
      if (turn.codeSnapshot || (turn.content && turn.content.includes("```"))) {
        codeSnapshot = turn.codeSnapshot || { language: "typescript", code: turn.content };
        break;
      }
    }
  }

  return {
    codeSnapshot: codeSnapshot ? {
      language: codeSnapshot.language || "typescript",
      code: codeSnapshot.code || codeSnapshot.source || "",
      testOutput: codeSnapshot.testOutput || codeSnapshot.results || undefined,
    } : undefined,
    whiteboardUrl: typeof whiteboardUrl === "string" ? whiteboardUrl : undefined,
  };
}
