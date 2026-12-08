import { NextResponse } from "next/server";
import { getSupabaseAuthServerClient } from "@/lib/host-auth";

export async function POST() {
  const supabase = await getSupabaseAuthServerClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  return NextResponse.json({ ok: true });
}
