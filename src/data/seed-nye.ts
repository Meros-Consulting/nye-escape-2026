import type { SeedRoom } from "@/types/game";

export const NYE_GAME_CONFIG = {
  slug: "nye-2026",
  title: "NYE Escape 2026",
  timezone: "Europe/London",
  midnightIso: "2027-01-01T00:00:00Z",
  defaultWindowMinutes: 90,
  maxTeamSize: 5,
} as const;

export const SEED_ROOMS: SeedRoom[] = [
  {
    id: "room-the-kitchen",
    slug: "the-kitchen",
    name: "The Kitchen",
    subtitle: null,
    sortOrder: 1,
    entryCode: "4821",
    qrToken: "kitchen-nye-2026",
    rewardMessage:
      "All four Kitchen locks cracked! Grab a top-up and head to your next doorway.",
    tasks: [
      {
        id: "task-kitchen-1",
        roomSlug: "the-kitchen",
        sortOrder: 1,
        status: "published",
        title: "The Fridge Magnets & The Elements",
        prompt:
          'Find the silver word magnet above the water dispenser and turn that number into its Periodic Table symbol. Then pair it with the souvenir magnet near the "Notes For Old Beans" board.',
        inputType: "text",
        placeholder: "e.g. C-KNOSSOS",
        formatHint: "ELEMENT SYMBOL + MAGNET NAME",
        acceptedAnswers: ["CKNOSSOS", "C-KNOSSOS", "CARBONKNOSSOS"],
        answerParts: [["C", "CARBON"], ["KNOSSOS"]],
        hints: [
          {
            tier: 1,
            text: "Look above the fridge water dispenser for a silver number word magnet.",
            penaltySeconds: 30,
          },
          {
            tier: 2,
            text: "The magnet says SIX — Element 6 on the Periodic Table is Carbon (C).",
            penaltySeconds: 60,
          },
          {
            tier: 3,
            text: 'Pair C with the Mediterranean souvenir magnet (Knossos) near the "Notes For Old Beans" board.',
            penaltySeconds: 120,
          },
        ],
        physicalDependencies: [
          "Silver SIX magnet above fridge water dispenser",
          'Knossos souvenir magnet near "Notes For Old Beans" board',
        ],
      },
      {
        id: "task-kitchen-2",
        roomSlug: "the-kitchen",
        sortOrder: 2,
        status: "published",
        title: "The Hearth & The Casseroles",
        prompt:
          "Read the wooden word mounted beneath the extractor hood, then append the colours of the two lidded casserole pots resting on the range cooker from left to right.",
        inputType: "text",
        placeholder: "e.g. WORD COLOUR COLOUR",
        formatHint: "WORD + LEFT COLOUR + RIGHT COLOUR",
        acceptedAnswers: [
          "CUISINEORANGEWHITE",
          "CUISINEREDWHITE",
          "CUISINE ORANGE WHITE",
          "CUISINE RED WHITE",
        ],
        answerParts: [["CUISINE"], ["ORANGE", "RED"], ["WHITE"]],
        hints: [
          {
            tier: 1,
            text: "Look directly beneath the extractor hood above the range cooker for a carved wooden sign.",
            penaltySeconds: 30,
          },
          {
            tier: 2,
            text: "The wooden sign reads CUISINE. Now check the two lidded pots on the range cooker from left to right.",
            penaltySeconds: 60,
          },
          {
            tier: 3,
            text: "Combine CUISINE + the left pot colour (orange or red) + the right pot colour (white).",
            penaltySeconds: 120,
          },
        ],
        physicalDependencies: [
          "Wooden CUISINE sign under extractor hood",
          "Two lidded casserole pots on range cooker: orange/red left, white right (not in use for dinner!)",
        ],
      },
      {
        id: "task-kitchen-3",
        roomSlug: "the-kitchen",
        sortOrder: 3,
        status: "published",
        title: "The Arched Windows & The Lawn Game",
        prompt:
          "Name the classic lawn game tucked beside the cream cabinet by the fairy-lit arched windows, followed by the exact number of balls sitting in its stand.",
        inputType: "text",
        placeholder: "e.g. GAME 2",
        formatHint: "LAWN GAME + BALL COUNT",
        acceptedAnswers: ["CROQUET2", "CROQUET 2", "CROQUET TWO"],
        answerParts: [["CROQUET"], ["2", "TWO"]],
        hints: [
          {
            tier: 1,
            text: "Walk over to the fairy-lit arched windows and look beside the cream cabinet.",
            penaltySeconds: 30,
          },
          {
            tier: 2,
            text: "It is a classic wooden mallet-and-ball lawn game: croquet.",
            penaltySeconds: 60,
          },
          {
            tier: 3,
            text: "Count the balls currently resting in the stand and append that number to CROQUET.",
            penaltySeconds: 120,
          },
        ],
        physicalDependencies: [
          "Croquet set beside cream cabinet by fairy-lit arched windows",
          "Exactly 2 balls sitting in the stand",
        ],
      },
      {
        id: "task-kitchen-4",
        roomSlug: "the-kitchen",
        sortOrder: 4,
        status: "published",
        title: "The Midnight Countdown Lock",
        prompt:
          "Unlock the final 3-digit kitchen code by counting: (1) the angel wings visible in the middle arched window, (2) the silver vertical handles on the upper double-cupboard above the bread bin, and (3) the curved metal cup-handles on the drawer stack to the left of the range cooker.",
        inputType: "digits",
        taskType: "dial_lock",
        taskConfig: {
          dialLength: 3,
          dialLabels: ["WINGS", "UPPER", "DRAWERS"],
        },
        placeholder: "000",
        formatHint: "3-DIGIT CODE",
        acceptedAnswers: ["224"],
        answerParts: [],
        hints: [
          {
            tier: 1,
            text: "Start with the middle arched window and count the angel wings carefully.",
            penaltySeconds: 30,
          },
          {
            tier: 2,
            text: "Next, look directly above the bread bin at the upper double-cupboard silver vertical handles.",
            penaltySeconds: 60,
          },
          {
            tier: 3,
            text: "Finally, count every curved metal cup-handle on the drawer stack just to the left of the range cooker.",
            penaltySeconds: 120,
          },
        ],
        physicalDependencies: [
          "Angel wings visible in middle arched window (2)",
          "Upper double-cupboard handles above bread bin (2)",
          "Drawer stack cup-handles left of range cooker (4)",
        ],
      },
    ],
  },
  {
    id: "room-the-plug",
    slug: "the-plug",
    name: "The Plug",
    subtitle: "Playroom / Snug",
    sortOrder: 2,
    entryCode: "7390",
    qrToken: "plug-nye-2026",
    rewardMessage:
      "You conquered The Plug! Head to your next assigned doorway.",
    tasks: [
      {
        id: "task-plug-1",
        roomSlug: "the-plug",
        sortOrder: 1,
        status: "published",
        title: "Room Preview — Awaiting Host Photos",
        prompt:
          "Placeholder puzzle for testing end-to-end room transitions before host photos are uploaded and drafted via Gemini. Enter PLUG to clear this preview room.",
        inputType: "text",
        placeholder: "Enter PLUG",
        formatHint: "DEMO PLACEHOLDER",
        acceptedAnswers: ["PLUG"],
        answerParts: [["PLUG"]],
        hints: [
          {
            tier: 1,
            text: "Upload room photos in Host Admin (Phase 4) to replace this placeholder with real puzzles.",
            penaltySeconds: 30,
          },
          {
            tier: 2,
            text: "Type PLUG to test escaping The Plug.",
            penaltySeconds: 60,
          },
          {
            tier: 3,
            text: "The demo code is PLUG.",
            penaltySeconds: 120,
          },
        ],
        physicalDependencies: ["Upload room photos by 14 Dec and verify puzzles in room"],
      },
    ],
  },
  {
    id: "room-the-green-room",
    slug: "the-green-room",
    name: "The Green Room",
    subtitle: null,
    sortOrder: 3,
    entryCode: "5164",
    qrToken: "green-room-nye-2026",
    rewardMessage: "The Green Room is unlocked and behind you!",
    tasks: [
      {
        id: "task-green-1",
        roomSlug: "the-green-room",
        sortOrder: 1,
        status: "published",
        title: "Room Preview — Awaiting Host Photos",
        prompt:
          "Placeholder puzzle for testing end-to-end room transitions before host photos are uploaded and drafted via Gemini. Enter GREEN to clear this preview room.",
        inputType: "text",
        placeholder: "Enter GREEN",
        formatHint: "DEMO PLACEHOLDER",
        acceptedAnswers: ["GREEN"],
        answerParts: [["GREEN"]],
        hints: [
          {
            tier: 1,
            text: "Upload room photos in Host Admin (Phase 4) to replace this placeholder.",
            penaltySeconds: 30,
          },
          {
            tier: 2,
            text: "Type GREEN to test escaping The Green Room.",
            penaltySeconds: 60,
          },
          {
            tier: 3,
            text: "The demo code is GREEN.",
            penaltySeconds: 120,
          },
        ],
        physicalDependencies: ["Upload room photos by 14 Dec and verify puzzles in room"],
      },
    ],
  },
  {
    id: "room-the-great-hall",
    slug: "the-great-hall",
    name: "The Great Hall",
    subtitle: null,
    sortOrder: 4,
    entryCode: "9026",
    qrToken: "great-hall-nye-2026",
    rewardMessage: "The Great Hall bows to your team!",
    tasks: [
      {
        id: "task-hall-1",
        roomSlug: "the-great-hall",
        sortOrder: 1,
        status: "published",
        title: "Room Preview — Awaiting Host Photos",
        prompt:
          "Placeholder puzzle for testing end-to-end room transitions before host photos are uploaded and drafted via Gemini. Enter HALL to clear this preview room.",
        inputType: "text",
        placeholder: "Enter HALL",
        formatHint: "DEMO PLACEHOLDER",
        acceptedAnswers: ["HALL"],
        answerParts: [["HALL"]],
        hints: [
          {
            tier: 1,
            text: "Upload room photos in Host Admin (Phase 4) to replace this placeholder.",
            penaltySeconds: 30,
          },
          {
            tier: 2,
            text: "Type HALL to test escaping The Great Hall.",
            penaltySeconds: 60,
          },
          {
            tier: 3,
            text: "The demo code is HALL.",
            penaltySeconds: 120,
          },
        ],
        physicalDependencies: ["Upload room photos by 14 Dec and verify puzzles in room"],
      },
    ],
  },
];
