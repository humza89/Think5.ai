export type AvatarTransport = "webrtc" | "room" | "none";

export interface AvatarSessionRequest {
  interviewId: string;
  likenessId: string;
  language: string;
  audioSource: "relay" | "browser";
  conversationalContext?: string;
  customGreeting?: string;
}

export interface AvatarSession {
  sessionId: string;
  transport: AvatarTransport;
  degraded: boolean;
  degradedReason?: string;
  connection?: {
    sdpOffer?: string;
    iceServers?: Array<string | RTCIceServer>;
    roomUrl?: string;
    wsUrl?: string;
    sessionToken?: string;
  };
}

export interface AvatarHealth {
  healthy: boolean;
  provider: string;
  latencyMs?: number;
  detail?: string;
}

export interface AvatarProvider {
  readonly name: string;
  createSession(request: AvatarSessionRequest): Promise<AvatarSession>;
  feedAudio(sessionId: string, chunk: Uint8Array): Promise<void>;
  startSession?(sessionId: string, sdpAnswer: string): Promise<void>;
  sendText?(sessionId: string, text: string): Promise<void>;
  interrupt(sessionId: string): Promise<void>;
  end(sessionId: string): Promise<void>;
  health(): Promise<AvatarHealth>;
}

export class NoAvatar implements AvatarProvider {
  readonly name = "none";
  private seq = 0;

  async createSession(request: AvatarSessionRequest): Promise<AvatarSession> {
    if (!request.interviewId) throw new Error("createSession requires interviewId");
    return {
      sessionId: `no-avatar-${request.interviewId}-${++this.seq}`,
      transport: "none",
      degraded: true,
      degradedReason: "no avatar provider configured",
    };
  }

  async feedAudio(): Promise<void> {}
  async startSession(): Promise<void> {}
  async sendText(): Promise<void> {}
  async interrupt(): Promise<void> {}
  async end(): Promise<void> {}

  async health(): Promise<AvatarHealth> {
    return { healthy: true, provider: this.name, detail: "avatar rendering disabled" };
  }
}

export class InMemoryAvatarProvider implements AvatarProvider {
  readonly name = "in-memory";
  healthy = true;
  readonly sessions = new Map<string, { request: AvatarSessionRequest; bytes: number; sdpAnswers: string[]; spokenTexts: string[]; interrupts: number; ended: boolean }>();
  private seq = 0;

  async createSession(request: AvatarSessionRequest): Promise<AvatarSession> {
    if (!request.interviewId) throw new Error("createSession requires interviewId");
    if (!this.healthy) {
      return { sessionId: `degraded-${++this.seq}`, transport: "none", degraded: true, degradedReason: "provider unhealthy" };
    }
    const sessionId = `avatar-${++this.seq}`;
    this.sessions.set(sessionId, { request, bytes: 0, sdpAnswers: [], spokenTexts: [], interrupts: 0, ended: false });
    return { sessionId, transport: "webrtc", degraded: false, connection: { sdpOffer: "v=0", iceServers: [] } };
  }

  async feedAudio(sessionId: string, chunk: Uint8Array): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (session && !session.ended) session.bytes += chunk.byteLength;
  }

  async startSession(sessionId: string, sdpAnswer: string): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (session && !session.ended) {
      session.sdpAnswers.push(sdpAnswer);
    }
  }

  async sendText(sessionId: string, text: string): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (session && !session.ended) {
      session.spokenTexts.push(text);
    }
  }

  async interrupt(sessionId: string): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (session && !session.ended) session.interrupts += 1;
  }

  async end(sessionId: string): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (session) session.ended = true;
  }

  async health(): Promise<AvatarHealth> {
    return { healthy: this.healthy, provider: this.name, latencyMs: 1 };
  }
}
