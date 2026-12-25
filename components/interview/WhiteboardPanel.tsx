"use client";

import React, { useRef, useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Undo, Trash2, Eraser, PenTool } from "lucide-react";

export interface StrokePoint {
  x: number;
  y: number;
}

export interface Stroke {
  color: string;
  width: number;
  points: StrokePoint[];
}

export interface WhiteboardSnapshot {
  strokes: Stroke[];
  updatedAt: string;
}

interface WhiteboardPanelProps {
  initialSnapshot?: WhiteboardSnapshot | null;
  onSnapshotChange?: (snapshot: WhiteboardSnapshot) => void;
  className?: string;
}

const COLORS = [
  { name: "White", value: "#ffffff" },
  { name: "Indigo", value: "#6366f1" },
  { name: "Emerald", value: "#10b981" },
  { name: "Amber", value: "#f59e0b" },
];

const STROKE_WIDTHS = [2, 4, 8];

export function WhiteboardPanel({
  initialSnapshot,
  onSnapshotChange,
  className = "",
}: WhiteboardPanelProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [strokes, setStrokes] = useState<Stroke[]>(initialSnapshot?.strokes || []);
  const [currentColor, setCurrentColor] = useState<string>(COLORS[0].value);
  const [currentWidth, setCurrentWidth] = useState<number>(STROKE_WIDTHS[1]);
  const [isDrawing, setIsDrawing] = useState(false);
  const currentStrokePoints = useRef<StrokePoint[]>([]);

  // Redraw canvas when strokes change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Handle high DPI scaling
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    
    if (canvas.width !== rect.width * dpr || canvas.height !== rect.height * dpr) {
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
    }

    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, rect.width, rect.height);

    // Background color #0a0a0a
    ctx.fillStyle = "#0a0a0a";
    ctx.fillRect(0, 0, rect.width, rect.height);

    for (const stroke of strokes) {
      if (stroke.points.length < 2) continue;
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.width;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
      for (let i = 1; i < stroke.points.length; i++) {
        ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
      }
      ctx.stroke();
    }
  }, [strokes]);

  // Notify parent of changes with debounce
  useEffect(() => {
    if (!onSnapshotChange) return;
    const timer = setTimeout(() => {
      onSnapshotChange({
        strokes,
        updatedAt: new Date().toISOString(),
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [strokes, onSnapshotChange]);

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    setIsDrawing(true);
    currentStrokePoints.current = [{ x, y }];
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    currentStrokePoints.current.push({ x, y });

    // Live draw current stroke on top of existing canvas
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const points = currentStrokePoints.current;
    if (points.length < 2) return;

    ctx.strokeStyle = currentColor;
    ctx.lineWidth = currentWidth;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(points[points.length - 2].x, points[points.length - 2].y);
    ctx.lineTo(points[points.length - 1].x, points[points.length - 1].y);
    ctx.stroke();
  };

  const handleMouseUp = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    if (currentStrokePoints.current.length > 1) {
      const newStroke: Stroke = {
        color: currentColor,
        width: currentWidth,
        points: [...currentStrokePoints.current],
      };
      setStrokes((prev) => [...prev, newStroke]);
    }
    currentStrokePoints.current = [];
  };

  const handleUndo = () => {
    setStrokes((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    setStrokes([]);
  };

  return (
    <div className={`flex flex-col h-full bg-[#0a0a0a] text-zinc-100 border border-zinc-800 rounded-lg overflow-hidden ${className}`}>
      {/* Toolbar */}
      <div className="flex items-center justify-between px-4 py-2 bg-zinc-900 border-b border-zinc-800">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            {COLORS.map((c) => (
              <button
                key={c.value}
                onClick={() => setCurrentColor(c.value)}
                className={`w-6 h-6 rounded-full border transition-all ${
                  currentColor === c.value ? "ring-2 ring-indigo-500 scale-110" : "border-zinc-700"
                }`}
                style={{ backgroundColor: c.value }}
                title={c.name}
              />
            ))}
          </div>

          <div className="h-4 w-[1px] bg-zinc-800" />

          <div className="flex items-center gap-1.5">
            {STROKE_WIDTHS.map((w) => (
              <button
                key={w}
                onClick={() => setCurrentWidth(w)}
                className={`px-2 py-1 text-xs rounded transition-colors ${
                  currentWidth === w ? "bg-indigo-600 text-white" : "bg-zinc-800 text-zinc-400 hover:bg-zinc-700"
                }`}
              >
                {w}px
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleUndo}
            disabled={strokes.length === 0}
            className="text-zinc-400 hover:text-white hover:bg-zinc-800 h-8 px-2"
          >
            <Undo className="w-4 h-4 mr-1" /> Undo
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleClear}
            disabled={strokes.length === 0}
            className="text-red-400 hover:text-red-300 hover:bg-red-950/30 h-8 px-2"
          >
            <Trash2 className="w-4 h-4 mr-1" /> Clear
          </Button>
        </div>
      </div>

      {/* Canvas Area */}
      <div className="relative flex-1 w-full h-full cursor-crosshair">
        <canvas
          ref={canvasRef}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          className="w-full h-full block touch-none"
        />
      </div>
    </div>
  );
}
