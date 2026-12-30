"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, KeyRound, Lock, Sparkles, Users } from "lucide-react";
import { LegalFooterLinks } from "@/components/legal/LegalPageLayout";
import { unlockAudio } from "@/lib/audio";
import { validateUserText } from "@/lib/moderation";
import {
  clearPlayerSession,
  getOrCreateDeviceId,
  loadPlayerSession,
  savePlayerSession,
} from "@/lib/session";
import { getGameStore } from "@/lib/store";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import type { PlayerSession } from "@/types/game";

export default function JoinViaCodeLandingPage() {
  const router = useRouter();
  const [tab, setTab] = useState<"game" | "team">("game");
  const [gameCode, setGameCode] = useState("");
  const [teamCode, setTeamCode] = useState("");
  const [nickname, setNickname] = useState("");
  const [rejoin, setRejoin] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [existingSession, setExistingSession] = useState<PlayerSession | null>(
    null,
  );
  const [isSoloDemo, setIsSoloDemo] = useState(false);

  useEffect(() => {
    setExistingSession(loadPlayerSession());
    setIsSoloDemo(!isSupabaseConfigured());
  }, []);

  const handleGameCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    unlockAudio();
    const cleaned = gameCode.trim().toUpperCase();
    if (!cleaned || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/games/lookup?code=${encodeURIComponent(cleaned)}`,
      );
      const data = (await res.json()) as {
        game?: { slug: string };
        error?: string;
      };
      if (!res.ok || !data.game) {
        setError(data.error || "Escape code not found.");
        setBusy(false);
        return;
      }
      router.push(`/g/${encodeURIComponent(data.game.slug)}`);
    } catch {
      setError("Network error while looking up escape code.");
      setBusy(false);
    }
  };

  const handleTeamCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    unlockAudio();
    if (!nickname.trim() || teamCode.trim().length < 4 || busy) return;
    const nicknameCheck = validateUserText(nickname, "Nickname");
    if (!nicknameCheck.ok) {
      setError(nicknameCheck.error);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const store = getGameStore();
      const deviceId = getOrCreateDeviceId();
      const session = await store.joinTeam({
        teamCode: teamCode.trim().toUpperCase(),
        nickname: nickname.trim(),
        deviceId,
        rejoin,
      });
      savePlayerSession(session);
      router.push("/play");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not join team.");
      setBusy(false);
    }
  };

  return (
    <main className="safe-top safe-bottom mx-auto flex min-h-dvh w-full max-w-md flex-col justify-between px-5 pb-6">
      <div className="pt-4">
        <div className="mb-8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#E5B85B]/40 bg-[#E5B85B]/15 text-[#E5B85B]">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#E5B85B]">
                House Escape Room
              </div>
              <h1 className="text-xl font-extrabold tracking-tight">
                Join an Escape
              </h1>
            </div>
          </div>
          {isSoloDemo && (
            <span className="rounded-full border border-white/10 bg-[#141821] px-2.5 py-1 text-[11px] font-medium text-[#98A2B3]">
              Solo / Demo
            </span>
          )}
        </div>

        {existingSession && (
          <div className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-[#34D399]/30 bg-[#34D399]/10 p-4">
            <div className="min-w-0">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#34D399]">
                Active Team Found
              </div>
              <div className="truncate text-sm font-bold text-[#F5F7FA]">
                {existingSession.teamName}{" "}
                <span className="font-mono-tabular font-normal text-[#98A2B3]">
                  ({existingSession.teamCode})
                </span>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Link
                href="/play"
                onClick={() => unlockAudio()}
                className="btn-gold flex h-11 items-center rounded-xl px-4 text-xs font-bold"
              >
                Resume
              </Link>
              <button
                type="button"
                onClick={() => {
                  clearPlayerSession();
                  setExistingSession(null);
                }}
                className="h-11 rounded-xl border border-white/10 bg-[#141821] px-3 text-xs text-[#98A2B3]"
              >
                Leave
              </button>
            </div>
          </div>
        )}

        <section className="rounded-[24px] border border-white/10 bg-[#141821] p-6 shadow-2xl">
          <div className="mb-6 grid grid-cols-2 gap-1.5 rounded-2xl border border-white/8 bg-[#0C0E13] p-1">
            <button
              type="button"
              onClick={() => {
                setTab("game");
                setError(null);
              }}
              className={`min-h-11 rounded-xl text-sm font-semibold transition ${
                tab === "game"
                  ? "bg-[#1B202C] text-[#F5F7FA] shadow"
                  : "text-[#98A2B3]"
              }`}
            >
              Game Code
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("team");
                setError(null);
              }}
              className={`min-h-11 rounded-xl text-sm font-semibold transition ${
                tab === "team"
                  ? "bg-[#1B202C] text-[#F5F7FA] shadow"
                  : "text-[#98A2B3]"
              }`}
            >
              Join Team
            </button>
          </div>

          {tab === "game" ? (
            <form onSubmit={handleGameCodeSubmit} className="flex flex-col gap-4">
              <p className="text-xs leading-relaxed text-[#98A2B3]">
                Enter the 6-character code from your host&apos;s poster (or scan
                their Lobby QR code). No account needed.
              </p>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="game-code"
                  className="text-xs font-semibold uppercase tracking-wider text-[#98A2B3]"
                >
                  Escape Code
                </label>
                <input
                  id="game-code"
                  type="text"
                  required
                  maxLength={8}
                  autoCapitalize="characters"
                  autoComplete="off"
                  value={gameCode}
                  onChange={(e) =>
                    setGameCode(
                      e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""),
                    )
                  }
                  placeholder={isSoloDemo ? "e.g. DEMO26" : "e.g. ABC123"}
                  className="font-mono-tabular h-14 w-full rounded-2xl border border-white/12 bg-[#1B202C] px-4 text-center text-xl font-bold tracking-[0.25em] text-[#F5F7FA] placeholder:text-base placeholder:font-normal placeholder:tracking-normal placeholder:text-[#667085]/70 focus:border-[#E5B85B] focus:outline-none focus:ring-4 focus:ring-[#E5B85B]/15"
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#F87171]/35 bg-[#F87171]/10 px-3.5 py-2.5 text-sm text-[#FCA5A5]"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={busy || gameCode.trim().length < 4}
                className="btn-gold mt-1 flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl text-base font-bold transition disabled:opacity-60"
              >
                <KeyRound className="h-5 w-5" />
                {busy ? "Finding Escape..." : "Enter Escape Lobby"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleTeamCodeSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="team-code"
                  className="text-xs font-semibold uppercase tracking-wider text-[#98A2B3]"
                >
                  4-Letter Team Code
                </label>
                <input
                  id="team-code"
                  type="text"
                  required
                  maxLength={4}
                  autoCapitalize="characters"
                  autoComplete="off"
                  value={teamCode}
                  onChange={(e) =>
                    setTeamCode(
                      e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""),
                    )
                  }
                  placeholder="STAR"
                  className="font-mono-tabular h-14 w-full rounded-2xl border border-white/12 bg-[#1B202C] px-4 text-center text-xl font-bold tracking-[0.25em] text-[#F5F7FA] placeholder:text-[#667085] focus:border-[#E5B85B] focus:outline-none focus:ring-4 focus:ring-[#E5B85B]/15"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="nickname"
                  className="text-xs font-semibold uppercase tracking-wider text-[#98A2B3]"
                >
                  Your Nickname
                </label>
                <input
                  id="nickname"
                  type="text"
                  required
                  maxLength={24}
                  autoComplete="given-name"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="e.g. Alex"
                  className="h-14 w-full rounded-2xl border border-white/12 bg-[#1B202C] px-4 text-base text-[#F5F7FA] placeholder:text-[#667085] focus:border-[#E5B85B] focus:outline-none focus:ring-4 focus:ring-[#E5B85B]/15"
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[#98A2B3]">
                <input
                  type="checkbox"
                  checked={rejoin}
                  onChange={(e) => setRejoin(e.target.checked)}
                  className="h-4 w-4 rounded border-white/20 bg-[#1B202C] accent-[#E5B85B]"
                />
                Restore my session if I&apos;m already on this team
              </label>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#F87171]/35 bg-[#F87171]/10 px-3.5 py-2.5 text-sm text-[#FCA5A5]"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={busy || !nickname.trim() || teamCode.trim().length < 4}
                className="btn-gold mt-1 flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl text-base font-bold transition disabled:opacity-60"
              >
                {busy ? "Joining..." : "Join Team"}
                <ArrowRight className="h-5 w-5" />
              </button>
            </form>
          )}
        </section>
      </div>

      <footer className="mt-8 flex flex-col items-center gap-3 text-center text-xs text-[#98A2B3]">
        <p className="inline-flex items-center justify-center gap-1.5">
          <Users className="h-3.5 w-3.5 text-[#E5B85B]" />
          No login required for guests · Works in Safari &amp; Chrome
        </p>
        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#141821] px-3.5 py-1.5 text-[11px] font-semibold text-[#98A2B3] transition hover:border-[#E5B85B]/40 hover:text-[#F5F7FA]"
        >
          <Lock className="h-3 w-3 text-[#E5B85B]" />
          Hosting an escape? Open Host Console
        </Link>
        <LegalFooterLinks className="pt-1" />
      </footer>
    </main>
  );
}
