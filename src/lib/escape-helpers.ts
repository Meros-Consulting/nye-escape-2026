import crypto from "crypto";

export interface RoomTemplateItem {
  name: string;
  subtitle: string;
  rewardMessage: string;
}

export interface RoomLayoutTemplate {
  id: string;
  label: string;
  description: string;
  rooms: RoomTemplateItem[];
}

export const ROOM_LAYOUT_TEMPLATES: RoomLayoutTemplate[] = [
  {
    id: "house-4",
    label: "Classic 4-Room House",
    description: "Great for house parties with 2–6 teams rotating simultaneously.",
    rooms: [
      {
        name: "The Kitchen",
        subtitle: "Pantry, spices & appliances",
        rewardMessage: "Kitchen cleared! Grab a snack and head to your next room.",
      },
      {
        name: "The Living Room",
        subtitle: "Bookshelves, sofa & mantel",
        rewardMessage: "Living Room unlocked! Follow your next doorway clue.",
      },
      {
        name: "The Study",
        subtitle: "Desk, notes & hidden details",
        rewardMessage: "Study decoded! Onward to the next sector.",
      },
      {
        name: "The Dining Room",
        subtitle: "Table, glassware & artwork",
        rewardMessage: "Dining Room escaped! Check your team's next stop.",
      },
    ],
  },
  {
    id: "flat-3",
    label: "Compact 3-Room Flat",
    description: "Fast 45–60 minute game for apartments or smaller groups.",
    rooms: [
      {
        name: "The Kitchen",
        subtitle: "Counters & cabinets",
        rewardMessage: "Kitchen cleared! Proceed to the next room.",
      },
      {
        name: "The Lounge",
        subtitle: "Coffee table & shelves",
        rewardMessage: "Lounge cleared! Head to your next doorway.",
      },
      {
        name: "The Hallway & Study",
        subtitle: "Frames, books & corners",
        rewardMessage: "Final sector unlocked!",
      },
    ],
  },
  {
    id: "blank",
    label: "Start From Scratch",
    description: "Start with 1 room and add your own custom room names.",
    rooms: [
      {
        name: "Room 1",
        subtitle: "First stop",
        rewardMessage: "Room cleared! Proceed to the next doorway.",
      },
    ],
  },
];

export function slugifyText(input: string, fallback = "escape"): string {
  const slug = input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return slug || fallback;
}

export function generateRoomEntryCode(): string {
  return String(crypto.randomInt(1000, 10000));
}

export function generateRoomQrToken(): string {
  return crypto.randomBytes(8).toString("hex");
}

export function generateGameJoinCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i += 1) {
    out += alphabet[crypto.randomInt(0, alphabet.length)];
  }
  return out;
}
