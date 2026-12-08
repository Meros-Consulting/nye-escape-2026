import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getAuthenticatedHost,
  getEnvAllowlistEmails,
  normalizeEmail,
} from "@/lib/host-auth";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

const InviteSchema = z.object({
  email: z.string().email(),
  role: z.enum(["host", "super_admin"]).optional(),
  note: z.string().max(160).optional(),
});

const DeleteSchema = z.object({
  email: z.string().email(),
});

export async function GET() {
  const auth = await getAuthenticatedHost();
  if (auth.status !== "ok") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (auth.host.role !== "super_admin") {
    return NextResponse.json({ error: "Super-admin access required" }, { status: 403 });
  }

  const supabase = getSupabaseServiceClient();
  const envEmails = getEnvAllowlistEmails();
  if (!supabase) {
    return NextResponse.json({ envEmails, invites: [] });
  }

  const { data, error } = await supabase
    .from("host_invites")
    .select("email, role, note, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    envEmails,
    invites: data ?? [],
  });
}

export async function POST(request: Request) {
  const auth = await getAuthenticatedHost();
  if (auth.status !== "ok") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (auth.host.role !== "super_admin") {
    return NextResponse.json({ error: "Super-admin access required" }, { status: 403 });
  }

  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase not configured." },
      { status: 503 },
    );
  }

  let parsed: z.infer<typeof InviteSchema>;
  try {
    parsed = InviteSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Valid email required." }, { status: 400 });
  }

  const email = normalizeEmail(parsed.email);
  const { error } = await supabase.from("host_invites").upsert(
    {
      email,
      role: parsed.role ?? "host",
      note: parsed.note?.trim() || null,
      invited_by: auth.host.userId,
    },
    { onConflict: "email" },
  );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, email });
}

export async function DELETE(request: Request) {
  const auth = await getAuthenticatedHost();
  if (auth.status !== "ok") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (auth.host.role !== "super_admin") {
    return NextResponse.json({ error: "Super-admin access required" }, { status: 403 });
  }

  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase not configured." },
      { status: 503 },
    );
  }

  let parsed: z.infer<typeof DeleteSchema>;
  try {
    parsed = DeleteSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Valid email required." }, { status: 400 });
  }

  const email = normalizeEmail(parsed.email);
  const { error } = await supabase
    .from("host_invites")
    .delete()
    .eq("email", email);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
