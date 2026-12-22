import { parseRoomQrPayload } from "@/lib/qr";

export interface Point2D {
  x: number;
  y: number;
}

export interface QrQuad {
  topLeftCorner: Point2D;
  topRightCorner: Point2D;
  bottomRightCorner: Point2D;
  bottomLeftCorner: Point2D;
}

export interface ArMarkerPose {
  /** Normalized screen center X in [-1, 1] (Three.js NDC-like) */
  ndcX: number;
  /** Normalized screen center Y in [-1, 1] (up is positive) */
  ndcY: number;
  /** Apparent scale factor relative to frame width (typically 0.12 .. 0.85) */
  scale: number;
  /** In-plane rotation in radians (Z roll) */
  rotationZ: number;
  /** Estimated pitch tilt in radians (foreshortening top vs bottom edge) */
  tiltX: number;
  /** Estimated yaw tilt in radians (foreshortening left vs right edge) */
  tiltY: number;
  /** Raw payload decoded from the room QR poster or AR coaster */
  payload: string;
  /** Which pad index (1..4) if scanning an AR coaster, or null for doorway/room QR */
  padSlot: 1 | 2 | 3 | 4 | null;
  /** Room slug extracted from either an AR coaster OR a Room Doorway QR poster! */
  roomSlug: string | null;
}

export const AR_COASTER_PREFIX = "NYE-AR-PAD:";

/**
 * Builds the QR payload printed on an AR Room Coaster / Pad.
 * Example: NYE-AR-PAD:1:the-kitchen
 */
export function buildArCoasterPayload(
  slot: 1 | 2 | 3 | 4,
  roomSlug?: string,
): string {
  return `${AR_COASTER_PREFIX}${slot}${roomSlug ? `:${roomSlug}` : ""}`;
}

/**
 * Parses an AR Coaster payload if it matches NYE-AR-PAD:<1..4>.
 */
export function parseArCoasterSlot(payload: string): 1 | 2 | 3 | 4 | null {
  const trimmed = payload.trim();
  if (!trimmed.startsWith(AR_COASTER_PREFIX)) return null;
  const rest = trimmed.slice(AR_COASTER_PREFIX.length);
  const num = Number.parseInt(rest.split(":")[0] || "", 10);
  if (num >= 1 && num <= 4) {
    return num as 1 | 2 | 3 | 4;
  }
  return null;
}

/**
 * Extracts a roomSlug from either an AR Coaster (`NYE-AR-PAD:1:the-kitchen`)
 * OR a Room Doorway QR Poster (`/g/<game>/enter/the-kitchen?k=...`).
 */
export function parseArMarkerRoomSlug(payload: string): string | null {
  const trimmed = payload.trim();
  if (trimmed.startsWith(AR_COASTER_PREFIX)) {
    const parts = trimmed.slice(AR_COASTER_PREFIX.length).split(":");
    const slug = parts[1]?.trim();
    return slug || null;
  }
  const doorway = parseRoomQrPayload(trimmed);
  return doorway?.roomSlug?.trim() || null;
}

function dist(a: Point2D, b: Point2D): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/**
 * Computes a lightweight, stable 3D-like pose from jsQR's 4 corner coordinates
 * without requiring multi-megabyte computer-vision WASM downloads.
 */
export function estimatePoseFromQrQuad(
  quad: QrQuad,
  frameWidth: number,
  frameHeight: number,
  payload: string,
): ArMarkerPose {
  const safeW = Math.max(1, frameWidth);
  const safeH = Math.max(1, frameHeight);

  const cx =
    (quad.topLeftCorner.x +
      quad.topRightCorner.x +
      quad.bottomRightCorner.x +
      quad.bottomLeftCorner.x) /
    4;
  const cy =
    (quad.topLeftCorner.y +
      quad.topRightCorner.y +
      quad.bottomRightCorner.y +
      quad.bottomLeftCorner.y) /
    4;

  const ndcX = (cx / safeW) * 2 - 1;
  const ndcY = -((cy / safeH) * 2 - 1);

  const topLen = dist(quad.topLeftCorner, quad.topRightCorner);
  const bottomLen = dist(quad.bottomLeftCorner, quad.bottomRightCorner);
  const leftLen = dist(quad.topLeftCorner, quad.bottomLeftCorner);
  const rightLen = dist(quad.topRightCorner, quad.bottomRightCorner);

  const avgEdge = (topLen + bottomLen + leftLen + rightLen) / 4;
  const minDim = Math.min(safeW, safeH);
  const scale = Math.min(1.2, Math.max(0.08, avgEdge / minDim));

  // Top edge angle in screen space (screen Y points down, Three.js Y points up)
  const dx = quad.topRightCorner.x - quad.topLeftCorner.x;
  const dy = quad.topRightCorner.y - quad.topLeftCorner.y;
  const rotationZ = -Math.atan2(dy, dx);

  // Perspective foreshortening cues: when a coaster lies flat on a table,
  // the bottom edge (closer to camera) appears wider than the top edge.
  const meanTB = Math.max(1, (topLen + bottomLen) / 2);
  const meanLR = Math.max(1, (leftLen + rightLen) / 2);

  const rawTiltX = Math.max(-0.85, Math.min(0.85, ((bottomLen - topLen) / meanTB) * 1.65));
  const rawTiltY = Math.max(-0.85, Math.min(0.85, ((leftLen - rightLen) / meanLR) * 1.65));

  return {
    ndcX,
    ndcY,
    scale,
    rotationZ,
    tiltX: rawTiltX,
    tiltY: rawTiltY,
    payload,
    padSlot: parseArCoasterSlot(payload),
    roomSlug: parseArMarkerRoomSlug(payload),
  };
}

/**
 * Exponential smoothing so 3D vials sit rock-steady on a table without camera jitter.
 */
export function lerpMarkerPose(
  prev: ArMarkerPose,
  next: ArMarkerPose,
  alpha = 0.35,
): ArMarkerPose {
  const t = Math.max(0.05, Math.min(1, alpha));
  // Shortest angular delta for rotationZ
  let dRot = next.rotationZ - prev.rotationZ;
  while (dRot > Math.PI) dRot -= Math.PI * 2;
  while (dRot < -Math.PI) dRot += Math.PI * 2;

  return {
    ndcX: prev.ndcX + (next.ndcX - prev.ndcX) * t,
    ndcY: prev.ndcY + (next.ndcY - prev.ndcY) * t,
    scale: prev.scale + (next.scale - prev.scale) * t,
    rotationZ: prev.rotationZ + dRot * t,
    tiltX: prev.tiltX + (next.tiltX - prev.tiltX) * t,
    tiltY: prev.tiltY + (next.tiltY - prev.tiltY) * t,
    payload: next.payload,
    padSlot: next.padSlot,
    roomSlug: next.roomSlug,
  };
}
