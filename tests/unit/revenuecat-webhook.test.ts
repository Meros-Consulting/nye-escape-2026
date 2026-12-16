import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  mapStoreProductToPlan,
  summarizeHostEntitlements,
} from "@/lib/entitlements";

const mockGetAuthenticatedHost = vi.fn();
const mockGetSupabaseServiceClient = vi.fn();

vi.mock("@/lib/host-auth", () => ({
  getAuthenticatedHost: () => mockGetAuthenticatedHost(),
}));

vi.mock("@/lib/supabase/server", () => ({
  getSupabaseServiceClient: () => mockGetSupabaseServiceClient(),
}));

import { POST as webhookPost } from "@/app/api/webhooks/revenuecat/route";
import { GET as entitlementsGet } from "@/app/api/billing/entitlements/route";

describe("entitlements helpers", () => {
  it("maps store product IDs to internal plans", () => {
    expect(mapStoreProductToPlan("com.nyeescape.app.event_pass")).toBe(
      "event_pass",
    );
    expect(mapStoreProductToPlan("com.nyeescape.app.host_pro_annual")).toBe(
      "host_pro",
    );
  });

  it("summarizes active host pro and unlocked games while ignoring expired rows", () => {
    const now = Date.parse("2026-12-15T12:00:00Z");
    const summary = summarizeHostEntitlements(
      [
        {
          id: "e1",
          product_id: "host_pro",
          game_id: null,
          source: "apple",
          status: "active",
          expires_at: "2027-12-15T12:00:00Z",
          created_at: "2026-12-15T10:00:00Z",
        },
        {
          id: "e2",
          product_id: "event_pass",
          game_id: "game-1",
          source: "google",
          status: "active",
          expires_at: null,
          created_at: "2026-12-15T10:00:00Z",
        },
        {
          id: "e3",
          product_id: "event_pass",
          game_id: "game-expired",
          source: "apple",
          status: "expired",
          expires_at: "2026-01-01T00:00:00Z",
          created_at: "2025-12-15T10:00:00Z",
        },
      ],
      now,
    );
    expect(summary.hasHostPro).toBe(true);
    expect(summary.unlockedGameIds).toEqual(["game-1"]);
    expect(summary.activeEntitlements).toHaveLength(2);
  });
});

describe("POST /api/webhooks/revenuecat", () => {
  const originalSecret = process.env.REVENUECAT_WEBHOOK_SECRET;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.REVENUECAT_WEBHOOK_SECRET = "rc_test_secret_123";
  });

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.REVENUECAT_WEBHOOK_SECRET;
    } else {
      process.env.REVENUECAT_WEBHOOK_SECRET = originalSecret;
    }
  });

  it("rejects unauthorized webhook calls", async () => {
    const req = new Request("http://localhost:3000/api/webhooks/revenuecat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer wrong_secret",
      },
      body: JSON.stringify({ event: { type: "INITIAL_PURCHASE" } }),
    });
    const res = await webhookPost(req);
    expect(res.status).toBe(401);
  });

  it("activates an Apple purchase and unlocks the associated game", async () => {
    const upsert = vi.fn(async () => ({ error: null }));
    const gamesUpdateEq = vi.fn(async () => ({ error: null }));

    mockGetSupabaseServiceClient.mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === "host_entitlements") {
          return { upsert };
        }
        if (table === "games") {
          return {
            update: () => ({ eq: gamesUpdateEq }),
          };
        }
        throw new Error(`Unexpected table: ${table}`);
      }),
    });

    const req = new Request("http://localhost:3000/api/webhooks/revenuecat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer rc_test_secret_123",
      },
      body: JSON.stringify({
        event: {
          id: "evt-1",
          type: "INITIAL_PURCHASE",
          app_user_id: "user-abc",
          product_id: "com.nyeescape.app.event_pass",
          store: "APP_STORE",
          transaction_id: "apple-tx-999",
          subscriber_attributes: {
            game_id: { value: "game-42" },
            $email: { value: "host@example.com" },
          },
        },
      }),
    });

    const res = await webhookPost(req);
    expect(res.status).toBe(200);
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: "user-abc",
        product_id: "event_pass",
        game_id: "game-42",
        source: "apple",
        status: "active",
        external_transaction_id: "apple-tx-999",
      }),
      { onConflict: "external_transaction_id" },
    );
    expect(gamesUpdateEq).toHaveBeenCalledWith("id", "game-42");
  });

  it("marks expired Google Play subscriptions as expired", async () => {
    const updateEq = vi.fn(async () => ({ error: null }));
    const update = vi.fn(() => ({ eq: updateEq }));

    mockGetSupabaseServiceClient.mockReturnValue({
      from: vi.fn(() => ({ update })),
    });

    const req = new Request("http://localhost:3000/api/webhooks/revenuecat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer rc_test_secret_123",
      },
      body: JSON.stringify({
        event: {
          id: "evt-2",
          type: "EXPIRATION",
          app_user_id: "user-abc",
          product_id: "com.nyeescape.app.host_pro_annual",
          store: "PLAY_STORE",
          transaction_id: "gp-tx-123",
        },
      }),
    });

    const res = await webhookPost(req);
    expect(res.status).toBe(200);
    expect(update).toHaveBeenCalledWith({ status: "expired", expires_at: null });
    expect(updateEq).toHaveBeenCalledWith("external_transaction_id", "gp-tx-123");
  });
});

describe("GET /api/billing/entitlements", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when unauthenticated", async () => {
    mockGetAuthenticatedHost.mockResolvedValue({ status: "unauthenticated" });
    const res = await entitlementsGet();
    expect(res.status).toBe(401);
  });

  it("returns active entitlement summary for authenticated host", async () => {
    mockGetAuthenticatedHost.mockResolvedValue({
      status: "ok",
      host: {
        mode: "supabase",
        userId: "user-abc",
        email: "host@example.com",
        role: "host",
      },
    });
    mockGetSupabaseServiceClient.mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            order: async () => ({
              data: [
                {
                  id: "e1",
                  product_id: "host_pro",
                  game_id: null,
                  source: "apple",
                  status: "active",
                  expires_at: null,
                  created_at: "2026-12-15T10:00:00Z",
                },
              ],
              error: null,
            }),
          }),
        }),
      }),
    });

    const res = await entitlementsGet();
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      hasHostPro: boolean;
      userId: string;
    };
    expect(body.hasHostPro).toBe(true);
    expect(body.userId).toBe("user-abc");
  });
});
