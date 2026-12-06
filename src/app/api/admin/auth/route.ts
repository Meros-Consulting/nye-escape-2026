import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  checkAdminPinRateLimit,
  clearFailedAdminPin,
  createAdminSessionToken,
  isAdminRequestAuthenticated,
  isPinValid,
  recordFailedAdminPin,
} from "@/lib/admin-auth";

function getClientIp(request: Request): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local"
  );
}

export async function GET() {
  const authenticated = await isAdminRequestAuthenticated();
  return NextResponse.json({ authenticated });
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkAdminPinRateLimit(ip);
  if (limit.blocked) {
    return NextResponse.json(
      {
        error: `Too many wrong PIN attempts. Try again in ${limit.retryAfterSeconds}s.`,
      },
      { status: 429 },
    );
  }

  let body: { pin?: string };
  try {
    body = (await request.json()) as { pin?: string };
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const pin = String(body.pin || "");
  if (!isPinValid(pin)) {
    recordFailedAdminPin(ip);
    return NextResponse.json({ error: "Incorrect PIN" }, { status: 401 });
  }

  clearFailedAdminPin(ip);
  const token = createAdminSessionToken();
  const response = NextResponse.json({ authenticated: true });
  response.cookies.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 8 * 60 * 60,
  });
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ authenticated: false });
  response.cookies.set(ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
