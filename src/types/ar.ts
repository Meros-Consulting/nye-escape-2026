import type { StoryArcId, StoryRewardItem } from "@/types/game";

export type ArMode = "object-scan" | "table-prop" | "window-breach";

export type ArResonanceLevel = "hot" | "warm" | "cold";

export interface ArObjectScanResult {
  classification: ArResonanceLevel;
  signalStrength: number; // 0..100
  detectedLabel: string;
  commsSpeaker: string;
  commsMessage: string;
  model: string;
}

export interface StoryArProfile {
  storyId: StoryArcId;
  scannerName: string;
  scannerTagline: string;
  tablePadTitle: string;
  tablePadInstruction: string;
  windowEventTitle: string;
  windowEventSubtitle: string;
  windowHostBroadcastTag: string;
  windowAlertBannerText: string;
  spectacleType:
    | "zombies"
    | "helicopter"
    | "time-rift"
    | "laser-chopper"
    | "dinos"
    | "stillage-hopper";
}

export const AR_BROADCAST_PREFIX = "[AR:WINDOW]";

export const STORY_AR_PROFILES: Record<StoryArcId, StoryArProfile> = {
  "zombie-outbreak": {
    storyId: "zombie-outbreak",
    scannerName: "CDC Bio-Scanner",
    scannerTagline: "Sweep room objects for pathogen traces, project Cryo-Vials, or check perimeter glass.",
    tablePadTitle: "BIO-CONTAINMENT PAD",
    tablePadInstruction:
      "Place flat on any table. Point the Bio-Scanner here (or tap the table screen) to materialize Cryo-Vials.",
    windowEventTitle: "Perimeter Breach Outside",
    windowEventSubtitle: "Point your phone toward a window and pan slowly left & right to scan the fog outside.",
    windowHostBroadcastTag: `${AR_BROADCAST_PREFIX} PERIMETER BREACH — Infected silhouettes spotted outside! Open your Bio-Scanner & aim at the windows!`,
    windowAlertBannerText: "Perimeter movement outside! Tap to aim Bio-Scanner at a window",
    spectacleType: "zombies",
  },
  "spy-cipher": {
    storyId: "spy-cipher",
    scannerName: "MI6 Tactical Optic",
    scannerTagline: "Sweep room objects for dead-drop signals, project Cipher Shards, or track rooftop air traffic.",
    tablePadTitle: "DEAD-DROP DECRYPTION PAD",
    tablePadInstruction:
      "Place flat on any table. Point your MI6 Optic here (or tap the table screen) to project Cipher Shards.",
    windowEventTitle: "Extraction Chopper Inbound",
    windowEventSubtitle: "Point your phone toward a window and pan across the glass to track the syndicate helicopter.",
    windowHostBroadcastTag: `${AR_BROADCAST_PREFIX} AIRSPACE ALERT — Syndicate extraction chopper descending outside the windows! Open MI6 Optic now!`,
    windowAlertBannerText: "Chopper rotors outside! Tap to track through the window",
    spectacleType: "helicopter",
  },
  "time-rift": {
    storyId: "time-rift",
    scannerName: "Chrono-Lens",
    scannerTagline: "Scan room objects for temporal drift, anchor 3D Chrono-Shards, or inspect the sky fracture.",
    tablePadTitle: "TEMPORAL ANCHOR PAD",
    tablePadInstruction:
      "Place flat on any table. Point your Chrono-Lens here (or tap the table screen) to crystallize Chrono-Shards.",
    windowEventTitle: "Midnight Sky Anomaly",
    windowEventSubtitle: "Point your phone toward a window and pan across the glass to observe the clockwork rift.",
    windowHostBroadcastTag: `${AR_BROADCAST_PREFIX} TEMPORAL SURGE — A clockwork rift just tore open outside the windows! Aim your Chrono-Lens outside!`,
    windowAlertBannerText: "Temporal rift outside! Tap to view through the window",
    spectacleType: "time-rift",
  },
  "grand-heist": {
    storyId: "grand-heist",
    scannerName: "Vault Thermal Loupe",
    scannerTagline: "Sweep room objects for vault triggers, project 3D heist loot on the table, or scan patrol lights.",
    tablePadTitle: "VELVET VAULT HOLO-PAD",
    tablePadInstruction:
      "Place flat on any table. Point your Thermal Loupe here (or tap the table screen) to inspect the Vault Loot.",
    windowEventTitle: "Security Sweep & Getaway",
    windowEventSubtitle: "Point your phone toward a window and pan across the room to dodge lasers & spot the getaway.",
    windowHostBroadcastTag: `${AR_BROADCAST_PREFIX} SECURITY SWEEP — Searchlights & vault lasers active! Open Thermal Loupe and aim toward the window!`,
    windowAlertBannerText: "Searchlights outside! Tap to scan with Thermal Loupe",
    spectacleType: "laser-chopper",
  },
  "dino-escape": {
    storyId: "dino-escape",
    scannerName: "Park Seismic Tracker",
    scannerTagline:
      "Sweep room objects for breaker relays, project Containment Keys, or scan the stormy paddock glass.",
    tablePadTitle: "CONTAINMENT RELAY PAD",
    tablePadInstruction:
      "Place flat on any table. Point the Seismic Tracker here (or tap the table screen) to materialize Containment Keys.",
    windowEventTitle: "Apex Predators Outside",
    windowEventSubtitle:
      "Point your phone toward a window and pan slowly through the rain to track stalking silhouettes outside.",
    windowHostBroadcastTag: `${AR_BROADCAST_PREFIX} PERIMETER BREACH — Raptors & T-Rex spotted in the storm outside! Open your Seismic Tracker & aim at the windows!`,
    windowAlertBannerText:
      "Footsteps shaking the glass! Tap to scan outside with Seismic Tracker",
    spectacleType: "dinos",
  },
  stillageddon: {
    storyId: "stillageddon",
    scannerName: "Stillage Load-Scanner",
    scannerTagline:
      "Sweep room objects for powder-coated blue steel components, project Hopper Blueprints, or inspect the sealed bay.",
    tablePadTitle: "HOPPER ASSEMBLY PAD",
    tablePadInstruction:
      "Place flat on any table. Point the Load-Scanner here (or tap the table screen) to materialize Stillage Units.",
    windowEventTitle: "Bay Doors & Midnight Fireworks",
    windowEventSubtitle:
      "Point your phone toward a window and pan across the glass to check the workshop perimeter.",
    windowHostBroadcastTag: `${AR_BROADCAST_PREFIX} BAY LOCKDOWN — Emergency strobes active in the fabrication bay! Open your Load-Scanner & aim at the windows!`,
    windowAlertBannerText:
      "Bay strobes flashing outside! Tap to scan with Stillage Load-Scanner",
    spectacleType: "stillage-hopper",
  },
};

export function getStoryArProfile(storyId?: StoryArcId | null): StoryArProfile {
  if (storyId && storyId in STORY_AR_PROFILES) {
    return STORY_AR_PROFILES[storyId];
  }
  return STORY_AR_PROFILES["spy-cipher"];
}

export function isArWindowBroadcast(broadcast?: string | null): boolean {
  return Boolean(broadcast && broadcast.trim().startsWith(AR_BROADCAST_PREFIX));
}

export function stripArBroadcastPrefix(broadcast: string): string {
  return broadcast.replace(AR_BROADCAST_PREFIX, "").trim();
}

export interface TableArtifactSpec {
  reward: StoryRewardItem;
  unlocked: boolean;
}
