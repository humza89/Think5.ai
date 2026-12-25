"use client";

import React, { useEffect, useState } from "react";
import { Sparkles, ShieldCheck, Volume2, Mic, Brain, Video } from "lucide-react";

interface AriaAvatarProps {
  state: "idle" | "listening" | "thinking" | "speaking";
  jobTitle?: string;
  companyName?: string | null;
  videoStream?: MediaStream | null;
  compact?: boolean;
  providerName?: string;
}

export function AriaAvatar({
  state,
  jobTitle,
  companyName,
  videoStream,
  compact = false,
  providerName,
}: AriaAvatarProps) {
  const [blink, setBlink] = useState(false);
  const videoRef = React.useRef<HTMLVideoElement>(null);

  // Natural periodic blinking simulation
  useEffect(() => {
    const interval = setInterval(() => {
      setBlink(true);
      setTimeout(() => setBlink(false), 180);
    }, 4000 + Math.random() * 3000);
    return () => clearInterval(interval);
  }, []);

  // Attach video stream if provided by WebRTC provider (HeyGen/Tavus)
  useEffect(() => {
    if (videoRef.current && videoStream) {
      videoRef.current.srcObject = videoStream;
    }
  }, [videoStream]);

  if (compact) {
    return (
      <div className="flex items-center gap-3">
        <div className="relative w-10 h-10 rounded-full bg-gradient-to-br from-violet-600 via-indigo-600 to-purple-700 flex items-center justify-center shadow-lg shadow-violet-500/20 ring-2 ring-violet-400/40 overflow-hidden">
          {/* Animated neural ring */}
          {state === "thinking" && (
            <div className="absolute inset-0 border-2 border-violet-300 rounded-full animate-ping opacity-75" />
          )}
          {/* Listening aura */}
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
    <div className="relative w-full h-full bg-gradient-to-b from-zinc-950 via-zinc-900 to-zinc-950 rounded-2xl overflow-hidden border border-zinc-800 shadow-2xl flex flex-col items-center justify-center p-6 group">
      {/* Background ambient lighting matching state */}
      <div className={`absolute inset-0 opacity-20 transition-all duration-700 pointer-events-none ${
        state === "speaking" ? "bg-gradient-to-tr from-violet-600 via-purple-600 to-indigo-500 animate-pulse" :
        state === "listening" ? "bg-gradient-to-tr from-emerald-600 via-teal-600 to-cyan-500 animate-pulse" :
        state === "thinking" ? "bg-gradient-to-tr from-amber-600 via-yellow-600 to-orange-500 animate-pulse" :
        "bg-gradient-to-tr from-zinc-800 to-zinc-900"
      }`} />

      {/* If videoStream is active from WebRTC provider */}
      {videoStream ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          className="absolute inset-0 w-full h-full object-cover rounded-2xl z-10"
        />
      ) : (
        /* Studio-Lit Animated SVG/CSS AI Persona ("Aria") */
        <div className="relative z-10 flex flex-col items-center justify-center my-auto">
          {/* Outer orbital neural ring for thinking state */}
          <div className={`absolute -inset-8 rounded-full border border-violet-500/30 transition-all duration-500 ${
            state === "thinking" ? "animate-spin scale-110 border-amber-400/60" : "opacity-40"
          }`} />

          {/* Avatar Face Container */}
          <div className={`relative w-36 h-36 rounded-full bg-gradient-to-tr from-violet-900/80 via-indigo-800/90 to-purple-900/80 p-1 shadow-2xl shadow-violet-900/40 ring-4 transition-all duration-500 ${
            state === "listening" ? "ring-emerald-500/60 shadow-emerald-500/20 scale-105" :
            state === "thinking" ? "ring-amber-500/60 shadow-amber-500/20 animate-pulse" :
            state === "speaking" ? "ring-violet-400 shadow-violet-500/40 scale-105" :
            "ring-zinc-700/50"
          }`}>
            <div className="w-full h-full rounded-full bg-zinc-950 flex flex-col items-center justify-center overflow-hidden relative">
              {/* Subtle breathing effect */}
              <div className="absolute inset-0 bg-gradient-to-b from-violet-500/10 to-transparent animate-pulse" />

              {/* Eyes */}
              <div className="flex gap-8 mb-4">
                <div className={`w-3.5 h-3.5 bg-violet-300 rounded-full transition-all duration-150 shadow-sm shadow-violet-400 ${
                  blink ? "scale-y-0.1 h-0.5" : ""
                }`} />
                <div className={`w-3.5 h-3.5 bg-violet-300 rounded-full transition-all duration-150 shadow-sm shadow-violet-400 ${
                  blink ? "scale-y-0.1 h-0.5" : ""
                }`} />
              </div>

              {/* Nose hint */}
              <div className="w-1.5 h-3 bg-violet-700/40 rounded-full mb-3" />

              {/* Mouth / Lip Sync Animation */}
              <div className={`transition-all duration-200 rounded-full ${
                state === "speaking"
                  ? "w-10 h-3.5 bg-gradient-to-r from-violet-400 via-pink-400 to-violet-400 animate-bounce shadow-lg shadow-violet-400/50"
                  : state === "thinking"
                  ? "w-6 h-1.5 bg-amber-400/80 rounded-sm animate-pulse"
                  : "w-8 h-1.5 bg-violet-400/60 rounded-full"
              }`} />
            </div>
          </div>
        </div>
      )}

      {/* Live Equalizer Bars when speaking */}
      {state === "speaking" && !videoStream && (
        <div className="absolute bottom-20 z-20 flex items-center gap-1">
          {[0.4, 0.8, 1, 0.6, 0.9, 0.5, 0.7].map((h, i) => (
            <div
              key={i}
              className="w-1 bg-violet-400 rounded-full animate-pulse"
              style={{
                height: `${Math.max(8, h * 28)}px`,
                animationDelay: `${i * 120}ms`,
              }}
            />
          ))}
        </div>
      )}

      {/* Footer Info & Status Pills */}
      <div className="absolute bottom-4 left-4 right-4 z-20 flex flex-col sm:flex-row items-center justify-between gap-3 bg-zinc-900/80 backdrop-blur-md px-4 py-3 rounded-xl border border-zinc-800/80">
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
          {/* Status Pill */}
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

          {/* JD & Resume Context Active Pill */}
          <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-zinc-800/80 border border-zinc-700 text-zinc-300">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            <span>JD & Resume Context Active</span>
          </div>
        </div>
      </div>
    </div>
  );
}
