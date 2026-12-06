export type GameStatus =
  | "setup"
  | "lobby"
  | "live"
  | "paused"
  | "wrap_up"
  | "ended";

export type TaskInputType = "text" | "digits";

export interface HintItem {
  tier: 1 | 2 | 3;
  text: string;
  penaltySeconds: number;
}

export interface SeedTask {
  id: string;
  roomSlug: string;
  sortOrder: number;
  status: "draft" | "published";
  title: string;
  prompt: string;
  inputType: TaskInputType;
  placeholder: string;
  formatHint: string;
  acceptedAnswers: string[];
  answerParts: string[][];
  hints: HintItem[];
  physicalDependencies: string[];
}

export interface SeedRoom {
  id: string;
  slug: string;
  name: string;
  subtitle: string | null;
  sortOrder: number;
  entryCode: string;
  qrToken: string;
  rewardMessage: string;
  tasks: SeedTask[];
}

export interface PlayerSession {
  teamId: string;
  teamCode: string;
  teamName: string;
  nickname: string;
  deviceId: string;
}

export interface PublicTaskState {
  id: string;
  sortOrder: number;
  title: string;
  prompt: string;
  inputType: TaskInputType;
  placeholder: string;
  formatHint: string;
  totalHints: number;
  solved: boolean;
  solvedBy: string | null;
  solvedAnswerDisplay: string | null;
  hintsRevealed: number;
  revealedHints: { tier: 1 | 2 | 3; text: string }[];
  attempts: number;
}

export interface PublicRoomSummary {
  slug: string;
  name: string;
  subtitle: string | null;
  sortOrder: number;
  rewardMessage: string;
}

export interface TeamPlayState {
  mode: "supabase" | "solo-demo";
  gameTitle: string;
  gameStatus: GameStatus;
  broadcast: string | null;
  teamId: string;
  teamCode: string;
  teamName: string;
  memberCount: number;
  members: string[];
  totalRooms: number;
  roomsCleared: number;
  visitedRooms: string[];
  currentRoom: PublicRoomSummary | null;
  currentRoomUnlocked: boolean;
  tasks: PublicTaskState[];
  cooldownUntil: string | null;
  finished: boolean;
  startedAt: string;
  finishedAt: string | null;
  penaltySeconds: number;
  /** Only populated in Solo/Demo mode so the tester knows the doorway PIN */
  demoEntryCode?: string;
}

export interface UnlockRoomResult {
  ok: boolean;
  wrongRoom?: boolean;
  roomSlug?: string;
  roomName?: string;
  message?: string;
}

export interface SubmitAnswerResult {
  correct: boolean;
  alreadySolved?: boolean;
  roomEscaped?: boolean;
  gameFinished?: boolean;
  escapedRoomName?: string;
  escapedRewardMessage?: string;
  nextRoomSlug?: string | null;
  nextRoomName?: string | null;
  nextRoomSubtitle?: string | null;
  partsCorrect?: number;
  partsTotal?: number;
  cooldownUntil?: string | null;
  message?: string;
}

export interface RevealHintResult {
  tier: 1 | 2 | 3;
  text: string;
  alreadyRevealed: boolean;
}
