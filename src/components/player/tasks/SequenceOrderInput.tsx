"use client";

import { useState } from "react";
import { ArrowRight, RotateCcw } from "lucide-react";
import { triggerHaptic } from "@/lib/haptics";
import type { SequenceItemOption, StoryTheme } from "@/types/game";

interface SequenceOrderInputProps {
  items: SequenceItemOption[];
  theme: StoryTheme;
  submitting: boolean;
  cooldownLeft: number;
  shake: boolean;
  feedback: string | null;
  demoAnswerHint?: string;
  onSubmit: (value: string) => void;
}

export function SequenceOrderInput({
  items,
  theme,
  submitting,
  cooldownLeft,
  shake,
  feedback,
  demoAnswerHint,
  onSubmit,
}: SequenceOrderInputProps) {
  const [order, setOrder] = useState<string[]>([]);

  const toggleItem = (id: string) => {
    triggerHaptic("tap");
    setOrder((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (order.length < items.length || submitting || cooldownLeft > 0) return;
    onSubmit(order.join("-").toUpperCase());
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <div className={`flex flex-col gap-2 ${shake ? "animate-shake" : ""}`}>
        {items.map((item) => {
          const pos = order.indexOf(item.id);
          const picked = pos !== -1;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => toggleItem(item.id)}
              className="flex min-h-[54px] items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition active:scale-[0.99]"
              style={
                picked
                  ? {
                      borderColor: theme.badgeBorder,
                      backgroundColor: theme.badgeBg,
                    }
                  : {
                      borderColor: "rgba(255,255,255,0.1)",
                      backgroundColor: "#0C0E13",
                    }
              }
            >
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#F5F7FA]">
                  {item.label}
                </div>
                {item.sublabel && (
                  <div className="text-xs text-[#98A2B3]">{item.sublabel}</div>
                )}
              </div>
              <span
                className="font-mono-tabular flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-extrabold"
                style={
                  picked
                    ? { backgroundColor: theme.accent, color: "#0C0E13" }
                    : {
                        border: "1px solid rgba(255,255,255,0.2)",
                        color: "#667085",
                      }
                }
              >
                {picked ? pos + 1 : "·"}
              </span>
            </button>
          );
        })}
      </div>

      {demoAnswerHint && (
        <div className="text-center font-mono-tabular text-[11px] text-[#667085]">
          Demo order: {demoAnswerHint}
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
          onClick={() => {
            triggerHaptic("tap");
            setOrder([]);
          }}
          disabled={order.length === 0}
          className="inline-flex min-h-[54px] items-center justify-center gap-1.5 rounded-2xl border border-white/12 bg-[#1B202C] px-4 text-xs font-semibold text-slate-300 transition hover:border-white/25 disabled:opacity-40"
        >
          <RotateCcw className="h-4 w-4" />
          Reset
        </button>
        <button
          type="submit"
          disabled={
            order.length < items.length || submitting || cooldownLeft > 0
          }
          className="btn-gold flex min-h-[54px] flex-1 items-center justify-center gap-2 rounded-2xl text-base font-bold transition disabled:opacity-50"
        >
          {cooldownLeft > 0
            ? `Try again in ${cooldownLeft}s`
            : submitting
              ? "Checking..."
              : "Lock Sequence"}
          {cooldownLeft === 0 && !submitting && <ArrowRight className="h-5 w-5" />}
        </button>
      </div>
    </form>
  );
}
