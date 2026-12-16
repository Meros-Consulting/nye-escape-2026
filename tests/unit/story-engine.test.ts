import { describe, expect, it } from "vitest";
import { SEED_ROOMS } from "@/data/seed-nye";
import { DEFAULT_STORY_ID, STORY_ARC_LIST } from "@/data/stories";
import {
  getCollectedRewards,
  getDoorwayBriefing,
  getStoryArc,
  resolvePrologue,
  resolveRoomCutscene,
} from "@/lib/story-engine";

describe("Story Engine & Multi-Arc Narratives", () => {
  it("defines 5 complete story arcs with unique rewards and doorway motivations", () => {
    expect(STORY_ARC_LIST).toHaveLength(5);
    const rewardIds = new Set<string>();

    for (const arc of STORY_ARC_LIST) {
      expect(arc.chapters).toHaveLength(4);
      expect(arc.prologue.beats.length).toBeGreaterThanOrEqual(2);
      expect(arc.prologue.firstDoorwayReason.length).toBeGreaterThan(20);

      for (const room of SEED_ROOMS) {
        expect(arc.roomCodenames[room.slug]).toBeTruthy();
      }

      for (const ch of arc.chapters) {
        expect(ch.beats.length).toBeGreaterThanOrEqual(2);
        expect(ch.nextDoorwayReason.length).toBeGreaterThan(20);
        expect(rewardIds.has(ch.reward.id)).toBe(false);
        rewardIds.add(ch.reward.id);
      }

      const finale = arc.chapters[3];
      expect(finale.finaleTitle).toBeTruthy();
      expect(finale.finaleSummary).toBeTruthy();
      expect(finale.finaleRankTitle).toBeTruthy();
    }
  });

  it("falls back safely to the default story arc on unknown IDs", () => {
    expect(getStoryArc("non-existent-arc").id).toBe(DEFAULT_STORY_ID);
    expect(getStoryArc(null).id).toBe(DEFAULT_STORY_ID);
  });

  it("interpolates room names cleanly with zero unresolved template tokens for any staggered room order", () => {
    const staggeredOrder = [
      SEED_ROOMS[2], // The Green Room
      SEED_ROOMS[3], // The Great Hall
      SEED_ROOMS[0], // The Kitchen
      SEED_ROOMS[1], // The Plug
    ];

    for (const arc of STORY_ARC_LIST) {
      const prologue = resolvePrologue(arc.id, {
        teamName: "Team Phoenix",
        firstRoomSlug: staggeredOrder[0].slug,
        firstRoomName: staggeredOrder[0].name,
      });

      expect(prologue.firstDoorwayReason).toContain(staggeredOrder[0].name);
      expect(prologue.firstDoorwayReason).not.toMatch(/\{\{.+?\}\}/);
      for (const beat of prologue.beats) {
        expect(beat.text).not.toMatch(/\{\{.+?\}\}/);
      }

      staggeredOrder.forEach((escapedRoom, idx) => {
        const nextRoom = staggeredOrder[idx + 1] ?? null;
        const cutscene = resolveRoomCutscene({
          storyId: arc.id,
          roomsCleared: idx + 1,
          teamName: "Team Phoenix",
          escapedRoomSlug: escapedRoom.slug,
          escapedRoomName: escapedRoom.name,
          nextRoomSlug: nextRoom?.slug ?? null,
          nextRoomName: nextRoom?.name ?? null,
        });

        expect(cutscene.actNumber).toBe(idx + 1);
        for (const beat of cutscene.beats) {
          expect(beat.text).not.toMatch(/\{\{.+?\}\}/);
        }
        expect(cutscene.nextDoorwayReason).not.toMatch(/\{\{.+?\}\}/);
        if (nextRoom) {
          expect(cutscene.nextDoorwayReason).toContain(nextRoom.name);
        }
      });
    }
  });

  it("returns prologue doorway reason for Act 0 and prior act doorway reason for Acts 1-3", () => {
    const firstDoor = getDoorwayBriefing({
      storyId: "zombie-outbreak",
      roomsCleared: 0,
      roomSlug: "the-kitchen",
      roomName: "The Kitchen",
      teamName: "Bio Squad",
    });
    expect(firstDoor.roomCodename).toBe("Cold-Storage Bio-Galley");
    expect(firstDoor.reason).toContain("The Kitchen");
    expect(firstDoor.nextRewardPreview.actNumber).toBe(1);

    const secondDoor = getDoorwayBriefing({
      storyId: "zombie-outbreak",
      roomsCleared: 1,
      roomSlug: "the-plug",
      roomName: "The Plug",
      teamName: "Bio Squad",
    });
    expect(secondDoor.roomCodename).toBe("Auxiliary Hazmat Den");
    expect(secondDoor.reason).toContain("The Plug");
    expect(secondDoor.nextRewardPreview.actNumber).toBe(2);
  });

  it("tracks collected story reward slots accurately as rooms are cleared", () => {
    const startSlots = getCollectedRewards("spy-cipher", 0);
    expect(startSlots.filter((s) => s.unlocked)).toHaveLength(0);

    const midSlots = getCollectedRewards("spy-cipher", 2);
    expect(midSlots.filter((s) => s.unlocked)).toHaveLength(2);
    expect(midSlots[0].unlocked).toBe(true);
    expect(midSlots[1].unlocked).toBe(true);
    expect(midSlots[2].unlocked).toBe(false);
  });
});
