import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  SimliAvatarProvider,
  HeyGenAvatarProvider,
  TavusAvatarProvider,
  getAvatarProvider,
} from "@/lib/avatar/providers";
import { runAvatarProviderConformance } from "@/lib/contracts/conformance/avatar";
import { InMemoryAvatarProvider, NoAvatar } from "@/lib/contracts/avatar";

describe("Avatar Providers Conformance & Unit Tests", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.resetModules();
    process.env = { ...originalEnv };
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.unstubAllGlobals();
  });

  it("passes conformance for InMemoryAvatarProvider", async () => {
    const violations = await runAvatarProviderConformance(() => new InMemoryAvatarProvider());
    expect(violations).toEqual([]);
  });

  it("passes conformance for NoAvatar", async () => {
    const violations = await runAvatarProviderConformance(() => new NoAvatar());
    expect(violations).toEqual([]);
  });

  it("passes conformance for SimliAvatarProvider (without key -> degraded)", async () => {
    delete process.env.SIMLI_API_KEY;
    const violations = await runAvatarProviderConformance(() => new SimliAvatarProvider(""));
    expect(violations).toEqual([]);
  });

  it("passes conformance for HeyGenAvatarProvider (without key -> degraded)", async () => {
    delete process.env.HEYGEN_API_KEY;
    const violations = await runAvatarProviderConformance(() => new HeyGenAvatarProvider(""));
    expect(violations).toEqual([]);
  });

  it("passes conformance for TavusAvatarProvider (without key -> degraded)", async () => {
    delete process.env.TAVUS_API_KEY;
    const violations = await runAvatarProviderConformance(() => new TavusAvatarProvider(""));
    expect(violations).toEqual([]);
  });

  it("tests SimliAvatarProvider.createSession with mocked fetch", async () => {
    const mockFetch = vi.mocked(fetch);
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ sessionId: "simli-123", wsUrl: "wss://simli/ws", sessionToken: "token-abc", iceServers: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    const provider = new SimliAvatarProvider("test-simli-key", "face-1");
    const session = await provider.createSession({
      interviewId: "i-99",
      likenessId: "aria-default",
      language: "en",
      audioSource: "relay",
    });

    expect(session.sessionId).toBe("simli-123");
    expect(session.transport).toBe("webrtc");
    expect(session.degraded).toBe(false);
    expect(session.connection?.wsUrl).toBe("wss://simli/ws");
    expect(mockFetch).toHaveBeenCalledWith(
      "https://api.simli.ai/startAudioToVideoSession",
      expect.objectContaining({ method: "POST" })
    );
  });

  it("tests HeyGenAvatarProvider methods with mocked fetch", async () => {
    const mockFetch = vi.mocked(fetch);
    // createSession
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ data: { session_id: "hey-123", sdp: "v=0\r\no=..." } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );
    // startSession
    mockFetch.mockResolvedValueOnce(new Response(JSON.stringify({}), { status: 200 }));
    // sendText
    mockFetch.mockResolvedValueOnce(new Response(JSON.stringify({}), { status: 200 }));
    // interrupt
    mockFetch.mockResolvedValueOnce(new Response(JSON.stringify({}), { status: 200 }));
    // end
    mockFetch.mockResolvedValueOnce(new Response(JSON.stringify({}), { status: 200 }));

    const provider = new HeyGenAvatarProvider("test-heygen-key");
    const session = await provider.createSession({
      interviewId: "i-88",
      likenessId: "aria-default",
      language: "en",
      audioSource: "relay",
    });

    expect(session.sessionId).toBe("hey-123");
    expect(session.transport).toBe("webrtc");
    expect(session.connection?.sdpOffer).toBe("v=0\r\no=...");

    await provider.startSession!("hey-123", "v=0\r\nanswer...");
    await provider.sendText!("hey-123", "Hello candidate");
    await provider.interrupt("hey-123");
    await provider.end("hey-123");

    expect(mockFetch).toHaveBeenCalledTimes(5);
  });

  it("tests TavusAvatarProvider.createSession returning transport room and conversational_context", async () => {
    const mockFetch = vi.mocked(fetch);
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ conversation_id: "tav-123", conversation_url: "https://tavus.ai/room/123" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );
    // end
    mockFetch.mockResolvedValueOnce(new Response(JSON.stringify({}), { status: 200 }));

    const provider = new TavusAvatarProvider("test-tavus-key", "replica-1");
    const session = await provider.createSession({
      interviewId: "i-77",
      likenessId: "aria-default",
      language: "en",
      audioSource: "relay",
      conversationalContext: "Context test",
      customGreeting: "Greeting test",
    });

    expect(session.sessionId).toBe("tav-123");
    expect(session.transport).toBe("room");
    expect(session.connection?.roomUrl).toBe("https://tavus.ai/room/123");
    expect(session.connection?.sdpOffer).toBeUndefined();

    const callBody = JSON.parse(mockFetch.mock.calls[0][1]?.body as string);
    expect(callBody.conversational_context).toBe("Context test");
    expect(callBody.custom_greeting).toBe("Greeting test");

    await provider.end("tav-123");
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it("tests getAvatarProvider() priority order", () => {
    delete process.env.SIMLI_API_KEY;
    delete process.env.HEYGEN_API_KEY;
    delete process.env.TAVUS_API_KEY;
    expect(getAvatarProvider().name).toBe("none");

    process.env.TAVUS_API_KEY = "tav";
    expect(getAvatarProvider().name).toBe("tavus");

    process.env.HEYGEN_API_KEY = "hey";
    expect(getAvatarProvider().name).toBe("heygen");

    process.env.SIMLI_API_KEY = "sim";
    expect(getAvatarProvider().name).toBe("simli");
  });
});
