import crypto from "crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE_NAME = "nye_admin_session";
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const LOCKOUT_WINDOW_MS = 5 * 60 * 1000; // 5 minutes
const MAX_WRONG_ATTEMPTS = 5;

const failedAttemptsByIp = new Map<string, number[]>();

function getSessionSecret(): string {
  return (
    process.env.ADMIN_SESSION_SECRET ||
    "dev-only-nye-escape-session-secret-change-in-prod"
  );
}

export function getExpectedAdminPin(): string {
  return (process.env.ADMIN_PIN || "2026").trim();
}

export function isPinValid(candidate: string): boolean {
  const expected = getExpectedAdminPin();
  const a = Buffer.from(candidate.trim(), "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function checkAdminPinRateLimit(ip: string, nowMs = Date.now()): {
  blocked: boolean;
  retryAfterSeconds: number;
} {
  const attempts = (failedAttemptsByIp.get(ip) ?? []).filter(
    (ts) => ts > nowMs - LOCKOUT_WINDOW_MS,
  );
  failedAttemptsByIp.set(ip, attempts);
  if (attempts.length >= MAX_WRONG_ATTEMPTS) {
    const oldest = attempts[0];
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + LOCKOUT_WINDOW_MS - nowMs) / 1000),
    );
    return { blocked: true, retryAfterSeconds };
  }
  return { blocked: false, retryAfterSeconds: 0 };
}

export function recordFailedAdminPin(ip: string, nowMs = Date.now()): void {
  const attempts = (failedAttemptsByIp.get(ip) ?? []).filter(
    (ts) => ts > nowMs - LOCKOUT_WINDOW_MS,
  );
  attempts.push(nowMs);
  failedAttemptsByIp.set(ip, attempts);
}

export function clearFailedAdminPin(ip: string): void {
  failedAttemptsByIp.delete(ip);
}

export function createAdminSessionToken(nowMs = Date.now()): string {
  const exp = nowMs + SESSION_TTL_MS;
  const payload = `admin:${exp}`;
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("hex");
  return `${payload}.${sig}`;
}

export function verifyAdminSessionToken(
  token: string | undefined,
  nowMs = Date.now(),
): boolean {
  if (!token) return false;
  const dotIdx = token.lastIndexOf(".");
  if (dotIdx <= 0) return false;

  const payload = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!payload.startsWith("admin:")) return false;

  const exp = Number(payload.slice("admin:".length));
  if (!Number.isFinite(exp) || exp < nowMs) return false;

  const expectedSig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("hex");

  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function isAdminRequestAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  return verifyAdminSessionToken(token);
}
