import { describe, expect, it } from "vitest";
import { MemoryGameStore } from "@/lib/store/memory-store";

describe("MemoryGameStore end-to-end Kitchen playthrough", () => {
  it("supports create, rejoin, anti-skip, hints, and escaping The Kitchen", async () => {
    const store = new MemoryGameStore(false);

    const session = await store.createTeam({
      teamName: "Team Starlight",
      nickname: "Maya",
      deviceId: "device-1",
      storyId: "zombie-outbreak",
    });

    // Rejoin on a second browser/device restores the player without duplicating
    const rejoined = await store.joinTeam({
      teamCode: session.teamCode,
      nickname: "Maya",
      deviceId: "device-2",
      rejoin: true,
    });
    expect(rejoined.teamId).toBe(session.teamId);

    const initial = await store.getTeamState(rejoined);
    expect(initial.storyId).toBe("zombie-outbreak");
    expect(initial.currentRoom?.slug).toBe("the-kitchen");
    expect(initial.currentRoomUnlocked).toBe(false);
    expect(initial.memberCount).toBe(1);
    expect(initial.demoEntryCode).toBe("4821");
    expect(initial.tasks.map((t) => t.demoAnswerHint)).toEqual([
      "C-KNOSSOS",
      "CUISINE ORANGE WHITE",
      "CROQUET 2",
      "224",
    ]);

    // Anti-skip: entering The Plug's PIN (7390) gives a friendly wrong-room redirect
    const wrongDoor = await store.unlockRoom(rejoined, "7390");
    expect(wrongDoor.ok).toBe(false);
    expect(wrongDoor.wrongRoom).toBe(true);
    expect(wrongDoor.message).toContain("The Plug");
    expect(wrongDoor.message).toContain("The Kitchen");

    // Unlock The Kitchen (4821)
    const unlocked = await store.unlockRoom(rejoined, "4821");
    expect(unlocked.ok).toBe(true);

    // Reveal Tier 1 hint on Task 1 (must be in order)
    await expect(
      store.revealHint(rejoined, "task-kitchen-1", 2),
    ).rejects.toThrow(/in order/i);
    const hint1 = await store.revealHint(rejoined, "task-kitchen-1", 1);
    expect(hint1.tier).toBe(1);
    expect(hint1.text.length).toBeGreaterThan(10);

    // Partial match on Task 2
    const partial = await store.submitAnswer(
      rejoined,
      "task-kitchen-2",
      "CUISINE ORANGE",
    );
    expect(partial.correct).toBe(false);
    expect(partial.partsCorrect).toBe(2);
    expect(partial.partsTotal).toBe(3);

    // Solve all 4 Kitchen tasks
    expect(
      (await store.submitAnswer(rejoined, "task-kitchen-1", "c-knossos")).correct,
    ).toBe(true);
    expect(
      (await store.submitAnswer(rejoined, "task-kitchen-2", "cuisine red white"))
        .correct,
    ).toBe(true);
    expect(
      (await store.submitAnswer(rejoined, "task-kitchen-3", "croquet two")).correct,
    ).toBe(true);

    const escapeRes = await store.submitAnswer(
      rejoined,
      "task-kitchen-4",
      "224",
    );
    expect(escapeRes.correct).toBe(true);
    expect(escapeRes.roomEscaped).toBe(true);
    expect(escapeRes.gameFinished).toBe(false);
    expect(escapeRes.escapedRoomSlug).toBe("the-kitchen");
    expect(escapeRes.escapedRoomName).toBe("The Kitchen");
    expect(escapeRes.nextRoomSlug).toBe("the-plug");

    const afterEscape = await store.getTeamState(rejoined);
    expect(afterEscape.roomsCleared).toBe(1);
    expect(afterEscape.currentRoom?.slug).toBe("the-plug");
    expect(afterEscape.currentRoomUnlocked).toBe(false);
  });
});
