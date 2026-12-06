"use client";

import { useEffect, useRef } from "react";
import { ArrowRight, QrCode, Sparkles } from "lucide-react";

interface CelebrationModalProps {
  open: boolean;
  gameFinished: boolean;
  escapedRoomName: string;
  rewardMessage: string;
  roomsCleared: number;
  totalRooms: number;
  tasksSolvedInRoom: number;
  nextRoomName: string | null;
  nextRoomSubtitle: string | null;
  onContinue: () => void;
}

export function CelebrationModal({
  open,
  gameFinished,
  escapedRoomName,
  rewardMessage,
  roomsCleared,
  totalRooms,
  tasksSolvedInRoom,
  nextRoomName,
  nextRoomSubtitle,
  onContinue,
}: CelebrationModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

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
      onClose={onContinue}
      className="m-auto w-[calc(100%-2rem)] max-w-sm overflow-hidden rounded-[28px] border border-[#E5B85B]/35 bg-[#0C0E13] p-0 text-[#F5F7FA] shadow-2xl"
    >
      <div
        className="relative flex flex-col items-center px-6 py-8 text-center"
        style={{
          background:
            "radial-gradient(280px 220px at 50% 12%, rgba(229,184,91,0.20), transparent 72%), radial-gradient(240px 200px at 50% 65%, rgba(52,211,153,0.08), transparent 70%), #0C0E13",
        }}
      >
        {/* Restrained festive sparkles (skipped under prefers-reduced-motion) */}
        <span
          aria-hidden="true"
          className="animate-sparkle pointer-events-none absolute left-10 top-10 h-2 w-2 rounded-full bg-[#E5B85B]/70"
        />
        <span
          aria-hidden="true"
          className="animate-sparkle pointer-events-none absolute right-12 top-14 h-1.5 w-3 rotate-12 rounded-full bg-[#34D399]/70"
        />
        <span
          aria-hidden="true"
          className="animate-sparkle pointer-events-none absolute left-16 top-28 h-1.5 w-1.5 rounded-full bg-[#34D399]/60"
        />
        <span
          aria-hidden="true"
          className="animate-sparkle pointer-events-none absolute right-14 top-28 h-2 w-2 rounded-full bg-[#E5B85B]/50"
        />

        <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-3xl border border-[#E5B85B]/40 bg-gradient-to-br from-[#E5B85B]/25 to-[#34D399]/15 shadow-lg shadow-[#E5B85B]/15">
          <Sparkles className="h-9 w-9 text-[#E5B85B]" />
        </div>

        <p className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-[#34D399]">
          {gameFinished
            ? "All 4 Rooms Cleared"
            : `Room ${roomsCleared} of ${totalRooms} Cleared`}
        </p>

        <h2 className="mb-3 text-3xl font-extrabold leading-tight tracking-tight">
          {gameFinished ? "House Escaped!" : `${escapedRoomName} Escaped`}
        </h2>

        <p className="mb-6 max-w-xs text-sm leading-relaxed text-slate-300">
          {gameFinished
            ? "Brilliant teamwork! Head to the living-room TV for the podium reveal and midnight countdown."
            : rewardMessage ||
              "Every lock in this room is cracked. Head to your next doorway to continue."}
        </p>

        <div className="mb-6 grid w-full grid-cols-2 gap-3">
          <div className="rounded-2xl border border-white/10 bg-[#141821]/90 px-3 py-4">
            <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-[#98A2B3]">
              Rooms Cleared
            </div>
            <div className="font-mono-tabular text-2xl font-bold text-[#E5B85B]">
              {roomsCleared} / {totalRooms}
            </div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#141821]/90 px-3 py-4">
            <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-[#98A2B3]">
              Tasks Solved
            </div>
            <div className="font-mono-tabular text-2xl font-bold text-[#34D399]">
              {tasksSolvedInRoom} / {tasksSolvedInRoom}
            </div>
          </div>
        </div>

        {!gameFinished && nextRoomName && (
          <div className="mb-5 flex w-full items-center justify-between rounded-2xl border border-white/10 bg-[#141821] px-4 py-3.5 text-left">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#98A2B3]">
                Your Next Room
              </div>
              <div className="text-base font-bold">{nextRoomName}</div>
              <div className="text-xs text-[#98A2B3]">
                {nextRoomSubtitle ? `${nextRoomSubtitle} · ` : ""}Empty &amp; ready
              </div>
            </div>
            <QrCode className="h-5 w-5 text-[#E5B85B]" />
          </div>
        )}

        <button
          type="button"
          onClick={onContinue}
          className="btn-gold flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl text-base font-bold transition"
        >
          {gameFinished ? "View Final Summary" : "Unlock Next Room"}
          <ArrowRight className="h-5 w-5" />
        </button>

        <p className="mt-3.5 text-[11px] text-[#98A2B3]">
          Final times revealed on the TV podium before midnight
        </p>
      </div>
    </dialog>
  );
}
