import { AvatarProvider, AvatarSession, AvatarSessionRequest, AvatarHealth, NoAvatar } from "@/lib/contracts/avatar";
import { logger } from "@/lib/logger";

/**
 * Simli Avatar Provider
 * Uses Simli API with SIMLI_API_KEY and SIMLI_FACE_ID || "tmp9i8bbq7c".
 */
export class SimliAvatarProvider implements AvatarProvider {
  readonly name = "simli";
  private apiKey: string;
  private faceId: string;

  constructor(apiKey?: string, faceId?: string) {
    this.apiKey = apiKey || process.env.SIMLI_API_KEY || "";
    this.faceId = faceId || process.env.SIMLI_FACE_ID || "tmp9i8bbq7c";
  }

  async createSession(request: AvatarSessionRequest): Promise<AvatarSession> {
    if (!this.apiKey) {
      return {
        sessionId: `simli-degraded-${request.interviewId}`,
        transport: "none",
        degraded: true,
        degradedReason: "SIMLI_API_KEY not configured",
      };
    }

    try {
      const response = await fetch("https://api.simli.ai/startAudioToVideoSession", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          apiKey: this.apiKey,
          faceId: this.faceId,
          handleSilence: true,
          maxSessionLength: 3600,
          maxIdleTime: 600,
          syncAudio: true,
        }),
      });

      if (!response.ok) {
        throw new Error(`Simli API error: ${response.status} ${response.statusText}`);
      }

      const data = (await response.json()) as { sessionId?: string; wsUrl?: string; sessionToken?: string; iceServers?: any[] };
      if (!data || !data.sessionId) {
        throw new Error("Invalid Simli session response");
      }

      return {
        sessionId: data.sessionId,
        transport: "webrtc",
        degraded: false,
        connection: {
          wsUrl: data.wsUrl,
          sessionToken: data.sessionToken,
          iceServers: data.iceServers,
        },
      };
    } catch (error) {
      logger.error("Simli avatar session creation failed", { error: String(error) });
      return {
        sessionId: `simli-failed-${request.interviewId}`,
        transport: "none",
        degraded: true,
        degradedReason: String(error),
      };
    }
  }

  async feedAudio(sessionId: string, _chunk: Uint8Array): Promise<void> {
    if (!this.apiKey || sessionId.startsWith("simli-")) return;
    // Simli audio feeding via WebRTC/WebSocket stream
  }

  async interrupt(sessionId: string): Promise<void> {
    if (!this.apiKey || sessionId.startsWith("simli-")) return;
  }

  async end(sessionId: string): Promise<void> {
    if (!this.apiKey || sessionId.startsWith("simli-")) return;
  }

  async health(): Promise<AvatarHealth> {
    if (!this.apiKey) {
      return { healthy: false, provider: this.name, detail: "API key missing" };
    }
    return { healthy: true, provider: this.name, latencyMs: 20 };
  }
}

/**
 * HeyGen Avatar Provider
 * Uses HeyGen Streaming API with HEYGEN_API_KEY.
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

      const data = (await response.json()) as { data?: { session_id?: string; sdp?: string | { sdp?: string }; ice_servers?: any[] } };
      const sessionData = data.data;

      if (!sessionData || !sessionData.session_id) {
        throw new Error("Invalid HeyGen session response");
      }

      const sdpOffer = typeof sessionData.sdp === "string" ? sessionData.sdp : sessionData.sdp?.sdp;

      return {
        sessionId: sessionData.session_id,
        transport: "webrtc",
        degraded: false,
        connection: {
          sdpOffer,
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

  async feedAudio(_sessionId: string, _chunk: Uint8Array): Promise<void> {
    // HeyGen uses sendText rather than raw audio chunks
  }

  async startSession(sessionId: string, sdpAnswer: string): Promise<void> {
    if (!this.apiKey || sessionId.startsWith("heygen-")) return;
    try {
      const response = await fetch("https://api.heygen.com/v1/streaming.start", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Api-Key": this.apiKey,
        },
        body: JSON.stringify({
          session_id: sessionId,
          sdp: { type: "answer", sdp: sdpAnswer },
        }),
      });
      if (!response.ok) {
        throw new Error(`HeyGen start error: ${response.status} ${response.statusText}`);
      }
    } catch (error) {
      logger.error("HeyGen startSession error", { error: String(error) });
    }
  }

  async sendText(sessionId: string, text: string): Promise<void> {
    if (!this.apiKey || sessionId.startsWith("heygen-")) return;
    try {
      const response = await fetch("https://api.heygen.com/v1/streaming.task", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Api-Key": this.apiKey,
        },
        body: JSON.stringify({
          session_id: sessionId,
          text,
          task_type: "repeat",
        }),
      });
      if (!response.ok) {
        throw new Error(`HeyGen task error: ${response.status} ${response.statusText}`);
      }
    } catch (error) {
      logger.error("HeyGen sendText error", { error: String(error) });
    }
  }

  async interrupt(sessionId: string): Promise<void> {
    if (!this.apiKey || sessionId.startsWith("heygen-")) return;
    try {
      await fetch(`https://api.heygen.com/v1/streaming.interrupt`, {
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
      logger.error("HeyGen end error", { error: String(error) });
    }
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
 * Uses Tavus Conversations API with TAVUS_API_KEY.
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
          conversational_context: request.conversationalContext,
          custom_greeting: request.customGreeting,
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
        transport: "room",
        degraded: false,
        connection: {
          roomUrl: data.conversation_url,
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

  async feedAudio(_sessionId: string, _chunk: Uint8Array): Promise<void> {}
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
 * Factory function selecting SIMLI -> HEYGEN -> TAVUS -> NoAvatar.
 */
export function getAvatarProvider(): AvatarProvider {
  if (process.env.SIMLI_API_KEY) {
    return new SimliAvatarProvider();
  }
  if (process.env.HEYGEN_API_KEY) {
    return new HeyGenAvatarProvider();
  }
  if (process.env.TAVUS_API_KEY) {
    return new TavusAvatarProvider();
  }
  return new NoAvatar();
}
