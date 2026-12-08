import type { StoryArcId } from "@/types/game";

/**
 * Stylized vector portrait avatar matching Dr. Vance from zombie_escape.mp4
 * (spiky silver-white Einstein hair, brass/amber lab goggles perched on forehead,
 * white lab coat collar & dark turtleneck) — or themed handler badge for other arcs.
 */
export function DrVanceAvatar({
  storyId,
  accentHex,
}: {
  storyId: StoryArcId;
  accentHex: string;
}) {
  if (storyId !== "zombie-outbreak") {
    return (
      <div
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border text-xs font-black"
        style={{
          borderColor: `${accentHex}66`,
          backgroundColor: `${accentHex}1A`,
          color: accentHex,
        }}
      >
        HQ
      </div>
    );
  }

  return (
    <div
      className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-[#B8843B] bg-[#0E2419] shadow-inner"
      title="Dr. Vance // Lab Lead"
    >
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        {/* Lab emerald glow backdrop */}
        <circle cx="32" cy="34" r="26" fill="rgba(52, 211, 153, 0.16)" />

        {/* White Lab Coat lapels & dark turtleneck (0:06 & 0:26 in video) */}
        <path d="M12 64 L20 46 L44 46 L52 64 Z" fill="#E2E8F0" stroke="#1E293B" strokeWidth="1.5" />
        <path d="M25 46 L32 62 L39 46 Z" fill="#1E293B" />

        {/* Spiky silver-white scientist hair */}
        <path
          d="M16 29 L9 22 L17 20 L13 11 L23 15 L26 6 L32 13 L39 6 L41 15 L51 11 L47 20 L55 23 L48 29 Z"
          fill="#CBD5E1"
          stroke="#334155"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />

        {/* Expressive stylized face & chin */}
        <path
          d="M20 24 C20 18, 44 18, 44 24 L43 38 C43 43, 36 47, 32 47 C28 47, 21 43, 21 38 Z"
          fill="#E5C2A3"
          stroke="#334155"
          strokeWidth="1.4"
        />

        {/* Brass Steampunk Goggles perched on forehead with glowing amber lenses! (0:06 & 0:26) */}
        <rect x="19" y="18" width="26" height="5" rx="2" fill="#5C3A1B" />
        <circle cx="26" cy="20" r="6" fill="#C88A2E" stroke="#3B230E" strokeWidth="1.5" />
        <circle cx="26" cy="20" r="3.8" fill="#FBBF24" />
        <circle cx="24.8" cy="18.8" r="1.2" fill="#FEF3C7" />
        <circle cx="38" cy="20" r="6" fill="#C88A2E" stroke="#3B230E" strokeWidth="1.5" />
        <circle cx="38" cy="20" r="3.8" fill="#FBBF24" />
        <circle cx="36.8" cy="18.8" r="1.2" fill="#FEF3C7" />

        {/* Wide expressive eyes & silver eyebrows */}
        <path d="M22 28 Q26 26.5 29 28" stroke="#94A3B8" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <path d="M35 28 Q38 26.5 42 28" stroke="#94A3B8" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <circle cx="26" cy="31.5" r="2.5" fill="#FFFFFF" />
        <circle cx="26.3" cy="31.5" r="1.3" fill="#1E293B" />
        <circle cx="38" cy="31.5" r="2.5" fill="#FFFFFF" />
        <circle cx="37.7" cy="31.5" r="1.3" fill="#1E293B" />

        {/* Prominent nose & determined grin */}
        <path d="M32 30 L30.5 37 L33.5 37" stroke="#A67C5B" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        <path d="M27 41 Q32 43.5 37 41" stroke="#475569" strokeWidth="1.5" fill="none" strokeLinecap="round" />
      </svg>
    </div>
  );
}
