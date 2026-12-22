import type { StoryArcId } from "@/types/game";

/**
 * Scenario-authentic illustrated character badge matching all 6 Story Arcs:
 * - zombie-outbreak: Dr. Vance (silver hair, brass/amber lab goggles, white lab coat)
 * - spy-cipher: MI6 Handler Zero (silver-templed hair, glowing cyan ear-piece, tuxedo & bow-tie)
 * - time-rift: Archivist Nova (violet-streaked hair, round brass spectacles, Victorian waistcoat)
 * - grand-heist: Crew Lead Ace (swept dark hair, sleek black glasses, burgundy velvet tuxedo)
 * - dino-escape: Warden Kane (amber ranger hard-hat/cap, khaki tactical vest, headset mic)
 * - stillageddon: Chief Fabricator (cobalt-blue welding helmet flipped up, hi-vis forge overalls)
 */
export function DrVanceAvatar({
  storyId,
  accentHex,
}: {
  storyId: StoryArcId;
  accentHex: string;
}) {
  if (storyId === "spy-cipher") {
    return (
      <div
        className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 bg-[#091824] shadow-inner"
        style={{ borderColor: accentHex }}
        title="MI6 Handler // Zero"
      >
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <circle cx="32" cy="34" r="26" fill="rgba(56, 189, 248, 0.14)" />
          <path d="M12 64 L20 46 L44 46 L52 64 Z" fill="#111827" stroke="#38BDF8" strokeWidth="1" />
          <path d="M26 46 L32 61 L38 46 Z" fill="#F8FAFC" />
          <polygon points="27,49 32,51 27,53" fill="#0F172A" />
          <polygon points="37,49 32,51 37,53" fill="#0F172A" />
          <path d="M19 25 C19 13, 45 13, 45 25 L44 30 L20 30 Z" fill="#334155" />
          <path d="M19 24 L22 24 L21 31 L19 30 Z" fill="#CBD5E1" />
          <path d="M45 24 L42 24 L43 31 L45 30 Z" fill="#CBD5E1" />
          <path d="M21 23 C21 18, 43 18, 43 23 L42 38 C42 44, 36 47, 32 47 C28 47, 22 44, 22 38 Z" fill="#DFB99B" />
          <circle cx="43.5" cy="33" r="2.6" fill="#38BDF8" />
          <path d="M23 28 L29 29" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
          <path d="M41 28 L35 29" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
          <circle cx="26.5" cy="31.5" r="1.8" fill="#0F172A" />
          <circle cx="37.5" cy="31.5" r="1.8" fill="#0F172A" />
          <path d="M28 41 Q32 42.5 36 41" stroke="#475569" strokeWidth="1.5" fill="none" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  if (storyId === "time-rift") {
    return (
      <div
        className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 bg-[#170F2E] shadow-inner"
        style={{ borderColor: accentHex }}
        title="Archivist Nova"
      >
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <circle cx="32" cy="34" r="26" fill="rgba(167, 139, 250, 0.18)" />
          <path d="M13 64 L21 46 L43 46 L51 64 Z" fill="#4C1D95" />
          <path d="M26 46 L32 62 L38 46 Z" fill="#D97706" />
          <path d="M16 28 L13 20 L21 17 L24 10 L33 14 L41 10 L45 18 L51 21 L47 29 Z" fill="#312E81" />
          <path d="M21 17 L27 12 L29 18 Z" fill="#C084FC" />
          <path d="M38 13 L45 17 L41 21 Z" fill="#C084FC" />
          <path d="M21 24 C21 19, 43 19, 43 24 L42 38 C42 43, 36 47, 32 47 C28 47, 22 43, 22 38 Z" fill="#F1CBAF" />
          <circle cx="26.5" cy="31.5" r="5.2" fill="rgba(34,211,238,0.16)" stroke="#F59E0B" strokeWidth="1.8" />
          <circle cx="37.5" cy="31.5" r="5.2" fill="rgba(34,211,238,0.16)" stroke="#F59E0B" strokeWidth="1.8" />
          <line x1="31.7" y1="31.5" x2="32.3" y2="31.5" stroke="#F59E0B" strokeWidth="1.8" />
          <circle cx="26.5" cy="31.5" r="1.8" fill="#1E293B" />
          <circle cx="37.5" cy="31.5" r="1.8" fill="#1E293B" />
          <path d="M28 41 Q32 44 36 41" stroke="#6D28D9" strokeWidth="1.5" fill="none" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  if (storyId === "grand-heist") {
    return (
      <div
        className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 bg-[#260C15] shadow-inner"
        style={{ borderColor: accentHex }}
        title="Crew Comms // Ace"
      >
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <circle cx="32" cy="34" r="26" fill="rgba(251, 113, 133, 0.16)" />
          <path d="M12 64 L20 46 L44 46 L52 64 Z" fill="#881337" stroke="#E5B85B" strokeWidth="1" />
          <path d="M26 46 L32 61 L38 46 Z" fill="#F8FAFC" />
          <polygon points="27,49 32,51 27,53" fill="#111827" />
          <polygon points="37,49 32,51 37,53" fill="#111827" />
          <circle cx="41" cy="54" r="2.2" fill="#E5B85B" />
          <path d="M19 26 C18 14, 44 11, 45 25 L43 29 L20 29 Z" fill="#271C19" />
          <path d="M21 24 C21 19, 43 19, 43 24 L42 38 C42 43, 36 47, 32 47 C28 47, 22 43, 22 38 Z" fill="#EAC2A4" />
          <rect x="21.5" y="28" width="9.5" height="6.8" rx="1.6" fill="none" stroke="#111827" strokeWidth="1.9" />
          <rect x="33" y="28" width="9.5" height="6.8" rx="1.6" fill="none" stroke="#111827" strokeWidth="1.9" />
          <line x1="31" y1="30.5" x2="33" y2="30.5" stroke="#111827" strokeWidth="1.8" />
          <circle cx="26.3" cy="31.5" r="1.7" fill="#111827" />
          <circle cx="37.7" cy="31.5" r="1.7" fill="#111827" />
          <path d="M27.5 40.5 Q32 43.5 37 40" stroke="#7F1D1D" strokeWidth="1.5" fill="none" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  if (storyId === "dino-escape") {
    return (
      <div
        className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 bg-[#21180A] shadow-inner"
        style={{ borderColor: accentHex }}
        title="Warden Kane // Sector 9"
      >
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <circle cx="32" cy="34" r="26" fill="rgba(245, 158, 11, 0.16)" />
          {/* Ranger tactical vest */}
          <path d="M12 64 L20 46 L44 46 L52 64 Z" fill="#3F4E38" stroke="#F59E0B" strokeWidth="1" />
          <path d="M27 46 L32 62 L37 46 Z" fill="#92400E" />
          {/* Face */}
          <path d="M21 24 C21 19, 43 19, 43 24 L42 38 C42 44, 36 47, 32 47 C28 47, 22 44, 22 38 Z" fill="#D9A883" />
          {/* Ranger Brim Hat with Amber Sector 9 Band */}
          <path d="M12 22 Q32 18 52 22 L48 24 Q32 21 16 24 Z" fill="#57432B" />
          <path d="M20 22 C20 11, 44 11, 44 22 Z" fill="#71583A" />
          <rect x="20" y="19.5" width="24" height="2.8" fill="#F59E0B" />
          {/* Eyes & Comms Boom Mic */}
          <circle cx="26.5" cy="31" r="1.9" fill="#1E293B" />
          <circle cx="37.5" cy="31" r="1.9" fill="#1E293B" />
          <path d="M43 34 Q42 42 34 42" stroke="#22C55E" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          <circle cx="34" cy="42" r="2" fill="#22C55E" />
        </svg>
      </div>
    );
  }

  if (storyId === "stillageddon") {
    return (
      <div
        className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 bg-[#0B1933] shadow-inner"
        style={{ borderColor: accentHex }}
        title="Chief Fabricator // Forge-1"
      >
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <circle cx="32" cy="34" r="26" fill="rgba(59, 130, 246, 0.18)" />
          {/* Cobalt Blue Workshop Jacket & Hi-Vis Amber Straps */}
          <path d="M12 64 L20 46 L44 46 L52 64 Z" fill="#1D4ED8" stroke="#60A5FA" strokeWidth="1" />
          <rect x="22" y="47" width="4" height="17" fill="#F59E0B" />
          <rect x="38" y="47" width="4" height="17" fill="#F59E0B" />
          {/* Face */}
          <path d="M21 25 C21 20, 43 20, 43 25 L42 39 C42 44, 36 47, 32 47 C28 47, 22 44, 22 39 Z" fill="#E4B897" />
          {/* Flipped-up Powder-Coated Blue Welding Hood with Glowing Amber Visor Strip */}
          <path d="M17 25 C17 11, 47 11, 47 25 Z" fill="#2563EB" stroke="#1E3A8A" strokeWidth="1.5" />
          <rect x="22" y="16" width="20" height="5.5" rx="2" fill="#0F172A" stroke="#F59E0B" strokeWidth="1.4" />
          {/* Determined eyes & grin */}
          <circle cx="26.5" cy="32" r="1.9" fill="#0F172A" />
          <circle cx="37.5" cy="32" r="1.9" fill="#0F172A" />
          <path d="M27.5 41 Q32 43.5 36.5 41" stroke="#334155" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  // Default: zombie-outbreak (Dr. Vance)
  return (
    <div
      className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-[#B8843B] bg-[#0E2419] shadow-inner"
      title="Dr. Vance // Lab Lead"
    >
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <circle cx="32" cy="34" r="26" fill="rgba(52, 211, 153, 0.16)" />
        <path d="M12 64 L20 46 L44 46 L52 64 Z" fill="#E2E8F0" stroke="#1E293B" strokeWidth="1.5" />
        <path d="M25 46 L32 62 L39 46 Z" fill="#1E293B" />
        <path
          d="M16 29 L9 22 L17 20 L13 11 L23 15 L26 6 L32 13 L39 6 L41 15 L51 11 L47 20 L55 23 L48 29 Z"
          fill="#CBD5E1"
          stroke="#334155"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M20 24 C20 18, 44 18, 44 24 L43 38 C43 43, 36 47, 32 47 C28 47, 21 43, 21 38 Z"
          fill="#E5C2A3"
          stroke="#334155"
          strokeWidth="1.4"
        />
        <rect x="19" y="18" width="26" height="5" rx="2" fill="#5C3A1B" />
        <circle cx="26" cy="20" r="6" fill="#C88A2E" stroke="#3B230E" strokeWidth="1.5" />
        <circle cx="26" cy="20" r="3.8" fill="#FBBF24" />
        <circle cx="24.8" cy="18.8" r="1.2" fill="#FEF3C7" />
        <circle cx="38" cy="20" r="6" fill="#C88A2E" stroke="#3B230E" strokeWidth="1.5" />
        <circle cx="38" cy="20" r="3.8" fill="#FBBF24" />
        <circle cx="36.8" cy="18.8" r="1.2" fill="#FEF3C7" />
        <path d="M22 28 Q26 26.5 29 28" stroke="#94A3B8" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <path d="M35 28 Q38 26.5 42 28" stroke="#94A3B8" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <circle cx="26" cy="31.5" r="2.5" fill="#FFFFFF" />
        <circle cx="26.3" cy="31.5" r="1.3" fill="#1E293B" />
        <circle cx="38" cy="31.5" r="2.5" fill="#FFFFFF" />
        <circle cx="37.7" cy="31.5" r="1.3" fill="#1E293B" />
        <path d="M32 30 L30.5 37 L33.5 37" stroke="#A67C5B" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        <path d="M27 41 Q32 43.5 37 41" stroke="#475569" strokeWidth="1.5" fill="none" strokeLinecap="round" />
      </svg>
    </div>
  );
}
