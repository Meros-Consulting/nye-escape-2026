"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  Lightbulb,
  QrCode,
  Share2,
  Sparkles,
} from "lucide-react";
import { CelebrationModal } from "@/components/player/CelebrationModal";
import { HintDrawer } from "@/components/player/HintDrawer";
import { RoomGate } from "@/components/player/RoomGate";
import { SoundToggle } from "@/components/player/SoundToggle";
import { playSound, unlockAudio } from "@/lib/audio";
import { triggerHaptic } from "@/lib/haptics";
import { loadPlayerSession } from "@/lib/session";
import { getGameStore } from "@/lib/store";
import { attachWakeLock } from "@/lib/wakelock";
import type { PlayerSession, TeamPlayState } from "@/types/game";

interface CelebrationState {
  open: boolean;
  gameFinished: boolean;
  escapedRoomName: string;
  rewardMessage: string;
  roomsCleared: number;
  totalRooms: number;
  tasksSolvedInRoom: number;
  nextRoomName: string | null;
  nextRoomSubtitle: string | null;
}

export default function PlayPage() {
  const router = useRouter();
  const [session, setSession] = useState<PlayerSession | null>(null);
  const [state, setState] = useState<TeamPlayState | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [onlineCount, setOnlineCount] = useState(1);
  const [guess, setGuess] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [recentWrongGuesses, setRecentWrongGuesses] = useState<string[]>([]);
  const [aiNudge, setAiNudge] = useState<string | null>(null);
  const [aiNudgeBusy, setAiNudgeBusy] = useState(false);
  const [shake, setShake] = useState(false);
  const [hintOpen, setHintOpen] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [cooldownLeft, setCooldownLeft] = useState(0);
  const [celebration, setCelebration] = useState<CelebrationState | null>(null);

  const refreshState = useCallback(async (activeSession: PlayerSession) => {
    const store = getGameStore();
    const next = await store.getTeamState(activeSession);
    setState(next);
  }, []);

  useEffect(() => {
    const saved = loadPlayerSession();
    if (!saved) {
      router.replace("/");
      return;
    }
    setSession(saved);

    const detachWakeLock = attachWakeLock();
    const store = getGameStore();

    void refreshState(saved)
      .catch((err) => {
        setLoadError(
          err instanceof Error ? err.message : "Could not load team state.",
        );
      })
      .finally(() => setLoading(false));

    const unsubscribe = store.subscribeToTeam(
      saved,
      () => {
        void refreshState(saved).catch(() => {});
      },
      (count) => setOnlineCount(count),
    );

    return () => {
      detachWakeLock();
      unsubscribe();
    };
  }, [router, refreshState]);

  // Cooldown countdown ticker (only runs when team hit 5 wrong in 60s)
  useEffect(() => {
    if (!state?.cooldownUntil) {
      setCooldownLeft(0);
      return;
    }
    const update = () => {
      const remaining = Math.ceil(
        (Date.parse(state.cooldownUntil!) - Date.now()) / 1000,
      );
      setCooldownLeft(Math.max(0, remaining));
    };
    update();
    const timer = window.setInterval(update, 500);
    return () => window.clearInterval(timer);
  }, [state?.cooldownUntil]);

  const activeTask = useMemo(() => {
    if (!state) return null;
    return state.tasks.find((t) => !t.solved) ?? null;
  }, [state]);

  const solvedTasks = useMemo(() => {
    if (!state) return [];
    return state.tasks.filter((t) => t.solved);
  }, [state]);

  const latestSolved =
    solvedTasks.length > 0 ? solvedTasks[solvedTasks.length - 1] : null;

  const handleUnlockRoom = async (codeOrToken: string, roomSlug?: string) => {
    if (!session) return { ok: false, message: "Session missing" };
    unlockAudio();
    const store = getGameStore();
    const res = await store.unlockRoom(
      session,
      codeOrToken,
      roomSlug,
    );
    if (res.ok) {
      playSound("unlock");
      triggerHaptic("success");
      await refreshState(session);
    } else {
      playSound("wrong");
      triggerHaptic("error");
    }
    return res;
  };

  const handleSubmitAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session || !state || !activeTask || !guess.trim() || submitting) {
      return;
    }
    if (cooldownLeft > 0) return;

    unlockAudio();
    setSubmitting(true);
    setFeedback(null);

    const tasksCountBeforeEscape = state.tasks.length;
    const roomNameBeforeEscape = state.currentRoom?.name ?? "Room";
    const rewardMsgBeforeEscape = state.currentRoom?.rewardMessage ?? "";
    const roomsClearedBeforeEscape = state.roomsCleared;

    try {
      const store = getGameStore();
      const res = await store.submitAnswer(session, activeTask.id, guess);

      if (res.correct) {
        setGuess("");
        setFeedback(null);
        setRecentWrongGuesses([]);
        setAiNudge(null);
        triggerHaptic("success");

        if (res.roomEscaped) {
          playSound(res.gameFinished ? "gameComplete" : "roomEscaped");
          setCelebration({
            open: true,
            gameFinished: Boolean(res.gameFinished),
            escapedRoomName: res.escapedRoomName || roomNameBeforeEscape,
            rewardMessage: res.escapedRewardMessage || rewardMsgBeforeEscape,
            roomsCleared: roomsClearedBeforeEscape + 1,
            totalRooms: state.totalRooms,
            tasksSolvedInRoom: tasksCountBeforeEscape,
            nextRoomName: res.nextRoomName ?? null,
            nextRoomSubtitle: res.nextRoomSubtitle ?? null,
          });
        } else {
          playSound("taskSolved");
        }
        await refreshState(session);
      } else {
        playSound("wrong");
        triggerHaptic("error");
        setShake(true);
        setRecentWrongGuesses((prev) => [...prev.slice(-4), guess.trim()]);
        window.setTimeout(() => setShake(false), 380);

        if (res.cooldownUntil) {
          setFeedback("Take a quick breath — try again in a few seconds.");
        } else if (
          res.partsTotal &&
          res.partsTotal > 0 &&
          res.partsCorrect &&
          res.partsCorrect > 0
        ) {
          setFeedback(
            `Close! ${res.partsCorrect} of ${res.partsTotal} parts look right — double-check the rest.`,
          );
        } else {
          setFeedback(
            res.message || "Not quite — take another look around the room.",
          );
        }
        await refreshState(session);
      }
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : "Could not check answer.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevealHint = async (tier: 1 | 2 | 3) => {
    if (!session || !activeTask) return;
    unlockAudio();
    const store = getGameStore();
    await store.revealHint(session, activeTask.id, tier);
    playSound("hint");
    triggerHaptic("tap");
    await refreshState(session);
  };

  const handleRequestHelp = async () => {
    if (!session) return;
    const store = getGameStore();
    await store.requestHelp(session);
    triggerHaptic("tap");
  };

  const handleRequestAiNudge = async () => {
    if (!session || !activeTask || aiNudgeBusy) return;
    setAiNudgeBusy(true);
    try {
      const res = await fetch("/api/ai/nudge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamId: session.teamId,
          taskId: activeTask.id,
          recentGuesses: recentWrongGuesses,
        }),
      });
      const data = (await res.json()) as { nudge?: string; error?: string };
      if (res.ok && data.nudge) {
        setAiNudge(data.nudge);
        playSound("hint");
      } else if (data.error) {
        setAiNudge(data.error);
      }
    } finally {
      setAiNudgeBusy(false);
    }
  };

  const handleInviteShare = async () => {
    if (!state) return;
    const url = `${window.location.origin}/join?code=${state.teamCode}`;
    const text = `Join ${state.teamName} in NYE Escape 2026! Team code: ${state.teamCode}`;
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: "NYE Escape 2026", text, url });
        return;
      } catch {
        // user cancelled or unsupported — fall back to copy
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setShareCopied(true);
      window.setTimeout(() => setShareCopied(false), 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  if (loading) {
    return (
      <main className="flex min-h-dvh items-center justify-center px-6 text-sm text-[#98A2B3]">
        Loading your team...
      </main>
    );
  }

  if (loadError || !state || !session) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-sm text-[#FCA5A5]">
          {loadError || "Could not restore your team session."}
        </p>
        <button
          type="button"
          onClick={() => router.replace("/")}
          className="btn-gold h-12 rounded-2xl px-6 text-sm font-bold"
        >
          Back to Lobby
        </button>
      </main>
    );
  }

  const currentRoomNumber = Math.min(state.roomsCleared + 1, state.totalRooms);
  const hintsRemaining = activeTask
    ? Math.max(0, activeTask.totalHints - activeTask.hintsRevealed)
    : 0;
  const activeTaskIndex = activeTask
    ? state.tasks.findIndex((t) => t.id === activeTask.id) + 1
    : state.tasks.length;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      {/* Minimal Top Header */}
      <header className="safe-top flex items-center justify-between px-5 pb-3">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#E5B85B]">
            {state.finished
              ? "All Rooms Cleared"
              : `Room ${currentRoomNumber} of ${state.totalRooms}`}
          </div>
          <h1 className="text-xl font-bold tracking-tight">
            {state.finished
              ? "House Escaped"
              : state.currentRoom?.name ?? "NYE Escape"}
          </h1>
        </div>
        <div className="flex items-center gap-2.5">
          {!state.finished && !state.currentRoomUnlocked && (
            <div
              aria-label="Doorway QR gate"
              className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E5B85B]/35 bg-[#E5B85B]/10 text-[#E5B85B]"
            >
              <QrCode className="h-5 w-5" />
            </div>
          )}
          <SoundToggle />
        </div>
      </header>

      {/* Host Broadcast Banner (only shown if host sends one) */}
      {state.broadcast && (
        <div className="mx-5 mb-3 rounded-2xl border border-[#E5B85B]/35 bg-[#E5B85B]/10 px-4 py-2.5 text-xs font-medium text-[#F5E0A8]">
          Host: {state.broadcast}
        </div>
      )}

      {/* 4-Segment Task Progress (only when inside an unlocked room) */}
      {!state.finished && state.currentRoomUnlocked && state.tasks.length > 0 && (
        <div className="px-5 pb-5">
          <div
            className="grid gap-2"
            style={{
              gridTemplateColumns: `repeat(${state.tasks.length}, minmax(0, 1fr))`,
            }}
          >
            {state.tasks.map((task) => {
              const isActive = activeTask?.id === task.id;
              return (
                <div
                  key={task.id}
                  className={`h-1 rounded-full transition-all ${
                    task.solved
                      ? "bg-[#34D399]"
                      : isActive
                        ? "bg-[#E5B85B] shadow-[0_0_10px_rgba(229,184,91,0.45)]"
                        : "bg-white/10"
                  }`}
                />
              );
            })}
          </div>
          <div className="mt-2.5 flex items-center justify-between text-xs text-[#98A2B3]">
            <span>
              Task {activeTaskIndex} of {state.tasks.length}
            </span>
            <span className="inline-flex items-center gap-1 font-medium text-[#34D399]">
              <Check className="h-3.5 w-3.5" />
              {solvedTasks.length} solved
            </span>
          </div>
        </div>
      )}

      {/* Uncluttered Single-Focus Main Content */}
      <main className="flex flex-1 flex-col justify-between px-5 pb-5">
        {state.finished ? (
          <section className="my-auto rounded-[24px] border border-[#E5B85B]/35 bg-[#141821] p-7 text-center shadow-2xl">
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#E5B85B]/40 bg-[#E5B85B]/15 text-[#E5B85B]">
              <Sparkles className="h-8 w-8" />
            </div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-[#34D399]">
              All {state.totalRooms} Rooms Cleared
            </p>
            <h2 className="mb-3 text-2xl font-extrabold tracking-tight">
              Brilliant Effort, {state.teamName}!
            </h2>
            <p className="mb-6 text-sm leading-relaxed text-slate-300">
              Grab a drink and head to the living-room TV for the final podium
              reveal and midnight countdown.
            </p>
            <div className="rounded-2xl border border-white/10 bg-[#1B202C] px-4 py-3 text-xs text-[#98A2B3]">
              Final times &amp; awards are revealed on the TV before midnight.
            </div>
          </section>
        ) : !state.currentRoomUnlocked && state.currentRoom ? (
          <RoomGate
            room={state.currentRoom}
            roomNumber={currentRoomNumber}
            totalRooms={state.totalRooms}
            demoEntryCode={state.demoEntryCode}
            onUnlock={handleUnlockRoom}
          />
        ) : activeTask ? (
          <div className="flex flex-1 flex-col justify-between gap-4">
            <div>
              <section className="rounded-[24px] border border-white/10 bg-[#141821] p-6 shadow-2xl">
                <div className="mb-3 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.09em] text-[#98A2B3]">
                  <span className="h-2 w-2 rounded-full bg-[#E5B85B]" />
                  Active Clue
                </div>

                <h2 className="mb-3 text-2xl font-bold leading-snug tracking-tight">
                  {activeTask.title}
                </h2>

                <p className="mb-5 text-[15.5px] leading-relaxed text-slate-300">
                  {activeTask.prompt}
                </p>

                {activeTask.formatHint && (
                  <div className="font-mono-tabular mb-5 inline-flex flex-wrap items-center gap-2 rounded-xl border border-white/8 bg-white/[0.03] px-3 py-2 text-[11.5px] text-[#98A2B3]">
                    <span>FORMAT</span>
                    <span className="text-[#E5B85B]">
                      {activeTask.formatHint}
                    </span>
                  </div>
                )}

                <form
                  onSubmit={handleSubmitAnswer}
                  className="flex flex-col gap-3"
                >
                  <label
                    htmlFor="answer-input"
                    className="text-xs font-semibold uppercase tracking-wider text-[#98A2B3]"
                  >
                    Your Answer
                  </label>
                  <input
                    id="answer-input"
                    type="text"
                    inputMode={
                      activeTask.inputType === "digits" ? "numeric" : "text"
                    }
                    autoCapitalize="characters"
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                    value={guess}
                    onChange={(e) => {
                      const val =
                        activeTask.inputType === "digits"
                          ? e.target.value.replace(/[^0-9]/g, "")
                          : e.target.value.toUpperCase();
                      setGuess(val);
                    }}
                    placeholder={activeTask.placeholder || "Type your answer"}
                    className={`font-mono-tabular h-[58px] w-full rounded-2xl border bg-[#1B202C] px-4 text-lg font-semibold tracking-wider text-[#F5F7FA] placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:tracking-normal placeholder:text-[#667085] focus:outline-none focus:ring-4 ${
                      shake
                        ? "animate-shake border-[#F87171]/70 focus:ring-[#F87171]/20"
                        : "border-[#E5B85B]/40 focus:border-[#E5B85B] focus:ring-[#E5B85B]/15"
                    }`}
                  />

                  <div
                    role="status"
                    aria-live="polite"
                    className="min-h-[20px] text-xs font-medium text-[#FCA5A5]"
                  >
                    {feedback}
                  </div>

                  <button
                    type="submit"
                    disabled={!guess.trim() || submitting || cooldownLeft > 0}
                    className="btn-gold flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl text-base font-bold transition"
                  >
                    {cooldownLeft > 0
                      ? `Try again in ${cooldownLeft}s`
                      : submitting
                        ? "Checking..."
                        : "Submit Answer"}
                    {cooldownLeft === 0 && !submitting && (
                      <ArrowRight className="h-5 w-5" />
                    )}
                  </button>
                </form>
              </section>

              {/* Calm Hint Row (No Stressful Timer) */}
              <div className="mt-4 flex items-center justify-between px-1">
                <button
                  type="button"
                  onClick={() => {
                    unlockAudio();
                    setHintOpen(true);
                  }}
                  className="inline-flex min-h-12 items-center gap-2.5 rounded-2xl border border-white/10 bg-[#141821] px-4 text-sm font-medium text-[#F5F7FA] transition hover:border-white/20"
                >
                  <Lightbulb className="h-4 w-4 text-[#E5B85B]" />
                  <span>Need a hint?</span>
                  <span className="font-mono-tabular rounded-full bg-[#E5B85B]/15 px-2 py-0.5 text-xs text-[#E5B85B]">
                    {hintsRemaining} left
                  </span>
                </button>
                <span className="text-xs text-[#98A2B3]">Take your time</span>
              </div>
            </div>

            {/* Quiet Previously Solved Confirmation */}
            {latestSolved && (
              <div className="mt-auto flex items-center justify-between gap-3 rounded-2xl border border-[#34D399]/20 bg-[#34D399]/[0.06] px-4 py-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#34D399]/15 text-[#34D399]">
                    <Check className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-[#F5F7FA]">
                      {latestSolved.title}
                    </div>
                    <div className="text-[11px] text-[#98A2B3]">
                      Solved by {latestSolved.solvedBy || "Team"} · Synced
                    </div>
                  </div>
                </div>
                {latestSolved.solvedAnswerDisplay && (
                  <span className="font-mono-tabular shrink-0 text-xs text-[#34D399]">
                    {latestSolved.solvedAnswerDisplay}
                  </span>
                )}
              </div>
            )}
          </div>
        ) : null}
      </main>

      {/* Calm Synced Team Footer */}
      <footer className="safe-bottom border-t border-white/8 bg-[#141821]/85 px-5 pt-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="h-2 w-2 shrink-0 rounded-full bg-[#34D399] shadow-[0_0_0_4px_rgba(52,211,153,0.16)]" />
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-[#F5F7FA]">
                {state.teamName}
                <span className="font-mono-tabular ml-2 text-xs font-normal text-[#98A2B3]">
                  {state.teamCode}
                </span>
              </div>
              <div className="text-xs text-[#98A2B3]">
                {state.mode === "solo-demo"
                  ? "Solo/Demo mode (this device)"
                  : `${Math.max(onlineCount, state.memberCount)} phones synced in real time`}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleInviteShare}
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border border-white/10 bg-[#1B202C] px-3 text-xs font-medium text-[#F5F7FA] transition hover:border-white/20"
          >
            <Share2 className="h-3.5 w-3.5" />
            {shareCopied ? "Copied!" : "Invite"}
          </button>
        </div>
      </footer>

      {/* Discreet Hint & Guidance Drawer */}
      <HintDrawer
        open={hintOpen}
        task={activeTask}
        lastFeedback={feedback}
        aiNudge={aiNudge}
        canRequestAiNudge={
          recentWrongGuesses.length >= 2 || (activeTask?.attempts ?? 0) >= 2
        }
        aiNudgeBusy={aiNudgeBusy}
        onRequestAiNudge={handleRequestAiNudge}
        onClose={() => setHintOpen(false)}
        onRevealHint={handleRevealHint}
        onRequestHelp={handleRequestHelp}
      />

      {/* Animated Room Escaped Celebration Card */}
      {celebration && (
        <CelebrationModal
          open={celebration.open}
          gameFinished={celebration.gameFinished}
          escapedRoomName={celebration.escapedRoomName}
          rewardMessage={celebration.rewardMessage}
          roomsCleared={celebration.roomsCleared}
          totalRooms={celebration.totalRooms}
          tasksSolvedInRoom={celebration.tasksSolvedInRoom}
          nextRoomName={celebration.nextRoomName}
          nextRoomSubtitle={celebration.nextRoomSubtitle}
          onContinue={() => setCelebration(null)}
        />
      )}
    </div>
  );
}
