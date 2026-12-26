"use client";

import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Camera, Mic, Wifi, CheckCircle2, XCircle, AlertCircle, Volume2, Monitor, Briefcase, Clock, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api-client";

interface PreCheckProps {
  onComplete: () => void;
  interviewId?: string;
  accessToken?: string;
  jobTitle?: string;
  durationMinutes?: number;
  strictProctoring?: boolean;
}

export function InterviewPreCheck({
  onComplete,
  interviewId,
  accessToken,
  jobTitle = "Technical Interview",
  durationMinutes = 30,
  strictProctoring = false,
}: PreCheckProps) {
  const [camera, setCamera] = useState<"pending" | "pass" | "fail">("pending");
  const [mic, setMic] = useState<"pending" | "pass" | "fail">("pending");
  const [network, setNetwork] = useState<"pending" | "pass" | "fail">("pending");
  const [isChecking, setIsChecking] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  
  // Mic live meter & speaker test states
  const [micLevel, setMicLevel] = useState(0);
  const [isTestingSpeaker, setIsTestingSpeaker] = useState(false);
  const [isExtendedDisplay, setIsExtendedDisplay] = useState<boolean | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number | null>(null);

  const runChecks = async () => {
    setIsChecking(true);
    setCamera("pending");
    setMic("pending");
    setNetwork("pending");

    // 1. Network Latency & Speed Check
    const isOnline = navigator.onLine;
    if (!isOnline) {
      setNetwork("fail");
      toast.error("Network connection failed. You are offline.");
      setIsChecking(false);
      return;
    }

    try {
      const startTime = performance.now();
      const res = await apiFetch("/api/v1/health?speedtest=true", { cache: "no-store" });
      const endTime = performance.now();
      const latency = endTime - startTime;

      if (!res.ok || latency >= 600) {
        setNetwork("fail");
        toast.error(latency >= 600 ? "Connection latency too high for Voice AI." : "Bandwidth checks failed.");
        setIsChecking(false);
        return;
      }
      setNetwork("pass");
    } catch {
      setNetwork("fail");
      toast.error("Network connection unstable or blocked by firewall.");
      setIsChecking(false);
      return;
    }

    // 2. Camera & Mic Check via getUserMedia + WebAudio AnalyserNode
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      setStream(mediaStream);

      const videoTrack = mediaStream.getVideoTracks()[0];
      setCamera(videoTrack && videoTrack.enabled ? "pass" : "fail");

      const audioTrack = mediaStream.getAudioTracks()[0];
      setMic(audioTrack && audioTrack.enabled ? "pass" : "fail");

      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }

      // Setup WebAudio AnalyserNode for live mic level meter
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioCtx = new AudioCtx();
      audioContextRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(mediaStream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      analyserRef.current = analyser;

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      const updateMeter = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(dataArray);
        const sum = dataArray.reduce((acc, val) => acc + val, 0);
        const avg = sum / dataArray.length;
        setMicLevel(Math.min(100, Math.round((avg / 128) * 100)));
        animFrameRef.current = requestAnimationFrame(updateMeter);
      };
      updateMeter();

      // 3. Single-monitor / screen check
      if (window.screen && "isExtended" in window.screen) {
        setIsExtendedDisplay((window.screen as Screen & { isExtended?: boolean }).isExtended ?? false);
      }
    } catch (err) {
      console.error("Device access denied or failed", err);
      setCamera("fail");
      setMic("fail");
      toast.error("Please allow camera and microphone permissions to proceed.");
    } finally {
      setIsChecking(false);
    }
  };

  useEffect(() => {
    runChecks();
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (audioContextRef.current) {
        audioContextRef.current.close().catch(() => {});
      }
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Speaker Test Chime (WebAudio sine tone)
  const testSpeaker = () => {
    try {
      setIsTestingSpeaker(true);
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(523.25, ctx.currentTime); // C5 note
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.0);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 1.0);

      setTimeout(() => {
        setIsTestingSpeaker(false);
        toast.success("Speaker test chime played successfully.");
      }, 1000);
    } catch {
      setIsTestingSpeaker(false);
      toast.error("Failed to play speaker chime.");
    }
  };

  const allPassed = camera === "pass" && mic === "pass" && network === "pass";

  const handleStart = async () => {
    if (interviewId && accessToken) {
      try {
        await apiFetch(`/api/interviews/${interviewId}/validate`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ accessToken, action: "readiness_verified" }),
        });
      } catch {
        // Non-blocking
      }
    }
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    if (audioContextRef.current) audioContextRef.current.close().catch(() => {});
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
    }
    onComplete();
  };

  const getStatusIcon = (status: "pending" | "pass" | "fail") => {
    if (status === "pending") return <AlertCircle className="h-5 w-5 text-yellow-500 animate-pulse" />;
    if (status === "pass") return <CheckCircle2 className="h-5 w-5 text-emerald-500" />;
    return <XCircle className="h-5 w-5 text-red-500" />;
  };

  return (
    <div className="max-w-5xl mx-auto py-10 px-4 text-zinc-100">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-white">Mercor Studio Readiness Check</h1>
        <p className="text-sm text-zinc-400 mt-2">
          Verify your camera, microphone, and network for the AI voice and coding interview.
        </p>
      </div>

      <div className="grid lg:grid-cols-2 gap-8">
        {/* ── Step 1: Camera & Framing Preview ── */}
        <Card className="bg-zinc-900 border-zinc-800 shadow-2xl overflow-hidden flex flex-col">
          <CardHeader className="border-b border-zinc-800 pb-4">
            <CardTitle className="flex items-center gap-2 text-base">
              <Camera className="h-5 w-5 text-violet-400" />
              1. Camera & Framing Preview
            </CardTitle>
            <CardDescription className="text-xs text-zinc-400">
              Ensure your face is well-lit and centered within the framing guide.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-6 flex flex-col items-center justify-center flex-1">
            <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-black border border-zinc-700 shadow-inner flex items-center justify-center">
              {camera === "pass" ? (
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                  {/* Subtle Framing Guide Overlay */}
                  <div className="absolute inset-8 border border-dashed border-white/30 rounded-lg pointer-events-none flex items-center justify-center">
                    <div className="absolute top-2 left-2 w-4 h-4 border-t-2 border-l-2 border-violet-400" />
                    <div className="absolute top-2 right-2 w-4 h-4 border-t-2 border-r-2 border-violet-400" />
                    <div className="absolute bottom-2 left-2 w-4 h-4 border-b-2 border-l-2 border-violet-400" />
                    <div className="absolute bottom-2 right-2 w-4 h-4 border-b-2 border-r-2 border-violet-400" />
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center p-12 text-zinc-500">
                  <Camera className="h-12 w-12 mb-4 opacity-40 animate-pulse" />
                  <p className="text-xs">Waiting for camera access...</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* ── Step 2 & 3: Mic Level Bar, Speaker Test & Network / Role Brief ── */}
        <div className="flex flex-col gap-6">
          {/* Step 2: Mic & Speaker Test */}
          <Card className="bg-zinc-900 border-zinc-800 shadow-2xl">
            <CardHeader className="border-b border-zinc-800 pb-4">
              <CardTitle className="flex items-center gap-2 text-base">
                <Mic className="h-5 w-5 text-violet-400" />
                2. Mic Level & Speaker Test
              </CardTitle>
              <CardDescription className="text-xs text-zinc-400">
                Speak to test your microphone levels, and click to test your speakers.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6 space-y-5">
              {/* Mic Live Level Bar */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-medium text-zinc-300">
                  <span>Microphone Input Level</span>
                  <span>{micLevel}%</span>
                </div>
                <div className="h-2.5 w-full bg-zinc-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-500 to-violet-500 transition-all duration-100 rounded-full"
                    style={{ width: `${micLevel}%` }}
                  />
                </div>
              </div>

              {/* Test Speaker Chime Button */}
              <div className="flex items-center justify-between pt-2">
                <div className="flex items-center gap-2 text-xs text-zinc-300">
                  <Volume2 className="h-4 w-4 text-violet-400" />
                  <span>Test audio output</span>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={testSpeaker}
                  disabled={isTestingSpeaker}
                  className="bg-zinc-800 border-zinc-700 text-xs hover:bg-zinc-700 text-zinc-100"
                >
                  {isTestingSpeaker ? "Playing chime..." : "Test Speaker"}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Step 3: Network Latency & Role Brief */}
          <Card className="bg-zinc-900 border-zinc-800 shadow-2xl">
            <CardHeader className="border-b border-zinc-800 pb-4">
              <CardTitle className="flex items-center gap-2 text-base">
                <Wifi className="h-5 w-5 text-violet-400" />
                3. Network & Role Brief
              </CardTitle>
              <CardDescription className="text-xs text-zinc-400">
                Diagnostics and interview parameters.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6 space-y-4">
              {/* Checklist items */}
              <div className="grid grid-cols-3 gap-3">
                <div className="flex flex-col items-center p-3 bg-zinc-950 rounded-xl border border-zinc-800 text-center">
                  <Camera className="h-4 w-4 text-violet-400 mb-1" />
                  <span className="text-[11px] text-zinc-400">Webcam</span>
                  <div className="mt-1">{getStatusIcon(camera)}</div>
                </div>
                <div className="flex flex-col items-center p-3 bg-zinc-950 rounded-xl border border-zinc-800 text-center">
                  <Mic className="h-4 w-4 text-violet-400 mb-1" />
                  <span className="text-[11px] text-zinc-400">Microphone</span>
                  <div className="mt-1">{getStatusIcon(mic)}</div>
                </div>
                <div className="flex flex-col items-center p-3 bg-zinc-950 rounded-xl border border-zinc-800 text-center">
                  <Wifi className="h-4 w-4 text-violet-400 mb-1" />
                  <span className="text-[11px] text-zinc-400">Connection</span>
                  <div className="mt-1">{getStatusIcon(network)}</div>
                </div>
              </div>

              {/* Role & Duration Summary */}
              <div className="rounded-xl bg-zinc-950 p-3.5 border border-zinc-800 space-y-2 text-xs">
                <div className="flex items-center justify-between text-zinc-300">
                  <span className="flex items-center gap-1.5 text-zinc-400">
                    <Briefcase className="h-3.5 w-3.5 text-violet-400" /> Role:
                  </span>
                  <span className="font-semibold text-white">{jobTitle}</span>
                </div>
                <div className="flex items-center justify-between text-zinc-300">
                  <span className="flex items-center gap-1.5 text-zinc-400">
                    <Clock className="h-3.5 w-3.5 text-violet-400" /> Duration:
                  </span>
                  <span className="font-semibold text-white">{durationMinutes} Minutes</span>
                </div>
                {strictProctoring && (
                  <div className="flex items-center justify-between text-zinc-300">
                    <span className="flex items-center gap-1.5 text-zinc-400">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" /> Proctoring:
                    </span>
                    <span className="font-semibold text-emerald-400">Strict Active Monitor</span>
                  </div>
                )}
                {isExtendedDisplay !== null && (
                  <div className="flex items-center justify-between text-zinc-300">
                    <span className="flex items-center gap-1.5 text-zinc-400">
                      <Monitor className="h-3.5 w-3.5 text-violet-400" /> Multi-Monitor:
                    </span>
                    <span className="font-semibold text-zinc-200">
                      {isExtendedDisplay ? "Extended display detected" : "Single monitor (Optimal)"}
                    </span>
                  </div>
                )}
              </div>

              {/* Action Button */}
              <div className="pt-2">
                {isChecking ? (
                  <div className="text-center">
                    <Progress value={75} className="h-2 w-full animate-pulse mb-2" />
                    <p className="text-xs text-zinc-400">Running system diagnostics...</p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    {!allPassed ? (
                      <Button variant="outline" size="sm" className="w-full bg-zinc-800 border-zinc-700 text-white" onClick={runChecks}>
                        Retry Checks
                      </Button>
                    ) : (
                      <Button size="lg" className="w-full bg-violet-600 hover:bg-violet-700 text-white font-semibold shadow-lg shadow-violet-600/30" onClick={handleStart}>
                        Start Interview Now
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}