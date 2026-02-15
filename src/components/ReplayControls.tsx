"use client";

import { useState, useRef, useCallback, useEffect } from "react";

interface ReplayEvent {
  id: string;
  ts: string;
  kind: string;
  step: number;
}

interface ReplayControlsProps {
  events: ReplayEvent[];
  onSeek: (eventId: string, index: number) => void;
}

export default function ReplayControls({ events, onSeek }: ReplayControlsProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [speed, setSpeed] = useState(1);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const play = useCallback(() => {
    if (currentIndex >= events.length - 1) {
      setIsPlaying(false);
      return;
    }

    const next = currentIndex + 1;
    const currentTime = new Date(events[currentIndex].ts).getTime();
    const nextTime = new Date(events[next].ts).getTime();
    const delay = Math.max(200, Math.min(3000, (nextTime - currentTime) / speed));

    timerRef.current = setTimeout(() => {
      setCurrentIndex(next);
      onSeek(events[next].id, next);
    }, delay);
  }, [currentIndex, events, speed, onSeek]);

  useEffect(() => {
    if (isPlaying) play();
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [isPlaying, currentIndex, play]);

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const idx = parseInt(e.target.value);
    setCurrentIndex(idx);
    if (events[idx]) onSeek(events[idx].id, idx);
  };

  const togglePlay = () => {
    if (currentIndex >= events.length - 1) {
      setCurrentIndex(0);
      if (events[0]) onSeek(events[0].id, 0);
    }
    setIsPlaying(!isPlaying);
  };

  if (events.length === 0) {
    return (
      <div className="text-center py-8 text-slate-500 text-sm">
        No events to replay.
      </div>
    );
  }

  return (
    <div className="card-glow p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-display font-semibold text-sm">Replay Timeline</h3>
        <span className="text-[10px] font-mono text-slate-500">
          {currentIndex + 1} / {events.length} events
        </span>
      </div>

      {/* Slider */}
      <div>
        <input
          type="range"
          min={0}
          max={events.length - 1}
          value={currentIndex}
          onChange={handleSliderChange}
          className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-400"
        />
        <div className="flex justify-between mt-1">
          <span className="text-[10px] font-mono text-slate-600">
            {events[0] ? new Date(events[0].ts).toLocaleTimeString() : ""}
          </span>
          <span className="text-[10px] font-mono text-slate-600">
            {events[events.length - 1] ? new Date(events[events.length - 1].ts).toLocaleTimeString() : ""}
          </span>
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-3">
        <button
          onClick={togglePlay}
          className="px-4 py-1.5 rounded-lg bg-emerald-900/40 text-emerald-400 border border-emerald-700/40 text-xs font-mono hover:bg-emerald-900/60 transition-colors"
        >
          {isPlaying ? "⏸ Pause" : "▶ Play"}
        </button>

        <button
          onClick={() => {
            setCurrentIndex(0);
            setIsPlaying(false);
            if (events[0]) onSeek(events[0].id, 0);
          }}
          className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-400 text-xs font-mono hover:text-slate-200 transition-colors"
        >
          ⏮ Reset
        </button>

        <div className="flex items-center gap-1.5 ml-auto">
          <span className="text-[10px] text-slate-500 font-mono">Speed:</span>
          {[0.5, 1, 2, 5].map((s) => (
            <button
              key={s}
              onClick={() => setSpeed(s)}
              className={`text-[10px] px-2 py-1 rounded font-mono transition-colors ${
                speed === s
                  ? "bg-emerald-900/40 text-emerald-400 border border-emerald-700/40"
                  : "bg-slate-800 text-slate-500 hover:text-slate-300"
              }`}
            >
              {s}x
            </button>
          ))}
        </div>
      </div>

      {/* Current event info */}
      {events[currentIndex] && (
        <div className="p-2 rounded bg-slate-800/50 text-xs font-mono">
          <span className="text-emerald-400">{events[currentIndex].kind}</span>
          <span className="text-slate-500 ml-2">
            {new Date(events[currentIndex].ts).toLocaleTimeString()}
          </span>
        </div>
      )}
    </div>
  );
}
