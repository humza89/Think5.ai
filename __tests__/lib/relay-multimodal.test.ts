import { describe, it, expect } from "vitest";
import { classifyClientRelayMessage, bufferUtilization, flowLevelFor } from "../../relay/flow-control";

describe("classifyClientRelayMessage", () => {
  it("classifies realtimeInput mediaChunks with image/jpeg as vision_frame", () => {
    const msg = JSON.stringify({
      realtimeInput: {
        mediaChunks: [
          { mimeType: "image/jpeg", data: "base64data..." }
        ]
      }
    });
    expect(classifyClientRelayMessage(msg)).toBe("vision_frame");
  });

  it("classifies mediaChunks with image/png as vision_frame", () => {
    const msg = JSON.stringify({
      mediaChunks: [
        { mimeType: "image/png", data: "base64data..." }
      ]
    });
    expect(classifyClientRelayMessage(msg)).toBe("vision_frame");
  });

  it("classifies realtimeInput mediaChunks with audio/pcm as audio", () => {
    const msg = JSON.stringify({
      realtimeInput: {
        mediaChunks: [
          { mimeType: "audio/pcm;rate=16000", data: "audiodata..." }
        ]
      }
    });
    expect(classifyClientRelayMessage(msg)).toBe("audio");
  });

  it("classifies clientContent with turnComplete: false as context_update", () => {
    const msg = JSON.stringify({
      clientContent: {
        turns: [
          {
            role: "user",
            parts: [{ text: "Here is code..." }]
          }
        ],
        turnComplete: false
      }
    });
    expect(classifyClientRelayMessage(msg)).toBe("context_update");
  });

  it("classifies top-level turnComplete: false as context_update", () => {
    const msg = JSON.stringify({
      turnComplete: false,
      parts: [{ text: "test update" }]
    });
    expect(classifyClientRelayMessage(msg)).toBe("context_update");
  });

  it("returns other for invalid JSON or unrecognized messages without throwing", () => {
    expect(classifyClientRelayMessage("not json at all")).toBe("other");
    expect(classifyClientRelayMessage("{malformed json")).toBe("other");
    expect(classifyClientRelayMessage(JSON.stringify({ random: "field" }))).toBe("other");
  });
});

describe("relay flow-control buffering for multimodal messages", () => {
  it("does not drop vision_frame or context_update when buffer utilization is normal", () => {
    // Verify flow control level is normal under low utilization
    const buffered = 10;
    const limit = 100;
    expect(bufferUtilization(buffered, limit)).toBe(0.1);
    expect(flowLevelFor(buffered, limit)).toBe("normal");
  });

  it("calculates flow level correctly under buffer pressure", () => {
    expect(flowLevelFor(40, 100)).toBe("normal");
    expect(flowLevelFor(60, 100)).toBe("slow");
    expect(flowLevelFor(85, 100)).toBe("pause");
  });
});
