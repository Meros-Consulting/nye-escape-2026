import { NextResponse } from "next/server";
import {
  BILLING_PRODUCTS,
  summarizeHostEntitlements,
  type HostEntitlementRecord,
} from "@/lib/entitlements";
import { getAuthenticatedHost } from "@/lib/host-auth";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

export async function GET() {
  const auth = await getAuthenticatedHost();
  if (auth.status === "unauthenticated") {
    return NextResponse.json(
      { error: "Host sign-in required" },
      { status: 401 },
    );
  }
  if (auth.status === "not_invited") {
    return NextResponse.json(
      { error: "Host invite required" },
      { status: 403 },
    );
  }

  const supabase = getSupabaseServiceClient();
  if (!supabase || auth.host.mode === "solo-demo" || !auth.host.userId) {
    return NextResponse.json({
      mode: "solo-demo",
      userId: auth.host.userId,
      hasHostPro: false,
      unlockedGameIds: [],
      activeEntitlements: [],
      products: BILLING_PRODUCTS,
    });
  }

  const { data, error } = await supabase
    .from("host_entitlements")
    .select("id, product_id, game_id, source, status, expires_at, created_at")
    .eq("user_id", auth.host.userId)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json(
      { error: `Could not load entitlements: ${error.message}` },
      { status: 500 },
    );
  }

  const summary = summarizeHostEntitlements(
    (data ?? []) as HostEntitlementRecord[],
  );

  return NextResponse.json({
    mode: "supabase",
    userId: auth.host.userId,
    ...summary,
    products: BILLING_PRODUCTS,
  });
}
