"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { triggerHaptic } from "@/lib/haptics";
import type { ChoiceOption, StoryTheme } from "@/types/game";

interface ChoiceCardsInputProps {
  choices: ChoiceOption[];
  theme: StoryTheme;
  submitting: boolean;
  cooldownLeft: number;
  shake: boolean;
  feedback: string | null;
  demoAnswerHint?: string;
  onSubmit: (value: string) => void;
}

export function ChoiceCardsInput({
  choices,
  theme,
  submitting,
  cooldownLeft,
  shake,
  feedback,
  demoAnswerHint,
  onSubmit,
}: ChoiceCardsInputProps) {
  const [selected, setSelected] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || submitting || cooldownLeft > 0) return;
    onSubmit(selected);
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <div
        className={`grid grid-cols-1 gap-2.5 sm:grid-cols-2 ${
          shake ? "animate-shake" : ""
        }`}
      >
        {choices.map((choice) => {
          const isSelected = selected === choice.id;
          return (
            <button
              key={choice.id}
              type="button"
              onClick={() => {
                triggerHaptic("tap");
                setSelected(choice.id);
              }}
              className="flex min-h-[60px] items-start gap-3 rounded-2xl border p-3.5 text-left transition active:scale-[0.98]"
              style={
                isSelected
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
              <span
                className="font-mono-tabular mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold"
                style={
                  isSelected
                    ? { backgroundColor: theme.accent, color: "#0C0E13" }
                    : {
                        backgroundColor: "rgba(255,255,255,0.08)",
                        color: "#98A2B3",
                      }
                }
              >
                {choice.id}
              </span>
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#F5F7FA]">
                  {choice.label}
                </div>
                {choice.sublabel && (
                  <div className="mt-0.5 text-xs text-[#98A2B3]">
                    {choice.sublabel}
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {demoAnswerHint && (
        <div className="text-center font-mono-tabular text-[11px] text-[#667085]">
          Demo choice: {demoAnswerHint}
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
        disabled={!selected || submitting || cooldownLeft > 0}
        className="btn-gold flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl text-base font-bold transition disabled:opacity-50"
      >
        {cooldownLeft > 0
          ? `Try again in ${cooldownLeft}s`
          : submitting
            ? "Checking..."
            : "Confirm Selection"}
        {cooldownLeft === 0 && !submitting && <ArrowRight className="h-5 w-5" />}
      </button>
    </form>
  );
}
