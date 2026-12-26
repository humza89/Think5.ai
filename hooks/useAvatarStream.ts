"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { apiFetch } from "@/lib/api-client";

export interface UseAvatarStreamOptions {
  interviewId: string;
  accessToken?: string;
  enabled?: boolean;
}

export function useAvatarStream({ interviewId, accessToken, enabled = true }: UseAvatarStreamOptions) {
  const [videoStream, setVideoStream] = useState<MediaStream | null>(null);
  const [roomUrl, setRoomUrl] = useState<string | null>(null);
  const [providerName, setProviderName] = useState<string | null>(null);
  const [degraded, setDegraded] = useState<boolean>(false);
  
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const sessionIdRef = useRef<string | null>(null);

  const endSession = useCallback(async () => {
    const sessionId = sessionIdRef.current;
    if (sessionId && interviewId) {
      try {
        await apiFetch(`/api/interviews/${interviewId}/avatar-session`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId, action: "end", accessToken }),
        });
      } catch (err) {
        console.error("Failed to end avatar session:", err);
      }
    }
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setVideoStream(null);
    setRoomUrl(null);
    sessionIdRef.current = null;
  }, [interviewId, accessToken]);

  const interrupt = useCallback(async () => {
    const sessionId = sessionIdRef.current;
    if (sessionId && interviewId) {
      try {
        await apiFetch(`/api/interviews/${interviewId}/avatar-session`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId, action: "interrupt", accessToken }),
        });
      } catch (err) {
        console.error("Failed to interrupt avatar session:", err);
      }
    }
  }, [interviewId, accessToken]);

  const speakText = useCallback(async (text: string) => {
    const sessionId = sessionIdRef.current;
    if (sessionId && interviewId && text) {
      try {
        await apiFetch(`/api/interviews/${interviewId}/avatar-session`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId, action: "speak", text, accessToken }),
        });
      } catch (err) {
        console.error("Failed to speak text via avatar session:", err);
      }
    }
  }, [interviewId, accessToken]);

  const sendAudioChunk = useCallback((pcm16k: Uint8Array) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(pcm16k);
    }
  }, []);

  useEffect(() => {
    if (!enabled || !interviewId) return;

    let isMounted = true;

    async function initAvatar() {
      try {
        const res = await apiFetch(`/api/interviews/${interviewId}/avatar-session`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ accessToken }),
        });

        if (!isMounted) return;
        if (!res.ok) {
          throw new Error(`Avatar session init failed: ${res.status}`);
        }

        const data = (await res.json()) as {
          fallbackToAnimated?: boolean;
          provider?: string;
          session?: {
            sessionId: string;
            transport: string;
            degraded?: boolean;
            connection?: {
              sdpOffer?: string;
              iceServers?: RTCIceServer[];
              roomUrl?: string;
              wsUrl?: string;
              sessionToken?: string;
            };
          };
        };

        if (data.fallbackToAnimated || data.session?.degraded || data.session?.transport === "none" || !data.session) {
          setDegraded(true);
          setVideoStream(null);
          setRoomUrl(null);
          setProviderName(data.provider || "animated");
          return;
        }

        setProviderName(data.provider || "webrtc");
        sessionIdRef.current = data.session.sessionId;

        const transport = data.session.transport;
        const conn = data.session.connection || {};

        if (transport === "room" && conn.roomUrl) {
          setRoomUrl(conn.roomUrl);
          setDegraded(false);
          return;
        }

        if (transport === "webrtc" && conn.wsUrl) {
          // Simli WebSocket connection
          const ws = new WebSocket(conn.wsUrl);
          wsRef.current = ws;
          ws.onopen = () => {
            if (conn.sessionToken) {
              ws.send(JSON.stringify({ type: "auth", token: conn.sessionToken }));
            }
          };
          setDegraded(false);
          return;
        }

        if (transport === "webrtc" && conn.sdpOffer) {
          if (typeof RTCPeerConnection === "undefined") {
            setDegraded(true);
            setVideoStream(null);
            return;
          }

          const pc = new RTCPeerConnection({
            iceServers: conn.iceServers || [{ urls: ["stun:stun.l.google.com:19302"] }],
          });
          pcRef.current = pc;

          const remoteStream = new MediaStream();
          pc.ontrack = (event) => {
            event.streams[0].getTracks().forEach((track) => {
              remoteStream.addTrack(track);
            });
            setVideoStream(remoteStream);
          };

          await pc.setRemoteDescription(new RTCSessionDescription({ type: "offer", sdp: conn.sdpOffer }));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);

          await apiFetch(`/api/interviews/${interviewId}/avatar-session`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              sessionId: data.session.sessionId,
              action: "answer",
              sdpAnswer: answer.sdp,
              accessToken,
            }),
          });
          setDegraded(false);
        } else {
          setDegraded(true);
        }
      } catch (err) {
        console.error("WebRTC/Room avatar connection error:", err);
        if (isMounted) {
          setDegraded(true);
          setVideoStream(null);
          setRoomUrl(null);
        }
      }
    }

    initAvatar();

    return () => {
      isMounted = false;
      if (pcRef.current) {
        pcRef.current.close();
        pcRef.current = null;
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [interviewId, accessToken, enabled]);

  return {
    videoStream,
    roomUrl,
    providerName,
    degraded,
    speakText,
    sendAudioChunk,
    interrupt,
    endSession,
  };
}
