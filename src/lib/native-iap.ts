import { Purchases } from "@revenuecat/purchases-capacitor";
import { BILLING_PRODUCTS, type BillingPlanId } from "@/lib/entitlements";
import { getNativePlatform, isNativeApp } from "@/lib/native-bridge";

let configuredForUserId: string | null = null;

function getRevenueCatApiKey(): string | null {
  const platform = getNativePlatform();
  if (platform === "ios") {
    return process.env.NEXT_PUBLIC_REVENUECAT_IOS_KEY?.trim() || null;
  }
  if (platform === "android") {
    return process.env.NEXT_PUBLIC_REVENUECAT_ANDROID_KEY?.trim() || null;
  }
  return null;
}

export async function configureNativePurchases(userId: string): Promise<boolean> {
  if (!isNativeApp()) return false;
  const apiKey = getRevenueCatApiKey();
  if (!apiKey) return false;

  if (configuredForUserId === userId) return true;
  await Purchases.configure({ apiKey, appUserID: userId });
  configuredForUserId = userId;
  return true;
}

export interface NativePurchaseResult {
  ok: boolean;
  cancelled?: boolean;
  hasActivePro?: boolean;
  error?: string;
}

export async function purchaseNativePlan(
  plan: BillingPlanId,
  opts: { userId: string; gameId?: string; email?: string | null },
): Promise<NativePurchaseResult> {
  if (!isNativeApp()) {
    return { ok: false, error: "Native store purchases are only available in the iOS/Android app." };
  }

  try {
    const ready = await configureNativePurchases(opts.userId);
    if (!ready) {
      return {
        ok: false,
        error: "In-App Purchases are not configured for this build yet.",
      };
    }

    // Attach game_id attribute so the RevenueCat webhook unlocks this specific escape
    const attrs: Record<string, string | null> = {};
    if (opts.gameId) attrs.game_id = opts.gameId;
    if (opts.email) attrs.$email = opts.email;
    if (Object.keys(attrs).length > 0) {
      await Purchases.setAttributes(attrs);
    }

    const productId = BILLING_PRODUCTS[plan].storeProductId;
    const { products } = await Purchases.getProducts({
      productIdentifiers: [productId],
    });
    const product = products[0];
    if (!product) {
      return {
        ok: false,
        error: `Store product "${productId}" was not found. Check App Store Connect / Play Console.`,
      };
    }

    const { customerInfo } = await Purchases.purchaseStoreProduct({ product });
    const activeEntitlements = Object.keys(customerInfo.entitlements.active ?? {});
    return {
      ok: true,
      hasActivePro: activeEntitlements.includes("host_pro"),
    };
  } catch (err) {
    const code = (err as { code?: string | number })?.code;
    const userCancelled =
      Boolean((err as { userCancelled?: boolean })?.userCancelled) ||
      code === "1" ||
      code === 1;
    if (userCancelled) {
      return { ok: false, cancelled: true };
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Purchase could not be completed.",
    };
  }
}

export async function restoreNativePurchases(
  userId: string,
): Promise<{ ok: boolean; activeEntitlementIds: string[]; error?: string }> {
  if (!isNativeApp()) {
    return { ok: false, activeEntitlementIds: [], error: "Restore Purchases is available in the iOS/Android app." };
  }

  try {
    const ready = await configureNativePurchases(userId);
    if (!ready) {
      return {
        ok: false,
        activeEntitlementIds: [],
        error: "In-App Purchases are not configured for this build yet.",
      };
    }
    const { customerInfo } = await Purchases.restorePurchases();
    const activeEntitlementIds = Object.keys(
      customerInfo.entitlements.active ?? {},
    );
    return { ok: true, activeEntitlementIds };
  } catch (err) {
    return {
      ok: false,
      activeEntitlementIds: [],
      error: err instanceof Error ? err.message : "Could not restore purchases.",
    };
  }
}
