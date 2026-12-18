"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw, Volume2, VolumeX } from "lucide-react";
import { isSoundMuted } from "@/lib/audio";
import type { StoryArc, StoryArcId } from "@/types/game";

/**
 * Available pre-generated cutscene clips per story arc and act (0 = Prologue, 1..4 = Acts I–IV).
 * Any act without an entry (or whose clip fails to load) gracefully falls back to the SVG scene.
 */
const STORY_VIDEO_CLIPS: Partial<
  Record<StoryArcId, Partial<Record<number, string>>>
> = {
  "zombie-outbreak": {
    0: "/stories/zombie-outbreak/act-0.mp4",
    1: "/stories/zombie-outbreak/act-1.mp4",
    2: "/stories/zombie-outbreak/act-2.mp4",
    3: "/stories/zombie-outbreak/act-3.mp4",
    4: "/stories/zombie-outbreak/act-4.mp4",
  },
  "spy-cipher": {
    0: "/stories/spy-cipher/act-0.mp4",
    1: "/stories/spy-cipher/act-1.mp4",
    2: "/stories/spy-cipher/act-2.mp4",
    3: "/stories/spy-cipher/act-3.mp4",
  },
  "time-rift": {
    0: "/stories/time-rift/act-0.mp4",
    1: "/stories/time-rift/act-1.mp4",
    2: "/stories/time-rift/act-2.mp4",
    3: "/stories/time-rift/act-3.mp4",
    4: "/stories/time-rift/act-4.mp4",
  },
  "grand-heist": {
    0: "/stories/grand-heist/act-0.mp4",
    1: "/stories/grand-heist/act-1.mp4",
    2: "/stories/grand-heist/act-2.mp4",
    3: "/stories/grand-heist/act-3.mp4",
    4: "/stories/grand-heist/act-4.mp4",
  },
  "dino-escape": {
    0: "/stories/dino-escape/act-0.mp4",
    1: "/stories/dino-escape/act-1.mp4",
    2: "/stories/dino-escape/act-2.mp4",
    3: "/stories/dino-escape/act-3.mp4",
    4: "/stories/dino-escape/act-4.mp4",
  },
  stillageddon: {
    0: "/stories/stillageddon/act-0.mp4",
    1: "/stories/stillageddon/act-1.mp4",
    2: "/stories/stillageddon/act-2.mp4",
    3: "/stories/stillageddon/act-3.mp4",
    4: "/stories/stillageddon/act-4.mp4",
  },
};

export function hasStoryVideo(storyId: StoryArcId, actNumber: number): boolean {
  return Boolean(STORY_VIDEO_CLIPS[storyId]?.[actNumber]);
}

export function StorySceneGraphic({
  story,
  patternId,
  compact = false,
}: {
  story: StoryArc;
  patternId: string;
  compact?: boolean;
}) {
  const { accent, secondary } = story.theme;
  const svgClass = compact ? "h-full w-full p-1" : "h-28 w-56";

  return (
    <>
      {/* Subtle tactical grid */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-20"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id={patternId}
            width="24"
            height="24"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 24 0 L 0 0 0 24"
              fill="none"
              stroke="rgba(255,255,255,0.18)"
              strokeWidth="0.6"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${patternId})`} />
      </svg>

      {/* Story-specific animated SVG centerpiece */}
      <div className="relative flex h-full w-full items-center justify-center">
        {story.id === "zombie-outbreak" && (
          <svg
            aria-hidden="true"
            viewBox="0 0 220 110"
            className={svgClass}
            fill="none"
          >
            <circle
              cx="110"
              cy="55"
              r="38"
              stroke={accent}
              strokeOpacity="0.32"
              strokeWidth="1.5"
              strokeDasharray="6 6"
              className="origin-center animate-slow-spin"
              style={{ transformOrigin: "110px 55px" }}
            />
            <circle
              cx="110"
              cy="55"
              r="24"
              stroke={secondary}
              strokeOpacity="0.45"
              strokeWidth="1.5"
            />
            <path
              d="M24 55 H68 L78 36 L88 74 L98 46 L108 55 H196"
              stroke={accent}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="110" cy="43" r="6" stroke={accent} strokeWidth="2" />
            <circle cx="100" cy="61" r="6" stroke={accent} strokeWidth="2" />
            <circle cx="120" cy="61" r="6" stroke={accent} strokeWidth="2" />
            <circle cx="110" cy="55" r="3" fill={secondary} />
          </svg>
        )}

        {story.id === "spy-cipher" && (
          <svg
            aria-hidden="true"
            viewBox="0 0 220 110"
            className={svgClass}
            fill="none"
          >
            <circle
              cx="110"
              cy="55"
              r="40"
              stroke={accent}
              strokeOpacity="0.35"
              strokeWidth="1.5"
              strokeDasharray="3 5"
              className="animate-slow-spin"
              style={{ transformOrigin: "110px 55px" }}
            />
            <circle
              cx="110"
              cy="55"
              r="26"
              stroke={secondary}
              strokeOpacity="0.4"
              strokeWidth="1.2"
            />
            <line
              x1="46"
              y1="55"
              x2="174"
              y2="55"
              stroke={accent}
              strokeOpacity="0.3"
              strokeWidth="1"
            />
            <line
              x1="110"
              y1="14"
              x2="110"
              y2="96"
              stroke={accent}
              strokeOpacity="0.3"
              strokeWidth="1"
            />
            <path
              d="M90 38 H82 V46 M130 38 H138 V46 M90 72 H82 V64 M130 72 H138 V64"
              stroke={accent}
              strokeWidth="2"
              strokeLinecap="round"
            />
            <rect
              x="98"
              y="45"
              width="24"
              height="20"
              rx="4"
              stroke={secondary}
              strokeWidth="1.8"
              fill="rgba(56,189,248,0.12)"
            />
            <circle cx="110" cy="55" r="3" fill={accent} />
          </svg>
        )}

        {story.id === "time-rift" && (
          <svg
            aria-hidden="true"
            viewBox="0 0 220 110"
            className={svgClass}
            fill="none"
          >
            <ellipse
              cx="110"
              cy="55"
              rx="46"
              ry="20"
              stroke={accent}
              strokeOpacity="0.45"
              strokeWidth="1.5"
              transform="rotate(-18 110 55)"
            />
            <ellipse
              cx="110"
              cy="55"
              rx="46"
              ry="20"
              stroke={secondary}
              strokeOpacity="0.4"
              strokeWidth="1.5"
              transform="rotate(18 110 55)"
            />
            <circle
              cx="110"
              cy="55"
              r="24"
              stroke={accent}
              strokeWidth="1.8"
              strokeDasharray="4 4"
              className="animate-slow-spin"
              style={{ transformOrigin: "110px 55px" }}
            />
            <line
              x1="110"
              y1="55"
              x2="110"
              y2="37"
              stroke="#F5F7FA"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <line
              x1="110"
              y1="55"
              x2="122"
              y2="48"
              stroke={secondary}
              strokeWidth="2"
              strokeLinecap="round"
            />
            <circle cx="110" cy="55" r="3.5" fill={accent} />
          </svg>
        )}

        {story.id === "grand-heist" && (
          <svg
            aria-hidden="true"
            viewBox="0 0 220 110"
            className={svgClass}
            fill="none"
          >
            <line
              x1="18"
              y1="20"
              x2="202"
              y2="88"
              stroke={accent}
              strokeOpacity="0.45"
              strokeWidth="1.2"
            />
            <line
              x1="18"
              y1="88"
              x2="202"
              y2="20"
              stroke={accent}
              strokeOpacity="0.35"
              strokeWidth="1.2"
            />
            <circle
              cx="110"
              cy="55"
              r="34"
              stroke={secondary}
              strokeOpacity="0.55"
              strokeWidth="2"
              strokeDasharray="8 6"
              className="animate-slow-spin"
              style={{ transformOrigin: "110px 55px" }}
            />
            <polygon
              points="110,36 126,52 110,74 94,52"
              stroke={secondary}
              strokeWidth="2"
              fill="rgba(229,184,91,0.16)"
            />
            <polyline
              points="94,52 110,56 126,52"
              stroke={accent}
              strokeWidth="1.4"
            />
          </svg>
        )}

        {story.id === "dino-escape" && (
          <svg
            aria-hidden="true"
            viewBox="0 0 220 110"
            className={svgClass}
            fill="none"
          >
            {/* Electrified perimeter fence bars */}
            <line
              x1="24"
              y1="22"
              x2="196"
              y2="22"
              stroke={secondary}
              strokeOpacity="0.35"
              strokeWidth="1.2"
              strokeDasharray="6 4"
            />
            <line
              x1="24"
              y1="88"
              x2="196"
              y2="88"
              stroke={secondary}
              strokeOpacity="0.35"
              strokeWidth="1.2"
              strokeDasharray="6 4"
            />
            {/* Seismic radar rings */}
            <circle
              cx="110"
              cy="55"
              r="34"
              stroke={accent}
              strokeOpacity="0.45"
              strokeWidth="1.6"
              strokeDasharray="10 5"
              className="animate-slow-spin"
              style={{ transformOrigin: "110px 55px" }}
            />
            <circle
              cx="110"
              cy="55"
              r="22"
              stroke={secondary}
              strokeOpacity="0.5"
              strokeWidth="1.2"
            />
            {/* Three raptor claw slash marks */}
            <path
              d="M93 34 C99 48, 101 60, 96 76"
              stroke={accent}
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d="M108 30 C114 48, 115 62, 110 80"
              stroke={accent}
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <path
              d="M123 36 C128 49, 129 60, 124 74"
              stroke={accent}
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            {/* Glowing predator eyes */}
            <ellipse cx="64" cy="52" rx="4.5" ry="2.2" fill={accent} />
            <ellipse cx="76" cy="52" rx="4.5" ry="2.2" fill={accent} />
            <circle cx="64" cy="52" r="1.2" fill="#07090D" />
            <circle cx="76" cy="52" r="1.2" fill="#07090D" />
          </svg>
        )}

        {story.id === "stillageddon" && (
          <svg
            aria-hidden="true"
            viewBox="0 0 220 110"
            className={svgClass}
            fill="none"
          >
            {/* Inverted-pyramid hopper funnel */}
            <polygon
              points="70,18 150,18 124,48 96,48"
              stroke={accent}
              strokeWidth="2.4"
              fill="rgba(59,130,246,0.16)"
            />
            {/* Tall blue stillage frame legs & crossbars */}
            <rect
              x="82"
              y="48"
              width="56"
              height="42"
              stroke={accent}
              strokeWidth="2.2"
              fill="none"
            />
            <line x1="82" y1="82" x2="138" y2="82" stroke={accent} strokeWidth="1.6" />
            {/* Flared stacking feet */}
            <polygon points="77,90 87,90 89,96 75,96" fill={accent} />
            <polygon points="133,90 143,90 145,96 131,96" fill={accent} />
            {/* Warning strobe beacons */}
            <circle cx="44" cy="34" r="5" fill={secondary} fillOpacity="0.85" />
            <circle cx="176" cy="34" r="5" fill={secondary} fillOpacity="0.85" />
          </svg>
        )}

        <div
          aria-hidden="true"
          className={`animate-scan-sweep pointer-events-none absolute h-px ${
            compact ? "inset-x-2" : "inset-x-6"
          }`}
          style={{
            background: `linear-gradient(90deg, transparent, ${accent}, transparent)`,
          }}
        />
      </div>
    </>
  );
}

interface StorySceneArtProps {
  story: StoryArc;
  /** 0 = Prologue, 1..4 = Acts I–IV */
  actNumber: number;
  /** Optional override video URL */
  videoUrl?: string | null;
  /** Optional future slot for AI-generated static scene backdrop artwork */
  backdropImageUrl?: string | null;
  /** Larger theatrical framing for full-screen cutscene modals */
  cinematic?: boolean;
  /** Callback fired when the video finishes playing once */
  onVideoEnded?: () => void;
}

export function StorySceneArt({
  story,
  actNumber,
  videoUrl,
  backdropImageUrl,
  cinematic = false,
  onVideoEnded,
}: StorySceneArtProps) {
  const { accent, secondary, glow } = story.theme;
  const progressPct = Math.min(100, Math.max(12, Math.round((actNumber / 4) * 100)));

  const resolvedVideoUrl =
    videoUrl !== undefined
      ? videoUrl
      : STORY_VIDEO_CLIPS[story.id]?.[actNumber] ?? null;

  const [videoFailed, setVideoFailed] = useState(false);
  const [videoEnded, setVideoEnded] = useState(false);
  const [videoMuted, setVideoMuted] = useState(() => isSoundMuted());
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    setVideoFailed(false);
    setVideoEnded(false);
  }, [resolvedVideoUrl]);

  // Try playing with audio if global sound is on; fall back to muted if browser blocks unmuted autoplay
  useEffect(() => {
    const el = videoRef.current;
    if (!el || !resolvedVideoUrl || videoFailed) return;

    const preferMuted = isSoundMuted();
    el.muted = preferMuted;
    setVideoMuted(preferMuted);

    const startPlayback = async () => {
      try {
        await el.play();
      } catch {
        // Browser blocked unmuted autoplay — retry muted so video always starts cleanly
        el.muted = true;
        setVideoMuted(true);
        try {
          await el.play();
        } catch {
          // ignore if element unmounted or still blocked
        }
      }
    };

    void startPlayback();
  }, [resolvedVideoUrl, videoFailed]);

  const showVideo = Boolean(resolvedVideoUrl) && !videoFailed;

  const toggleVideoMute = () => {
    const nextMuted = !videoMuted;
    setVideoMuted(nextMuted);
    if (videoRef.current) {
      videoRef.current.muted = nextMuted;
      if (!nextMuted && !videoEnded) {
        void videoRef.current.play().catch(() => {});
      }
    }
  };

  const handleReplay = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    setVideoEnded(false);
    el.currentTime = 0;
    void el.play().catch(() => {
      el.muted = true;
      setVideoMuted(true);
      void el.play().catch(() => {});
    });
  }, []);

  return (
    <div
      className={`relative w-full overflow-hidden border border-white/10 bg-[#07090D] ${
        cinematic ? "rounded-2xl" : "rounded-2xl"
      } ${showVideo ? "aspect-video" : cinematic ? "h-48 sm:h-56" : "h-36"}`}
      style={{
        backgroundImage: showVideo
          ? undefined
          : backdropImageUrl
            ? `linear-gradient(to bottom, rgba(10,13,18,0.35), rgba(10,13,18,0.88)), url(${backdropImageUrl})`
            : `radial-gradient(260px 160px at 50% 45%, ${glow}, transparent 74%), linear-gradient(180deg, #111622 0%, #090C11 100%)`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
    >
      {showVideo && resolvedVideoUrl ? (
        <>
          <video
            ref={videoRef}
            key={resolvedVideoUrl}
            src={resolvedVideoUrl}
            playsInline
            preload="auto"
            onEnded={() => {
              setVideoEnded(true);
              onVideoEnded?.();
            }}
            onError={() => setVideoFailed(true)}
            className="h-full w-full object-cover"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0C0E13]/70 via-transparent to-[#0C0E13]/30"
          />

          {/* Top-right controls: Replay + Mute/Unmute */}
          <div className="absolute right-2.5 top-2.5 flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleReplay}
              aria-label="Replay cutscene"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#0C0E13]/75 text-slate-200 backdrop-blur-sm transition hover:bg-[#0C0E13]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={toggleVideoMute}
              aria-label={videoMuted ? "Unmute cutscene video" : "Mute cutscene video"}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#0C0E13]/75 text-slate-200 backdrop-blur-sm transition hover:bg-[#0C0E13]"
            >
              {videoMuted ? (
                <VolumeX className="h-3.5 w-3.5" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          {/* Center Replay overlay once the cutscene finishes */}
          {videoEnded && (
            <div className="animate-cutscene-in absolute inset-0 flex items-center justify-center bg-[#06080C]/55 backdrop-blur-[2px]">
              <button
                type="button"
                onClick={handleReplay}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#F5F7FA] shadow-xl transition hover:scale-[1.02]"
                style={{
                  backgroundColor: "rgba(12, 14, 19, 0.88)",
                  borderColor: story.theme.badgeBorder,
                }}
              >
                <RotateCcw
                  className="h-4 w-4"
                  style={{ color: story.theme.accent }}
                />
                Replay Cutscene
              </button>
            </div>
          )}
        </>
      ) : (
        <StorySceneGraphic
          story={story}
          patternId={`grid-${story.id}-${actNumber}`}
        />
      )}

      {/* Top-left comms tag & bottom progress bar */}
      <div className="pointer-events-none absolute left-3 top-2.5 flex items-center gap-1.5 rounded-full border border-white/10 bg-[#0C0E13]/80 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-200 backdrop-blur-sm">
        <span
          className="h-1.5 w-1.5 rounded-full"
          style={{ backgroundColor: accent }}
        />
        {story.commsLabel}
      </div>

      <div className="pointer-events-none absolute bottom-0 inset-x-0 h-1 bg-white/10">
        <div
          className="h-full transition-all duration-500"
          style={{
            width: `${progressPct}%`,
            background: `linear-gradient(90deg, ${accent}, ${secondary})`,
          }}
        />
      </div>
    </div>
  );
}
