"use client";

import { useEffect, useState } from "react";
import { ArrowRight, ChevronDown, ChevronUp } from "lucide-react";
import { triggerHaptic } from "@/lib/haptics";
import type { StoryTheme } from "@/types/game";

interface DialLockInputProps {
  dialLength: number;
  dialLabels?: string[];
  theme: StoryTheme;
  submitting: boolean;
  cooldownLeft: number;
  shake: boolean;
  feedback: string | null;
  demoAnswerHint?: string;
  onSubmit: (value: string) => void;
}

export function DialLockInput({
  dialLength,
  dialLabels,
  theme,
  submitting,
  cooldownLeft,
  shake,
  feedback,
  demoAnswerHint,
  onSubmit,
}: DialLockInputProps) {
  const wheelCount = Math.min(4, Math.max(3, dialLength || 3));
  const [digits, setDigits] = useState<number[]>(() =>
    Array.from({ length: wheelCount }, () => 0),
  );

  useEffect(() => {
    setDigits(Array.from({ length: wheelCount }, () => 0));
  }, [wheelCount]);

  const spin = (idx: number, delta: number) => {
    triggerHaptic("tap");
    setDigits((prev) =>
      prev.map((d, i) => (i === idx ? (d + delta + 10) % 10 : d)),
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || cooldownLeft > 0) return;
    onSubmit(digits.join(""));
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <div
        className={`grid gap-2 rounded-2xl border bg-[#0C0E13] p-3 ${
          shake ? "animate-shake border-[#F87171]/70" : "border-white/10"
        }`}
        style={{
          gridTemplateColumns: `repeat(${wheelCount}, minmax(0, 1fr))`,
        }}
      >
        {digits.map((digit, idx) => (
          <div key={idx} className="flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={() => spin(idx, 1)}
              aria-label={`Increase wheel ${idx + 1}`}
              className="flex h-10 w-full items-center justify-center rounded-xl bg-[#1B202C] text-slate-300 transition active:scale-95 hover:bg-white/15"
            >
              <ChevronUp className="h-4 w-4" />
            </button>
            <div
              className="font-mono-tabular flex h-14 w-full items-center justify-center rounded-xl border-2 text-2xl font-extrabold text-[#F5F7FA] shadow-inner"
              style={{
                borderColor: theme.badgeBorder,
                background:
                  "linear-gradient(180deg, #111622 0%, #1E2534 50%, #111622 100%)",
              }}
            >
              {digit}
            </div>
            <button
              type="button"
              onClick={() => spin(idx, -1)}
              aria-label={`Decrease wheel ${idx + 1}`}
              className="flex h-10 w-full items-center justify-center rounded-xl bg-[#1B202C] text-slate-300 transition active:scale-95 hover:bg-white/15"
            >
              <ChevronDown className="h-4 w-4" />
            </button>
            {dialLabels?.[idx] && (
              <span className="truncate text-[10px] font-bold uppercase tracking-wider text-[#98A2B3]">
                {dialLabels[idx]}
              </span>
            )}
          </div>
        ))}
      </div>

      {demoAnswerHint && (
        <div className="text-center font-mono-tabular text-[11px] text-[#667085]">
          Demo combo: {demoAnswerHint}
        </div>
      )}

      <div
        role="status"
        aria-live="polite"
        className="min-h-[20px] text-xs font-medium text-[#FCA5A5]"
      >
        {feedback}
      </div>

      <button
        type="submit"
        disabled={submitting || cooldownLeft > 0}
        className="btn-gold flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl text-base font-bold transition"
      >
        {cooldownLeft > 0
          ? `Try again in ${cooldownLeft}s`
          : submitting
            ? "Checking..."
            : "Try Combination"}
        {cooldownLeft === 0 && !submitting && <ArrowRight className="h-5 w-5" />}
      </button>
    </form>
  );
}
