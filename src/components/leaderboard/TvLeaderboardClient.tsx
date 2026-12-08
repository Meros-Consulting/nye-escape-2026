"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { Bell, Sparkles, Trophy } from "lucide-react";
import { NYE_GAME_CONFIG, SEED_ROOMS } from "@/data/seed-nye";
import { playSound } from "@/lib/audio";
import { buildGameLobbyUrl } from "@/lib/qr";
import { computeEffectiveSeconds, rankLeaderboard } from "@/lib/scoring";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { attachWakeLock } from "@/lib/wakelock";
import { stripArBroadcastPrefix } from "@/types/ar";
import type { GameStatus } from "@/types/game";

interface TvTeamRow {
  teamId: string;
  teamName: string;
  currentRoomSlug: string | null;
  currentRoomUnlocked: boolean;
  roomsCleared: number;
  tasksSolved: number;
  memberCount: number;
  penaltySeconds: number;
  startedAt: string;
  finishedAt: string | null;
}

interface TvEvent {
  id: string;
  message: string;
  createdAt: string;
}

const DEMO_TV_TEAMS: TvTeamRow[] = [
  {
    teamId: "demo-1",
    teamName: "Team Starlight",
    currentRoomSlug: "the-plug",
    currentRoomUnlocked: true,
    roomsCleared: 1,
    tasksSolved: 7,
    memberCount: 4,
    penaltySeconds: 30,
    startedAt: new Date(Date.now() - 18 * 60_000).toISOString(),
    finishedAt: null,
  },
  {
    teamId: "demo-2",
    teamName: "Midnight Owls",
    currentRoomSlug: "the-green-room",
    currentRoomUnlocked: true,
    roomsCleared: 1,
    tasksSolved: 6,
    memberCount: 4,
    penaltySeconds: 0,
    startedAt: new Date(Date.now() - 19 * 60_000).toISOString(),
    finishedAt: null,
  },
  {
    teamId: "demo-3",
    teamName: "Champagne Supernova",
    currentRoomSlug: "the-kitchen",
    currentRoomUnlocked: true,
    roomsCleared: 0,
    tasksSolved: 3,
    memberCount: 4,
    penaltySeconds: 60,
    startedAt: new Date(Date.now() - 21 * 60_000).toISOString(),
    finishedAt: null,
  },
];

function formatCountdown(ms: number): string {
  if (ms <= 0) return "00:00:00";
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function TvLeaderboardClient({ gameSlug }: { gameSlug?: string }) {
  const resolvedGameSlug =
    gameSlug || process.env.NEXT_PUBLIC_GAME_SLUG || NYE_GAME_CONFIG.slug;
  const [gameStatus, setGameStatus] = useState<GameStatus>("live");
  const [broadcast, setBroadcast] = useState<string | null>(null);
  const [midnightTarget, setMidnightTarget] = useState<number>(() =>
    Date.parse(NYE_GAME_CONFIG.midnightIso),
  );
  const [teams, setTeams] = useState<TvTeamRow[]>([]);
  const [events, setEvents] = useState<TvEvent[]>([]);
  const [isDemo, setIsDemo] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [lobbyQr, setLobbyQr] = useState("");
  const [fanfarePlayed, setFanfarePlayed] = useState(false);

  const loadSnapshot = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setIsDemo(true);
      setTeams(DEMO_TV_TEAMS);
      setBroadcast("Prosecco topped up at the bar between rooms!");
      setEvents([
        {
          id: "e1",
          message: "Team Starlight escaped The Kitchen",
          createdAt: new Date().toISOString(),
        },
        {
          id: "e2",
          message: "Champagne Supernova solved The Arched Windows & The Lawn Game",
          createdAt: new Date().toISOString(),
        },
      ]);
      return;
    }

    const { data: game } = await supabase
      .from("games")
      .select("*")
      .eq("slug", resolvedGameSlug)
      .maybeSingle();

    if (!game) return;

    const [{ data: board }, { data: feed }] = await Promise.all([
      supabase
        .from("v_leaderboard")
        .select("*")
        .eq("game_id", game.id),
      supabase
        .from("activity_events")
        .select("id, message, created_at")
        .eq("game_id", game.id)
        .order("created_at", { ascending: false })
        .limit(6),
    ]);

    setGameStatus(game.status as GameStatus);
    setBroadcast(game.broadcast);
    if (game.midnight_at) {
      setMidnightTarget(Date.parse(game.midnight_at));
    }

    if (board) {
      setTeams(
        board.map((r) => ({
          teamId: r.team_id,
          teamName: r.team_name,
          currentRoomSlug: r.current_room_slug,
          currentRoomUnlocked: Boolean(r.current_room_unlocked),
          roomsCleared: Number(r.rooms_cleared || 0),
          tasksSolved: Number(r.tasks_solved || 0),
          memberCount: Number(r.member_count || 0),
          penaltySeconds: Number(r.penalty_seconds || 0),
          startedAt: r.started_at,
          finishedAt: r.finished_at,
        })),
      );
    }

    if (feed) {
      setEvents(
        feed.map((e) => ({
          id: e.id,
          message: e.message,
          createdAt: e.created_at,
        })),
      );
    }
  }, [resolvedGameSlug]);

  useEffect(() => {
    const detachWakeLock = attachWakeLock();
    void loadSnapshot();

    const clock = window.setInterval(() => setNowMs(Date.now()), 1000);

    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      const channel = supabase
        .channel("tv-leaderboard")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "teams" },
          () => void loadSnapshot(),
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "team_task_progress" },
          () => void loadSnapshot(),
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "games" },
          () => void loadSnapshot(),
        )
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "activity_events" },
          () => void loadSnapshot(),
        )
        .subscribe();

      return () => {
        detachWakeLock();
        window.clearInterval(clock);
        void supabase.removeChannel(channel);
      };
    }

    return () => {
      detachWakeLock();
      window.clearInterval(clock);
    };
  }, [loadSnapshot]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const lobbyUrl = buildGameLobbyUrl(window.location.origin, resolvedGameSlug);
    void QRCode.toString(lobbyUrl, {
      type: "svg",
      margin: 1,
      color: { dark: "#0C0E13", light: "#FFFFFF" },
    }).then(setLobbyQr);
  }, [resolvedGameSlug]);

  const msToMidnight = midnightTarget - nowMs;
  const isMidnightTakeover = msToMidnight <= 60_000 && msToMidnight > -60_000;

  useEffect(() => {
    if (msToMidnight <= 0 && msToMidnight > -15_000 && !fanfarePlayed) {
      setFanfarePlayed(true);
      playSound("gameComplete");
    }
  }, [msToMidnight, fanfarePlayed]);

  const rankedTeams = useMemo(
    () => rankLeaderboard(teams, nowMs),
    [teams, nowMs],
  );

  const totalGuests = teams.reduce((sum, t) => sum + t.memberCount, 0);
  const totalTasksAcrossHouse = 16;

  // Full-screen Midnight Takeover (23:59:00 -> 00:01:00)
  if (isMidnightTakeover) {
    const secs = Math.max(0, Math.ceil(msToMidnight / 1000));
    return (
      <main className="flex h-dvh w-screen flex-col items-center justify-center overflow-hidden bg-[#0B0D12] text-center text-[#F5F7FA]">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#E5B85B]/40 bg-[#E5B85B]/15 px-5 py-2 text-sm font-bold uppercase tracking-[0.2em] text-[#E5B85B]">
          <Sparkles className="h-4 w-4" />
          {secs > 0 ? "Countdown to Midnight" : "Happy New Year"}
        </div>
        <div className="font-mono-tabular text-[14rem] font-extrabold leading-none tracking-tight text-[#E5B85B]">
          {secs > 0 ? secs : "2027"}
        </div>
        {secs === 0 && (
          <p className="mt-6 text-3xl font-semibold text-slate-200">
            Cheers to a brilliant year ahead!
          </p>
        )}
      </main>
    );
  }

  return (
    <div className="flex h-dvh w-screen cursor-none flex-col gap-6 overflow-hidden bg-[#0B0D12] px-10 py-8 text-[#F5F7FA]">
      {/* Header */}
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E5B85B]/40 bg-[#E5B85B]/15 text-[#E5B85B]">
            <Sparkles className="h-6 w-6" />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight">
            {NYE_GAME_CONFIG.title}
          </h1>
          <span className="inline-flex items-center gap-2 rounded-full bg-[#34D399]/15 px-3.5 py-1.5 text-xs font-bold uppercase tracking-widest text-[#34D399]">
            <span className="h-2 w-2 rounded-full bg-[#34D399]" />
            {isDemo ? "Preview Cast" : "Live Cast"}
          </span>
        </div>

        <div className="text-right">
          <div className="text-xs font-bold uppercase tracking-[0.16em] text-[#98A2B3]">
            Countdown to Midnight
          </div>
          <div className="font-mono-tabular text-4xl font-bold tracking-wider text-[#E5B85B]">
            {formatCountdown(msToMidnight)}
          </div>
        </div>
      </header>

      {/* LOBBY PHASE: Join QR on TV */}
      {gameStatus === "lobby" ? (
        <main className="grid flex-1 grid-cols-2 items-center gap-12">
          <div className="flex flex-col items-center rounded-3xl border border-white/10 bg-[#141821] p-10 text-center">
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-[#E5B85B]">
              Scan to Join on Your Phone
            </p>
            <h2 className="mb-6 text-3xl font-extrabold">
              Gather Your Team (3 Teams of 4)
            </h2>
            <div className="rounded-3xl bg-white p-5">
              {lobbyQr && (
                <div
                  className="h-56 w-56 [&>svg]:h-full [&>svg]:w-full"
                  dangerouslySetInnerHTML={{ __html: lobbyQr }}
                />
              )}
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <h3 className="text-sm font-bold uppercase tracking-widest text-[#98A2B3]">
              Teams Ready ({teams.length})
            </h3>
            {teams.map((t) => (
              <div
                key={t.teamId}
                className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#141821] px-6 py-5"
              >
                <span className="text-2xl font-bold">{t.teamName}</span>
                <span className="rounded-full bg-[#34D399]/15 px-4 py-1.5 text-sm font-semibold text-[#34D399]">
                  {t.memberCount} players joined
                </span>
              </div>
            ))}
          </div>
        </main>
      ) : gameStatus === "ended" || gameStatus === "wrap_up" ? (
        /* ENDED PHASE: Celebratory Final Podium (Times Revealed Here!) */
        <main className="flex flex-1 flex-col items-center justify-center gap-6">
          <div className="inline-flex items-center gap-2 text-sm font-bold uppercase tracking-[0.2em] text-[#E5B85B]">
            <Trophy className="h-5 w-5" />
            Final Podium · NYE Escape 2026
          </div>
          <div className="grid w-full max-w-5xl grid-cols-1 gap-4">
            {rankedTeams.map((t, idx) => (
              <div
                key={t.teamId}
                className={`flex items-center justify-between rounded-3xl border px-8 py-6 ${
                  idx === 0
                    ? "border-[#E5B85B]/50 bg-[#E5B85B]/10"
                    : "border-white/10 bg-[#141821]"
                }`}
              >
                <div className="flex items-center gap-5">
                  <span
                    className={`font-mono-tabular flex h-12 w-12 items-center justify-center rounded-2xl text-2xl font-extrabold ${
                      idx === 0
                        ? "bg-[#E5B85B] text-[#14110A]"
                        : "bg-[#1B202C] text-[#98A2B3]"
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <div>
                    <div className="text-2xl font-bold">{t.teamName}</div>
                    <div className="text-sm text-[#98A2B3]">
                      {t.roomsCleared} / 4 rooms cleared · {t.tasksSolved} tasks
                      solved
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono-tabular text-3xl font-bold text-[#E5B85B]">
                    {formatDuration(computeEffectiveSeconds(t, nowMs))}
                  </div>
                  <div className="text-xs text-[#98A2B3]">
                    effective time (incl. tiebreak hints)
                  </div>
                </div>
              </div>
            ))}
          </div>
        </main>
      ) : (
        /* LIVE PHASE: Calm Progress Standings + 2x2 Room Occupancy */
        <main className="grid min-h-0 flex-1 grid-cols-[1.45fr_1fr] gap-8">
          {/* Left: Team Progress (No Stressful Live Clocks) */}
          <section className="flex min-h-0 flex-col gap-4">
            <div className="flex items-baseline justify-between">
              <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-[#98A2B3]">
                Team Progress
              </h2>
              <span className="text-xs text-[#667085]">
                {rankedTeams.length} active teams · {totalGuests} guests playing
                · Times revealed at podium
              </span>
            </div>

            <div className="flex flex-1 flex-col justify-between gap-4">
              {rankedTeams.map((team, idx) => {
                const roomMeta = SEED_ROOMS.find(
                  (r) => r.slug === team.currentRoomSlug,
                );
                const pct = Math.min(
                  100,
                  Math.round((team.tasksSolved / totalTasksAcrossHouse) * 100),
                );
                return (
                  <div
                    key={team.teamId}
                    className={`grid flex-1 grid-cols-[54px_1.3fr_1fr_130px] items-center gap-5 rounded-3xl border px-7 py-5 ${
                      idx === 0
                        ? "border-[#E5B85B]/45 bg-gradient-to-r from-[#E5B85B]/12 to-[#141821]"
                        : "border-white/8 bg-[#141821]"
                    }`}
                  >
                    <div
                      className={`font-mono-tabular flex h-12 w-12 items-center justify-center rounded-2xl text-xl font-extrabold ${
                        idx === 0
                          ? "bg-[#E5B85B] text-[#14110A]"
                          : "border border-white/10 bg-[#1B202C] text-[#98A2B3]"
                      }`}
                    >
                      {idx + 1}
                    </div>

                    <div>
                      <div className="text-2xl font-bold tracking-tight">
                        {team.teamName}
                      </div>
                      <div className="mt-1 text-sm text-[#98A2B3]">
                        {roomMeta ? (
                          <>
                            Now in{" "}
                            <strong className="text-[#F5F7FA]">
                              {roomMeta.name}
                            </strong>
                          </>
                        ) : (
                          <strong className="text-[#34D399]">
                            All rooms cleared!
                          </strong>
                        )}{" "}
                        · {team.memberCount} players
                      </div>
                    </div>

                    <div className="flex flex-col gap-2">
                      <div className="flex justify-between text-xs text-[#98A2B3]">
                        <span>Overall progress</span>
                        <strong className="text-[#F5F7FA]">
                          {team.tasksSolved} / {totalTasksAcrossHouse} tasks
                        </strong>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-white/10">
                        <div
                          className={`h-full rounded-full ${
                            idx === 0
                              ? "bg-gradient-to-r from-[#E5B85B] to-[#34D399]"
                              : "bg-[#34D399]"
                          }`}
                          style={{ width: `${Math.max(6, pct)}%` }}
                        />
                      </div>
                    </div>

                    <div className="text-right">
                      <div
                        className={`font-mono-tabular text-2xl font-bold ${
                          idx === 0 ? "text-[#E5B85B]" : "text-[#F5F7FA]"
                        }`}
                      >
                        {team.roomsCleared} / 4
                      </div>
                      <div className="text-xs text-[#98A2B3]">rooms cleared</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Right: 2x2 Room Occupancy Grid */}
          <section className="flex min-h-0 flex-col gap-4">
            <div className="flex items-baseline justify-between">
              <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-[#98A2B3]">
                Live Room Occupancy
              </h2>
              <span className="text-xs text-[#667085]">
                Dynamic routing · Always 1 room free
              </span>
            </div>

            <div className="grid flex-1 grid-cols-2 grid-rows-2 gap-4">
              {SEED_ROOMS.map((room) => {
                const occupants = teams.filter(
                  (t) =>
                    t.currentRoomSlug === room.slug &&
                    t.currentRoomUnlocked &&
                    !t.finishedAt,
                );
                const isOpen = occupants.length === 0;
                return (
                  <div
                    key={room.slug}
                    className={`flex flex-col justify-between rounded-3xl border p-6 ${
                      isOpen
                        ? "border-dashed border-white/15 bg-[#141821]/70"
                        : "border-white/8 bg-[#141821]"
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="font-mono-tabular text-xs font-bold tracking-widest text-[#E5B85B]">
                          ROOM 0{room.sortOrder}
                        </div>
                        <div className="mt-1 text-xl font-bold">
                          {room.name}
                        </div>
                        <div className="text-xs text-[#98A2B3]">
                          {room.subtitle || `${room.tasks.length} tasks`}
                        </div>
                      </div>
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          isOpen
                            ? "bg-white/5 text-[#98A2B3]"
                            : "bg-[#34D399]/15 text-[#34D399]"
                        }`}
                      >
                        {isOpen
                          ? "Open"
                          : `${occupants.length} ${occupants.length === 1 ? "team" : "teams"}`}
                      </span>
                    </div>

                    <div
                      className={`rounded-2xl border border-white/8 px-4 py-3.5 ${
                        isOpen ? "bg-white/[0.02]" : "bg-[#1B202C]"
                      }`}
                    >
                      {isOpen ? (
                        <>
                          <div className="text-sm font-semibold text-[#98A2B3]">
                            Ready for next team
                          </div>
                          <div className="text-xs text-[#667085]">
                            No waiting or room sharing
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="text-base font-bold text-[#F5F7FA]">
                            {occupants.map((o) => o.teamName).join(", ")}
                          </div>
                          <div className="text-xs text-[#98A2B3]">
                            Currently solving clues
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </main>
      )}

      {/* Single-Line Live Feed + Host Broadcast Footer */}
      <footer className="flex h-14 items-center gap-5 overflow-hidden rounded-2xl border border-white/8 bg-[#141821] px-5">
        <span className="shrink-0 rounded-lg bg-[#E5B85B]/15 px-3 py-1.5 text-[11px] font-bold uppercase tracking-widest text-[#E5B85B]">
          Live Feed
        </span>
        <div className="flex min-w-0 flex-1 items-center gap-6 overflow-hidden whitespace-nowrap text-sm text-slate-300">
          {events.slice(0, 2).map((ev, idx) => (
            <span key={ev.id} className="truncate">
              {idx > 0 && <span className="mr-6 text-white/20">•</span>}
              {ev.message}
            </span>
          ))}
        </div>
        {broadcast && (
          <div className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-[#E5B85B]">
            <Bell className="h-4 w-4" />
            Host: {stripArBroadcastPrefix(broadcast)}
          </div>
        )}
      </footer>
    </div>
  );
}
