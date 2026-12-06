export interface ParsedRoomQr {
  roomSlug?: string;
  codeOrToken: string;
}

/**
 * Builds the canonical deep-link URL encoded into each doorway QR poster.
 */
export function buildRoomEnterUrl(
  baseUrl: string,
  roomSlug: string,
  qrToken: string,
): string {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  return `${cleanBase}/enter/${encodeURIComponent(roomSlug)}?k=${encodeURIComponent(qrToken)}`;
}

/**
 * Parses a scanned QR string (full URL, relative path, 4-digit PIN, or raw token)
 * into the roomSlug (if present) and codeOrToken expected by unlock_room().
 */
export function parseRoomQrPayload(raw: string): ParsedRoomQr | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Handle full http(s) URLs or relative /enter/<slug>?k=... paths
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("/enter/")) {
    try {
      const url = trimmed.startsWith("/")
        ? new URL(trimmed, "https://nye-escape.local")
        : new URL(trimmed);

      const match = url.pathname.match(/\/enter\/([^/]+)\/?$/i);
      const roomSlug = match ? decodeURIComponent(match[1]) : undefined;
      const token =
        url.searchParams.get("k") ||
        url.searchParams.get("code") ||
        url.searchParams.get("pin");

      if (token && token.trim()) {
        return { roomSlug, codeOrToken: token.trim() };
      }
      return null;
    } catch {
      return null;
    }
  }

  // Raw 4-digit PIN or raw token
  return { codeOrToken: trimmed };
}
