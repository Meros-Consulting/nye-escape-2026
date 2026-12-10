"use client";

import { useCallback, useState } from "react";
import { ArrowRight, DoorOpen, KeyRound, QrCode } from "lucide-react";
import { QrScannerModal } from "@/components/player/QrScannerModal";
import { StoryRewardIcon } from "@/components/player/StoryRewardIcon";
import type { ParsedRoomQr } from "@/lib/qr";
import type { DoorwayBriefing } from "@/lib/story-engine";
import type { PublicRoomSummary, UnlockRoomResult } from "@/types/game";

interface RoomGateProps {
  room: PublicRoomSummary;
  roomNumber: number;
  totalRooms: number;
  doorwayBriefing: DoorwayBriefing;
  demoEntryCode?: string;
  onUnlock: (codeOrToken: string, roomSlug?: string) => Promise<UnlockRoomResult>;
}

export function RoomGate({
  room,
  roomNumber,
  totalRooms,
  doorwayBriefing,
  demoEntryCode,
  onUnlock,
}: RoomGateProps) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [wrongRoom, setWrongRoom] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);

  const attemptUnlock = useCallback(
    async (codeOrToken: string, roomSlug?: string) => {
      if (!codeOrToken.trim() || submitting) return;
      setSubmitting(true);
      setError(null);
      setWrongRoom(false);
      try {
        const res = await onUnlock(codeOrToken.trim(), roomSlug);
        if (!res.ok) {
          setError(res.message || "That code didn't unlock this doorway.");
          setWrongRoom(Boolean(res.wrongRoom));
        }
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not verify room code.",
        );
      } finally {
        setSubmitting(false);
      }
    },
    [onUnlock, submitting],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await attemptUnlock(pin, room.slug);
  };

  const handleQrDetected = useCallback(
    (parsed: ParsedRoomQr) => {
      setScannerOpen(false);
      void attemptUnlock(parsed.codeOrToken, parsed.roomSlug);
    },
    [attemptUnlock],
  );

  return (
    <>
      <section className="rounded-[24px] border border-white/10 bg-[#141821] p-6 shadow-2xl">
        <div
          className="mb-3 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em]"
          style={{ color: doorwayBriefing.story.theme.accent }}
        >
          <KeyRound className="h-3.5 w-3.5" />
          {doorwayBriefing.actTag} · Stop {roomNumber} of {totalRooms}
        </div>

        <h2 className="mb-1 text-2xl font-bold tracking-tight">
          Head to {room.name}
        </h2>
        <p
          className="mb-4 text-sm font-medium"
          style={{ color: doorwayBriefing.story.theme.accent }}
        >
          {doorwayBriefing.roomCodename}
          {room.subtitle ? ` · ${room.subtitle}` : ""}
        </p>

        {/* Story Justification: Why unlocking this door progresses the storyline */}
        <div
          className="mb-5 rounded-2xl border p-4"
          style={{
            backgroundColor: doorwayBriefing.story.theme.badgeBg,
            borderColor: doorwayBriefing.story.theme.badgeBorder,
          }}
        >
          <div
            className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.11em]"
            style={{ color: doorwayBriefing.story.theme.accent }}
          >
            <DoorOpen className="h-3.5 w-3.5" />
            Why Unlock This Door
          </div>
          <p className="text-sm leading-relaxed text-slate-200">
            {doorwayBriefing.reason}
          </p>
          <div className="mt-3 flex items-center gap-2 border-t border-white/10 pt-2.5 text-xs text-slate-300">
            <span
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border"
              style={{
                borderColor: doorwayBriefing.story.theme.badgeBorder,
                color: doorwayBriefing.story.theme.accent,
              }}
            >
              <StoryRewardIcon
                iconKey={doorwayBriefing.nextRewardPreview.iconKey}
                className="h-3.5 w-3.5"
              />
            </span>
            <span className="truncate">
              Target reward inside:{" "}
              <strong className="text-[#F5F7FA]">
                {doorwayBriefing.nextRewardPreview.name}
              </strong>
            </span>
          </div>
        </div>

        <p className="mb-5 text-xs leading-relaxed text-[#98A2B3]">
          When your team reaches the doorway, scan the QR poster or enter the
          4-digit backup code to breach the room and unlock your clues.
        </p>

        {/* Primary Path: In-App QR Scanner */}
        <button
          type="button"
          onClick={() => setScannerOpen(true)}
          className="btn-gold mb-5 flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-2xl text-base font-bold transition"
        >
          <QrCode className="h-5 w-5" />
          Scan Doorway QR
        </button>

        <div className="mb-5 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-widest text-[#667085]">
          <span className="h-px flex-1 bg-white/10" />
          <span>or enter 4-digit code</span>
          <span className="h-px flex-1 bg-white/10" />
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div className="flex w-full min-w-0 gap-2.5">
            <input
              id="room-pin"
              aria-label="Doorway 4-digit code"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              size={4}
              maxLength={4}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/[^0-9]/g, ""))}
              placeholder={demoEntryCode || "4821"}
              className="font-mono-tabular h-14 w-full min-w-0 flex-1 rounded-2xl border border-white/12 bg-[#1B202C] px-4 text-center text-2xl font-bold tracking-[0.28em] text-[#F5F7FA] placeholder:text-[#667085] focus:border-[#E5B85B] focus:outline-none focus:ring-4 focus:ring-[#E5B85B]/15"
            />
            <button
              type="submit"
              disabled={pin.length < 4 || submitting}
              aria-label={`Unlock ${room.name} with code`}
              className="flex h-14 min-w-[64px] shrink-0 items-center justify-center rounded-2xl border border-[#E5B85B]/40 bg-[#E5B85B]/15 px-4 text-[#E5B85B] transition hover:bg-[#E5B85B]/25 disabled:opacity-40"
            >
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {error && (
            <div
              role="status"
              aria-live="polite"
              className={`rounded-xl border px-3.5 py-3 text-sm ${
                wrongRoom
                  ? "border-[#E5B85B]/40 bg-[#E5B85B]/10 text-[#F5E0A8]"
                  : "border-[#F87171]/35 bg-[#F87171]/10 text-[#FCA5A5]"
              }`}
            >
              {error}
            </div>
          )}
        </form>

        {demoEntryCode && (
          <div className="mt-4 rounded-xl border border-[#34D399]/25 bg-[#34D399]/8 px-3.5 py-2.5 text-xs text-[#A7F3D0]">
            Solo/Demo mode — poster code for {room.name} is{" "}
            <button
              type="button"
              onClick={() => setPin(demoEntryCode)}
              className="font-mono-tabular font-bold underline decoration-[#34D399]/60 underline-offset-2"
            >
              {demoEntryCode}
            </button>
          </div>
        )}
      </section>

      <QrScannerModal
        open={scannerOpen}
        expectedRoomName={room.name}
        onClose={() => setScannerOpen(false)}
        onDetected={handleQrDetected}
      />
    </>
  );
}
