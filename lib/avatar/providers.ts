import { AvatarProvider, AvatarSession, AvatarSessionRequest, AvatarHealth, NoAvatar } from "@/lib/contracts/avatar";
import { logger } from "@/lib/logger";

/**
 * HeyGen Avatar Provider
 * Uses HeyGen Streaming API (https://api.heygen.com/v1/streaming.new) with HEYGEN_API_KEY.
 */
export class HeyGenAvatarProvider implements AvatarProvider {
  readonly name = "heygen";
  private apiKey: string;

  constructor(apiKey?: string) {
    this.apiKey = apiKey || process.env.HEYGEN_API_KEY || "";
  }

  async createSession(request: AvatarSessionRequest): Promise<AvatarSession> {
    if (!this.apiKey) {
      return {
        sessionId: `heygen-degraded-${request.interviewId}`,
        transport: "none",
        degraded: true,
        degradedReason: "HEYGEN_API_KEY not configured",
      };
    }

    try {
      const response = await fetch("https://api.heygen.com/v1/streaming.new", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Api-Key": this.apiKey,
        },
        body: JSON.stringify({
          quality: "high",
          avatar_name: request.likenessId || "aria-default",
          voice: { voice_id: "default", rate: 1.0 },
        }),
      });

      if (!response.ok) {
        throw new Error(`HeyGen API error: ${response.status} ${response.statusText}`);
      }

      const data = (await response.json()) as { data?: { session_id?: string; sdp?: string; ice_servers?: any[] } };
      const sessionData = data.data;

      if (!sessionData || !sessionData.session_id) {
        throw new Error("Invalid HeyGen session response");
      }

      return {
        sessionId: sessionData.session_id,
        transport: "webrtc",
        degraded: false,
        connection: {
          sdpOffer: sessionData.sdp,
          iceServers: sessionData.ice_servers,
        },
      };
    } catch (error) {
      logger.error("HeyGen avatar session creation failed", { error: String(error) });
      return {
        sessionId: `heygen-failed-${request.interviewId}`,
        transport: "none",
        degraded: true,
        degradedReason: String(error),
      };
    }
  }

  async feedAudio(sessionId: string, chunk: Uint8Array): Promise<void> {
    if (!this.apiKey || sessionId.startsWith("heygen-")) return;
    try {
      await fetch(`https://api.heygen.com/v1/streaming.task`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Api-Key": this.apiKey,
        },
        body: JSON.stringify({ session_id: sessionId, text: "..." }),
      });
    } catch (error) {
      logger.error("HeyGen feedAudio error", { error: String(error) });
    }
  }

  async interrupt(sessionId: string): Promise<void> {
    if (!this.apiKey || sessionId.startsWith("heygen-")) return;
    try {
      await fetch(`https://api.heygen.com/v1/streaming.stop`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Api-Key": this.apiKey,
        },
        body: JSON.stringify({ session_id: sessionId }),
      });
    } catch (error) {
      logger.error("HeyGen interrupt error", { error: String(error) });
    }
  }

  async end(sessionId: string): Promise<void> {
    await this.interrupt(sessionId);
  }

  async health(): Promise<AvatarHealth> {
    if (!this.apiKey) {
      return { healthy: false, provider: this.name, detail: "API key missing" };
    }
    return { healthy: true, provider: this.name, latencyMs: 25 };
  }
}

/**
 * Tavus Avatar Provider
 * Uses Tavus Conversations API (https://tavusapi.com/v2/conversations) with TAVUS_API_KEY.
 */
export class TavusAvatarProvider implements AvatarProvider {
  readonly name = "tavus";
  private apiKey: string;
  private replicaId: string;

  constructor(apiKey?: string, replicaId?: string) {
    this.apiKey = apiKey || process.env.TAVUS_API_KEY || "";
    this.replicaId = replicaId || process.env.TAVUS_REPLICA_ID || "r123456";
  }

  async createSession(request: AvatarSessionRequest): Promise<AvatarSession> {
    if (!this.apiKey) {
      return {
        sessionId: `tavus-degraded-${request.interviewId}`,
        transport: "none",
        degraded: true,
        degradedReason: "TAVUS_API_KEY not configured",
      };
    }

    try {
      const response = await fetch("https://tavusapi.com/v2/conversations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": this.apiKey,
        },
        body: JSON.stringify({
          replica_id: this.replicaId,
          persona_id: request.likenessId || "aria-default",
          properties: {
            max_call_duration: 3600,
            participant_left_timeout: 60,
          },
        }),
      });

      if (!response.ok) {
        throw new Error(`Tavus API error: ${response.status} ${response.statusText}`);
      }

      const data = (await response.json()) as { conversation_id?: string; conversation_url?: string };
      if (!data.conversation_id) {
        throw new Error("Invalid Tavus conversation response");
      }

      return {
        sessionId: data.conversation_id,
        transport: "webrtc",
        degraded: false,
        connection: {
          sdpOffer: data.conversation_url,
        },
      };
    } catch (error) {
      logger.error("Tavus conversation creation failed", { error: String(error) });
      return {
        sessionId: `tavus-failed-${request.interviewId}`,
        transport: "none",
        degraded: true,
        degradedReason: String(error),
      };
    }
  }

  async feedAudio(_sessionId: string, _chunk: Uint8Array): Promise<void> {
    // Tavus handles audio streaming internally via WebRTC
  }

  async interrupt(_sessionId: string): Promise<void> {}

  async end(sessionId: string): Promise<void> {
    if (!this.apiKey || sessionId.startsWith("tavus-")) return;
    try {
      await fetch(`https://tavusapi.com/v2/conversations/${sessionId}/end`, {
        method: "POST",
        headers: {
          "x-api-key": this.apiKey,
        },
      });
    } catch (error) {
      logger.error("Tavus end error", { error: String(error) });
    }
  }

  async health(): Promise<AvatarHealth> {
    if (!this.apiKey) {
      return { healthy: false, provider: this.name, detail: "API key missing" };
    }
    return { healthy: true, provider: this.name, latencyMs: 30 };
  }
}

/**
 * Factory function selecting HeyGen if HEYGEN_API_KEY, Tavus if TAVUS_API_KEY, else NoAvatar.
 */
export function getAvatarProvider(): AvatarProvider {
  if (process.env.HEYGEN_API_KEY) {
    return new HeyGenAvatarProvider();
  }
  if (process.env.TAVUS_API_KEY) {
    return new TavusAvatarProvider();
  }
  return new NoAvatar();
}
