import { NextResponse } from "next/server";
import { canHostAccessGame, getAuthenticatedHost } from "@/lib/host-auth";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

type PlanId = "event_pass" | "host_pro";

const PLAN_PRICING: Record<
  PlanId,
  { name: string; description: string; amountCents: number; mode: "payment" | "subscription" }
> = {
  event_pass: {
    name: "House Escape — Single Event Pass",
    description:
      "Unlocks this escape permanently with printable Doorway QR posters, AR Coasters, Host Cheat Sheet, TV Leaderboard & unlimited guests.",
    amountCents: 999,
    mode: "payment",
  },
  host_pro: {
    name: "House Escape — Party Host Pro (Annual)",
    description:
      "Unlimited escapes, all 4 Story Arcs, AI puzzle drafting, and co-host invites for a full year.",
    amountCents: 2999,
    mode: "subscription",
  },
};

export async function POST(request: Request) {
  const auth = await getAuthenticatedHost();
  if (auth.status === "unauthenticated") {
    return NextResponse.json({ error: "Host sign-in required" }, { status: 401 });
  }
  if (auth.status === "not_invited") {
    return NextResponse.json({ error: "Host invite required" }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    gameId?: string;
    plan?: string;
  };
  const gameId = String(body.gameId || "").trim();
  const plan: PlanId = body.plan === "host_pro" ? "host_pro" : "event_pass";

  if (!gameId) {
    return NextResponse.json({ error: "gameId is required" }, { status: 400 });
  }

  const supabase = getSupabaseServiceClient();
  const stripeKey = process.env.STRIPE_SECRET_KEY?.trim();

  if (supabase && gameId !== "solo-demo-game") {
    const { data: game } = await supabase
      .from("games")
      .select("id, owner_id, title, status, approved_at")
      .eq("id", gameId)
      .maybeSingle();

    if (!game) {
      return NextResponse.json({ error: "Escape not found" }, { status: 404 });
    }
    if (!canHostAccessGame(auth.host, game.owner_id)) {
      return NextResponse.json(
        { error: "You do not have permission to unlock this escape." },
        { status: 403 },
      );
    }

    // If Stripe is not configured yet, perform an instant beta/demo unlock
    if (!stripeKey) {
      const now = new Date().toISOString();
      await supabase
        .from("games")
        .update({
          approved_at: game.approved_at || now,
          unlocked_at: now,
          unlock_source: "demo",
          status: game.status === "setup" ? "lobby" : game.status,
          build_step: 5,
        })
        .eq("id", game.id);

      return NextResponse.json({
        ok: true,
        mode: "demo",
        unlocked: true,
        unlockedAt: now,
      });
    }
  } else if (!stripeKey) {
    return NextResponse.json({
      ok: true,
      mode: "demo",
      unlocked: true,
      unlockedAt: new Date().toISOString(),
    });
  }

  // Create a real Stripe Checkout Session via REST API (no extra SDK dependency)
  const origin =
    request.headers.get("origin") ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "https://nye-escape.netlify.app";
  const spec = PLAN_PRICING[plan];
  const params = new URLSearchParams();
  params.set("mode", spec.mode);
  params.set(
    "success_url",
    `${origin}/admin/${encodeURIComponent(gameId)}/build?step=5&paid=1&session_id={CHECKOUT_SESSION_ID}`,
  );
  params.set(
    "cancel_url",
    `${origin}/admin/${encodeURIComponent(gameId)}/build?step=5&canceled=1`,
  );
  if (auth.host.email) {
    params.set("customer_email", auth.host.email);
  }
  params.set("metadata[gameId]", gameId);
  params.set("metadata[plan]", plan);
  if (auth.host.userId) {
    params.set("metadata[userId]", auth.host.userId);
  }

  params.set("line_items[0][quantity]", "1");
  params.set("line_items[0][price_data][currency]", "usd");
  params.set("line_items[0][price_data][unit_amount]", String(spec.amountCents));
  params.set("line_items[0][price_data][product_data][name]", spec.name);
  params.set(
    "line_items[0][price_data][product_data][description]",
    spec.description,
  );
  if (spec.mode === "subscription") {
    params.set("line_items[0][price_data][recurring][interval]", "year");
  }

  const stripeRes = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${stripeKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params.toString(),
  });

  const stripeData = (await stripeRes.json().catch(() => ({}))) as {
    id?: string;
    url?: string;
    error?: { message?: string };
  };

  if (!stripeRes.ok || !stripeData.url) {
    return NextResponse.json(
      {
        error:
          stripeData.error?.message ||
          `Could not start Stripe Checkout (HTTP ${stripeRes.status}).`,
      },
      { status: 502 },
    );
  }

  return NextResponse.json({
    ok: true,
    mode: "stripe",
    sessionId: stripeData.id,
    checkoutUrl: stripeData.url,
  });
}
