import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

function verifyStripeSignature(
  payload: string,
  header: string | null,
  secret: string,
): boolean {
  if (!header) return false;
  const parts = Object.fromEntries(
    header.split(",").map((part) => {
      const [k, v] = part.split("=");
      return [k?.trim(), v?.trim()];
    }),
  );
  const timestamp = parts.t;
  const v1 = parts.v1;
  if (!timestamp || !v1) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.${payload}`)
    .digest("hex");

  try {
    return crypto.timingSafeEqual(
      Buffer.from(expected, "hex"),
      Buffer.from(v1, "hex"),
    );
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();

  if (webhookSecret) {
    const sig = request.headers.get("stripe-signature");
    if (!verifyStripeSignature(rawBody, sig, webhookSecret)) {
      return NextResponse.json({ error: "Invalid Stripe signature" }, { status: 400 });
    }
  }

  let event: {
    type?: string;
    data?: {
      object?: {
        id?: string;
        customer_email?: string | null;
        metadata?: Record<string, string | undefined>;
      };
    };
  };

  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  if (event.type !== "checkout.session.completed") {
    return NextResponse.json({ received: true });
  }

  const session = event.data?.object;
  const gameId = session?.metadata?.gameId;
  const userId = session?.metadata?.userId || null;
  const plan = session?.metadata?.plan || "event_pass";
  const sessionId = session?.id || null;

  const supabase = getSupabaseServiceClient();
  if (!supabase || !gameId) {
    return NextResponse.json({ received: true });
  }

  const now = new Date().toISOString();
  const expiresAt =
    plan === "host_pro"
      ? new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString()
      : null;

  await supabase.from("host_entitlements").upsert(
    {
      user_id: userId,
      email: session?.customer_email ?? null,
      product_id: plan,
      game_id: gameId,
      source: "stripe",
      status: "active",
      stripe_session_id: sessionId,
      expires_at: expiresAt,
    },
    { onConflict: "stripe_session_id" },
  );

  await supabase
    .from("games")
    .update({
      approved_at: now,
      unlocked_at: now,
      unlock_source: "stripe",
      status: "lobby",
      build_step: 5,
    })
    .eq("id", gameId);

  return NextResponse.json({ received: true, unlocked: true });
}
