"use client";

/**
 * useCompositeRecorder — Dual-Audio + PiP Screen Composite Recorder
 *
 * Requirements:
 * 1. createCompositeStream helper & useCompositeRecorder hook.
 * 2. Audio mixing via AudioContext & MediaStreamAudioDestinationNode (mixes webcam mic + aria audio).
 * 3. Video composition: when screenShareStream has video & webcamStream has video & canvas supports captureStream,
 *    composites onto 1280x720 offscreen canvas at 15fps: full-bleed screen + rounded PiP webcam tile in bottom-right corner (260x146 with subtle border).
 *    Otherwise passes through screenShareStream or webcamStream directly.
 * 4. cleanup() safely stops timers, canvas tracks, pauses video elements, and closes AudioContext without throwing.
 */

import { useCallback, useEffect, useRef, useState } from "react";

export interface CompositeRecorderOptions {
  webcamStream: MediaStream | null;
  ariaAudioStream?: MediaStream | null;
  screenShareStream?: MediaStream | null;
}

export interface CompositeStreamResult {
  stream: MediaStream | null;
  cleanup: () => void;
}

/**
 * Pure helper function to create a composite MediaStream combining dual audio
 * (webcam mic + Aria voice) and composited video (screen share + webcam PiP or direct stream).
 */
export function createCompositeStream(options: CompositeRecorderOptions): CompositeStreamResult {
  const { webcamStream, ariaAudioStream, screenShareStream } = options;

  let audioCtx: AudioContext | null = null;
  let canvas: HTMLCanvasElement | null = null;
  let canvasStream: MediaStream | null = null;
  let animFrameId: number | null = null;
  let videoElement: HTMLVideoElement | null = null;
  let screenVideoElement: HTMLVideoElement | null = null;

  const cleanupFns: Array<() => void> = [];

  const cleanup = () => {
    if (animFrameId !== null) {
      cancelAnimationFrame(animFrameId);
      animFrameId = null;
    }
    if (canvasStream) {
      canvasStream.getTracks().forEach((t) => t.stop());
      canvasStream = null;
    }
    if (videoElement) {
      videoElement.pause();
      videoElement.srcObject = null;
      videoElement = null;
    }
    if (screenVideoElement) {
      screenVideoElement.pause();
      screenVideoElement.srcObject = null;
      screenVideoElement = null;
    }
    if (audioCtx && audioCtx.state !== "closed") {
      try {
        audioCtx.close();
      } catch {
        // ignore
      }
      audioCtx = null;
    }
    canvas = null;
    while (cleanupFns.length > 0) {
      const fn = cleanupFns.pop();
      try {
        fn?.();
      } catch {
        // ignore
      }
    }
  };

  // 1. Audio Mixing
  const hasWebcamAudio = !!webcamStream && webcamStream.getAudioTracks().length > 0;
  const hasAriaAudio = !!ariaAudioStream && ariaAudioStream.getAudioTracks().length > 0;

  let mixedAudioTrack: MediaStreamTrack | null = null;

  if (hasWebcamAudio || hasAriaAudio) {
    try {
      const AudioCtxClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtxClass) {
        audioCtx = new AudioCtxClass();
        const dest = audioCtx.createMediaStreamDestination();

        if (hasWebcamAudio && webcamStream) {
          const source = audioCtx.createMediaStreamSource(webcamStream);
          source.connect(dest);
          cleanupFns.push(() => {
            try { source.disconnect(); } catch { /* ignore */ }
          });
        }

        if (hasAriaAudio && ariaAudioStream) {
          const source = audioCtx.createMediaStreamSource(ariaAudioStream);
          source.connect(dest);
          cleanupFns.push(() => {
            try { source.disconnect(); } catch { /* ignore */ }
          });
        }

        if (dest.stream.getAudioTracks().length > 0) {
          mixedAudioTrack = dest.stream.getAudioTracks()[0];
        }
      }
    } catch {
      // AudioContext unavailable / blocked — fall back to raw audio track if available
    }
  }

  // Fallback audio if WebAudio failed or wasn't used
  if (!mixedAudioTrack) {
    if (hasWebcamAudio && webcamStream) {
      mixedAudioTrack = webcamStream.getAudioTracks()[0] || null;
    } else if (hasAriaAudio && ariaAudioStream) {
      mixedAudioTrack = ariaAudioStream.getAudioTracks()[0] || null;
    }
  }

  // 2. Video Track Composition
  const hasScreenVideo = !!screenShareStream && screenShareStream.getVideoTracks().length > 0;
  const hasWebcamVideo = !!webcamStream && webcamStream.getVideoTracks().length > 0;

  let resultVideoTrack: MediaStreamTrack | null = null;

  // Check if we need canvas composition (both screen share and webcam live video available, and canvas captureStream supported)
  const canCaptureStream = typeof document !== "undefined" && typeof document.createElement("canvas").captureStream === "function";

  if (hasScreenVideo && hasWebcamVideo && canCaptureStream) {
    try {
      canvas = document.createElement("canvas");
      canvas.width = 1280;
      canvas.height = 720;
      const ctx = canvas.getContext("2d");

      if (ctx) {
        // Create hidden video elements for source rendering
        screenVideoElement = document.createElement("video");
        screenVideoElement.srcObject = screenShareStream;
        screenVideoElement.muted = true;
        screenVideoElement.playsInline = true;
        screenVideoElement.play().catch(() => {});

        videoElement = document.createElement("video");
        videoElement.srcObject = webcamStream;
        videoElement.muted = true;
        videoElement.playsInline = true;
        videoElement.play().catch(() => {});

        const fps = 15;
        const interval = 1000 / fps;
        let lastTime = performance.now();

        const draw = (now: number) => {
          animFrameId = requestAnimationFrame(draw);
          const elapsed = now - lastTime;
          if (elapsed < interval) return;
          lastTime = now - (elapsed % interval);

          if (!canvas || !ctx) return;

          // Clear / draw background
          ctx.fillStyle = "#09090b";
          ctx.fillRect(0, 0, 1280, 720);

          // 1. Full-bleed screen share
          if (screenVideoElement && screenVideoElement.readyState >= 2) {
            ctx.drawImage(screenVideoElement, 0, 0, 1280, 720);
          }

          // 2. Rounded PiP webcam tile in bottom-right corner (260x146 with subtle border)
          if (videoElement && videoElement.readyState >= 2) {
            const pipWidth = 260;
            const pipHeight = 146;
            const pipX = 1280 - pipWidth - 32;
            const pipY = 720 - pipHeight - 32;

            ctx.save();
            ctx.beginPath();
            // Rounded corners (radius 12px)
            const radius = 12;
            ctx.roundRect(pipX, pipY, pipWidth, pipHeight, radius);
            ctx.clip();

            ctx.drawImage(videoElement, pipX, pipY, pipWidth, pipHeight);
            ctx.restore();

            // Subtle border and shadow
            ctx.save();
            ctx.strokeStyle = "rgba(255, 255, 255, 0.2)";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(pipX, pipY, pipWidth, pipHeight, radius);
            ctx.stroke();
            ctx.restore();
          }
        };

        animFrameId = requestAnimationFrame(draw);
        canvasStream = canvas.captureStream(fps);
        if (canvasStream && canvasStream.getVideoTracks().length > 0) {
          resultVideoTrack = canvasStream.getVideoTracks()[0];
        }
      }
    } catch {
      // Fallback if canvas composition fails
    }
  }

  // Fallback video streams if canvas PiP wasn't used or failed
  if (!resultVideoTrack) {
    if (hasScreenVideo && screenShareStream) {
      resultVideoTrack = screenShareStream.getVideoTracks()[0] || null;
    } else if (hasWebcamVideo && webcamStream) {
      resultVideoTrack = webcamStream.getVideoTracks()[0] || null;
    }
  }

  // Assemble final MediaStream
  const finalTracks: MediaStreamTrack[] = [];
  if (resultVideoTrack) finalTracks.push(resultVideoTrack);
  if (mixedAudioTrack) finalTracks.push(mixedAudioTrack);

  const stream = finalTracks.length > 0 ? new MediaStream(finalTracks) : null;

  return {
    stream,
    cleanup,
  };
}

export function useCompositeRecorder(options: CompositeRecorderOptions): CompositeStreamResult {
  const [result, setResult] = useState<CompositeStreamResult>({ stream: null, cleanup: () => {} });
  const optionsRef = useRef(options);
  optionsRef.current = options;

  useEffect(() => {
    const comp = createCompositeStream(optionsRef.current);
    setResult(comp);

    return () => {
      comp.cleanup();
    };
  }, [options.webcamStream, options.ariaAudioStream, options.screenShareStream]);

  return result;
}
