import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

export type HostRole = "host" | "super_admin";

export interface HostIdentity {
  mode: "supabase" | "solo-demo";
  userId: string | null;
  email: string | null;
  role: HostRole;
}

export type HostAuthResult =
  | { status: "ok"; host: HostIdentity }
  | { status: "unauthenticated" }
  | { status: "not_invited"; email: string };

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function getEnvAllowlistEmails(): string[] {
  const raw = process.env.HOST_ALLOWLIST_EMAILS || "";
  return raw
    .split(",")
    .map((e) => normalizeEmail(e))
    .filter(Boolean);
}

export function isSupabaseAuthConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

export async function getSupabaseAuthServerClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;

  const cookieStore = await cookies();
  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Called from a Server Component where setting cookies is a no-op;
          // middleware refreshes auth cookies on each request.
        }
      },
    },
  });
}

/**
 * Checks whether an email is allowed to access the Host Admin.
 * - Emails in HOST_ALLOWLIST_EMAILS are automatically granted super_admin.
 * - Emails in public.host_invites are granted their stored role ('host' | 'super_admin').
 */
export async function checkHostInvite(
  email: string,
): Promise<{ allowed: boolean; role: HostRole }> {
  const normalized = normalizeEmail(email);
  if (!normalized) return { allowed: false, role: "host" };

  const envAllowlist = getEnvAllowlistEmails();
  if (envAllowlist.includes(normalized)) {
    return { allowed: true, role: "super_admin" };
  }

  const service = getSupabaseServiceClient();
  if (!service) {
    return { allowed: false, role: "host" };
  }

  const { data } = await service
    .from("host_invites")
    .select("email, role")
    .eq("email", normalized)
    .maybeSingle();

  if (!data) {
    return { allowed: false, role: "host" };
  }

  const role: HostRole = data.role === "super_admin" ? "super_admin" : "host";
  return { allowed: true, role };
}

export async function getAuthenticatedHost(): Promise<HostAuthResult> {
  if (!isSupabaseAuthConfigured()) {
    return {
      status: "ok",
      host: {
        mode: "solo-demo",
        userId: null,
        email: "demo@local",
        role: "super_admin",
      },
    };
  }

  const supabase = await getSupabaseAuthServerClient();
  if (!supabase) {
    return { status: "unauthenticated" };
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user || !user.email) {
    return { status: "unauthenticated" };
  }

  const invite = await checkHostInvite(user.email);
  if (!invite.allowed) {
    return { status: "not_invited", email: user.email };
  }

  return {
    status: "ok",
    host: {
      mode: "supabase",
      userId: user.id,
      email: normalizeEmail(user.email),
      role: invite.role,
    },
  };
}

export function canHostAccessGame(
  host: HostIdentity,
  gameOwnerId: string | null | undefined,
): boolean {
  if (host.mode === "solo-demo") return true;
  if (host.role === "super_admin") return true;
  if (!host.userId || !gameOwnerId) return false;
  return host.userId === gameOwnerId;
}
