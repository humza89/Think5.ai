"use client";

/**
 * VoiceInterviewRoom — Mercor/Micro1-style immersive interview UI
 *
 * Full-screen candidate video, Think5 AI indicator in corner,
 * floating control bar, device selectors, transcript panel on right.
 */

import { useState, useEffect, useRef, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import Image from "next/image";
import {
  Mic,
  MicOff,
  PhoneOff,
  Send,
  Bot,
  User,
  MessageSquare,
  AlertTriangle,
  Pause,
  Play,
  Loader2,
  X,
  PanelRightOpen,
  Code2,
  PenTool,
} from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import {
  useVoiceInterview,
  type AISpeakingState,
  type TranscriptEntry,
} from "@/hooks/useVoiceInterview";
import { DeviceSelector } from "@/components/interview/DeviceSelector";
import { NetworkQualityIndicator } from "@/components/interview/NetworkQualityIndicator";
import { WhiteboardPanel } from "@/components/interview/WhiteboardPanel";
import { useMediaRecording } from "@/hooks/useMediaRecording";
import { supportId } from "@/lib/support-id";
import { apiFetch } from "@/lib/api-client";

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), { ssr: false });

// ── Props ──────────────────────────────────────────────────────────────

interface VoiceInterviewRoomProps {
  interviewId: string;
  candidateName: string;
  jobTitle: string;
  accessToken: string;
  durationMinutes?: number;
  companyName?: string | null;
  companyLogo?: string | null;
}

// ── Component ──────────────────────────────────────────────────────────

export function VoiceInterviewRoom({
  interviewId,
  candidateName,
  jobTitle,
  accessToken,
  durationMinutes = 30,
  companyName,
  companyLogo,
}: VoiceInterviewRoomProps) {
  const router = useRouter();

  // Video states
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Recording — full audio+video stream for useMediaRecording hook
  const [recordingStream, setRecordingStream] = useState<MediaStream | null>(null);

  // Reconnection state
  const [isReconnecting, setIsReconnecting] = useState(false);
  const prevConnectedRef = useRef(true);

  // UI states
  const [textInput, setTextInput] = useState("");
  const [showTextInput, setShowTextInput] = useState(false);
  const [showTranscript, setShowTranscript] = useState(true);
  const [activeWorkspace, setActiveWorkspace] = useState<"none" | "code" | "whiteboard">("none");
  const [codeLanguage, setCodeLanguage] = useState<"typescript" | "python" | "javascript">("typescript");
  const [codeValue, setCodeValue] = useState("// Write your solution here\n");
  const [timeLeft, setTimeLeft] = useState(durationMinutes * 60);
  const [showControls, setShowControls] = useState(true);
  const transcriptEndRef = useRef<HTMLDivElement>(null);
  const controlsTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Accessibility
  const [srAnnouncement, setSrAnnouncement] = useState("");
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [degradationBannerShown, setDegradationBannerShown] = useState(false);
  const degradationTimerRef = useRef<NodeJS.Timeout | null>(null);
  const draftKeyRef = useRef(`draft-response:${interviewId}`);

  // Voice interview hook
  const lastRequestIdRef = useRef<string>("");
  const {
    interviewState,
    aiState,
    transcript,
    isConnected,
    questionCount,
    connectionQuality,
    isReconnecting: voiceReconnecting,
    isPaused,
    reconnectPhase,
    durability,
    reconnectAttempt,
    reconnectMax,
    startInterview,
    endInterview,
    sendTextMessage,
    toggleMic,
    isMicEnabled,
    reconnect,
    pauseInterview,
    resumeInterview,
    fallbackToText,
    micIsSilent,
    retryVoice,
    lastRequestId,
  } = useVoiceInterview({
    interviewId,
    accessToken,
    onError: (error) => {
      // T12: quote a Support ID (interview + request id prefix) with every voice error.
      const id = supportId(interviewId, lastRequestIdRef.current || undefined);
      toast.error(error, id ? { description: `Support ID: ${id}` } : undefined);
    },
    onInterviewEnd: () => {
      toast.success("Interview completed! Generating your report...");
      // Finalize recording via hook (called from ref to avoid circular dep)
      finalizeRecordingRef.current?.();
      setTimeout(() => {
        router.push(`/candidate/interviews/${interviewId}/report`);
      }, 3000);
    },
  });

  useEffect(() => {
    lastRequestIdRef.current = lastRequestId;
  }, [lastRequestId]);

  // Recording hook — handles chunked upload, checksums, jitter, offline queue
  const {
    isRecording,
    recordingWarning,
    startRecording,
    stopRecording,
    finalizeRecording,
  } = useMediaRecording({
    interviewId,
    accessToken,
    stream: recordingStream,
  });

  // Ref to break circular dependency: onInterviewEnd needs finalizeRecording
  const finalizeRecordingRef = useRef<() => void>(() => {});
  finalizeRecordingRef.current = () => {
    const elapsed = durationMinutes * 60 - timeLeft;
    finalizeRecording(elapsed);
  };

  // Auto-show text input when voice falls back to text mode
  useEffect(() => {
    if (fallbackToText) setShowTextInput(true);
  }, [fallbackToText]);

  // ── Device switching handlers ──────────────────────────────────────
  const handleMicChange = useCallback(async (deviceId: string) => {
    try {
      // Get new mic stream
      const newStream = await navigator.mediaDevices.getUserMedia({
        audio: { deviceId: { exact: deviceId } },
      });
      // If there's an active MediaRecorder using audio, we'd need to restart it
      // For now, the voice hook handles mic through its own getUserMedia call
      // This primarily affects the next reconnect cycle
      toast.success("Microphone switched");
      newStream.getTracks().forEach((t) => t.stop()); // cleanup — hook will pick up on reconnect
    } catch {
      toast.error("Failed to switch microphone");
    }
  }, []);

  const handleCameraChange = useCallback(async (deviceId: string) => {
    try {
      // Stop old video tracks
      if (stream) {
        stream.getVideoTracks().forEach((t) => t.stop());
      }
      const newStream = await navigator.mediaDevices.getUserMedia({
        video: { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      setStream(newStream);
      if (videoRef.current) videoRef.current.srcObject = newStream;

      // Update recording stream's video track — restart recording with new stream
      if (isRecording && recordingStream) {
        const oldVideoTrack = recordingStream.getVideoTracks()[0];
        const newVideoTrack = newStream.getVideoTracks()[0];
        if (oldVideoTrack && newVideoTrack) {
          recordingStream.removeTrack(oldVideoTrack);
          recordingStream.addTrack(newVideoTrack.clone());
          oldVideoTrack.stop();
        }
      }

      toast.success("Camera switched");
    } catch {
      toast.error("Failed to switch camera");
    }
  }, [stream, isRecording, recordingStream]);

  const handleSpeakerChange = useCallback(async (deviceId: string) => {
    // setSinkId is only available on some browsers (Chrome/Edge)
    try {
      const audioElements = document.querySelectorAll("audio");
      for (const el of audioElements) {
        if ("setSinkId" in el) {
          await (el as HTMLAudioElement & { setSinkId: (id: string) => Promise<void> }).setSinkId(deviceId);
        }
      }
      toast.success("Speaker switched");
    } catch {
      toast.error("Speaker switching not supported in this browser");
    }
  }, []);

  // ── Auto-start ────────────────────────────────────────────────────
  useEffect(() => {
    if (interviewState === "IDLE") startInterview();
  }, [interviewState, startInterview]);

  // ── Reduced Motion ────────────────────────────────────────────────
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  // ── Screen Reader Announcements ─────────────────────────────────
  useEffect(() => {
    if (interviewState === "IN_PROGRESS") setSrAnnouncement("Interview started. Aria is ready.");
    else if (interviewState === "COMPLETED") setSrAnnouncement("Interview completed.");
  }, [interviewState]);

  useEffect(() => {
    if (aiState === "speaking") setSrAnnouncement("Aria is speaking.");
    else if (aiState === "listening") setSrAnnouncement("Aria is listening. You may respond now.");
  }, [aiState]);

  useEffect(() => {
    if (connectionQuality === "poor") setSrAnnouncement("Connection quality is poor.");
  }, [connectionQuality]);

  // ── Keyboard Shortcuts ──────────────────────────────────────────
  useEffect(() => {
    if (interviewState !== "IN_PROGRESS") return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea") return;
      switch (e.key) {
        case " ": e.preventDefault(); toggleMic(); break;
        case "Escape": e.preventDefault(); if (confirm("End the interview?")) endInterview(); break;
        case "t": case "T": e.preventDefault(); setShowTextInput((p) => !p); break;
        case "p": case "P": e.preventDefault(); isPaused ? resumeInterview() : pauseInterview(); break;
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [interviewState, isPaused, toggleMic, endInterview, pauseInterview, resumeInterview]);

  // ── Progressive Degradation ─────────────────────────────────────
  // Toast fires ONCE per session (no reset on "good") and only after 30s of persistent "poor"
  const poorNotifiedRef = useRef(false);
  const poorSinceRef = useRef<number | null>(null);
  useEffect(() => {
    if (connectionQuality === "poor") {
      // Track when quality first became poor
      if (!poorSinceRef.current) poorSinceRef.current = Date.now();
      // Only show toast if poor for 30+ consecutive seconds AND never shown before
      const poorDuration = Date.now() - poorSinceRef.current;
      if (poorDuration >= 30_000 && !poorNotifiedRef.current) {
        poorNotifiedRef.current = true; // Never resets — once per session
        toast.info("Connection quality degraded. Your responses are safely backed up.", { duration: 3000 });
      }
    } else if (connectionQuality === "good") {
      // Reset both timer and notification flag — allow re-notification on next degradation
      poorSinceRef.current = null;
      poorNotifiedRef.current = false;
    } else {
      // "fair" — reset timer but keep notification flag
      poorSinceRef.current = null;
    }
    if (connectionQuality === "fair" || connectionQuality === "poor") {
      if (!degradationTimerRef.current) {
        degradationTimerRef.current = setTimeout(() => setDegradationBannerShown(true), 10000);
      }
    } else {
      if (degradationTimerRef.current) { clearTimeout(degradationTimerRef.current); degradationTimerRef.current = null; }
      setDegradationBannerShown(false);
    }
    return () => { if (degradationTimerRef.current) clearTimeout(degradationTimerRef.current); };
  }, [connectionQuality]);

  // ── Draft Auto-Save ─────────────────────────────────────────────
  useEffect(() => {
    if (!showTextInput) return;
    const saved = localStorage.getItem(draftKeyRef.current);
    if (saved && !textInput) setTextInput(saved);
  }, [showTextInput]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!showTextInput || !textInput) return;
    const timeout = setTimeout(() => localStorage.setItem(draftKeyRef.current, textInput), 500);
    return () => clearTimeout(timeout);
  }, [textInput, showTextInput]);

  // ── Camera Setup ──────────────────────────────────────────────────
  useEffect(() => {
    let videoStream: MediaStream | null = null;
    let fullStream: MediaStream | null = null;
    const initCamera = async () => {
      try {
        // Video-only stream for preview
        videoStream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        setStream(videoStream);
        setCameraEnabled(true);

        // Full audio+video stream for recording hook
        fullStream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: true,
        });
        setRecordingStream(fullStream);
      } catch {
        toast.error("Camera access is required. Please enable your camera and refresh.");
      }
    };
    initCamera();
    return () => {
      if (videoStream) videoStream.getTracks().forEach((t) => t.stop());
      if (fullStream) fullStream.getTracks().forEach((t) => t.stop());
    };
  }, []);

  useEffect(() => {
    if (videoRef.current && stream) videoRef.current.srcObject = stream;
  }, [stream, interviewState]);

  // Auto-start recording when stream is ready
  useEffect(() => {
    if (recordingStream && !isRecording) startRecording();
  }, [recordingStream, isRecording, startRecording]);

  // ── Timer with 5-minute warning ─────────────────────────────────
  const fiveMinWarningShownRef = useRef(false);
  useEffect(() => {
    if (interviewState !== "IN_PROGRESS") return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 0) { endInterview(); return 0; }
        // 5-minute warning toast (show once)
        if (prev === 300 && !fiveMinWarningShownRef.current) {
          fiveMinWarningShownRef.current = true;
          toast.warning("5 minutes remaining — start wrapping up your answers.", { duration: 8000 });
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [interviewState, endInterview]);

  // ── Auto-scroll transcript ─────────────────────────────────────
  useEffect(() => { transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [transcript]);

  // ── Reconnection Detection ────────────────────────────────────
  useEffect(() => {
    if (interviewState !== "IN_PROGRESS") return;
    if (!isConnected && prevConnectedRef.current) { setIsReconnecting(true); }
    else if (isConnected && !prevConnectedRef.current) { setIsReconnecting(false); toast.success("Connection restored"); }
    prevConnectedRef.current = isConnected;
  }, [isConnected, interviewState]);

  // ── Auto-hide controls ────────────────────────────────────────
  const resetControlsTimer = useCallback(() => {
    setShowControls(true);
    if (controlsTimerRef.current) clearTimeout(controlsTimerRef.current);
    controlsTimerRef.current = setTimeout(() => setShowControls(false), 5000);
  }, []);

  useEffect(() => {
    if (interviewState !== "IN_PROGRESS") return;
    resetControlsTimer();
    const handleMove = () => resetControlsTimer();
    window.addEventListener("mousemove", handleMove);
    return () => {
      window.removeEventListener("mousemove", handleMove);
      if (controlsTimerRef.current) clearTimeout(controlsTimerRef.current);
    };
  }, [interviewState, resetControlsTimer]);

  // ── Recording ────────────────────────────────────────────────────
  // Recording is handled by useMediaRecording hook (auth headers, checksums,
  // jitter, IndexedDB offline queue). See hooks/useMediaRecording.ts.

  const toggleCamera = useCallback(() => {
    if (stream) {
      stream.getVideoTracks().forEach((t) => { t.enabled = !t.enabled; });
      setCameraEnabled((p) => !p);
    }
  }, [stream]);

  const handleTextSubmit = () => {
    if (!textInput.trim()) return;
    sendTextMessage(textInput.trim());
    setTextInput("");
    localStorage.removeItem(draftKeyRef.current);
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const elapsedSeconds = durationMinutes * 60 - timeLeft;
  const formatElapsed = (s: number) => {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return h > 0
      ? `${h}:${m.toString().padStart(2, "0")}:${sec.toString().padStart(2, "0")}`
      : `${m.toString().padStart(2, "0")}:${sec.toString().padStart(2, "0")}`;
  };

  // ── Loading / Completed states ────────────────────────────────

  if (interviewState === "IDLE" || interviewState === "CONNECTING") {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-950">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-blue-500 mx-auto mb-4" />
          <p className="text-sm text-gray-400">Connecting to Aria...</p>
        </div>
      </div>
    );
  }

  // F9: ERROR state UI — show recovery card
  if (interviewState === "ERROR") {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-950">
        <Card className="max-w-md p-8 text-center bg-gray-900 border-gray-800">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-500/10">
            <AlertTriangle className="h-8 w-8 text-red-500" />
          </div>
          <h2 className="text-xl font-semibold text-white">Something Went Wrong</h2>
          <p className="mt-2 text-sm text-gray-400">
            The interview encountered an error. You can try reconnecting or contact support.
          </p>
          <div className="mt-6 flex flex-col gap-3">
            <Button onClick={() => retryVoice()} className="w-full" size="lg">
              Retry Connection
            </Button>
            <Button onClick={() => window.location.reload()} variant="outline" className="w-full" size="lg">
              Refresh Page
            </Button>
            <a href="mailto:support@think5.io" className="text-sm text-gray-500 hover:text-gray-300 transition-colors">
              Contact Support
            </a>
          </div>
        </Card>
      </div>
    );
  }

  if (interviewState === "COMPLETED") {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-950">
        <Card className="max-w-md p-8 text-center bg-gray-900 border-gray-800">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-500/10">
            <Bot className="h-8 w-8 text-green-500" />
          </div>
          <h2 className="text-xl font-semibold text-white">Interview Complete!</h2>
          <p className="mt-2 text-sm text-gray-400">
            Thank you, {candidateName}. Your report is being generated.
          </p>
          <div className="mt-4">
            <div className="h-1 overflow-hidden rounded-full bg-gray-800">
              <div className="h-full animate-pulse rounded-full bg-blue-500" style={{ width: "60%" }} />
            </div>
          </div>
        </Card>
      </div>
    );
  }

  // ── Active Interview Layout ───────────────────────────────────

  return (
    <div className="flex h-screen bg-gray-950 overflow-hidden">
      {/* Screen reader announcements */}
      <div aria-live="assertive" aria-atomic="true" className="sr-only">{srAnnouncement}</div>

      {/* ── Optional Left Split Workspace (Code Editor / Whiteboard) ── */}
      {activeWorkspace !== "none" && (
        <div className="flex w-[46%] min-w-[380px] flex-col border-r border-white/10 bg-[#0a0a0a]">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5 bg-[#111]">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setActiveWorkspace("code")}
                className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  activeWorkspace === "code" ? "bg-indigo-600 text-white" : "text-zinc-400 hover:text-white"
                }`}
              >
                <Code2 className="h-3.5 w-3.5" /> Code Editor
              </button>
              <button
                onClick={() => setActiveWorkspace("whiteboard")}
                className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  activeWorkspace === "whiteboard" ? "bg-indigo-600 text-white" : "text-zinc-400 hover:text-white"
                }`}
              >
                <PenTool className="h-3.5 w-3.5" /> Whiteboard
              </button>
              {activeWorkspace === "code" && (
                <select
                  value={codeLanguage}
                  onChange={(e) => setCodeLanguage(e.target.value as "typescript" | "python" | "javascript")}
                  className="ml-2 rounded bg-zinc-900 border border-zinc-700 px-2 py-1 text-xs text-zinc-200"
                >
                  <option value="typescript">TypeScript</option>
                  <option value="python">Python</option>
                  <option value="javascript">JavaScript</option>
                </select>
              )}
            </div>
            <button
              onClick={() => setActiveWorkspace("none")}
              className="rounded-md p-1 text-zinc-400 hover:text-white transition-colors"
              title="Close workspace"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 overflow-hidden">
            {activeWorkspace === "code" ? (
              <MonacoEditor
                height="100%"
                language={codeLanguage}
                theme="vs-dark"
                value={codeValue}
                onChange={(val) => setCodeValue(val ?? "")}
                options={{ minimap: { enabled: false }, fontSize: 13 }}
              />
            ) : (
              <WhiteboardPanel
                onSnapshotChange={(snapshot) => {
                  apiFetch(`/api/interviews/${interviewId}/whiteboard`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ accessToken, snapshot }),
                  }).catch(() => {});
                }}
              />
            )}
          </div>
        </div>
      )}

      {/* ── Main Video Area ── */}
      <div className="relative flex-1 flex flex-col">

        {/* Alert banners (overlaid on top of video) */}
        <div className="absolute top-0 left-0 right-0 z-30 flex flex-col">
          {voiceReconnecting && (
            <div className="flex items-center justify-between gap-2 bg-orange-500/90 px-4 py-2 text-sm text-white">
              <div className="flex items-center gap-2">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>
                  {reconnectPhase === "checking" && "Checking connection..."}
                  {reconnectPhase === "restoring" && "Restoring session..."}
                  {reconnectPhase === "verifying" && "Verifying transcript..."}
                  {reconnectPhase === "recovering" && `Reconnecting (${reconnectAttempt}/${reconnectMax})...`}
                  {reconnectPhase === "re-synced" && "Re-synced! Resuming..."}
                  {reconnectPhase === "resume-failed" && "Reconnect failed."}
                  {!reconnectPhase && "Reconnecting..."}
                </span>
                <span className="text-xs text-white/70">Your responses are safely backed up.</span>
              </div>
              <div className="flex gap-2">
                <button onClick={reconnect} className="underline text-xs">Retry</button>
                <button onClick={() => setShowTextInput(true)} className="underline text-xs">Text Mode</button>
              </div>
            </div>
          )}
          {durability === "postgres" && !voiceReconnecting && (
            <div className="flex items-center gap-2 bg-amber-500/80 px-4 py-2 text-sm text-white" data-testid="reduced-resilience-banner">
              <AlertTriangle className="h-4 w-4" />
              <span>Reduced resilience: the live session cache is unavailable. Your answers are still being saved.</span>
            </div>
          )}
          {micIsSilent && isMicEnabled && interviewState === "IN_PROGRESS" && (
            <div className="flex items-center gap-2 bg-red-500/90 px-4 py-2 text-sm text-white">
              <AlertTriangle className="h-4 w-4" />
              Mic appears muted — check your mic settings
            </div>
          )}
          {degradationBannerShown && connectionQuality === "poor" && (
            <div className="flex items-center gap-2 bg-orange-500/80 px-4 py-2 text-sm text-white">
              <AlertTriangle className="h-4 w-4" />
              Connection unstable. Consider text mode.
            </div>
          )}
          {fallbackToText && (
            <div className="flex items-center justify-between gap-2 bg-blue-500/90 px-4 py-2 text-sm text-white">
              <span>Voice unavailable after {reconnectMax} reconnect attempts. Continue via text below.</span>
              <button onClick={() => retryVoice()} className="underline text-xs font-medium hover:text-white/80">
                Retry Voice
              </button>
            </div>
          )}
          {/* F7: Recording upload warning banner */}
          {recordingWarning && (
            <div className="flex items-center gap-2 bg-yellow-500/90 px-4 py-2 text-sm text-white">
              <AlertTriangle className="h-4 w-4" />
              Recording upload issues — some segments may not be saved.
            </div>
          )}
        </div>

        {/* Full-screen candidate video */}
        <div className="relative flex-1 bg-gray-900 overflow-hidden">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="absolute inset-0 w-full h-full object-cover"
          />
          {!cameraEnabled && (
            <div className="absolute inset-0 flex items-center justify-center bg-gray-900">
              <div className="text-center">
                <User className="mx-auto h-16 w-16 text-gray-600" />
                <p className="mt-3 text-sm text-gray-500">Camera off</p>
              </div>
            </div>
          )}

          {/* Company branding — top left when present */}
          {companyName && (
            <div className="absolute top-4 left-4 z-30 flex items-center gap-2 rounded-full bg-black/60 backdrop-blur-sm px-3 py-1.5">
              {companyLogo && (
                <img src={companyLogo} alt={companyName} className="h-5 w-5 rounded-full object-cover" />
              )}
              <span className="text-xs text-white/80 font-medium">{companyName}</span>
            </div>
          )}

          {/* Recording indicator — top left (shifts right when branding present) */}
          {interviewState === "IN_PROGRESS" && (
            <div className="absolute top-4 left-4 z-20 flex items-center gap-2 rounded-full bg-black/60 backdrop-blur-sm px-3 py-1.5">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-500" />
              </span>
              <span className="text-xs text-white/90 font-medium">REC</span>
              <span className="text-xs text-white/60 tabular-nums">{formatElapsed(elapsedSeconds)}</span>
            </div>
          )}

          {/* Timer + Question count — top right */}
          <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
            <div className={`rounded-full px-3 py-1.5 text-xs tabular-nums font-medium backdrop-blur-sm ${
              timeLeft < 300 ? "bg-red-500/80 text-white" : "bg-black/60 text-white/90"
            }`}>
              {formatTime(timeLeft)} left
            </div>
            <div className="rounded-full bg-black/60 backdrop-blur-sm px-3 py-1.5 text-xs text-white/90 font-medium">
              Q{questionCount}
            </div>
            {/* Toggle transcript button */}
            {!showTranscript && (
              <button
                onClick={() => setShowTranscript(true)}
                className="rounded-full bg-black/60 backdrop-blur-sm p-2 text-white/70 hover:text-white transition-colors"
                title="Show transcript"
              >
                <PanelRightOpen className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Think5 AI Indicator — bottom left (like Micro1's "m." logo) */}
          <div className="absolute bottom-24 left-4 z-20">
            <AriaIndicator state={aiState} reducedMotion={prefersReducedMotion} />
          </div>

          {/* Candidate name — bottom right */}
          <div className="absolute bottom-24 right-4 z-20 flex items-center gap-2 rounded-full bg-black/60 backdrop-blur-sm px-3 py-1.5">
            <span className="text-sm text-white font-medium">{candidateName}</span>
            <span className="flex gap-0.5">
              <span className="h-1 w-1 rounded-full bg-white/50" />
              <span className="h-1 w-1 rounded-full bg-white/50" />
              <span className="h-1 w-1 rounded-full bg-white/50" />
            </span>
          </div>

          {/* ── Floating Control Bar — bottom center ── */}
          <div
            className={`absolute bottom-0 left-0 right-0 z-20 transition-all duration-300 ${
              showControls ? "translate-y-0 opacity-100" : "translate-y-full opacity-0"
            }`}
            onMouseEnter={() => setShowControls(true)}
          >
            <div className="mx-auto max-w-3xl px-4 pb-4">
              <div className="flex items-center justify-between rounded-2xl bg-black/70 backdrop-blur-xl border border-white/10 px-4 py-3">
                {/* Left: Device selectors */}
                <DeviceSelector
                  onMicChange={handleMicChange}
                  onCameraChange={handleCameraChange}
                  onSpeakerChange={handleSpeakerChange}
                />

                {/* Center: Control buttons */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={toggleMic}
                    className={`flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
                      isMicEnabled
                        ? "bg-white/10 hover:bg-white/20 text-white"
                        : "bg-red-500 hover:bg-red-600 text-white"
                    }`}
                    title={isMicEnabled ? "Mute mic (Space)" : "Unmute mic (Space)"}
                  >
                    {isMicEnabled ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
                  </button>

                  <button
                    onClick={pauseInterview}
                    className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
                    title="Pause (P)"
                  >
                    <Pause className="h-5 w-5" />
                  </button>

                  <button
                    onClick={() => setShowTextInput((p) => !p)}
                    className={`flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
                      showTextInput
                        ? "bg-blue-500 text-white"
                        : "bg-white/10 hover:bg-white/20 text-white"
                    }`}
                    title="Text mode (T)"
                  >
                    <MessageSquare className="h-5 w-5" />
                  </button>

                  <button
                    onClick={() => setActiveWorkspace((w) => (w === "code" ? "none" : "code"))}
                    className={`flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
                      activeWorkspace === "code"
                        ? "bg-indigo-500 text-white"
                        : "bg-white/10 hover:bg-white/20 text-white"
                    }`}
                    title="Toggle Code Editor"
                  >
                    <Code2 className="h-5 w-5" />
                  </button>

                  <button
                    onClick={() => setActiveWorkspace((w) => (w === "whiteboard" ? "none" : "whiteboard"))}
                    className={`flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
                      activeWorkspace === "whiteboard"
                        ? "bg-indigo-500 text-white"
                        : "bg-white/10 hover:bg-white/20 text-white"
                    }`}
                    title="Toggle Whiteboard"
                  >
                    <PenTool className="h-5 w-5" />
                  </button>

                  <button
                    onClick={() => { if (confirm("End the interview?")) endInterview(); }}
                    className="flex h-11 w-11 items-center justify-center rounded-full bg-red-500 hover:bg-red-600 text-white transition-colors"
                    title="End interview (Esc)"
                  >
                    <PhoneOff className="h-5 w-5" />
                  </button>
                </div>

                {/* Right: Network quality indicator */}
                <NetworkQualityIndicator quality={connectionQuality} />
              </div>
            </div>
          </div>

          {/* Text input bar (shown above control bar when active) */}
          {showTextInput && (
            <div className="absolute bottom-20 left-0 right-0 z-20 px-4">
              <div className="mx-auto max-w-2xl">
                <div className="flex gap-2 rounded-xl bg-black/70 backdrop-blur-xl border border-white/10 p-2">
                  <Input
                    value={textInput}
                    onChange={(e) => setTextInput(e.target.value)}
                    placeholder="Type your response..."
                    onKeyDown={(e) => e.key === "Enter" && handleTextSubmit()}
                    className="bg-transparent border-0 text-white placeholder:text-white/40 focus-visible:ring-0"
                  />
                  <Button onClick={handleTextSubmit} size="icon" variant="ghost" className="text-white hover:bg-white/10">
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Pause Overlay with countdown */}
        {isPaused && (
          <PauseOverlay resumeInterview={resumeInterview} />
        )}
      </div>

      {/* ── Transcript Panel — Right Side ── */}
      {showTranscript && (
        <div className="flex w-[340px] flex-col border-l border-white/10 bg-gray-950">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <h3 className="text-sm font-medium text-white">Live Transcript</h3>
            <button
              onClick={() => setShowTranscript(false)}
              className="rounded-md p-1 text-gray-500 hover:text-gray-300 transition-colors"
              title="Close transcript"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Transcript content */}
          <div
            className="flex-1 overflow-y-auto p-4 space-y-4"
            role="log"
            aria-live="polite"
            aria-label="Interview transcript"
          >
            {transcript
              .filter((entry) => entry.role === "interviewer")
              .map((entry, i) => (
              <TranscriptBubble key={i} entry={entry} candidateName={candidateName} />
            ))}
            {aiState === "thinking" && (
              <div className="flex items-center gap-2 text-xs text-gray-500">
                <div className="flex gap-1">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-500" style={{ animationDelay: "0ms" }} />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-500" style={{ animationDelay: "150ms" }} />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-500" style={{ animationDelay: "300ms" }} />
                </div>
                Aria is thinking...
              </div>
            )}
            <div ref={transcriptEndRef} />
          </div>
        </div>
      )}
    </div>
  );
}

// ── Think5 AI Indicator (corner avatar like Micro1's "m.") ──────────

function AriaIndicator({ state, reducedMotion = false }: { state: AISpeakingState; reducedMotion?: boolean }) {
  const isSpeaking = state === "speaking";
  const isThinking = state === "thinking";

  const glowStyle: React.CSSProperties = isSpeaking
    ? {
        boxShadow:
          "0 0 20px 5px rgba(59,130,246,0.6), 0 0 60px 20px rgba(59,130,246,0.3), 0 0 120px 40px rgba(59,130,246,0.15)",
        transition: "box-shadow 0.5s ease",
      }
    : isThinking
    ? {
        boxShadow:
          "0 0 15px 5px rgba(59,130,246,0.3), 0 0 40px 15px rgba(59,130,246,0.15)",
        transition: "box-shadow 0.5s ease",
      }
    : {
        boxShadow: "none",
        transition: "box-shadow 0.5s ease",
      };

  return (
    <div role="img" aria-label={`Aria is ${state}`}>
      <div
        className={`relative flex h-24 w-24 items-center justify-center rounded-full bg-white overflow-hidden ${
          isThinking && !reducedMotion ? "animate-pulse" : ""
        }`}
        style={glowStyle}
      >
        <Image
          src="/Logos/think5 logo.png"
          alt="Think5 AI"
          width={200}
          height={200}
          unoptimized
          className="w-[80%] h-auto object-contain"
        />
      </div>
    </div>
  );
}

// ── Pause Overlay with countdown ──────────────────────────────────────

function PauseOverlay({ resumeInterview }: { resumeInterview: () => Promise<void> }) {
  const PAUSE_TIMEOUT_S = 10 * 60; // 10 minutes
  const [pauseElapsed, setPauseElapsed] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setPauseElapsed((p) => p + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const remaining = Math.max(0, PAUSE_TIMEOUT_S - pauseElapsed);
  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  const urgency = remaining < 120; // Last 2 minutes

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
      <Card className="max-w-sm p-8 text-center bg-gray-900 border-gray-800">
        <Pause className="mx-auto h-12 w-12 text-gray-400 mb-4" />
        <h2 className="text-xl font-semibold text-white mb-2">Interview Paused</h2>
        <div className={`text-2xl font-mono tabular-nums mb-2 ${urgency ? "text-red-400" : "text-gray-300"}`}>
          {minutes}:{seconds.toString().padStart(2, "0")}
        </div>
        <p className={`text-sm mb-6 ${urgency ? "text-red-400" : "text-gray-400"}`}>
          {urgency ? "Hurry — interview auto-cancels soon!" : "Auto-cancels when timer reaches 0:00."}
        </p>
        <Button onClick={resumeInterview} className="w-full" size="lg" autoFocus>
          <Play className="h-4 w-4 mr-2" />
          Resume
        </Button>
      </Card>
    </div>
  );
}

// ── Transcript Bubble (Micro1-style) ─────────────────────────────────

function TranscriptBubble({ entry, candidateName }: { entry: TranscriptEntry; candidateName: string }) {
  if (entry.content === "__turn_complete__") return null;
  const isAria = entry.role === "interviewer";

  return (
    <div className={`flex flex-col ${isAria ? "items-start" : "items-end"}`}>
      {/* Name label */}
      <span className={`text-xs font-medium mb-1 ${isAria ? "text-gray-400" : "text-blue-400"}`}>
        {isAria ? "Aria" : candidateName}
      </span>
      {/* Bubble */}
      <div className={`max-w-[90%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed ${
        isAria
          ? "bg-gray-800/80 text-gray-200"
          : "bg-blue-600/80 text-white"
      }`}>
        {entry.content}
      </div>
    </div>
  );
}
