import type { PlayerSession } from "@/types/game";

const DEVICE_ID_KEY = "nye_escape_device_id";
const SESSION_KEY = "nye_escape_session";

export function getOrCreateDeviceId(): string {
  if (typeof window === "undefined") return "server-device";
  try {
    let existing = window.localStorage.getItem(DEVICE_ID_KEY);
    if (!existing) {
      existing =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem(DEVICE_ID_KEY, existing);
    }
    return existing;
  } catch {
    return `dev-${Date.now()}`;
  }
}

export function loadPlayerSession(): PlayerSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PlayerSession>;
    if (
      parsed.teamId &&
      parsed.teamCode &&
      parsed.teamName &&
      parsed.nickname &&
      parsed.deviceId
    ) {
      return parsed as PlayerSession;
    }
    return null;
  } catch {
    return null;
  }
}

export function savePlayerSession(session: PlayerSession): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // ignore storage errors
  }
}

export function clearPlayerSession(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}
