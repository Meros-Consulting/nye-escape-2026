import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { mapStoreProductToPlan } from "@/lib/entitlements";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

function verifyBearerSecret(
  authHeader: string | null,
  expectedSecret: string,
): boolean {
  if (!authHeader) return false;
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : authHeader.trim();
  if (!token) return false;

  const expectedBuf = Buffer.from(expectedSecret, "utf8");
  const actualBuf = Buffer.from(token, "utf8");
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

interface RevenueCatEvent {
  id?: string;
  type?: string;
  app_user_id?: string;
  product_id?: string;
  store?: string;
  expiration_at_ms?: number | null;
  transaction_id?: string | null;
  original_transaction_id?: string | null;
  subscriber_attributes?: Record<string, { value?: string } | undefined>;
}

function mapStoreToSource(store: string | undefined): "apple" | "google" | "promo" {
  const normalized = (store || "").toUpperCase();
  if (normalized === "APP_STORE" || normalized === "MAC_APP_STORE") return "apple";
  if (normalized === "PLAY_STORE") return "google";
  return "promo";
}

export async function POST(request: Request) {
  const webhookSecret = process.env.REVENUECAT_WEBHOOK_SECRET?.trim();
  if (!webhookSecret) {
    return NextResponse.json(
      { error: "RevenueCat webhook secret is not configured." },
      { status: 503 },
    );
  }

  const authHeader = request.headers.get("authorization");
  if (!verifyBearerSecret(authHeader, webhookSecret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { event?: RevenueCatEvent };
  try {
    body = (await request.json()) as { event?: RevenueCatEvent };
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const event = body.event;
  if (!event?.type) {
    return NextResponse.json({ error: "Missing event payload" }, { status: 400 });
  }

  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    return NextResponse.json({ received: true, mode: "solo-demo" });
  }

  const userId = event.app_user_id?.trim() || null;
  const storeProductId = event.product_id?.trim() || null;
  const planId = mapStoreProductToPlan(storeProductId);
  const source = mapStoreToSource(event.store);
  const gameId = event.subscriber_attributes?.game_id?.value?.trim() || null;
  const email = event.subscriber_attributes?.$email?.value?.trim() || null;
  const externalTxId =
    event.transaction_id?.trim() ||
    event.original_transaction_id?.trim() ||
    event.id?.trim() ||
    null;
  const expiresAt =
    typeof event.expiration_at_ms === "number" && event.expiration_at_ms > 0
      ? new Date(event.expiration_at_ms).toISOString()
      : null;

  const eventType = event.type.toUpperCase();

  if (
    eventType === "INITIAL_PURCHASE" ||
    eventType === "RENEWAL" ||
    eventType === "NON_RENEWING_PURCHASE" ||
    eventType === "UNCANCELLATION"
  ) {
    await supabase.from("host_entitlements").upsert(
      {
        user_id: userId,
        email,
        product_id: planId,
        store_product_id: storeProductId,
        game_id: gameId,
        source,
        status: "active",
        external_transaction_id: externalTxId,
        expires_at: expiresAt,
      },
      { onConflict: "external_transaction_id" },
    );

    if (gameId) {
      const now = new Date().toISOString();
      await supabase
        .from("games")
        .update({
          approved_at: now,
          unlocked_at: now,
          unlock_source: source,
          status: "lobby",
          build_step: 5,
        })
        .eq("id", gameId);
    }

    return NextResponse.json({ received: true, action: "activated", planId, source });
  }

  if (eventType === "EXPIRATION" || eventType === "CANCELLATION") {
    const nextStatus = eventType === "EXPIRATION" ? "expired" : "refunded";
    if (externalTxId) {
      await supabase
        .from("host_entitlements")
        .update({ status: nextStatus, expires_at: expiresAt })
        .eq("external_transaction_id", externalTxId);
    } else if (userId) {
      await supabase
        .from("host_entitlements")
        .update({ status: nextStatus, expires_at: expiresAt })
        .eq("user_id", userId)
        .eq("product_id", planId);
    }
    return NextResponse.json({ received: true, action: nextStatus, planId });
  }

  return NextResponse.json({ received: true, ignored: eventType });
}
