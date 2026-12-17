"use client";

import { useState } from "react";
import { ArrowRight, RotateCcw } from "lucide-react";
import { triggerHaptic } from "@/lib/haptics";
import type { ColorSwatchOption, StoryTheme } from "@/types/game";

interface ColorSequenceInputProps {
  swatches: ColorSwatchOption[];
  sequenceLength: number;
  theme: StoryTheme;
  submitting: boolean;
  cooldownLeft: number;
  shake: boolean;
  feedback: string | null;
  demoAnswerHint?: string;
  onSubmit: (value: string) => void;
}

const DEFAULT_SYMBOLS = ["■", "▲", "●", "◆", "★", "○", "✚", "❖"];

function isLightHex(hex: string): boolean {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 165;
}

export function ColorSequenceInput({
  swatches,
  sequenceLength,
  submitting,
  cooldownLeft,
  shake,
  feedback,
  demoAnswerHint,
  onSubmit,
}: ColorSequenceInputProps) {
  const targetLen = Math.min(6, Math.max(3, sequenceLength || 4));
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const handleTap = (id: string) => {
    if (selectedIds.length >= targetLen) return;
    triggerHaptic("tap");
    setSelectedIds((prev) => [...prev, id]);
  };

  const handleClear = () => {
    triggerHaptic("tap");
    setSelectedIds([]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedIds.length < targetLen || submitting || cooldownLeft > 0) return;
    onSubmit(selectedIds.join("-").toUpperCase());
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      {/* Sequence Slots */}
      <div
        className={`grid gap-2 rounded-2xl border bg-[#0C0E13] p-3 ${
          shake ? "animate-shake border-[#F87171]/70" : "border-white/10"
        }`}
        style={{
          gridTemplateColumns: `repeat(${targetLen}, minmax(0, 1fr))`,
        }}
      >
        {Array.from({ length: targetLen }, (_, idx) => {
          const pickedId = selectedIds[idx];
          const swIdx = swatches.findIndex((s) => s.id === pickedId);
          const sw = swIdx >= 0 ? swatches[swIdx] : null;
          const sym = sw?.symbol || DEFAULT_SYMBOLS[swIdx % DEFAULT_SYMBOLS.length] || "●";
          const darkText = sw ? isLightHex(sw.hex) : false;

          return (
            <div
              key={idx}
              className="flex h-12 items-center justify-center rounded-xl border text-base font-bold transition"
              style={
                sw
                  ? {
                      backgroundColor: sw.hex,
                      borderColor: "rgba(255,255,255,0.35)",
                      color: darkText ? "#0C0E13" : "#FFFFFF",
                    }
                  : {
                      backgroundColor: "#141821",
                      borderColor: "rgba(255,255,255,0.12)",
                      color: "#667085",
                    }
              }
            >
              {sw ? sym : idx + 1}
            </div>
          );
        })}
      </div>

      {/* Swatch Pad */}
      <div className="grid grid-cols-3 gap-2">
        {swatches.map((sw, idx) => {
          const sym = sw.symbol || DEFAULT_SYMBOLS[idx % DEFAULT_SYMBOLS.length];
          const darkText = isLightHex(sw.hex);
          return (
            <button
              key={sw.id}
              type="button"
              onClick={() => handleTap(sw.id)}
              disabled={selectedIds.length >= targetLen}
              className="flex min-h-12 items-center justify-center gap-1.5 rounded-xl border border-white/20 px-2 text-xs font-bold shadow transition active:scale-95 disabled:opacity-50"
              style={{
                backgroundColor: sw.hex,
                color: darkText ? "#0C0E13" : "#FFFFFF",
              }}
            >
              <span aria-hidden="true">{sym}</span>
              <span className="truncate">{sw.label}</span>
            </button>
          );
        })}
      </div>

      {demoAnswerHint && (
        <div className="text-center font-mono-tabular text-[11px] text-[#667085]">
          Demo sequence: {demoAnswerHint}
        </div>
      )}

      <div
        role="status"
        aria-live="polite"
        className="min-h-[20px] text-xs font-medium text-[#FCA5A5]"
      >
        {feedback}
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={handleClear}
          disabled={selectedIds.length === 0}
          className="inline-flex min-h-[54px] items-center justify-center gap-1.5 rounded-2xl border border-white/12 bg-[#1B202C] px-4 text-xs font-semibold text-slate-300 transition hover:border-white/25 disabled:opacity-40"
        >
          <RotateCcw className="h-4 w-4" />
          Clear
        </button>
        <button
          type="submit"
          disabled={
            selectedIds.length < targetLen || submitting || cooldownLeft > 0
          }
          className="btn-gold flex min-h-[54px] flex-1 items-center justify-center gap-2 rounded-2xl text-base font-bold transition disabled:opacity-50"
        >
          {cooldownLeft > 0
            ? `Try again in ${cooldownLeft}s`
            : submitting
              ? "Checking..."
              : "Verify Sequence"}
          {cooldownLeft === 0 && !submitting && <ArrowRight className="h-5 w-5" />}
        </button>
      </div>
    </form>
  );
}
