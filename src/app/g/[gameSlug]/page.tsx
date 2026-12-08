"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Check, Sparkles, Users } from "lucide-react";
import { DEFAULT_STORY_ID, STORY_ARC_LIST } from "@/data/stories";
import { unlockAudio } from "@/lib/audio";
import {
  clearPlayerSession,
  getOrCreateDeviceId,
  loadPlayerSession,
  savePlayerSession,
} from "@/lib/session";
import { getGameStore } from "@/lib/store";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import type { GameStatus, PlayerSession, StoryArcId } from "@/types/game";

interface PublicGameInfo {
  id: string;
  slug: string;
  joinCode: string;
  title: string;
  status: GameStatus;
  defaultStoryId: StoryArcId;
}

export default function GameLobbyPage({
  params,
}: {
  params: Promise<{ gameSlug: string }>;
}) {
  const { gameSlug } = use(params);
  const router = useRouter();

  const [gameInfo, setGameInfo] = useState<PublicGameInfo | null>(null);
  const [gameError, setGameError] = useState<string | null>(null);
  const [loadingGame, setLoadingGame] = useState(true);

  const [tab, setTab] = useState<"create" | "join">("create");
  const [nickname, setNickname] = useState("");
  const [teamName, setTeamName] = useState("");
  const [storyId, setStoryId] = useState<StoryArcId>(DEFAULT_STORY_ID);
  const [teamCode, setTeamCode] = useState("");
  const [rejoin, setRejoin] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [existingSession, setExistingSession] = useState<PlayerSession | null>(
    null,
  );
  const [isSoloDemo, setIsSoloDemo] = useState(false);

  useEffect(() => {
    setExistingSession(loadPlayerSession());
    setIsSoloDemo(!isSupabaseConfigured());

    void fetch(`/api/games/lookup?slug=${encodeURIComponent(gameSlug)}`)
      .then(async (res) => {
        const data = (await res.json()) as {
          game?: PublicGameInfo;
          error?: string;
        };
        if (!res.ok || !data.game) {
          setGameError(data.error || "Escape not found.");
        } else {
          setGameInfo(data.game);
          setStoryId(data.game.defaultStoryId);
        }
      })
      .catch(() => setGameError("Could not load escape details."))
      .finally(() => setLoadingGame(false));
  }, [gameSlug]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    unlockAudio();
    if (!nickname.trim() || busy) return;

    setBusy(true);
    setError(null);
    try {
      const store = getGameStore();
      const deviceId = getOrCreateDeviceId();

      const session =
        tab === "create"
          ? await store.createTeam({
              gameSlug,
              teamName: teamName.trim() || `${nickname.trim()}'s Team`,
              nickname: nickname.trim(),
              deviceId,
              storyId,
            })
          : await store.joinTeam({
              teamCode: teamCode.trim().toUpperCase(),
              nickname: nickname.trim(),
              deviceId,
              rejoin,
            });

      savePlayerSession({ ...session, gameSlug: session.gameSlug || gameSlug });
      router.push("/play");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not enter game.");
      setBusy(false);
    }
  };

  if (loadingGame) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md items-center justify-center px-5 text-sm text-[#98A2B3]">
        Loading escape lobby...
      </main>
    );
  }

  if (gameError || !gameInfo) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-5 text-center">
        <p className="text-sm text-[#FCA5A5]">
          {gameError || "Escape not found."}
        </p>
        <Link
          href="/"
          className="btn-gold inline-flex h-12 items-center rounded-2xl px-6 text-sm font-bold"
        >
          Enter Another Code
        </Link>
      </main>
    );
  }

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
                House Escape Room · No Login
              </div>
              <h1 className="text-xl font-extrabold tracking-tight">
                {gameInfo.title}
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
                setTab("create");
                setError(null);
              }}
              className={`min-h-11 rounded-xl text-sm font-semibold transition ${
                tab === "create"
                  ? "bg-[#1B202C] text-[#F5F7FA] shadow"
                  : "text-[#98A2B3]"
              }`}
            >
              Create Team
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("join");
                setError(null);
              }}
              className={`min-h-11 rounded-xl text-sm font-semibold transition ${
                tab === "join"
                  ? "bg-[#1B202C] text-[#F5F7FA] shadow"
                  : "text-[#98A2B3]"
              }`}
            >
              Join / Rejoin
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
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
                placeholder="e.g. Maya"
                className="h-14 w-full rounded-2xl border border-white/12 bg-[#1B202C] px-4 text-base text-[#F5F7FA] placeholder:text-[#667085] focus:border-[#E5B85B] focus:outline-none focus:ring-4 focus:ring-[#E5B85B]/15"
              />
            </div>

            {tab === "create" ? (
              <>
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="team-name"
                    className="text-xs font-semibold uppercase tracking-wider text-[#98A2B3]"
                  >
                    Team Name
                  </label>
                  <input
                    id="team-name"
                    type="text"
                    maxLength={32}
                    autoComplete="off"
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                    placeholder="e.g. Team Starlight"
                    className="h-14 w-full rounded-2xl border border-white/12 bg-[#1B202C] px-4 text-base text-[#F5F7FA] placeholder:text-[#667085] focus:border-[#E5B85B] focus:outline-none focus:ring-4 focus:ring-[#E5B85B]/15"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#98A2B3]">
                      Choose Your Story Arc
                    </span>
                    <span className="text-[11px] text-[#667085]">
                      Same house clues · unique plot
                    </span>
                  </div>
                  <div
                    role="radiogroup"
                    aria-label="Story arc"
                    className="grid grid-cols-1 gap-2"
                  >
                    {STORY_ARC_LIST.map((arc) => {
                      const selected = storyId === arc.id;
                      return (
                        <button
                          key={arc.id}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => setStoryId(arc.id)}
                          className={`flex items-start justify-between gap-3 rounded-2xl border p-3.5 text-left transition ${
                            selected
                              ? "bg-[#1B202C]"
                              : "border-white/10 bg-[#0C0E13]/65 hover:border-white/20"
                          }`}
                          style={
                            selected
                              ? {
                                  borderColor: arc.theme.badgeBorder,
                                  boxShadow: `0 0 0 1px ${arc.theme.badgeBorder}`,
                                }
                              : undefined
                          }
                        >
                          <div className="min-w-0 flex-1">
                            <div className="mb-1 flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-[#F5F7FA]">
                                {arc.title}
                              </span>
                              <span
                                className="rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                                style={{
                                  backgroundColor: arc.theme.badgeBg,
                                  borderColor: arc.theme.badgeBorder,
                                  color: arc.theme.accent,
                                }}
                              >
                                {arc.genreBadge}
                              </span>
                            </div>
                            <p className="text-xs leading-relaxed text-[#98A2B3]">
                              {arc.tagline}
                            </p>
                          </div>
                          <span
                            className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border"
                            style={
                              selected
                                ? {
                                    backgroundColor: arc.theme.accent,
                                    borderColor: arc.theme.accent,
                                    color: "#0C0E13",
                                  }
                                : { borderColor: "rgba(255,255,255,0.2)" }
                            }
                          >
                            {selected && <Check className="h-3 w-3 stroke-[3]" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : (
              <>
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
                <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[#98A2B3]">
                  <input
                    type="checkbox"
                    checked={rejoin}
                    onChange={(e) => setRejoin(e.target.checked)}
                    className="h-4 w-4 rounded border-white/20 bg-[#1B202C] accent-[#E5B85B]"
                  />
                  Rejoining on a different browser with my existing nickname
                </label>
              </>
            )}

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
              disabled={
                busy ||
                !nickname.trim() ||
                (tab === "join" && teamCode.trim().length < 4)
              }
              className="btn-gold mt-1 flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl text-base font-bold transition"
            >
              {busy
                ? "Entering..."
                : tab === "create"
                  ? "Create Team & Start"
                  : "Join Team"}
              <ArrowRight className="h-5 w-5" />
            </button>
          </form>
        </section>
      </div>

      <footer className="mt-6 flex flex-col gap-2 text-center text-xs text-[#98A2B3]">
        <p className="inline-flex items-center justify-center gap-1.5">
          <Users className="h-3.5 w-3.5 text-[#E5B85B]" />
          Play in Safari or Chrome · Sound on? Check your silent switch
        </p>
      </footer>
    </main>
  );
}
