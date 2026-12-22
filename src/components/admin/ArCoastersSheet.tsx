"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { STORY_ARC_LIST } from "@/data/stories";
import { buildArCoasterPayload } from "@/lib/ar-pose";
import { getStoryArc } from "@/lib/story-engine";
import { getStoryArProfile } from "@/types/ar";
import type { SeedRoom, StoryArcId } from "@/types/game";

interface ArCoastersSheetProps {
  rooms: SeedRoom[];
  gameTitle?: string;
  storyId?: StoryArcId;
}

function CoasterCornerMotif({
  storyId,
  accent,
}: {
  storyId: StoryArcId;
  accent: string;
}) {
  if (storyId === "zombie-outbreak") {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[9px] font-black uppercase tracking-[0.18em]"
        style={{
          backgroundColor: `${accent}22`,
          color: "#0F5132",
          border: `1.5px solid ${accent}`,
        }}
      >
        ☣ CDC BIO-HAZARD SEAL
      </span>
    );
  }
  if (storyId === "spy-cipher") {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[9px] font-black uppercase tracking-[0.18em]"
        style={{
          backgroundColor: "#FEF3C7",
          color: "#92400E",
          border: "1.5px solid #D97706",
        }}
      >
        ⌖ MI6 EYES ONLY // DEAD-DROP
      </span>
    );
  }
  if (storyId === "time-rift") {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[9px] font-black uppercase tracking-[0.18em]"
        style={{
          backgroundColor: "#EDE9FE",
          color: "#5B21B6",
          border: "1.5px solid #7C3AED",
        }}
      >
        ⚙ CHRONO-ANCHOR // XII · III · VI · IX
      </span>
    );
  }
  if (storyId === "dino-escape") {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[9px] font-black uppercase tracking-[0.18em]"
        style={{
          backgroundColor: "#FEF3C7",
          color: "#92400E",
          border: "1.5px solid #F59E0B",
        }}
      >
        ⚡ SECTOR 9 // HIGH-VOLTAGE RELAY
      </span>
    );
  }
  if (storyId === "stillageddon") {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[9px] font-black uppercase tracking-[0.18em]"
        style={{
          backgroundColor: "#DBEAFE",
          color: "#1E3A8A",
          border: "1.5px solid #2563EB",
        }}
      >
        ▦ FORGE-1 // BLUE STEEL HOPPER BAY
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[9px] font-black uppercase tracking-[0.18em]"
      style={{
        backgroundColor: "#FFE4E6",
        color: "#9F1239",
        border: "1.5px solid #E11D48",
      }}
    >
      ◆ VELVET VAULT // TREASURY SEAL
    </span>
  );
}

export function ArCoastersSheet({
  rooms,
  gameTitle = "NYE Escape 2026",
  storyId = "zombie-outbreak",
}: ArCoastersSheetProps) {
  const [selectedStoryId, setSelectedStoryId] = useState<StoryArcId>(storyId);
  const [svgs, setSvgs] = useState<Record<number, string>>({});

  useEffect(() => {
    setSelectedStoryId(storyId);
  }, [storyId]);

  const story = getStoryArc(selectedStoryId);
  const arProfile = getStoryArProfile(selectedStoryId);

  const slots: Array<{ slot: 1 | 2 | 3 | 4; room?: SeedRoom }> = [1, 2, 3, 4].map(
    (num, idx) => ({
      slot: num as 1 | 2 | 3 | 4,
      room: rooms[idx],
    }),
  );

  useEffect(() => {
    let active = true;
    void Promise.all(
      slots.map(async ({ slot, room }) => {
        const payload = buildArCoasterPayload(slot, room?.slug);
        const svg = await QRCode.toString(payload, {
          type: "svg",
          margin: 1,
          errorCorrectionLevel: "H",
          color: { dark: "#0C0E13", light: "#FFFFFF" },
        });
        return [slot, svg] as const;
      }),
    ).then((entries) => {
      if (!active) return;
      setSvgs(Object.fromEntries(entries));
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rooms]);

  return (
    <div className="flex flex-col gap-5">
      {/* Screen-only Scenario Switcher for printing scenario-branded room AR QR pads */}
      <div className="no-print mx-auto flex w-full max-w-[720px] flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#141821] p-3">
        <span className="text-xs font-bold text-[#98A2B3]">
          Room AR QR Design:
        </span>
        <div className="flex flex-wrap gap-1.5">
          {STORY_ARC_LIST.map((arc) => {
            const active = arc.id === selectedStoryId;
            return (
              <button
                key={arc.id}
                type="button"
                onClick={() => setSelectedStoryId(arc.id)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                  active
                    ? "bg-[#1B202C] text-white"
                    : "border-white/10 bg-[#0C0E13] text-[#98A2B3] hover:text-white"
                }`}
                style={
                  active
                    ? { borderColor: arc.theme.accent, color: arc.theme.accent }
                    : undefined
                }
              >
                {arc.shortTitle}
              </button>
            );
          })}
        </div>
      </div>

      <section className="print-page mx-auto flex min-h-[255mm] w-full max-w-[720px] flex-col justify-between rounded-2xl bg-white p-8 text-[#0C0E13] shadow-2xl">
        <div className="border-b-2 border-slate-200 pb-4 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-slate-500">
            {gameTitle} · {story.title} ({story.genreBadge})
          </p>
          <h2 className="mt-1 text-2xl font-extrabold tracking-tight">
            {arProfile.tablePadTitle}S · Room AR QR Markers
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Print on matte paper, cut along the dashed borders, and place one QR
            coaster in each room. Guests aim the in-app{" "}
            <strong>{arProfile.scannerName}</strong> at the QR code to materialize
            their scenario&apos;s 3D hologram!
          </p>
        </div>

        <div className="my-6 grid flex-1 grid-cols-2 gap-6">
          {slots.map(({ slot, room }) => {
            const reward = story.chapters[slot - 1]?.reward;
            const codename =
              (room && story.roomCodenames[room.slug]) || `Sector 0${slot}`;
            return (
              <div
                key={slot}
                className="flex flex-col items-center justify-between rounded-3xl border-2 border-dashed border-slate-400 bg-slate-50 p-5 text-center"
              >
                <div className="flex flex-col items-center gap-1">
                  <CoasterCornerMotif
                    storyId={selectedStoryId}
                    accent={story.theme.accent}
                  />
                  <div className="mt-1 text-[10px] font-extrabold uppercase tracking-[0.2em] text-slate-500">
                    {arProfile.tablePadTitle} · 0{slot}
                  </div>
                  <div className="text-base font-extrabold text-[#0C0E13]">
                    {room ? room.name.toUpperCase() : `ROOM 0${slot}`}
                  </div>
                  <div className="text-[11px] font-semibold text-slate-500">
                    {codename}
                  </div>
                </div>

                <div className="my-3 rounded-2xl border-[3px] border-[#0C0E13] bg-white p-3 shadow-sm">
                  {svgs[slot] ? (
                    <div
                      className="h-36 w-36 [&>svg]:h-full [&>svg]:w-full"
                      dangerouslySetInnerHTML={{ __html: svgs[slot] }}
                    />
                  ) : (
                    <div className="flex h-36 w-36 items-center justify-center text-[11px] text-slate-400">
                      Generating QR...
                    </div>
                  )}
                </div>

                <div>
                  <div className="font-mono-tabular text-xs font-extrabold text-slate-900">
                    {reward
                      ? `${reward.code} · ${reward.name}`
                      : `ROOM 0${slot} ARTIFACT`}
                  </div>
                  <p className="mt-0.5 text-[10px] text-slate-500">
                    Projects each team&apos;s own scenario-specific 3D hologram
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="border-t border-slate-200 pt-3 text-center text-[11px] text-slate-500">
          Tip: Leave un-laminated (matte paper) so room lights don&apos;t reflect
          glare into phone cameras.
        </div>
      </section>
    </div>
  );
}
