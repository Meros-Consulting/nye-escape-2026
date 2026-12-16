export type BillingPlanId = "event_pass" | "host_pro";

export interface BillingProductDefinition {
  planId: BillingPlanId;
  storeProductId: string;
  title: string;
  priceDisplay: string;
  mode: "one_time" | "subscription";
}

export const BILLING_PRODUCTS: Record<BillingPlanId, BillingProductDefinition> = {
  event_pass: {
    planId: "event_pass",
    storeProductId: "com.nyeescape.app.event_pass",
    title: "Single Event Pass",
    priceDisplay: "$9.99",
    mode: "one_time",
  },
  host_pro: {
    planId: "host_pro",
    storeProductId: "com.nyeescape.app.host_pro_annual",
    title: "Party Host Pro (Annual)",
    priceDisplay: "$29.99 / yr",
    mode: "subscription",
  },
};

export function mapStoreProductToPlan(
  storeProductId: string | null | undefined,
): BillingPlanId {
  const normalized = (storeProductId || "").toLowerCase();
  if (normalized.includes("host_pro") || normalized.includes("pro")) {
    return "host_pro";
  }
  return "event_pass";
}

export interface HostEntitlementRecord {
  id: string;
  product_id: string;
  game_id: string | null;
  source: "stripe" | "apple" | "google" | "promo" | "demo";
  status: "active" | "expired" | "refunded";
  expires_at: string | null;
  created_at: string;
}

export function isEntitlementActive(
  row: Pick<HostEntitlementRecord, "status" | "expires_at">,
  nowMs = Date.now(),
): boolean {
  if (row.status !== "active") return false;
  if (!row.expires_at) return true;
  const expiresMs = Date.parse(row.expires_at);
  return Number.isNaN(expiresMs) ? true : expiresMs > nowMs;
}

export function summarizeHostEntitlements(
  rows: HostEntitlementRecord[],
  nowMs = Date.now(),
) {
  const active = rows.filter((r) => isEntitlementActive(r, nowMs));
  const hasHostPro = active.some((r) => r.product_id === "host_pro");
  const unlockedGameIds = Array.from(
    new Set(
      active
        .map((r) => r.game_id)
        .filter((id): id is string => Boolean(id)),
    ),
  );
  return {
    hasHostPro,
    unlockedGameIds,
    activeEntitlements: active,
  };
}
