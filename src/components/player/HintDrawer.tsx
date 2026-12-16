"use client";

import { useEffect, useRef, useState } from "react";
import { BellRing, Flag, Sparkles, X } from "lucide-react";
import type { PublicTaskState } from "@/types/game";

interface HintDrawerProps {
  open: boolean;
  task: PublicTaskState | null;
  lastFeedback: string | null;
  aiNudge: string | null;
  canRequestAiNudge: boolean;
  aiNudgeBusy: boolean;
  onRequestAiNudge: () => Promise<void>;
  onClose: () => void;
  onRevealHint: (tier: 1 | 2 | 3) => Promise<void>;
  onRequestHelp: () => Promise<void>;
}

const TIER_LABELS: Record<1 | 2 | 3, { title: string; subtitle: string }> = {
  1: { title: "Tier 1 · Gentle Nudge", subtitle: "Points you to the right spot" },
  2: { title: "Tier 2 · Focused Clue", subtitle: "Narrows down what to combine" },
  3: { title: "Tier 3 · Strong Clue", subtitle: "Clear direction without spoiling the fun" },
};

export function HintDrawer({
  open,
  task,
  lastFeedback,
  aiNudge,
  canRequestAiNudge,
  aiNudgeBusy,
  onRequestAiNudge,
  onClose,
  onRevealHint,
  onRequestHelp,
}: HintDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [confirmTier, setConfirmTier] = useState<1 | 2 | 3 | null>(null);
  const [busyTier, setBusyTier] = useState<1 | 2 | 3 | null>(null);
  const [helpSent, setHelpSent] = useState(false);
  const [reportedAiHint, setReportedAiHint] = useState(false);
  const [reportingAiHint, setReportingAiHint] = useState(false);

  useEffect(() => {
    setReportedAiHint(false);
  }, [aiNudge, task?.id]);

  const handleReportAiHint = async () => {
    if (!aiNudge || reportingAiHint || reportedAiHint) return;
    setReportingAiHint(true);
    try {
      await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: "ai_nudge",
          targetId: task?.id,
          contentSnippet: aiNudge.slice(0, 400),
          reason: "Player flagged AI nudge as inaccurate or inappropriate",
        }),
      });
      setReportedAiHint(true);
    } finally {
      setReportingAiHint(false);
    }
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
      setConfirmTier(null);
    }
  }, [open]);

  if (!task) return null;

  const handleReveal = async (tier: 1 | 2 | 3) => {
    if (confirmTier !== tier) {
      setConfirmTier(tier);
      return;
    }
    setBusyTier(tier);
    try {
      await onRevealHint(tier);
      setConfirmTier(null);
    } finally {
      setBusyTier(null);
    }
  };

  const handleHelp = async () => {
    await onRequestHelp();
    setHelpSent(true);
    setTimeout(() => setHelpSent(false), 6000);
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="m-0 mt-auto w-full max-w-md justify-self-center rounded-t-[28px] border-t border-white/15 bg-[#131720] p-0 text-[#F5F7FA] shadow-2xl"
    >
      <div className="safe-bottom flex flex-col gap-4 px-5 pt-3">
        <div className="mx-auto h-1 w-10 rounded-full bg-white/20" />

        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold tracking-tight">Hints &amp; Guidance</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close hints drawer"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1B202C] text-[#98A2B3] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {(aiNudge || lastFeedback || canRequestAiNudge) && (
          <div className="rounded-2xl border border-[#E5B85B]/35 bg-[#E5B85B]/10 p-4">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#E5B85B]">
                <Sparkles className="h-3.5 w-3.5" />
                AI Smart Nudge · Free
              </span>
            </div>
            {(aiNudge || lastFeedback) && (
              <p className="text-sm leading-relaxed text-slate-200">
                {aiNudge || lastFeedback}
              </p>
            )}
            {aiNudge && (
              <div className="mt-2 flex justify-end">
                {reportedAiHint ? (
                  <span className="text-[11px] font-medium text-[#34D399]">
                    Thanks — AI hint reported for review.
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={reportingAiHint}
                    onClick={() => void handleReportAiHint()}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#98A2B3] transition hover:text-[#FCA5A5] disabled:opacity-50"
                  >
                    <Flag className="h-3 w-3" />
                    {reportingAiHint ? "Reporting..." : "Report AI hint"}
                  </button>
                )}
              </div>
            )}
            {canRequestAiNudge && !aiNudge && (
              <button
                type="button"
                disabled={aiNudgeBusy}
                onClick={() => void onRequestAiNudge()}
                className="mt-2.5 inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#E5B85B]/45 bg-[#E5B85B]/15 px-3.5 text-xs font-semibold text-[#E5B85B] transition hover:bg-[#E5B85B]/25 disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {aiNudgeBusy ? "Thinking..." : "Get a Free AI Nudge"}
              </button>
            )}
          </div>
        )}

        <div className="flex flex-col gap-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-[#98A2B3]">
            Progressive Hints · Tiebreak Only
          </p>

          {([1, 2, 3] as const).map((tier) => {
            const revealed = task.revealedHints.find((h) => h.tier === tier);
            const isNext = tier === task.hintsRevealed + 1;
            const isLocked = tier > task.hintsRevealed + 1;
            const meta = TIER_LABELS[tier];

            if (revealed) {
              return (
                <div
                  key={tier}
                  className="rounded-2xl border border-[#34D399]/25 bg-[#34D399]/5 p-4"
                >
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#34D399]">
                      Tier {tier} · Revealed
                    </span>
                    <span className="font-mono-tabular rounded-full bg-white/5 px-2 py-0.5 text-[11px] text-[#98A2B3]">
                      Hint used
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-slate-200">
                    {revealed.text}
                  </p>
                </div>
              );
            }

            return (
              <div
                key={tier}
                className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#141821] p-4"
              >
                <div className="min-w-0">
                  <div
                    className={`text-sm font-semibold ${
                      isLocked ? "text-[#98A2B3]" : "text-[#F5F7FA]"
                    }`}
                  >
                    {meta.title}
                  </div>
                  <div className="mt-0.5 text-xs text-[#98A2B3]">
                    {isLocked ? `Unlock Tier ${tier - 1} first` : meta.subtitle}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!isNext || busyTier !== null}
                  onClick={() => handleReveal(tier)}
                  className={`min-h-11 shrink-0 rounded-xl px-3.5 text-xs font-semibold transition ${
                    isNext
                      ? confirmTier === tier
                        ? "btn-gold"
                        : "border border-[#E5B85B]/40 bg-[#E5B85B]/15 text-[#E5B85B]"
                      : "border border-white/10 bg-white/5 text-[#667085]"
                  }`}
                >
                  {busyTier === tier
                    ? "Opening..."
                    : confirmTier === tier
                      ? "Tap to confirm"
                      : isNext
                        ? "Reveal"
                        : "Locked"}
                </button>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleHelp}
          disabled={helpSent}
          className="mt-1 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-white/10 bg-[#1B202C] text-sm font-medium text-[#F5F7FA] transition hover:border-white/20 disabled:text-[#34D399]"
        >
          <BellRing className="h-4 w-4 text-[#E5B85B]" />
          {helpSent ? "Host notified — help is on the way" : "Call the Host"}
        </button>
      </div>
    </dialog>
  );
}
