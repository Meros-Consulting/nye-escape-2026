import type { SupabaseClient } from "@supabase/supabase-js";
import { NYE_GAME_CONFIG } from "@/data/seed-nye";
import { DEFAULT_STORY_ID, isValidStoryArcId } from "@/data/stories";
import { isDemoAnswerHintsEnabled } from "@/lib/demo-hints";
import type {
  PlayerSession,
  RevealHintResult,
  StoryArcId,
  SubmitAnswerResult,
  TeamPlayState,
  UnlockRoomResult,
} from "@/types/game";
import type { GameStore } from "./types";

export class SupabaseGameStore implements GameStore {
  readonly mode = "supabase" as const;

  constructor(private readonly client: SupabaseClient) {}

  async createTeam(params: {
    gameSlug?: string;
    teamName: string;
    nickname: string;
    deviceId: string;
    storyId?: StoryArcId;
  }): Promise<PlayerSession> {
    const gameSlug =
      params.gameSlug ||
      process.env.NEXT_PUBLIC_GAME_SLUG ||
      NYE_GAME_CONFIG.slug;
    const { data, error } = await this.client.rpc("create_team", {
      p_game_slug: gameSlug,
      p_team_name: params.teamName,
      p_nickname: params.nickname,
      p_device_id: params.deviceId,
      p_story_id: params.storyId ?? null,
    });
    if (error) throw new Error(error.message);
    return {
      teamId: data.teamId,
      teamCode: data.teamCode,
      teamName: data.teamName,
      nickname: data.nickname,
      deviceId: params.deviceId,
      gameSlug: data.gameSlug ?? gameSlug,
    };
  }

  async joinTeam(params: {
    teamCode: string;
    nickname: string;
    deviceId: string;
    rejoin?: boolean;
  }): Promise<PlayerSession> {
    const { data, error } = await this.client.rpc("join_team", {
      p_team_code: params.teamCode,
      p_nickname: params.nickname,
      p_device_id: params.deviceId,
      p_rejoin: Boolean(params.rejoin),
    });
    if (error) throw new Error(error.message);
    return {
      teamId: data.teamId,
      teamCode: data.teamCode,
      teamName: data.teamName,
      nickname: data.nickname,
      deviceId: params.deviceId,
      gameSlug: data.gameSlug,
    };
  }

  async getTeamState(session: PlayerSession): Promise<TeamPlayState> {
    const { data, error } = await this.client.rpc("get_team_state", {
      p_team_id: session.teamId,
      p_device_id: session.deviceId,
    });
    if (error) throw new Error(error.message);
    const raw = data as TeamPlayState & { storyId?: string };
    let demoEntryCode = raw.demoEntryCode;
    let tasks = raw.tasks;

    if (isDemoAnswerHintsEnabled() && !raw.finished && raw.currentRoom) {
      try {
        const res = await fetch("/api/demo-hints", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            teamId: session.teamId,
            deviceId: session.deviceId,
          }),
        });
        if (res.ok) {
          const hintsData = (await res.json()) as {
            demoEntryCode?: string;
            taskHints?: Record<string, string>;
          };
          if (hintsData.demoEntryCode) {
            demoEntryCode = hintsData.demoEntryCode;
          }
          if (hintsData.taskHints) {
            const taskHints = hintsData.taskHints;
            tasks = raw.tasks.map((t) => ({
              ...t,
              demoAnswerHint: taskHints[t.id] ?? t.demoAnswerHint,
            }));
          }
        }
      } catch {
        // Never block gameplay if demo hints lookup fails
      }
    }

    return {
      ...raw,
      tasks,
      demoEntryCode,
      storyId: isValidStoryArcId(raw.storyId) ? raw.storyId : DEFAULT_STORY_ID,
    };
  }

  async unlockRoom(
    session: PlayerSession,
    codeOrToken: string,
    roomSlug?: string,
  ): Promise<UnlockRoomResult> {
    const { data, error } = await this.client.rpc("unlock_room", {
      p_team_id: session.teamId,
      p_device_id: session.deviceId,
      p_code_or_token: codeOrToken,
      p_room_slug: roomSlug ?? null,
    });
    if (error) throw new Error(error.message);
    return data as UnlockRoomResult;
  }

  async submitAnswer(
    session: PlayerSession,
    taskId: string,
    guess: string,
  ): Promise<SubmitAnswerResult> {
    const { data, error } = await this.client.rpc("submit_answer", {
      p_team_id: session.teamId,
      p_device_id: session.deviceId,
      p_task_id: taskId,
      p_guess: guess,
    });
    if (error) throw new Error(error.message);
    return data as SubmitAnswerResult;
  }

  async revealHint(
    session: PlayerSession,
    taskId: string,
    tier: 1 | 2 | 3,
  ): Promise<RevealHintResult> {
    const { data, error } = await this.client.rpc("reveal_hint", {
      p_team_id: session.teamId,
      p_device_id: session.deviceId,
      p_task_id: taskId,
      p_tier: tier,
    });
    if (error) throw new Error(error.message);
    return data as RevealHintResult;
  }

  async requestHelp(session: PlayerSession): Promise<{ ok: boolean }> {
    const { data, error } = await this.client.rpc("request_help", {
      p_team_id: session.teamId,
      p_device_id: session.deviceId,
    });
    if (error) throw new Error(error.message);
    return data as { ok: boolean };
  }

  subscribeToTeam(
    session: PlayerSession,
    onUpdate: () => void,
    onPresenceChange?: (onlineCount: number) => void,
  ): () => void {
    const channel = this.client
      .channel(`team:${session.teamId}`, {
        config: { presence: { key: session.deviceId } },
      })
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "teams",
          filter: `id=eq.${session.teamId}`,
        },
        () => onUpdate(),
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "team_task_progress",
          filter: `team_id=eq.${session.teamId}`,
        },
        () => onUpdate(),
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "games" },
        () => onUpdate(),
      )
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        const count = Object.keys(state).length;
        onPresenceChange?.(Math.max(1, count));
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({
            nickname: session.nickname,
            onlineAt: new Date().toISOString(),
          });
        }
      });

    return () => {
      void this.client.removeChannel(channel);
    };
  }
}
