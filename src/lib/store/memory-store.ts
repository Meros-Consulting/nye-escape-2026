import { NYE_GAME_CONFIG, SEED_ROOMS } from "@/data/seed-nye";
import { DEFAULT_STORY_ID, isValidStoryArcId } from "@/data/stories";
import { isDemoAnswerHintsEnabled, pickDemoAnswerHint } from "@/lib/demo-hints";
import {
  generateTeamCode,
  isAnswerCorrect,
  isNearMissTypo,
  scoreAnswerParts,
} from "@/lib/normalize";
import { pickNextRoom, pickStartingRoom } from "@/lib/routing";
import { evaluateWrongGuessCooldown } from "@/lib/scoring";
import type {
  PlayerSession,
  PublicTaskState,
  RevealHintResult,
  StoryArcId,
  SubmitAnswerResult,
  TeamPlayState,
  UnlockRoomResult,
} from "@/types/game";
import type { GameStore } from "./types";

interface DemoTaskProgress {
  solved: boolean;
  solvedBy: string | null;
  solvedAt: string | null;
  hintsRevealed: number;
  attempts: number;
  recentWrongMs: number[];
}

interface DemoTeamRecord {
  id: string;
  code: string;
  name: string;
  storyId?: StoryArcId;
  rotationIndex: number;
  visitedRooms: string[];
  currentRoomSlug: string | null;
  currentRoomUnlocked: boolean;
  penaltySeconds: number;
  cooldownUntil: string | null;
  startedAt: string;
  finishedAt: string | null;
  members: { nickname: string; deviceId: string }[];
  progress: Record<string, DemoTaskProgress>;
}

interface DemoDb {
  teams: DemoTeamRecord[];
  broadcast: string | null;
}

const DEMO_STORAGE_KEY = "nye_escape_solo_demo_db_v1";

/**
 * Single-device Solo/Demo store backed by localStorage (or in-memory in tests).
 * Explicitly NOT multi-phone multiplayer — Supabase is required for multi-phone sync.
 */
export class MemoryGameStore implements GameStore {
  readonly mode = "solo-demo" as const;
  private memoryDb: DemoDb = { teams: [], broadcast: null };
  private listeners = new Set<() => void>();

  constructor(private readonly persistToLocalStorage = true) {
    this.load();
  }

  private load(): void {
    if (!this.persistToLocalStorage || typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
      if (raw) {
        this.memoryDb = JSON.parse(raw) as DemoDb;
      }
    } catch {
      // ignore corrupted local demo state
    }
  }

  private save(): void {
    if (this.persistToLocalStorage && typeof window !== "undefined") {
      try {
        window.localStorage.setItem(
          DEMO_STORAGE_KEY,
          JSON.stringify(this.memoryDb),
        );
      } catch {
        // ignore quota errors
      }
    }
    this.listeners.forEach((fn) => fn());
  }

  private findTeam(teamId: string): DemoTeamRecord {
    this.load();
    const team = this.memoryDb.teams.find((t) => t.id === teamId);
    if (!team) {
      throw new Error("Team not found in Solo/Demo mode. Please create a team.");
    }
    return team;
  }

  async createTeam(params: {
    teamName: string;
    nickname: string;
    deviceId: string;
    storyId?: StoryArcId;
  }): Promise<PlayerSession> {
    this.load();
    const existingCodes = new Set(this.memoryDb.teams.map((t) => t.code));
    const code = generateTeamCode(existingCodes);
    const rotationIndex = this.memoryDb.teams.length;
    const startSlug = pickStartingRoom(SEED_ROOMS, rotationIndex);
    const storyId: StoryArcId = isValidStoryArcId(params.storyId)
      ? params.storyId
      : DEFAULT_STORY_ID;

    const team: DemoTeamRecord = {
      id: `demo-team-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      code,
      name: params.teamName.trim(),
      storyId,
      rotationIndex,
      visitedRooms: [],
      currentRoomSlug: startSlug,
      currentRoomUnlocked: false,
      penaltySeconds: 0,
      cooldownUntil: null,
      startedAt: new Date().toISOString(),
      finishedAt: null,
      members: [{ nickname: params.nickname.trim(), deviceId: params.deviceId }],
      progress: {},
    };

    this.memoryDb.teams.push(team);
    this.save();

    return {
      teamId: team.id,
      teamCode: team.code,
      teamName: team.name,
      nickname: params.nickname.trim(),
      deviceId: params.deviceId,
    };
  }

  async joinTeam(params: {
    teamCode: string;
    nickname: string;
    deviceId: string;
    rejoin?: boolean;
  }): Promise<PlayerSession> {
    this.load();
    const cleanCode = params.teamCode.trim().toUpperCase();
    const team = this.memoryDb.teams.find((t) => t.code === cleanCode);
    if (!team) {
      throw new Error(
        `Team code "${cleanCode}" not found on this device. (Solo/Demo mode only stores teams locally.)`,
      );
    }

    const cleanNick = params.nickname.trim();
    if (params.rejoin) {
      const match = team.members.find(
        (m) => m.nickname.toLowerCase() === cleanNick.toLowerCase(),
      );
      if (match) {
        match.deviceId = params.deviceId;
        this.save();
        return {
          teamId: team.id,
          teamCode: team.code,
          teamName: team.name,
          nickname: match.nickname,
          deviceId: params.deviceId,
        };
      }
    }

    const existingDevice = team.members.find(
      (m) => m.deviceId === params.deviceId,
    );
    if (existingDevice) {
      existingDevice.nickname = cleanNick;
    } else {
      if (team.members.length >= NYE_GAME_CONFIG.maxTeamSize) {
        throw new Error(`This team already has ${NYE_GAME_CONFIG.maxTeamSize} players.`);
      }
      team.members.push({ nickname: cleanNick, deviceId: params.deviceId });
    }

    this.save();
    return {
      teamId: team.id,
      teamCode: team.code,
      teamName: team.name,
      nickname: cleanNick,
      deviceId: params.deviceId,
    };
  }

  private resolveRoomTasks(
    tasks: (typeof SEED_ROOMS)[number]["tasks"],
    storyId: StoryArcId,
  ) {
    const published = tasks.filter((t) => t.status === "published");
    const matching = published.filter((t) => t.storyId === storyId);
    if (matching.length > 0) {
      return matching.sort((a, b) => a.sortOrder - b.sortOrder);
    }
    const generic = published.filter((t) => !t.storyId);
    if (generic.length > 0) {
      return generic.sort((a, b) => a.sortOrder - b.sortOrder);
    }
    return published.sort((a, b) => a.sortOrder - b.sortOrder);
  }

  async getTeamState(session: PlayerSession): Promise<TeamPlayState> {
    const team = this.findTeam(session.teamId);
    const teamStoryId: StoryArcId = isValidStoryArcId(team.storyId)
      ? team.storyId
      : DEFAULT_STORY_ID;
    const room = team.currentRoomSlug
      ? SEED_ROOMS.find((r) => r.slug === team.currentRoomSlug) ?? null
      : null;

    const demoHintsEnabled = isDemoAnswerHintsEnabled();
    const tasks: PublicTaskState[] = room
      ? this.resolveRoomTasks(room.tasks, teamStoryId).map((t) => {
            const prog = team.progress[t.id];
            const hintsRevealed = prog?.hintsRevealed ?? 0;
            const safeConfig = t.taskConfig
              ? (() => {
                  const {
                    photoTargetDescription: _secretDesc,
                    referencePhotoUrl: _secretRef,
                    ...pub
                  } = t.taskConfig;
                  return pub;
                })()
              : null;
            return {
              id: t.id,
              sortOrder: t.sortOrder,
              title: t.title,
              prompt: t.prompt,
              inputType: t.inputType,
              taskType: t.taskType ?? t.inputType,
              taskConfig: safeConfig,
              mediaClue: t.mediaClue ?? null,
              placeholder: t.placeholder,
              formatHint: t.formatHint,
              totalHints: t.hints.length,
              solved: prog?.solved ?? false,
              solvedBy: prog?.solvedBy ?? null,
              solvedAnswerDisplay: prog?.solved ? t.acceptedAnswers[0] : null,
              hintsRevealed,
              revealedHints: t.hints
                .filter((h) => h.tier <= hintsRevealed)
                .map((h) => ({ tier: h.tier, text: h.text })),
              attempts: prog?.attempts ?? 0,
              demoAnswerHint: demoHintsEnabled
                ? pickDemoAnswerHint(t.acceptedAnswers, t.inputType)
                : undefined,
            };
          })
      : [];

    return {
      mode: "solo-demo",
      gameTitle: NYE_GAME_CONFIG.title,
      gameStatus: "live",
      storyId: isValidStoryArcId(team.storyId) ? team.storyId : DEFAULT_STORY_ID,
      broadcast: this.memoryDb.broadcast,
      teamId: team.id,
      teamCode: team.code,
      teamName: team.name,
      memberCount: team.members.length,
      members: team.members.map((m) => m.nickname),
      totalRooms: SEED_ROOMS.length,
      roomsCleared: team.visitedRooms.length,
      visitedRooms: [...team.visitedRooms],
      currentRoom: room
        ? {
            slug: room.slug,
            name: room.name,
            subtitle: room.subtitle,
            sortOrder: room.sortOrder,
            rewardMessage: room.rewardMessage,
          }
        : null,
      currentRoomUnlocked: team.currentRoomUnlocked,
      tasks,
      cooldownUntil: team.cooldownUntil,
      finished: team.finishedAt !== null,
      startedAt: team.startedAt,
      finishedAt: team.finishedAt,
      penaltySeconds: team.penaltySeconds,
      demoEntryCode: room?.entryCode,
    };
  }

  async unlockRoom(
    session: PlayerSession,
    codeOrToken: string,
    roomSlug?: string,
  ): Promise<UnlockRoomResult> {
    const team = this.findTeam(session.teamId);
    const expected = SEED_ROOMS.find((r) => r.slug === team.currentRoomSlug);
    if (!expected) {
      return { ok: false, message: "All rooms are already cleared!" };
    }

    const clean = codeOrToken.trim().toUpperCase();
    const matchesExpected =
      (!roomSlug || roomSlug === expected.slug) &&
      (expected.entryCode.toUpperCase() === clean ||
        expected.qrToken.toUpperCase() === clean);

    if (matchesExpected) {
      team.currentRoomUnlocked = true;
      this.save();
      return { ok: true, roomSlug: expected.slug, roomName: expected.name };
    }

    const scannedOther = SEED_ROOMS.find(
      (r) =>
        r.slug !== expected.slug &&
        (r.entryCode.toUpperCase() === clean ||
          r.qrToken.toUpperCase() === clean ||
          r.slug === roomSlug),
    );
    if (scannedOther) {
      return {
        ok: false,
        wrongRoom: true,
        message: `You're at ${scannedOther.name}, but your team's next stop is ${expected.name}.`,
      };
    }

    return {
      ok: false,
      message: "That room code doesn't match. Double-check the doorway poster.",
    };
  }

  async submitAnswer(
    session: PlayerSession,
    taskId: string,
    guess: string,
  ): Promise<SubmitAnswerResult> {
    const team = this.findTeam(session.teamId);
    const nowMs = Date.now();

    if (team.cooldownUntil && Date.parse(team.cooldownUntil) > nowMs) {
      return {
        correct: false,
        cooldownUntil: team.cooldownUntil,
        message: "Take a breath — try again in a few seconds.",
      };
    }

    const room = SEED_ROOMS.find((r) => r.slug === team.currentRoomSlug);
    const task = room?.tasks.find((t) => t.id === taskId);
    if (!room || !task) {
      throw new Error("Task not found");
    }

    if (!team.progress[task.id]) {
      team.progress[task.id] = {
        solved: false,
        solvedBy: null,
        solvedAt: null,
        hintsRevealed: 0,
        attempts: 0,
        recentWrongMs: [],
      };
    }

    const prog = team.progress[task.id];
    if (prog.solved) {
      return { correct: true, alreadySolved: true, roomEscaped: false };
    }

    prog.attempts += 1;

    if (isAnswerCorrect(guess, task.acceptedAnswers)) {
      prog.solved = true;
      prog.solvedBy = session.nickname;
      prog.solvedAt = new Date(nowMs).toISOString();

      const teamStoryId: StoryArcId = isValidStoryArcId(team.storyId)
        ? team.storyId
        : DEFAULT_STORY_ID;
      const allRoomSolved = this.resolveRoomTasks(room.tasks, teamStoryId).every(
        (t) => team.progress[t.id]?.solved,
      );

      if (allRoomSolved) {
        const newVisited = [...team.visitedRooms, room.slug];
        team.visitedRooms = newVisited;

        const occupancy = SEED_ROOMS.map((r) => ({
          slug: r.slug,
          sortOrder: r.sortOrder,
          activeTeamCount: this.memoryDb.teams.filter(
            (ot) =>
              ot.id !== team.id &&
              ot.currentRoomSlug === r.slug &&
              ot.currentRoomUnlocked &&
              ot.finishedAt === null,
          ).length,
        }));

        const nextSlug = pickNextRoom(occupancy, newVisited, team.rotationIndex);
        const nextRoom = nextSlug
          ? SEED_ROOMS.find((r) => r.slug === nextSlug) ?? null
          : null;

        if (nextRoom) {
          team.currentRoomSlug = nextRoom.slug;
          team.currentRoomUnlocked = false;
        } else {
          team.currentRoomSlug = null;
          team.currentRoomUnlocked = false;
          team.finishedAt = new Date(nowMs).toISOString();
        }

        this.save();
        return {
          correct: true,
          alreadySolved: false,
          roomEscaped: true,
          gameFinished: nextRoom === null,
          escapedRoomSlug: room.slug,
          escapedRoomName: room.name,
          escapedRewardMessage: room.rewardMessage,
          nextRoomSlug: nextRoom?.slug ?? null,
          nextRoomName: nextRoom?.name ?? null,
          nextRoomSubtitle: nextRoom?.subtitle ?? null,
        };
      }

      this.save();
      return { correct: true, alreadySolved: false, roomEscaped: false };
    }

    // Wrong guess: deterministic partial feedback + 1-letter typo check + 5-wrong-in-60s cooldown
    const partial = scoreAnswerParts(
      guess,
      task.acceptedAnswers,
      task.answerParts,
      task.inputType,
    );
    const nearMissTypo = isNearMissTypo(
      guess,
      task.acceptedAnswers,
      task.inputType,
    );

    const { recentTimestampsMs, cooldownUntilMs } = evaluateWrongGuessCooldown(
      prog.recentWrongMs,
      nowMs,
    );
    prog.recentWrongMs = recentTimestampsMs;
    if (cooldownUntilMs) {
      team.cooldownUntil = new Date(cooldownUntilMs).toISOString();
    }

    this.save();
    return {
      correct: false,
      partsCorrect: partial.partsCorrect,
      partsTotal: partial.partsTotal,
      nearMissTypo,
      cooldownUntil: cooldownUntilMs
        ? new Date(cooldownUntilMs).toISOString()
        : null,
    };
  }

  async revealHint(
    session: PlayerSession,
    taskId: string,
    tier: 1 | 2 | 3,
  ): Promise<RevealHintResult> {
    const team = this.findTeam(session.teamId);
    const room = SEED_ROOMS.find((r) => r.slug === team.currentRoomSlug);
    const task = room?.tasks.find((t) => t.id === taskId);
    if (!task) throw new Error("Task not found");

    if (!team.progress[task.id]) {
      team.progress[task.id] = {
        solved: false,
        solvedBy: null,
        solvedAt: null,
        hintsRevealed: 0,
        attempts: 0,
        recentWrongMs: [],
      };
    }

    const prog = team.progress[task.id];
    const hint = task.hints.find((h) => h.tier === tier);
    if (!hint) throw new Error("Hint tier not found");

    if (tier <= prog.hintsRevealed) {
      return { tier, text: hint.text, alreadyRevealed: true };
    }
    if (tier !== prog.hintsRevealed + 1) {
      throw new Error("Unlock hints in order");
    }

    prog.hintsRevealed = tier;
    team.penaltySeconds += hint.penaltySeconds;
    this.save();

    return { tier, text: hint.text, alreadyRevealed: false };
  }

  async requestHelp(_session: PlayerSession): Promise<{ ok: boolean }> {
    return { ok: true };
  }

  subscribeToTeam(
    _session: PlayerSession,
    onUpdate: () => void,
    onPresenceChange?: (onlineCount: number) => void,
  ): () => void {
    this.listeners.add(onUpdate);
    onPresenceChange?.(1);
    return () => {
      this.listeners.delete(onUpdate);
    };
  }
}
