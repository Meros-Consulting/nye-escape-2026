import type {
  BuildStep,
  GameCheckpointConfig,
  RoomCheckpointConfig,
  RoutingMode,
  SeedRoom,
} from "@/types/game";

export interface BuildStepMeta {
  step: BuildStep;
  shortTitle: string;
  title: string;
  subtitle: string;
}

export const BUILD_STEPS: BuildStepMeta[] = [
  {
    step: 1,
    shortTitle: "Create",
    title: "Create Your Escape",
    subtitle: "Name your event and pick the story theme.",
  },
  {
    step: 2,
    shortTitle: "Rooms",
    title: "Select Your Rooms",
    subtitle: "Map the rooms in your house that guests will explore.",
  },
  {
    step: 3,
    shortTitle: "Photos",
    title: "Take Photos & Generate Clues",
    subtitle: "Snap 2–4 photos per room so AI can draft zero-prop puzzles.",
  },
  {
    step: 4,
    shortTitle: "Checkpoints",
    title: "Set Cutscene Checkpoints",
    subtitle: "Place doorway QRs, story cutscenes, and optional AR coasters.",
  },
  {
    step: 5,
    shortTitle: "Approve & Pay",
    title: "Approve & Unlock Escape",
    subtitle: "Final check, unlock your escape, and open your Print Pack.",
  },
];

export const QUICK_ROOM_CHIPS: Array<{ name: string; subtitle: string }> = [
  { name: "The Kitchen", subtitle: "Spice rack, appliances & counters" },
  { name: "The Living Room", subtitle: "Bookshelves, mantel & artwork" },
  { name: "The Dining Room", subtitle: "Sideboard, framed prints & tableware" },
  { name: "The Study", subtitle: "Desk, books & wall details" },
  { name: "The Hallway", subtitle: "Coat hooks, mirrors & framed photos" },
  { name: "The Conservatory", subtitle: "Plants, windows & seating area" },
  { name: "The Games Room", subtitle: "Board games, shelves & posters" },
];

export const PHOTO_NOTE_CHIPS = [
  "Focus on bookshelves & framed art",
  "Ignore dining table (will be set for dinner)",
  "Keep clues family-friendly",
  "Avoid counting tiny or movable objects",
];

export const LOBBY_PLACEMENT_PRESETS = [
  "Front hallway by the coat stand",
  "Living room drinks table",
  "Next to the TV Leaderboard",
];

export const DOORWAY_PLACEMENT_PRESETS = [
  "Taped outside doorway at eye level",
  "On the hallway doorframe",
  "Beside the room light switch",
];

export const AR_COASTER_PRESETS = [
  "Flat on coffee table (away from lamp glare)",
  "Center of the kitchen island",
  "On the sideboard or console table",
];

export const FINALE_PLACEMENT_PRESETS = [
  "Living room by the TV Leaderboard",
  "Kitchen / drinks station for celebration",
  "Front hallway finish zone",
];

export function defaultRoomCheckpoint(): RoomCheckpointConfig {
  return {
    doorwayPlacement: "Taped outside doorway at eye level",
    cutsceneActOverride: null,
    arCoasterEnabled: true,
    arCoasterPlacement: "Flat on a table or sideboard (away from direct lamp glare)",
    windowSpotNote: "",
  };
}

export function mergeCheckpointConfig(
  existing: Partial<GameCheckpointConfig> | null | undefined,
  rooms: SeedRoom[],
): GameCheckpointConfig {
  const existingRooms = existing?.rooms ?? {};
  const mergedRooms: Record<string, RoomCheckpointConfig> = {};

  for (const room of rooms) {
    const prev = existingRooms[room.slug];
    const base = defaultRoomCheckpoint();
    mergedRooms[room.slug] = {
      doorwayPlacement: prev?.doorwayPlacement?.trim() || base.doorwayPlacement,
      cutsceneActOverride:
        prev?.cutsceneActOverride === 1 ||
        prev?.cutsceneActOverride === 2 ||
        prev?.cutsceneActOverride === 3 ||
        prev?.cutsceneActOverride === 4
          ? prev.cutsceneActOverride
          : null,
      arCoasterEnabled:
        typeof prev?.arCoasterEnabled === "boolean"
          ? prev.arCoasterEnabled
          : base.arCoasterEnabled,
      arCoasterPlacement:
        prev?.arCoasterPlacement?.trim() || base.arCoasterPlacement,
      windowSpotNote: prev?.windowSpotNote ?? "",
    };
  }

  return {
    lobbyPlacement:
      existing?.lobbyPlacement?.trim() || "Front hallway or drinks table",
    finalePlacement:
      existing?.finalePlacement?.trim() || "Living room by the TV Leaderboard",
    rooms: mergedRooms,
  };
}

/**
 * Resolves which Story Act (1..4) plays when clearing a room at `roomIndex` (0-based).
 * Always maps the final room to Act 4 (Finale) when there are fewer than 4 rooms.
 */
export function getRoomCutsceneAct(
  roomIndex: number,
  totalRooms: number,
  routingMode: RoutingMode,
  override?: 1 | 2 | 3 | 4 | null,
): 1 | 2 | 3 | 4 {
  if (routingMode === "linear" && override && override >= 1 && override <= 4) {
    return override;
  }
  if (totalRooms <= 1) return 4;
  if (roomIndex === totalRooms - 1) return 4;
  const scaled = Math.min(3, Math.max(1, roomIndex + 1));
  return scaled as 1 | 2 | 3;
}

export interface BuildReadinessReport {
  hasTitle: boolean;
  roomCount: number;
  roomsWithPuzzles: number;
  roomsMissingPuzzles: string[];
  totalTasks: number;
  publishedTasks: number;
  draftTasks: number;
  verificationWarnings: Array<{
    roomSlug: string;
    roomName: string;
    taskId: string;
    taskTitle: string;
    warning: string;
  }>;
  checkpointsReady: boolean;
  arCoasterCount: number;
  isReadyForApproval: boolean;
}

export function evaluateBuildReadiness(params: {
  title: string;
  rooms: SeedRoom[];
  checkpointConfig: GameCheckpointConfig;
}): BuildReadinessReport {
  const { title, rooms, checkpointConfig } = params;
  const roomsMissingPuzzles: string[] = [];
  const verificationWarnings: BuildReadinessReport["verificationWarnings"] = [];

  let totalTasks = 0;
  let publishedTasks = 0;
  let arCoasterCount = 0;
  let allDoorwaysNamed = true;

  for (const room of rooms) {
    if (room.tasks.length === 0) {
      roomsMissingPuzzles.push(room.name);
    }
    totalTasks += room.tasks.length;
    for (const task of room.tasks) {
      if (task.status === "published") publishedTasks += 1;
      for (const dep of task.physicalDependencies) {
        verificationWarnings.push({
          roomSlug: room.slug,
          roomName: room.name,
          taskId: task.id,
          taskTitle: task.title,
          warning: dep,
        });
      }
    }
    const cfg = checkpointConfig.rooms[room.slug];
    if (!cfg || !cfg.doorwayPlacement.trim()) {
      allDoorwaysNamed = false;
    }
    if (cfg?.arCoasterEnabled) {
      arCoasterCount += 1;
    }
  }

  const checkpointsReady =
    Boolean(checkpointConfig.lobbyPlacement.trim()) &&
    Boolean(checkpointConfig.finalePlacement.trim()) &&
    rooms.length > 0 &&
    allDoorwaysNamed;

  const hasTitle = title.trim().length >= 2;
  const roomsWithPuzzles = rooms.length - roomsMissingPuzzles.length;
  const draftTasks = totalTasks - publishedTasks;

  const isReadyForApproval =
    hasTitle && rooms.length > 0 && roomsMissingPuzzles.length === 0 && checkpointsReady;

  return {
    hasTitle,
    roomCount: rooms.length,
    roomsWithPuzzles,
    roomsMissingPuzzles,
    totalTasks,
    publishedTasks,
    draftTasks,
    verificationWarnings,
    checkpointsReady,
    arCoasterCount,
    isReadyForApproval,
  };
}
