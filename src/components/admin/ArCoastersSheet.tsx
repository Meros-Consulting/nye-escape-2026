"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { buildArCoasterPayload } from "@/lib/ar-pose";
import { getStoryArc } from "@/lib/story-engine";
import { getStoryArProfile } from "@/types/ar";
import type { SeedRoom, StoryArcId } from "@/types/game";

interface ArCoastersSheetProps {
  rooms: SeedRoom[];
  gameTitle?: string;
  storyId?: StoryArcId;
}

export function ArCoastersSheet({
  rooms,
  gameTitle = "NYE Escape 2026",
  storyId = "zombie-outbreak",
}: ArCoastersSheetProps) {
  const [svgs, setSvgs] = useState<Record<number, string>>({});
  const story = getStoryArc(storyId);
  const arProfile = getStoryArProfile(storyId);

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
    <section className="print-page mx-auto flex min-h-[255mm] w-full max-w-[720px] flex-col justify-between rounded-2xl bg-white p-8 text-[#0C0E13] shadow-2xl">
      <div className="border-b-2 border-slate-200 pb-4 text-center">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-slate-500">
          {gameTitle} · Optional Tabletop Augmented Reality
        </p>
        <h2 className="mt-1 text-2xl font-extrabold tracking-tight">
          Printable AR Table Placement Coasters (Matte Paper Recommended)
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Cut along the dashed lines and place flat on a table or sideboard in each
          room. Guests can aim the in-app <strong>{arProfile.scannerName}</strong>{" "}
          here to lock 3D Cryo-Vials, Cipher Shards, Chrono-Crystals &amp; the
          Midnight Diamond onto the table!
        </p>
      </div>

      <div className="my-6 grid flex-1 grid-cols-2 gap-6">
        {slots.map(({ slot, room }) => {
          const reward = story.chapters[slot - 1]?.reward;
          return (
            <div
              key={slot}
              className="flex flex-col items-center justify-between rounded-3xl border-2 border-dashed border-slate-400 bg-slate-50/50 p-5 text-center"
            >
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-slate-500">
                  {arProfile.tablePadTitle} · PAD 0{slot}
                </div>
                <div className="mt-0.5 text-base font-extrabold text-[#0C0E13]">
                  {room ? room.name.toUpperCase() : `SECTOR 0${slot}`}
                </div>
              </div>

              <div className="my-3 rounded-2xl border-[3px] border-[#0C0E13] bg-white p-3">
                {svgs[slot] ? (
                  <div
                    className="h-36 w-36 [&>svg]:h-full [&>svg]:w-full"
                    dangerouslySetInnerHTML={{ __html: svgs[slot] }}
                  />
                ) : (
                  <div className="flex h-36 w-36 items-center justify-center text-[11px] text-slate-400">
                    Generating Pad...
                  </div>
                )}
              </div>

              <div>
                <div className="font-mono-tabular text-xs font-bold text-slate-800">
                  {reward ? `3D HOLO: ${reward.code} (${reward.name})` : `ACT 0${slot}`}
                </div>
                <p className="mt-0.5 text-[10px] text-slate-500">
                  Keep flat &amp; un-laminated to avoid lamp glare
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="border-t border-slate-200 pt-3 text-center text-[11px] text-slate-500">
        100% Optional — Players can also tap anywhere on their camera screen to place
        3D props without a coaster.
      </div>
    </section>
  );
}
