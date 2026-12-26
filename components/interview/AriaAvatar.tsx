"use client";

import React, { useEffect, useState, useRef } from "react";
import { ShieldCheck } from "lucide-react";

interface AriaAvatarProps {
  state: "idle" | "listening" | "thinking" | "speaking";
  jobTitle?: string;
  companyName?: string | null;
  videoStream?: MediaStream | null;
  roomUrl?: string | null;
  analyserNode?: AnalyserNode | null;
  compact?: boolean;
  providerName?: string;
  variant?: "stage" | "tile" | "compact";
}

export function AriaAvatar({
  state,
  jobTitle,
  companyName,
  videoStream,
  roomUrl,
  analyserNode,
  compact = false,
  providerName,
  variant = "stage",
}: AriaAvatarProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Attach video stream if provided by WebRTC provider
  useEffect(() => {
    if (videoRef.current && videoStream) {
      videoRef.current.srcObject = videoStream;
    }
  }, [videoStream]);

  // High-craft Mercor-style Studio Orb canvas animation
  useEffect(() => {
    if (videoStream || roomUrl) return; // Only render orb if no video/iframe
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationId: number;
    let phase = 0;

    const render = () => {
      phase += 0.03;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const width = canvas.width;
      const height = canvas.height;
      const centerX = width / 2;
      const centerY = height / 2;

      // Frequency analysis or fallback smooth sine wave oscillation
      let audioFactor = 0;
      if (analyserNode) {
        const dataArray = new Uint8Array(analyserNode.frequencyBinCount);
        analyserNode.getByteFrequencyData(dataArray);
        const sum = dataArray.reduce((acc, val) => acc + val, 0);
        audioFactor = sum / dataArray.length / 255;
      } else {
        audioFactor = state === "speaking" ? 0.8 + Math.sin(phase * 4) * 0.2 :
                      state === "listening" ? 0.4 + Math.sin(phase * 2) * 0.1 :
                      state === "thinking" ? 0.6 + Math.cos(phase * 3) * 0.2 : 0.2;
      }

      const baseRadius = Math.min(width, height) * 0.28;
      const radius = baseRadius + audioFactor * 35;

      // Outer glow aura
      const gradient = ctx.createRadialGradient(centerX, centerY, radius * 0.2, centerX, centerY, radius * 1.6);
      if (state === "speaking") {
        gradient.addColorStop(0, "rgba(139, 92, 246, 0.45)");
        gradient.addColorStop(0.5, "rgba(99, 102, 241, 0.2)");
        gradient.addColorStop(1, "rgba(0, 0, 0, 0)");
      } else if (state === "listening") {
        gradient.addColorStop(0, "rgba(16, 185, 129, 0.45)");
        gradient.addColorStop(0.5, "rgba(5, 150, 105, 0.2)");
        gradient.addColorStop(1, "rgba(0, 0, 0, 0)");
      } else if (state === "thinking") {
        gradient.addColorStop(0, "rgba(245, 158, 11, 0.45)");
        gradient.addColorStop(0.5, "rgba(217, 119, 6, 0.2)");
        gradient.addColorStop(1, "rgba(0, 0, 0, 0)");
      } else {
        gradient.addColorStop(0, "rgba(120, 119, 198, 0.25)");
        gradient.addColorStop(0.5, "rgba(75, 85, 99, 0.1)");
        gradient.addColorStop(1, "rgba(0, 0, 0, 0)");
      }

      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius * 1.6, 0, Math.PI * 2);
      ctx.fill();

      // Core Studio Orb
      ctx.save();
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();

      const coreGradient = ctx.createRadialGradient(
        centerX - radius * 0.3,
        centerY - radius * 0.3,
        radius * 0.1,
        centerX,
        centerY,
        radius
      );
      coreGradient.addColorStop(0, "#c4b5fd");
      coreGradient.addColorStop(0.4, "#7c3aed");
      coreGradient.addColorStop(1, "#09090b");

      ctx.fillStyle = coreGradient;
      ctx.fillRect(0, 0, width, height);

      // Rotating sheen rings
      ctx.strokeStyle = "rgba(255, 255, 255, 0.15)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(centerX + Math.sin(phase) * 10, centerY + Math.cos(phase) * 10, radius * 0.7, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();

      animationId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationId);
    };
  }, [state, videoStream, roomUrl, analyserNode]);

  const isCompactMode = compact || variant === "compact";

  if (isCompactMode) {
    return (
      <div className="flex items-center gap-3">
        <div className="relative w-10 h-10 rounded-full bg-gradient-to-br from-violet-600 via-indigo-600 to-purple-700 flex items-center justify-center shadow-lg shadow-violet-500/20 ring-2 ring-violet-400/40 overflow-hidden">
          {state === "thinking" && (
            <div className="absolute inset-0 border-2 border-violet-300 rounded-full animate-ping opacity-75" />
          )}
          {state === "listening" && (
            <div className="absolute inset-0 bg-emerald-500/30 animate-pulse rounded-full" />
          )}
          <span className="text-white font-bold text-sm">A</span>
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-white font-semibold text-sm">Aria</h3>
            <span className="text-[10px] bg-violet-500/20 text-violet-300 px-1.5 py-0.5 rounded-full font-medium">
              {providerName ? providerName.toUpperCase() : "AI Interviewer"}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-zinc-400">
            <span className={`w-2 h-2 rounded-full ${
              state === "speaking" ? "bg-violet-400 animate-pulse" :
              state === "listening" ? "bg-emerald-400 animate-pulse" :
              state === "thinking" ? "bg-amber-400 animate-pulse" : "bg-zinc-500"
            }`} />
            <span className="capitalize">{state}</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full min-h-[260px] rounded-2xl bg-gradient-to-b from-zinc-950 via-zinc-900 to-zinc-950 overflow-hidden border border-zinc-800 shadow-2xl flex flex-col items-center justify-center p-6 group">
      {/* Studio-lit backdrop */}
      <div className={`absolute inset-0 opacity-25 transition-all duration-700 pointer-events-none ${
        state === "speaking" ? "bg-gradient-to-tr from-violet-600 via-purple-600 to-indigo-500 animate-pulse" :
        state === "listening" ? "bg-gradient-to-tr from-emerald-600 via-teal-600 to-cyan-500 animate-pulse" :
        state === "thinking" ? "bg-gradient-to-tr from-amber-600 via-yellow-600 to-orange-500 animate-pulse" :
        "bg-gradient-to-tr from-zinc-800 via-indigo-950/40 to-zinc-900"
      }`} />

      {/* Top Badges */}
      <div className="absolute top-4 left-4 z-20 flex items-center gap-2">
        <span className="px-3 py-1 bg-zinc-900/90 backdrop-blur-md border border-zinc-700/80 rounded-full text-xs font-semibold text-white shadow-lg flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-violet-400 animate-pulse" />
          Aria · AI Interviewer
        </span>
      </div>

      <div className="absolute top-4 right-4 z-20 hidden sm:flex items-center gap-2">
        <span className="px-3 py-1 bg-zinc-900/90 backdrop-blur-md border border-zinc-700/80 rounded-full text-xs font-medium text-emerald-400 shadow-lg flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          JD & Resume Loaded
        </span>
      </div>

      {/* Render Mode 1: videoStream */}
      {videoStream ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          className="absolute inset-0 w-full h-full object-cover rounded-2xl z-10"
        />
      ) : roomUrl ? (
        /* Render Mode 2: roomUrl iframe */
        <iframe
          src={roomUrl}
          allow="camera; microphone; autoplay; fullscreen"
          className="absolute inset-0 w-full h-full border-0 rounded-2xl z-10"
          title="Aria AI Interviewer Room"
        />
      ) : (
        /* Render Mode 3: High-craft Mercor-style Studio Orb on Canvas */
        <div className="relative z-10 flex flex-col items-center justify-center my-auto w-full h-full">
          <canvas
            ref={canvasRef}
            width={400}
            height={400}
            className="w-72 h-72 max-w-full max-h-full object-contain drop-shadow-2xl"
          />
        </div>
      )}

      {/* Footer Info & Status Pills */}
      <div className="absolute bottom-4 left-4 right-4 z-20 flex flex-col sm:flex-row items-center justify-between gap-3 bg-zinc-900/90 backdrop-blur-md px-4 py-3 rounded-xl border border-zinc-800">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-violet-600/20 border border-violet-500/30 flex items-center justify-center text-violet-400 font-bold">
            A
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-white font-semibold text-sm">Aria</span>
              <span className="text-[10px] bg-violet-500/20 text-violet-300 px-2 py-0.5 rounded-full font-medium">
                {providerName ? providerName.toUpperCase() : "AI Interviewer"}
              </span>
            </div>
            <p className="text-xs text-zinc-400 truncate max-w-[240px]">
              {jobTitle ? `${jobTitle}${companyName ? ` @ ${companyName}` : ""}` : "Technical & Behavioral Assessment"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border ${
            state === "speaking" ? "bg-violet-500/10 border-violet-500/30 text-violet-300" :
            state === "listening" ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300" :
            state === "thinking" ? "bg-amber-500/10 border-amber-500/30 text-amber-300" :
            "bg-zinc-800/80 border-zinc-700 text-zinc-400"
          }`}>
            <span className={`w-2 h-2 rounded-full ${
              state === "speaking" ? "bg-violet-400 animate-pulse" :
              state === "listening" ? "bg-emerald-400 animate-pulse" :
              state === "thinking" ? "bg-amber-400 animate-pulse" : "bg-zinc-500"
            }`} />
            <span className="capitalize">Aria · {state}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
