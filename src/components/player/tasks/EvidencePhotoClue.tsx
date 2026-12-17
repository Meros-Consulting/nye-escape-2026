"use client";

import { useMemo } from "react";
import { expandCropBoxForHints } from "@/lib/normalize";
import type { EvidenceFilter, StoryTheme, TaskMediaClue } from "@/types/game";

interface EvidencePhotoClueProps {
  mediaClue: TaskMediaClue;
  hintsRevealed: number;
  theme: StoryTheme;
}

function getFilterStyle(filter: EvidenceFilter, hintsRevealed: number): string {
  const clear = hintsRevealed >= 2;
  const medium = hintsRevealed === 1;
  switch (filter) {
    case "noir":
      return clear
        ? "grayscale(0.25) contrast(1.05)"
        : medium
          ? "grayscale(0.65) contrast(1.2)"
          : "grayscale(1) contrast(1.32)";
    case "blueprint":
      return clear
        ? "hue-rotate(175deg) saturate(1.1) contrast(1.05)"
        : medium
          ? "hue-rotate(175deg) saturate(1.45) contrast(1.15)"
          : "hue-rotate(175deg) saturate(1.8) contrast(1.22)";
    case "evidence":
    default:
      return clear
        ? "contrast(1.03)"
        : medium
          ? "contrast(1.08) sepia(0.12)"
          : "contrast(1.15) sepia(0.22)";
  }
}

/**
 * Renders a cropped snippet of the host's room photo using Gemini's normalized
 * [ymin, xmin, ymax, xmax] (0..1000) bounding box. Automatically widens and
 * clears the visual filter as the team reveals Hints 1–3.
 */
export function EvidencePhotoClue({
  mediaClue,
  hintsRevealed,
  theme,
}: EvidencePhotoClueProps) {
  const [ymin, xmin, ymax, xmax] = useMemo(
    () => expandCropBoxForHints(mediaClue.box, hintsRevealed),
    [mediaClue.box, hintsRevealed],
  );

  const boxWidth = Math.max(80, xmax - xmin);
  const boxHeight = Math.max(80, ymax - ymin);

  // Scale the underlying photo so the target box fills the viewport frame
  const scaleX = 1000 / boxWidth;
  const scaleY = 1000 / boxHeight;
  const scale = Math.min(4.5, Math.max(1, Math.min(scaleX, scaleY)));

  const centerX = (xmin + xmax) / 20; // 0..100%
  const centerY = (ymin + ymax) / 20; // 0..100%

  const filterType: EvidenceFilter = mediaClue.filter ?? "evidence";
  const filterCss = getFilterStyle(filterType, hintsRevealed);

  const zoomLabel =
    hintsRevealed === 0
      ? mediaClue.caption || "Evidence Frame · Tight"
      : hintsRevealed === 1
        ? "Hint 1 · Zoomed Out"
        : "Hint 2+ · Wide Context";

  return (
    <div
      className="relative mb-4 h-44 w-full overflow-hidden rounded-2xl border bg-[#07090D]"
      style={{ borderColor: theme.badgeBorder }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={mediaClue.photoUrl}
        alt={mediaClue.caption || "Room evidence photo clue"}
        className="h-full w-full object-cover transition-all duration-500 ease-out"
        style={{
          transform: `scale(${scale.toFixed(2)})`,
          transformOrigin: `${centerX.toFixed(1)}% ${centerY.toFixed(1)}%`,
          filter: filterCss,
        }}
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/25" />
      <div
        className="pointer-events-none absolute left-2.5 top-2.5 rounded-lg border px-2 py-0.5 font-mono-tabular text-[11px] font-bold uppercase tracking-wider backdrop-blur-sm"
        style={{
          backgroundColor: "rgba(12,14,19,0.78)",
          borderColor: theme.badgeBorder,
          color: theme.accent,
        }}
      >
        {zoomLabel}
      </div>
    </div>
  );
}
