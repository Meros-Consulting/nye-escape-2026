import type { StoryArcId, StoryRewardItem } from "@/types/game";

export interface StoryArProfile {
  storyId: StoryArcId;
  scannerName: string;
  scannerTagline: string;
  tablePadTitle: string;
  tablePadInstruction: string;
  coasterThemeBadge: string;
}

export const STORY_AR_PROFILES: Record<StoryArcId, StoryArProfile> = {
  "zombie-outbreak": {
    storyId: "zombie-outbreak",
    scannerName: "CDC Bio-Holo Scanner",
    scannerTagline:
      "Point your camera at the room's QR code or AR Coaster to materialize 3D Cryo-Vials & lab artifacts.",
    tablePadTitle: "BIO-CONTAINMENT QR PAD",
    tablePadInstruction:
      "Place in the room. Aim the AR QR Scanner here to project 3D Cryo-Vials, Override Keys & the 99% DNA Analyzer.",
    coasterThemeBadge: "Biohazard Containment Pad",
  },
  "spy-cipher": {
    storyId: "spy-cipher",
    scannerName: "MI6 Dead-Drop Holo-Optic",
    scannerTagline:
      "Point your camera at the room's QR code or AR Coaster to project 3D syndicate dead-drop gadgets.",
    tablePadTitle: "DEAD-DROP DECRYPTION PAD",
    tablePadInstruction:
      "Place in the room. Aim your MI6 Holo-Optic here to project the 3D Hex Cipher Medallion, Microfilm Holo-Manor & Jammer Core.",
    coasterThemeBadge: "Classified MI6 Dead-Drop",
  },
  "time-rift": {
    storyId: "time-rift",
    scannerName: "Chrono-Anchor Lens",
    scannerTagline:
      "Point your camera at the room's QR code or AR Coaster to anchor 3D temporal relics.",
    tablePadTitle: "TEMPORAL ANCHOR PAD",
    tablePadInstruction:
      "Place in the room. Aim your Chrono-Lens here to materialize the 3D Chrono-Shard, Roman Clockwork Gear & Armillary Compass.",
    coasterThemeBadge: "Temporal Anchor Seal",
  },
  "grand-heist": {
    storyId: "grand-heist",
    scannerName: "Velvet Vault Holo-Loupe",
    scannerTagline:
      "Point your camera at the room's QR code or AR Coaster to project 3D Velvet Vault treasures.",
    tablePadTitle: "VELVET VAULT HOLO-PAD",
    tablePadInstruction:
      "Place in the room. Aim your Vault Holo-Loupe here to project the 3D Laser Spoofer Disc, Cryptex Blueprint, Safe Dial & Midnight Diamond.",
    coasterThemeBadge: "Velvet Vault Pedestal",
  },
  "dino-escape": {
    storyId: "dino-escape",
    scannerName: "Sector 9 Holo-Tracker",
    scannerTagline:
      "Point your camera at the room's QR code or AR Coaster to project 3D Amber Relays & Dino Containment tech.",
    tablePadTitle: "CONTAINMENT RELAY PAD",
    tablePadInstruction:
      "Place in the room. Aim your Sector 9 Holo-Tracker here to project 3D Amber Grid Keys, Raptor Radar & the Master Beacon.",
    coasterThemeBadge: "Sector 9 Paddock Relay",
  },
  stillageddon: {
    storyId: "stillageddon",
    scannerName: "Stillage Holo-Scanner",
    scannerTagline:
      "Point your camera at the room's QR code or AR Coaster to project 3D Blue Steel Stillage & Hopper units.",
    tablePadTitle: "HOPPER ASSEMBLY PAD",
    tablePadInstruction:
      "Place in the room. Aim your Stillage Holo-Scanner here to project 3D Blue Wire-Mesh Cages, Bar Racks, 4-Tier Monoliths & the Legendary Hopper.",
    coasterThemeBadge: "Forge-1 Fabrication Pad",
  },
};

export function getStoryArProfile(storyId?: StoryArcId | null): StoryArProfile {
  if (storyId && storyId in STORY_AR_PROFILES) {
    return STORY_AR_PROFILES[storyId];
  }
  return STORY_AR_PROFILES["spy-cipher"];
}

export interface TableArtifactSpec {
  reward: StoryRewardItem;
  unlocked: boolean;
}
