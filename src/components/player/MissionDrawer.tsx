"use client";

import { useEffect, useRef } from "react";
import { Lock, QrCode, X } from "lucide-react";
import { StoryRewardIcon } from "@/components/player/StoryRewardIcon";
import { getCollectedRewards, getStoryArc } from "@/lib/story-engine";
import type { StoryArcId, StoryRewardItem } from "@/types/game";

interface MissionDrawerProps {
  open: boolean;
  storyId: StoryArcId;
  roomsCleared: number;
  totalRooms: number;
  onClose: () => void;
  onProjectRewardInAr?: (reward: StoryRewardItem) => void;
}

export function MissionDrawer({
  open,
  storyId,
  roomsCleared,
  totalRooms,
  onClose,
  onProjectRewardInAr,
}: MissionDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const story = getStoryArc(storyId);
  const slots = getCollectedRewards(storyId, roomsCleared);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      className="m-auto w-[calc(100%-1.75rem)] max-w-sm overflow-hidden rounded-[28px] border border-white/15 bg-[#0C0E13] p-0 text-[#F5F7FA] shadow-2xl"
    >
      <div className="flex flex-col px-5 py-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <span
              className="mb-1.5 inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em]"
              style={{
                backgroundColor: story.theme.badgeBg,
                borderColor: story.theme.badgeBorder,
                color: story.theme.accent,
              }}
            >
              {story.genreBadge}
            </span>
            <h2 className="text-xl font-extrabold tracking-tight">
              {story.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close mission log"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#141821] text-[#98A2B3] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mb-5 text-xs leading-relaxed text-slate-300">
          {story.tagline}
        </p>

        <div className="mb-3 flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.12em] text-[#98A2B3]">
          <span>Story Rewards Collected</span>
          <span
            className="font-mono-tabular"
            style={{ color: story.theme.accent }}
          >
            {roomsCleared} / {totalRooms}
          </span>
        </div>

        <div className="mb-5 flex flex-col gap-2.5">
          {slots.map(({ reward, unlocked }) => (
            <div
              key={reward.id}
              className={`flex items-start gap-3 rounded-2xl border p-3.5 transition ${
                unlocked
                  ? "bg-[#141821]"
                  : "border-white/8 bg-[#11141C]/60 opacity-60"
              }`}
              style={
                unlocked
                  ? { borderColor: story.theme.badgeBorder }
                  : undefined
              }
            >
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border"
                style={
                  unlocked
                    ? {
                        backgroundColor: story.theme.badgeBg,
                        borderColor: story.theme.badgeBorder,
                        color: story.theme.accent,
                      }
                    : {
                        borderColor: "rgba(255,255,255,0.1)",
                        color: "#667085",
                      }
                }
              >
                {unlocked ? (
                  <StoryRewardIcon iconKey={reward.iconKey} className="h-5 w-5" />
                ) : (
                  <Lock className="h-4 w-4" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="truncate text-sm font-bold text-[#F5F7FA]">
                    {unlocked ? reward.name : `Act ${reward.actNumber} Artifact`}
                  </div>
                  <span
                    className="font-mono-tabular shrink-0 text-[10px] font-bold uppercase"
                    style={{
                      color: unlocked ? story.theme.accent : "#667085",
                    }}
                  >
                    {unlocked ? reward.code : "LOCKED"}
                  </span>
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-[#98A2B3]">
                  {unlocked
                    ? reward.description
                    : "Clear another room to unlock this story reward."}
                </p>
                {unlocked && onProjectRewardInAr && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onProjectRewardInAr(reward);
                    }}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition hover:brightness-110"
                    style={{
                      backgroundColor: story.theme.badgeBg,
                      borderColor: story.theme.badgeBorder,
                      color: story.theme.accent,
                    }}
                  >
                    <QrCode className="h-3 w-3" />
                    View on Room QR (AR)
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="h-12 w-full rounded-2xl border border-white/12 bg-[#1B202C] text-sm font-semibold text-[#F5F7FA] transition hover:border-white/25"
        >
          Back to Mission
        </button>
      </div>
    </dialog>
  );
}
