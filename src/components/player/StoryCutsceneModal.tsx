"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Box,
  ChevronRight,
  DoorOpen,
  Eye,
  QrCode,
  Sparkles,
  Trophy,
} from "lucide-react";
import { StoryRewardIcon } from "@/components/player/StoryRewardIcon";
import { StorySceneArt } from "@/components/player/StorySceneArt";
import { playSound } from "@/lib/audio";
import { resolveRoomCutscene } from "@/lib/story-engine";
import type { ArMode } from "@/types/ar";
import type { StoryArcId, StoryRewardItem } from "@/types/game";

interface StoryCutsceneModalProps {
  open: boolean;
  storyId: StoryArcId;
  teamName: string;
  gameFinished: boolean;
  escapedRoomSlug: string | null;
  escapedRoomName: string;
  roomsCleared: number;
  totalRooms: number;
  tasksSolvedInRoom: number;
  nextRoomSlug: string | null;
  nextRoomName: string | null;
  nextRoomSubtitle: string | null;
  onContinue: () => void;
  onLaunchAr?: (mode: ArMode, reward?: StoryRewardItem) => void;
}

type CutsceneStep = "story" | "reward" | "doorway";

export function StoryCutsceneModal({
  open,
  storyId,
  teamName,
  gameFinished,
  escapedRoomSlug,
  escapedRoomName,
  roomsCleared,
  totalRooms,
  tasksSolvedInRoom,
  nextRoomSlug,
  nextRoomName,
  nextRoomSubtitle,
  onContinue,
  onLaunchAr,
}: StoryCutsceneModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState<CutsceneStep>("story");

  const resolved = resolveRoomCutscene({
    storyId,
    roomsCleared,
    teamName,
    escapedRoomSlug,
    escapedRoomName,
    nextRoomSlug,
    nextRoomName,
  });

  const { story, reward } = resolved;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setStep("story");
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleAdvanceStep = () => {
    if (step === "story") {
      playSound("rewardUnlock");
      setStep("reward");
      return;
    }
    if (step === "reward") {
      playSound("cutsceneBeat");
      setStep("doorway");
      return;
    }
    onContinue();
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={onContinue}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-y-auto border-0 bg-[#06080C] p-0 text-[#F5F7FA]"
    >
      <div
        className="safe-top safe-bottom mx-auto flex min-h-dvh w-full max-w-2xl flex-col justify-between px-5 pb-6 pt-4"
        style={{
          background: `radial-gradient(420px 260px at 50% 8%, ${story.theme.glow}, transparent 72%)`,
        }}
      >
        <div>
          {/* Step indicator dots */}
          <div className="mb-4 flex items-center justify-between">
            <span
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-[0.13em]"
              style={{
                backgroundColor: story.theme.badgeBg,
                borderColor: story.theme.badgeBorder,
                color: story.theme.accent,
              }}
            >
              {resolved.actLabel}
            </span>
            <div className="flex items-center gap-1.5" aria-label="Cutscene step">
              {(["story", "reward", "doorway"] as const).map((s) => (
                <span
                  key={s}
                  className="h-1.5 rounded-full transition-all"
                  style={{
                    width: step === s ? "22px" : "6px",
                    backgroundColor:
                      step === s ? story.theme.accent : "rgba(255,255,255,0.2)",
                  }}
                />
              ))}
            </div>
          </div>

          {/* Full-width Theatrical Scene Stage */}
          <div className="mb-5">
            {open && (
              <StorySceneArt
                story={story}
                actNumber={resolved.actNumber}
                cinematic
              />
            )}
          </div>

        {/* STEP 1: STORY PROGRESSION SCENE */}
        {step === "story" && (
          <div className="animate-cutscene-in flex flex-col">
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#98A2B3]">
              {escapedRoomName} · {resolved.escapedCodename} Cleared
            </p>
            <h2 className="mb-3.5 text-2xl font-extrabold leading-tight tracking-tight">
              {resolved.headline}
            </h2>

            <div className="mb-5 flex flex-col gap-2.5">
              {resolved.beats.map((beat, idx) => (
                <div
                  key={`${beat.speaker}-${idx}`}
                  className="rounded-2xl border border-white/10 bg-[#141821]/95 px-3.5 py-3 text-left"
                >
                  <div
                    className="mb-1 text-[10px] font-bold uppercase tracking-[0.12em]"
                    style={{ color: story.theme.accent }}
                  >
                    {beat.speaker}
                  </div>
                  <p className="text-[13.5px] leading-relaxed text-slate-200">
                    {beat.text}
                  </p>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={handleAdvanceStep}
              className="btn-gold flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl text-base font-bold transition"
            >
              Claim Room Reward
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        )}

        {/* STEP 2: COLLECTIBLE REWARD UNLOCKED */}
        {step === "reward" && (
          <div className="animate-cutscene-in flex flex-col items-center text-center">
            <div
              className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border shadow-lg"
              style={{
                backgroundColor: story.theme.badgeBg,
                borderColor: story.theme.badgeBorder,
                color: story.theme.accent,
              }}
            >
              <StoryRewardIcon iconKey={reward.iconKey} className="h-8 w-8" />
            </div>

            <p
              className="mb-1 text-[11px] font-bold uppercase tracking-[0.14em]"
              style={{ color: story.theme.accent }}
            >
              Story Reward Acquired · {reward.code}
            </p>
            <h2 className="mb-2 text-2xl font-extrabold tracking-tight">
              {reward.name}
            </h2>
            <p className="mb-5 max-w-xs text-sm leading-relaxed text-slate-300">
              {reward.description}
            </p>

            <div className="mb-5 grid w-full grid-cols-2 gap-2.5">
              <div className="rounded-2xl border border-white/10 bg-[#141821] px-3 py-3">
                <div className="mb-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#98A2B3]">
                  Story Artifacts
                </div>
                <div
                  className="font-mono-tabular text-xl font-bold"
                  style={{ color: story.theme.accent }}
                >
                  {roomsCleared} / {totalRooms}
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#141821] px-3 py-3">
                <div className="mb-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#98A2B3]">
                  Locks Cracked
                </div>
                <div className="font-mono-tabular text-xl font-bold text-[#34D399]">
                  {tasksSolvedInRoom} / {tasksSolvedInRoom}
                </div>
              </div>
            </div>

            {onLaunchAr && (
              <div className="mb-3 grid w-full grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onContinue();
                    onLaunchAr("table-prop", reward);
                  }}
                  className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border bg-[#141821] px-3 text-xs font-bold transition hover:bg-[#1B202C]"
                  style={{
                    borderColor: story.theme.badgeBorder,
                    color: story.theme.accent,
                  }}
                >
                  <Box className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Place on Table (AR)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onContinue();
                    onLaunchAr("window-breach", reward);
                  }}
                  className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-[#141821] px-3 text-xs font-bold text-[#F5F7FA] transition hover:bg-[#1B202C]"
                >
                  <Eye className="h-3.5 w-3.5 shrink-0" style={{ color: story.theme.accent }} />
                  <span className="truncate">Look Out Window</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleAdvanceStep}
              className="btn-gold flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl text-base font-bold transition"
            >
              {gameFinished ? "See Mission Finale" : "Next Doorway Briefing"}
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        )}

        {/* STEP 3: WHY UNLOCKING THE NEXT DOOR PROGRESSES THE STORY (OR FINALE) */}
        {step === "doorway" && (
          <div className="animate-cutscene-in flex flex-col">
            {gameFinished ? (
              <div className="text-center">
                <div
                  className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border"
                  style={{
                    backgroundColor: story.theme.badgeBg,
                    borderColor: story.theme.badgeBorder,
                    color: story.theme.accent,
                  }}
                >
                  <Trophy className="h-7 w-7" />
                </div>
                <p
                  className="mb-1 text-[11px] font-bold uppercase tracking-[0.14em]"
                  style={{ color: story.theme.accent }}
                >
                  {resolved.finaleRankTitle || "Mission Complete"}
                </p>
                <h2 className="mb-2.5 text-2xl font-extrabold tracking-tight">
                  {resolved.finaleTitle || "Mission Complete!"}
                </h2>
                <p className="mb-5 text-sm leading-relaxed text-slate-300">
                  {resolved.finaleSummary || resolved.nextDoorwayReason}
                </p>
              </div>
            ) : (
              <div>
                <div
                  className="mb-2 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em]"
                  style={{ color: story.theme.accent }}
                >
                  <DoorOpen className="h-3.5 w-3.5" />
                  Why Unlock the Next Door
                </div>

                {nextRoomName && (
                  <div className="mb-3 flex items-center justify-between rounded-2xl border border-white/10 bg-[#141821] px-4 py-3">
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[#98A2B3]">
                        Next Target Sector
                      </div>
                      <div className="text-base font-bold text-[#F5F7FA]">
                        {nextRoomName}
                      </div>
                      <div
                        className="text-xs font-medium"
                        style={{ color: story.theme.accent }}
                      >
                        {resolved.nextCodename}
                        {nextRoomSubtitle ? ` · ${nextRoomSubtitle}` : ""}
                      </div>
                    </div>
                    <QrCode
                      className="h-5 w-5 shrink-0"
                      style={{ color: story.theme.accent }}
                    />
                  </div>
                )}

                <div className="mb-5 rounded-2xl border border-white/10 bg-[#141821]/80 px-4 py-3.5">
                  <p className="text-sm leading-relaxed text-slate-200">
                    {resolved.nextDoorwayReason}
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={onContinue}
              className="btn-gold flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl text-base font-bold transition"
            >
              {gameFinished ? (
                <>
                  <Sparkles className="h-5 w-5" />
                  View Final Dossier
                </>
              ) : (
                <>
                  Head to {nextRoomName || "Next Door"}
                  <ArrowRight className="h-5 w-5" />
                </>
              )}
            </button>
          </div>
        )}
        </div>
      </div>
    </dialog>
  );
}
