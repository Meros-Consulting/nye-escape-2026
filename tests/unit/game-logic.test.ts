import { describe, expect, it } from "vitest";
import { SEED_ROOMS } from "@/data/seed-nye";
import {
  generateTeamCode,
  isAnswerCorrect,
  normalizeAnswer,
  scoreAnswerParts,
} from "@/lib/normalize";
import { pickNextRoom, pickStartingRoom } from "@/lib/routing";
import {
  COOLDOWN_DURATION_MS,
  evaluateWrongGuessCooldown,
  rankLeaderboard,
} from "@/lib/scoring";

describe("normalizeAnswer & Kitchen seed puzzles", () => {
  const kitchen = SEED_ROOMS.find((r) => r.slug === "the-kitchen")!;

  it("strips spaces, hyphens, case, and diacritics consistently", () => {
    expect(normalizeAnswer(" c-knóssos ")).toBe("CKNOSSOS");
    expect(normalizeAnswer("Cuisine Orange White")).toBe("CUISINEORANGEWHITE");
    expect(normalizeAnswer("2-2-4")).toBe("224");
  });

  it("accepts all documented variants for all 4 Kitchen tasks", () => {
    const [t1, t2, t3, t4] = kitchen.tasks;

    expect(isAnswerCorrect("CKNOSSOS", t1.acceptedAnswers)).toBe(true);
    expect(isAnswerCorrect("C-KNOSSOS", t1.acceptedAnswers)).toBe(true);
    expect(isAnswerCorrect("carbon knossos", t1.acceptedAnswers)).toBe(true);
    expect(isAnswerCorrect("SIX KNOSSOS", t1.acceptedAnswers)).toBe(false);

    expect(isAnswerCorrect("CUISINEORANGEWHITE", t2.acceptedAnswers)).toBe(true);
    expect(isAnswerCorrect("cuisine red white", t2.acceptedAnswers)).toBe(true);
    expect(isAnswerCorrect("CUISINE ORANGE", t2.acceptedAnswers)).toBe(false);

    expect(isAnswerCorrect("CROQUET2", t3.acceptedAnswers)).toBe(true);
    expect(isAnswerCorrect("croquet 2", t3.acceptedAnswers)).toBe(true);
    expect(isAnswerCorrect("croquet two", t3.acceptedAnswers)).toBe(true);
    expect(isAnswerCorrect("CROQUET 3", t3.acceptedAnswers)).toBe(false);

    expect(isAnswerCorrect("224", t4.acceptedAnswers)).toBe(true);
    expect(isAnswerCorrect("225", t4.acceptedAnswers)).toBe(false);
  });

  it("computes deterministic partial-part feedback without leaking answers", () => {
    const [, t2, , t4] = kitchen.tasks;

    expect(
      scoreAnswerParts("CUISINE ORANGE", t2.acceptedAnswers, t2.answerParts, t2.inputType),
    ).toEqual({ partsCorrect: 2, partsTotal: 3 });

    expect(
      scoreAnswerParts("229", t4.acceptedAnswers, t4.answerParts, t4.inputType),
    ).toEqual({ partsCorrect: 2, partsTotal: 3 });
  });

  it("generates 4-char unambiguous team codes avoiding existing ones", () => {
    const code = generateTeamCode(new Set(["STAR"]));
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{4}$/);
    expect(code).not.toBe("STAR");
  });
});

describe("dynamic staggered routing (3 teams, 4 rooms)", () => {
  it("rotates starting rooms across teams leaving the 4th room open", () => {
    expect(pickStartingRoom(SEED_ROOMS, 0)).toBe("the-kitchen");
    expect(pickStartingRoom(SEED_ROOMS, 1)).toBe("the-plug");
    expect(pickStartingRoom(SEED_ROOMS, 2)).toBe("the-green-room");
    expect(pickStartingRoom(SEED_ROOMS, 3)).toBe("the-great-hall");
  });

  it("routes a finishing team to the least-occupied unvisited room", () => {
    const occupancy = [
      { slug: "the-kitchen", sortOrder: 1, activeTeamCount: 0 },
      { slug: "the-plug", sortOrder: 2, activeTeamCount: 1 },
      { slug: "the-green-room", sortOrder: 3, activeTeamCount: 1 },
      { slug: "the-great-hall", sortOrder: 4, activeTeamCount: 0 },
    ];
    // Team 1 just finished The Kitchen; Plug & Green Room are busy -> picks Great Hall!
    expect(pickNextRoom(occupancy, ["the-kitchen"], 0)).toBe("the-great-hall");
  });

  it("returns null once all 4 rooms are visited", () => {
    const occupancy = SEED_ROOMS.map((r) => ({
      slug: r.slug,
      sortOrder: r.sortOrder,
      activeTeamCount: 0,
    }));
    expect(
      pickNextRoom(
        occupancy,
        ["the-kitchen", "the-plug", "the-green-room", "the-great-hall"],
        0,
      ),
    ).toBeNull();
  });
});

describe("cooldowns & leaderboard ranking", () => {
  it("triggers a 20s cooldown on the 5th wrong guess inside 60s", () => {
    const base = 1_700_000_000_000;
    const fourWrong = [base - 40_000, base - 30_000, base - 20_000, base - 10_000];
    const res = evaluateWrongGuessCooldown(fourWrong, base);
    expect(res.recentTimestampsMs).toHaveLength(5);
    expect(res.cooldownUntilMs).toBe(base + COOLDOWN_DURATION_MS);
  });

  it("ranks by rooms cleared, then tasks solved, then effective time", () => {
    const now = Date.parse("2026-12-31T23:00:00Z");
    const ranked = rankLeaderboard(
      [
        {
          teamId: "b",
          teamName: "Owls",
          roomsCleared: 2,
          tasksSolved: 8,
          penaltySeconds: 90,
          startedAt: "2026-12-31T22:00:00Z",
          finishedAt: null,
        },
        {
          teamId: "a",
          teamName: "Starlight",
          roomsCleared: 2,
          tasksSolved: 8,
          penaltySeconds: 30,
          startedAt: "2026-12-31T22:00:00Z",
          finishedAt: null,
        },
        {
          teamId: "c",
          teamName: "Supernova",
          roomsCleared: 3,
          tasksSolved: 10,
          penaltySeconds: 180,
          startedAt: "2026-12-31T22:00:00Z",
          finishedAt: null,
        },
      ],
      now,
    );
    expect(ranked.map((r) => r.teamId)).toEqual(["c", "a", "b"]);
  });
});
