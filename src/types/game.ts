export type GameStatus =
  | "setup"
  | "lobby"
  | "live"
  | "paused"
  | "wrap_up"
  | "ended";

export type BuildStep = 1 | 2 | 3 | 4 | 5;

export type RoutingMode = "staggered" | "linear";

export interface RoomCheckpointConfig {
  doorwayPlacement: string;
  cutsceneActOverride?: 1 | 2 | 3 | 4 | null;
  arCoasterEnabled: boolean;
  arCoasterPlacement: string;
  windowSpotNote?: string;
}

export interface GameCheckpointConfig {
  lobbyPlacement: string;
  finalePlacement: string;
  rooms: Record<string, RoomCheckpointConfig>;
}

export type TaskInputType = "text" | "digits";

export type TaskType =
  | "text"
  | "digits"
  | "dial_lock"
  | "color_sequence"
  | "choice"
  | "sequence"
  | "photo_match";

export type TaskDifficulty = "family" | "party" | "enthusiast";

export type EvidenceFilter = "evidence" | "noir" | "blueprint";

export interface TaskMediaClue {
  /** Stored Supabase Storage photo URL (or local preview URL in Solo/Demo) */
  photoUrl: string;
  /** Normalized bounding box [ymin, xmin, ymax, xmax] in 0..1000 coordinates */
  box: [number, number, number, number];
  /** Visual styling applied to the cropped evidence frame */
  filter?: EvidenceFilter;
  /** Optional caption shown in the frame badge */
  caption?: string;
}

export interface ColorSwatchOption {
  id: string;
  label: string;
  hex: string;
  symbol?: string;
}

export interface ChoiceOption {
  id: string;
  label: string;
  sublabel?: string;
}

export interface SequenceItemOption {
  id: string;
  label: string;
  sublabel?: string;
}

export interface TaskConfig {
  /** For dial_lock: number of wheels (3 or 4) and optional short wheel labels */
  dialLength?: number;
  dialLabels?: string[];
  /** For color_sequence: available color swatches and required sequence length */
  colorSwatches?: ColorSwatchOption[];
  sequenceLength?: number;
  /** For choice: 3–4 selectable option cards */
  choices?: ChoiceOption[];
  /** For sequence: 3–5 items to tap in order */
  sequenceItems?: SequenceItemOption[];
  /** For photo_match: non-spoiler target hint for player + server-side Vision target description */
  photoTargetPrompt?: string;
  /** Secret server-side description of the target object (never sent to guest via get_team_state!) */
  photoTargetDescription?: string;
  /** Optional stored host photo URL showing the target for Vision comparison */
  referencePhotoUrl?: string;
}

export type StoryArcId =
  | "zombie-outbreak"
  | "spy-cipher"
  | "time-rift"
  | "grand-heist"
  | "dino-escape"
  | "stillageddon";

export interface StoryTheme {
  accent: string;
  secondary: string;
  badgeBg: string;
  badgeBorder: string;
  glow: string;
}

export interface StoryRewardItem {
  id: string;
  actNumber: 1 | 2 | 3 | 4;
  name: string;
  code: string;
  description: string;
  iconKey:
    | "vial"
    | "shield"
    | "dna"
    | "syringe"
    | "key"
    | "file"
    | "radio"
    | "award"
    | "clock"
    | "cog"
    | "compass"
    | "sparkles"
    | "eye"
    | "map"
    | "lock"
    | "gem";
}

export interface StoryBeat {
  speaker: string;
  text: string;
}

export interface StoryChapter {
  actNumber: 1 | 2 | 3 | 4;
  actLabel: string;
  headline: string;
  beats: StoryBeat[];
  reward: StoryRewardItem;
  /** Explains why physically unlocking {{nextRoom}} advances the story (Acts 1–3) */
  nextDoorwayReason: string;
  /** Finale-only metadata for Act 4 */
  finaleTitle?: string;
  finaleSummary?: string;
  finaleRankTitle?: string;
}

export interface StoryArc {
  id: StoryArcId;
  title: string;
  shortTitle: string;
  genreBadge: string;
  tagline: string;
  commsLabel: string;
  theme: StoryTheme;
  prologue: {
    headline: string;
    beats: StoryBeat[];
    /** Explains why unlocking the team's very first doorway launches the mission */
    firstDoorwayReason: string;
  };
  roomCodenames: Record<string, string>;
  chapters: [StoryChapter, StoryChapter, StoryChapter, StoryChapter];
}

export interface HintItem {
  tier: 1 | 2 | 3;
  text: string;
  penaltySeconds: number;
}

export interface SeedTask {
  id: string;
  roomSlug: string;
  storyId?: StoryArcId | null;
  sortOrder: number;
  status: "draft" | "published";
  title: string;
  prompt: string;
  inputType: TaskInputType;
  taskType?: TaskType;
  taskConfig?: TaskConfig | null;
  mediaClue?: TaskMediaClue | null;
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
  photoUrls?: string[];
  tasks: SeedTask[];
}

export interface PlayerSession {
  teamId: string;
  teamCode: string;
  teamName: string;
  nickname: string;
  deviceId: string;
  gameSlug?: string;
}

export interface PublicTaskState {
  id: string;
  storyId?: StoryArcId | null;
  sortOrder: number;
  title: string;
  prompt: string;
  inputType: TaskInputType;
  taskType?: TaskType;
  taskConfig?: Omit<TaskConfig, "photoTargetDescription" | "referencePhotoUrl"> | null;
  mediaClue?: TaskMediaClue | null;
  placeholder: string;
  formatHint: string;
  totalHints: number;
  solved: boolean;
  solvedBy: string | null;
  solvedAnswerDisplay: string | null;
  hintsRevealed: number;
  revealedHints: { tier: 1 | 2 | 3; text: string }[];
  attempts: number;
  /** Temporary demo hint shown as input placeholder so testers can type the answer */
  demoAnswerHint?: string;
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
  gameSlug?: string;
  gameTitle: string;
  gameStatus: GameStatus;
  storyId: StoryArcId;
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
  escapedRoomSlug?: string | null;
  escapedRoomName?: string | null;
  escapedRewardMessage?: string;
  nextRoomSlug?: string | null;
  nextRoomName?: string | null;
  nextRoomSubtitle?: string | null;
  partsCorrect?: number;
  partsTotal?: number;
  nearMissTypo?: boolean;
  cooldownUntil?: string | null;
  message?: string;
}

export interface RevealHintResult {
  tier: 1 | 2 | 3;
  text: string;
  alreadyRevealed: boolean;
}
