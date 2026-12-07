"use client";

import { useEffect, useRef } from "react";
import { ArrowRight, DoorOpen } from "lucide-react";
import { StorySceneArt } from "@/components/player/StorySceneArt";
import { resolvePrologue } from "@/lib/story-engine";
import type { StoryArcId } from "@/types/game";

interface MissionBriefingModalProps {
  open: boolean;
  storyId: StoryArcId;
  teamName: string;
  firstRoomSlug: string | null;
  firstRoomName: string | null;
  onStartMission: () => void;
}

export function MissionBriefingModal({
  open,
  storyId,
  teamName,
  firstRoomSlug,
  firstRoomName,
  onStartMission,
}: MissionBriefingModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const prologue = resolvePrologue(storyId, {
    teamName,
    firstRoomSlug,
    firstRoomName,
  });
  const { story } = prologue;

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
      onClose={onStartMission}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-y-auto border-0 bg-[#06080C] p-0 text-[#F5F7FA]"
    >
      <div
        className="safe-top safe-bottom mx-auto flex min-h-dvh w-full max-w-2xl flex-col justify-between px-5 pb-6 pt-4"
        style={{
          background: `radial-gradient(420px 240px at 50% 8%, ${story.theme.glow}, transparent 72%)`,
        }}
      >
        <div>
          <div className="mb-3 flex items-center justify-between">
            <span
              className="inline-flex items-center rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-[0.13em]"
              style={{
                backgroundColor: story.theme.badgeBg,
                borderColor: story.theme.badgeBorder,
                color: story.theme.accent,
              }}
            >
              {story.genreBadge}
            </span>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#98A2B3]">
              Mission Briefing
            </span>
          </div>

          <div className="mb-5">
            {open && <StorySceneArt story={story} actNumber={0} cinematic />}
          </div>

        <p
          className="mb-1 text-[11px] font-bold uppercase tracking-[0.12em]"
          style={{ color: story.theme.accent }}
        >
          {story.title}
        </p>
        <h2 className="mb-3 text-2xl font-extrabold leading-tight tracking-tight">
          {prologue.headline}
        </h2>

        <div className="mb-4 flex flex-col gap-2">
          {prologue.beats.map((beat, idx) => (
            <div
              key={`${beat.speaker}-${idx}`}
              className="rounded-2xl border border-white/10 bg-[#141821] px-3.5 py-3"
            >
              <div
                className="mb-1 text-[10px] font-bold uppercase tracking-[0.12em]"
                style={{ color: story.theme.accent }}
              >
                {beat.speaker}
              </div>
              <p className="text-[13px] leading-relaxed text-slate-200">
                {beat.text}
              </p>
            </div>
          ))}
        </div>

        <div className="mb-5 rounded-2xl border border-white/10 bg-[#141821]/75 px-3.5 py-3">
          <div
            className="mb-1 inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em]"
            style={{ color: story.theme.accent }}
          >
            <DoorOpen className="h-3.5 w-3.5" />
            First Doorway Objective
          </div>
          <p className="text-xs leading-relaxed text-slate-300">
            {prologue.firstDoorwayReason}
          </p>
        </div>

        <button
          type="button"
          onClick={onStartMission}
          className="btn-gold mt-4 flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl text-base font-bold transition"
        >
          Accept Mission
          <ArrowRight className="h-5 w-5" />
        </button>
        </div>
      </div>
    </dialog>
  );
}
