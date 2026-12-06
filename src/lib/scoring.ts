export interface LeaderboardRow {
  teamId: string;
  teamName: string;
  roomsCleared: number;
  tasksSolved: number;
  penaltySeconds: number;
  startedAt: string;
  finishedAt: string | null;
}

export function computeEffectiveSeconds(
  row: Pick<LeaderboardRow, "startedAt" | "finishedAt" | "penaltySeconds">,
  nowMs: number = Date.now(),
): number {
  const startMs = Date.parse(row.startedAt);
  const endMs = row.finishedAt ? Date.parse(row.finishedAt) : nowMs;
  const elapsedSeconds = Math.max(0, Math.round((endMs - startMs) / 1000));
  return elapsedSeconds + Math.max(0, row.penaltySeconds);
}

/**
 * Ranking rules:
 * 1. Rooms cleared (descending)
 * 2. Tasks solved (descending)
 * 3. Effective time = elapsed + tiebreak hint costs (ascending)
 */
export function rankLeaderboard<T extends LeaderboardRow>(
  rows: readonly T[],
  nowMs: number = Date.now(),
): T[] {
  return [...rows].sort((a, b) => {
    if (b.roomsCleared !== a.roomsCleared) {
      return b.roomsCleared - a.roomsCleared;
    }
    if (b.tasksSolved !== a.tasksSolved) {
      return b.tasksSolved - a.tasksSolved;
    }
    return (
      computeEffectiveSeconds(a, nowMs) - computeEffectiveSeconds(b, nowMs)
    );
  });
}

export const COOLDOWN_WINDOW_MS = 60_000;
export const COOLDOWN_MAX_WRONG = 5;
export const COOLDOWN_DURATION_MS = 20_000;

/**
 * Prunes wrong-attempt timestamps older than 60s, appends the new wrong attempt,
 * and returns a cooldown timestamp (now + 20s) once 5 wrong guesses occur within 60s.
 */
export function evaluateWrongGuessCooldown(
  recentWrongTimestampsMs: readonly number[],
  nowMs: number = Date.now(),
): { recentTimestampsMs: number[]; cooldownUntilMs: number | null } {
  const windowStart = nowMs - COOLDOWN_WINDOW_MS;
  const recent = recentWrongTimestampsMs.filter((ts) => ts > windowStart);
  recent.push(nowMs);

  const cooldownUntilMs =
    recent.length >= COOLDOWN_MAX_WRONG ? nowMs + COOLDOWN_DURATION_MS : null;

  return { recentTimestampsMs: recent, cooldownUntilMs };
}
