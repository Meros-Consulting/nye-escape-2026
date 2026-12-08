export interface ParsedRoomQr {
  gameSlug?: string;
  roomSlug?: string;
  codeOrToken: string;
}

/**
 * Builds the canonical deep-link URL encoded into each doorway QR poster.
 * When gameSlug is provided, scopes the doorway to /g/<gameSlug>/enter/<roomSlug>.
 */
export function buildRoomEnterUrl(
  baseUrl: string,
  roomSlug: string,
  qrToken: string,
  gameSlug?: string,
): string {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  if (gameSlug) {
    return `${cleanBase}/g/${encodeURIComponent(gameSlug)}/enter/${encodeURIComponent(roomSlug)}?k=${encodeURIComponent(qrToken)}`;
  }
  return `${cleanBase}/enter/${encodeURIComponent(roomSlug)}?k=${encodeURIComponent(qrToken)}`;
}

/**
 * Builds the zero-login Guest Lobby URL for a specific escape.
 */
export function buildGameLobbyUrl(baseUrl: string, gameSlug: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  return `${cleanBase}/g/${encodeURIComponent(gameSlug)}`;
}

/**
 * Parses a scanned QR string (full URL, relative path, 4-digit PIN, or raw token)
 * into the roomSlug (if present) and codeOrToken expected by unlock_room().
 */
export function parseRoomQrPayload(raw: string): ParsedRoomQr | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Handle full http(s) URLs or relative /enter/<slug> or /g/<game>/enter/<slug> paths
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("/enter/") ||
    trimmed.startsWith("/g/")
  ) {
    try {
      const url = trimmed.startsWith("/")
        ? new URL(trimmed, "https://nye-escape.local")
        : new URL(trimmed);

      const scopedMatch = url.pathname.match(
        /\/g\/([^/]+)\/enter\/([^/]+)\/?$/i,
      );
      const legacyMatch = url.pathname.match(/\/enter\/([^/]+)\/?$/i);

      const gameSlug = scopedMatch
        ? decodeURIComponent(scopedMatch[1])
        : undefined;
      const roomSlug = scopedMatch
        ? decodeURIComponent(scopedMatch[2])
        : legacyMatch
          ? decodeURIComponent(legacyMatch[1])
          : undefined;

      const token =
        url.searchParams.get("k") ||
        url.searchParams.get("code") ||
        url.searchParams.get("pin");

      if (token && token.trim()) {
        return { gameSlug, roomSlug, codeOrToken: token.trim() };
      }
      return null;
    } catch {
      return null;
    }
  }

  // Raw 4-digit PIN or raw token
  return { codeOrToken: trimmed };
}
