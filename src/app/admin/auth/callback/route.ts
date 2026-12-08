import { NextResponse } from "next/server";
import {
  checkHostInvite,
  getSupabaseAuthServerClient,
} from "@/lib/host-auth";

function safeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/admin";
  }
  return raw;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = safeNextPath(url.searchParams.get("next"));

  const supabase = await getSupabaseAuthServerClient();
  if (!supabase) {
    return NextResponse.redirect(new URL("/admin", url.origin));
  }

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      const loginUrl = new URL("/admin/login", url.origin);
      loginUrl.searchParams.set("error", "auth_failed");
      return NextResponse.redirect(loginUrl);
    }
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) {
    const loginUrl = new URL("/admin/login", url.origin);
    loginUrl.searchParams.set("error", "auth_failed");
    return NextResponse.redirect(loginUrl);
  }

  const invite = await checkHostInvite(user.email);
  if (!invite.allowed) {
    await supabase.auth.signOut();
    const loginUrl = new URL("/admin/login", url.origin);
    loginUrl.searchParams.set("error", "not_invited");
    loginUrl.searchParams.set("email", user.email);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.redirect(new URL(next, url.origin));
}
