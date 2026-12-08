"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { buildRoomEnterUrl } from "@/lib/qr";
import type { SeedRoom } from "@/types/game";

interface PosterCardProps {
  room: SeedRoom;
  baseUrl: string;
  gameSlug?: string;
  gameTitle?: string;
}

export function PosterCard({
  room,
  baseUrl,
  gameSlug,
  gameTitle = "House Escape",
}: PosterCardProps) {
  const [svgMarkup, setSvgMarkup] = useState<string>("");
  const enterUrl = buildRoomEnterUrl(baseUrl, room.slug, room.qrToken, gameSlug);

  useEffect(() => {
    let active = true;
    void QRCode.toString(enterUrl, {
      type: "svg",
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: "#0C0E13", light: "#FFFFFF" },
    }).then((svg) => {
      if (active) setSvgMarkup(svg);
    });
    return () => {
      active = false;
    };
  }, [enterUrl]);

  return (
    <article className="print-page mx-auto flex min-h-[255mm] w-full max-w-[460px] flex-col items-center justify-between rounded-2xl bg-white px-10 py-12 text-center text-[#0C0E13] shadow-2xl">
      <div>
        <p className="mb-2 text-xs font-bold uppercase tracking-[0.22em] text-slate-500">
          {gameTitle} · Room {String(room.sortOrder).padStart(2, "0")}
        </p>
        <h2 className="text-4xl font-extrabold tracking-tight text-[#0C0E13]">
          {room.name.toUpperCase()}
        </h2>
        {room.subtitle && (
          <p className="mt-1.5 text-base font-medium text-slate-500">
            {room.subtitle}
          </p>
        )}
        <p className="mt-2 text-xs font-medium uppercase tracking-widest text-slate-400">
          Doorway Entry Gate · Anti-Skip Verified
        </p>
      </div>

      <div className="my-6 flex flex-col items-center">
        <div className="rounded-3xl border-[3px] border-[#0C0E13] bg-white p-5">
          {svgMarkup ? (
            <div
              className="h-64 w-64 [&>svg]:h-full [&>svg]:w-full"
              dangerouslySetInnerHTML={{ __html: svgMarkup }}
            />
          ) : (
            <div className="flex h-64 w-64 items-center justify-center text-xs text-slate-400">
              Generating QR...
            </div>
          )}
        </div>
        <p className="mt-5 text-base font-semibold text-slate-800">
          Scan with the in-app scanner or phone camera
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Your team must be assigned to this room before it unlocks.
        </p>
      </div>

      <div className="w-full border-t-2 border-dashed border-slate-300 pt-6">
        <p className="mb-1 text-xs font-bold uppercase tracking-[0.18em] text-slate-500">
          Backup Entry Code
        </p>
        <p className="font-mono-tabular pl-2 text-5xl font-extrabold tracking-[0.28em] text-[#0C0E13]">
          {room.entryCode}
        </p>
        <p className="font-mono-tabular mt-4 break-all text-[10px] text-slate-400">
          {enterUrl}
        </p>
      </div>
    </article>
  );
}
