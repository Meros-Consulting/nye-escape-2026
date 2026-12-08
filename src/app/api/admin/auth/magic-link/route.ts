import { NextResponse } from "next/server";
import { z } from "zod";
import {
  checkHostInvite,
  getSupabaseAuthServerClient,
  isSupabaseAuthConfigured,
  normalizeEmail,
} from "@/lib/host-auth";

const BodySchema = z.object({
  email: z.string().email(),
  next: z.string().optional(),
});

export async function POST(request: Request) {
  if (!isSupabaseAuthConfigured()) {
    return NextResponse.json(
      { error: "Supabase Auth is not configured in Solo/Demo mode." },
      { status: 503 },
    );
  }

  let parsed: z.infer<typeof BodySchema>;
  try {
    parsed = BodySchema.parse(await request.json());
  } catch {
    return NextResponse.json(
      { error: "Please enter a valid email address." },
      { status: 400 },
    );
  }

  const email = normalizeEmail(parsed.email);
  const invite = await checkHostInvite(email);

  if (!invite.allowed) {
    return NextResponse.json(
      {
        error:
          "Host access is currently invite-only. Ask an administrator to add your email to the host invite list.",
      },
      { status: 403 },
    );
  }

  const supabase = await getSupabaseAuthServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase Auth client unavailable." },
      { status: 503 },
    );
  }

  const origin = new URL(request.url).origin;
  const safeNext =
    parsed.next && parsed.next.startsWith("/") && !parsed.next.startsWith("//")
      ? parsed.next
      : "/admin";

  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: `${origin}/admin/auth/callback?next=${encodeURIComponent(safeNext)}`,
      shouldCreateUser: true,
    },
  });

  if (error) {
    return NextResponse.json(
      { error: error.message || "Could not send magic link." },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true });
}
