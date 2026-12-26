import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createCompositeStream } from "../../hooks/useCompositeRecorder";

class MockMediaStreamTrack {
  kind = "audio";
  enabled = true;
  stop = vi.fn();
}

class MockMediaStream {
  tracks: MockMediaStreamTrack[];
  constructor(tracks: MockMediaStreamTrack[] = []) {
    this.tracks = tracks;
  }
  getTracks() {
    return this.tracks;
  }
  getAudioTracks() {
    return this.tracks.filter((t) => t.kind === "audio");
  }
  getVideoTracks() {
    return this.tracks.filter((t) => t.kind === "video");
  }
  addTrack(track: MockMediaStreamTrack) {
    this.tracks.push(track);
  }
}

class MockAudioContext {
  state = "running";
  createMediaStreamDestination = vi.fn().mockReturnValue({
    stream: new MockMediaStream([new MockMediaStreamTrack()]),
  });
  createMediaStreamSource = vi.fn().mockReturnValue({
    connect: vi.fn(),
    disconnect: vi.fn(),
  });
  close = vi.fn().mockResolvedValue(undefined);
}

describe("CompositeRecorder / createCompositeStream", () => {
  let originalAudioContext: unknown;
  let originalMediaStream: unknown;

  beforeEach(() => {
    originalAudioContext = (globalThis as unknown as { AudioContext?: unknown }).AudioContext;
    originalMediaStream = (globalThis as unknown as { MediaStream?: unknown }).MediaStream;
    (globalThis as unknown as { AudioContext: unknown }).AudioContext = MockAudioContext;
    (globalThis as unknown as { MediaStream: unknown }).MediaStream = MockMediaStream;
  });

  afterEach(() => {
    if (originalAudioContext !== undefined) {
      (globalThis as unknown as { AudioContext: unknown }).AudioContext = originalAudioContext;
    } else {
      delete (globalThis as unknown as { AudioContext?: unknown }).AudioContext;
    }
    if (originalMediaStream !== undefined) {
      (globalThis as unknown as { MediaStream: unknown }).MediaStream = originalMediaStream;
    } else {
      delete (globalThis as unknown as { MediaStream?: unknown }).MediaStream;
    }
    vi.clearAllMocks();
  });

  it("mixes both webcamStream and ariaAudioStream when both are provided", () => {
    const webcamStream = new MockMediaStream([Object.assign(new MockMediaStreamTrack(), { kind: "audio" })]) as unknown as MediaStream;
    const ariaAudioStream = new MockMediaStream([Object.assign(new MockMediaStreamTrack(), { kind: "audio" })]) as unknown as MediaStream;

    const { stream, cleanup } = createCompositeStream({
      webcamStream,
      ariaAudioStream,
    });

    expect(stream).not.toBeNull();
    const audioTracks = stream?.getAudioTracks();
    expect(audioTracks?.length).toBe(1);

    expect(() => cleanup()).not.toThrow();
    expect(() => cleanup()).not.toThrow();
  });

  it("falls back gracefully when only webcamStream is provided", () => {
    const webcamStream = new MockMediaStream([Object.assign(new MockMediaStreamTrack(), { kind: "audio" })]) as unknown as MediaStream;

    const { stream, cleanup } = createCompositeStream({
      webcamStream,
    });

    expect(stream).not.toBeNull();
    expect(() => cleanup()).not.toThrow();
  });

  it("handles null / empty streams cleanly without throwing", () => {
    const { stream, cleanup } = createCompositeStream({
      webcamStream: null,
      ariaAudioStream: null,
      screenShareStream: null,
    });

    expect(stream).toBeNull();
    expect(() => cleanup()).not.toThrow();
  });
});
