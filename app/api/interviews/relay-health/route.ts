import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Reports live readiness of the Gemini Live voice relay and text-SSE fallback.
 * Performs a bounded 1500ms health check against VOICE_RELAY_URL when configured.
 */
export async function GET() {
  const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY);
  const relayUrl = process.env.VOICE_RELAY_URL || "";
  const hasRelaySecret = Boolean(process.env.RELAY_JWT_SECRET);

  let relayReachable = false;
  let relayLatencyMs: number | null = null;
  let relayError: string | null = null;

  if (relayUrl) {
    const httpUrl = relayUrl
      .replace(/^wss:\/\//i, "https://")
      .replace(/^ws:\/\//i, "http://")
      .replace(/\/$/, "");
    const started = Date.now();
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 1500);
      const res = await fetch(`${httpUrl}/health`, { signal: controller.signal });
      clearTimeout(timeout);
      relayLatencyMs = Date.now() - started;
      relayReachable = res.ok;
      if (!res.ok) relayError = `Relay health returned HTTP ${res.status}`;
    } catch (err) {
      relayLatencyMs = Date.now() - started;
      relayError = err instanceof Error ? err.message : "Unreachable";
    }
  } else {
    relayError = "VOICE_RELAY_URL not configured (text-SSE fallback active)";
  }

  const mode =
    hasGeminiKey && relayUrl && hasRelaySecret && relayReachable
      ? "gemini-live"
      : hasGeminiKey
        ? "text-sse-fallback"
        : "unconfigured";

  return NextResponse.json({
    mode,
    hasGeminiKey,
    hasRelaySecret,
    relayConfigured: Boolean(relayUrl),
    relayReachable,
    relayLatencyMs,
    relayError,
  });
}
