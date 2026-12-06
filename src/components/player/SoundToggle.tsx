"use client";

import { useEffect, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { isSoundMuted, setSoundMuted, unlockAudio } from "@/lib/audio";

export function SoundToggle() {
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    setMuted(isSoundMuted());
  }, []);

  const toggle = () => {
    unlockAudio();
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={muted ? "Unmute sound effects" : "Mute sound effects"}
      className="relative flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-[#141821] text-[#F5F7FA] transition hover:border-white/20 active:scale-95"
    >
      {!muted && (
        <span
          aria-hidden="true"
          className="absolute right-2.5 top-2.5 h-1.5 w-1.5 rounded-full bg-[#34D399]"
        />
      )}
      {muted ? (
        <VolumeX className="h-5 w-5 text-[#98A2B3]" />
      ) : (
        <Volume2 className="h-5 w-5" />
      )}
    </button>
  );
}
