import { describe, expect, it } from "vitest";
import { SEED_ROOMS } from "@/data/seed-nye";
import {
  evaluateBuildReadiness,
  getRoomCutsceneAct,
  mergeCheckpointConfig,
} from "@/lib/room-build";
import { resolveRoomCutscene } from "@/lib/story-engine";

describe("room-build helpers", () => {
  it("merges default checkpoint placements for all rooms while preserving overrides", () => {
    const merged = mergeCheckpointConfig(
      {
        lobbyPlacement: "Front porch table",
        rooms: {
          [SEED_ROOMS[0].slug]: {
            doorwayPlacement: "On the pantry door",
            arCoasterEnabled: false,
            arCoasterPlacement: "Kitchen island",
            cutsceneActOverride: 2,
          },
        },
      },
      SEED_ROOMS,
    );

    expect(merged.lobbyPlacement).toBe("Front porch table");
    expect(merged.finalePlacement).toContain("TV Leaderboard");
    expect(merged.rooms[SEED_ROOMS[0].slug].doorwayPlacement).toBe(
      "On the pantry door",
    );
    expect(merged.rooms[SEED_ROOMS[0].slug].arCoasterEnabled).toBe(false);
    expect(merged.rooms[SEED_ROOMS[0].slug].cutsceneActOverride).toBe(2);
    expect(merged.rooms[SEED_ROOMS[1].slug].doorwayPlacement).toContain(
      "eye level",
    );
    expect(merged.rooms[SEED_ROOMS[1].slug].arCoasterEnabled).toBe(true);
  });

  it("maps cutscene acts correctly for staggered and linear routing modes", () => {
    // 4-room house staggered
    expect(getRoomCutsceneAct(0, 4, "staggered")).toBe(1);
    expect(getRoomCutsceneAct(1, 4, "staggered")).toBe(2);
    expect(getRoomCutsceneAct(2, 4, "staggered")).toBe(3);
    expect(getRoomCutsceneAct(3, 4, "staggered")).toBe(4);

    // 3-room flat maps final room to Act 4 Finale
    expect(getRoomCutsceneAct(0, 3, "staggered")).toBe(1);
    expect(getRoomCutsceneAct(1, 3, "staggered")).toBe(2);
    expect(getRoomCutsceneAct(2, 3, "staggered")).toBe(4);

    // Linear mode respects explicit act override
    expect(getRoomCutsceneAct(0, 4, "linear", 3)).toBe(3);
    // Staggered mode ignores linear override
    expect(getRoomCutsceneAct(0, 4, "staggered", 3)).toBe(1);
  });

  it("evaluates build readiness and catches rooms missing puzzles", () => {
    const config = mergeCheckpointConfig(null, SEED_ROOMS);
    const ready = evaluateBuildReadiness({
      title: "Sarah's 30th House Escape",
      rooms: SEED_ROOMS,
      checkpointConfig: config,
    });

    expect(ready.isReadyForApproval).toBe(true);
    expect(ready.roomsMissingPuzzles).toHaveLength(0);
    expect(ready.arCoasterCount).toBe(SEED_ROOMS.length);

    const incompleteRooms = SEED_ROOMS.map((r, i) =>
      i === 1 ? { ...r, tasks: [] } : r,
    );
    const notReady = evaluateBuildReadiness({
      title: "Sarah's 30th House Escape",
      rooms: incompleteRooms,
      checkpointConfig: config,
    });

    expect(notReady.isReadyForApproval).toBe(false);
    expect(notReady.roomsMissingPuzzles).toEqual([SEED_ROOMS[1].name]);
  });

  it("resolves cutscene with explicit actOverride in story-engine", () => {
    const cutscene = resolveRoomCutscene({
      storyId: "spy-cipher",
      roomsCleared: 1,
      actOverride: 4,
      teamName: "Alpha",
      escapedRoomSlug: SEED_ROOMS[0].slug,
      escapedRoomName: SEED_ROOMS[0].name,
    });
    expect(cutscene.actNumber).toBe(4);
    expect(cutscene.finaleTitle).toBeTruthy();
  });
});
