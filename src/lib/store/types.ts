import type {
  PlayerSession,
  RevealHintResult,
  StoryArcId,
  SubmitAnswerResult,
  TeamPlayState,
  UnlockRoomResult,
} from "@/types/game";

export interface GameStore {
  readonly mode: "supabase" | "solo-demo";

  createTeam(params: {
    gameSlug?: string;
    teamName: string;
    nickname: string;
    deviceId: string;
    storyId?: StoryArcId;
  }): Promise<PlayerSession>;

  joinTeam(params: {
    teamCode: string;
    nickname: string;
    deviceId: string;
    rejoin?: boolean;
  }): Promise<PlayerSession>;

  getTeamState(session: PlayerSession): Promise<TeamPlayState>;

  unlockRoom(
    session: PlayerSession,
    codeOrToken: string,
    roomSlug?: string,
  ): Promise<UnlockRoomResult>;

  submitAnswer(
    session: PlayerSession,
    taskId: string,
    guess: string,
  ): Promise<SubmitAnswerResult>;

  revealHint(
    session: PlayerSession,
    taskId: string,
    tier: 1 | 2 | 3,
  ): Promise<RevealHintResult>;

  requestHelp(session: PlayerSession): Promise<{ ok: boolean }>;

  subscribeToTeam(
    session: PlayerSession,
    onUpdate: () => void,
    onPresenceChange?: (onlineCount: number) => void,
  ): () => void;
}
