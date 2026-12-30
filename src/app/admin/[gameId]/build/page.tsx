"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Printer } from "lucide-react";
import { RoomBuildShell } from "@/components/admin/build/RoomBuildShell";
import { StepApproveAndPay } from "@/components/admin/build/StepApproveAndPay";
import { StepCheckpoints } from "@/components/admin/build/StepCheckpoints";
import { StepPhotoCapture } from "@/components/admin/build/StepPhotoCapture";
import { isNativeApp } from "@/lib/native-bridge";
import {
  purchaseNativePlan,
  restoreNativePurchases,
} from "@/lib/native-iap";
import { mergeCheckpointConfig } from "@/lib/room-build";
import type {
  BuildStep,
  GameCheckpointConfig,
  GameStatus,
  RoutingMode,
  SeedRoom,
  SeedTask,
  StoryArcId,
  TaskDifficulty,
} from "@/types/game";

interface BuildOverview {
  mode: "supabase" | "solo-demo";
  host?: {
    email: string | null;
    role: "host" | "super_admin";
  };
  health: {
    supabaseConfigured: boolean;
    geminiConfigured: boolean;
    geminiModel: string;
  };
  billing?: {
    stripeConfigured: boolean;
    hasProEntitlement: boolean;
  };
  game: {
    id: string;
    slug: string;
    joinCode: string;
    title: string;
    status: GameStatus;
    defaultStoryId: StoryArcId;
    difficulty?: TaskDifficulty;
    buildStep?: number;
    routingMode?: RoutingMode;
    checkpointConfig?: Partial<GameCheckpointConfig>;
    approvedAt?: string | null;
    unlockedAt?: string | null;
  };
  rooms: SeedRoom[];
}

function parseStepParam(raw: string | null, fallback: BuildStep): BuildStep {
  const num = Number(raw);
  if (num === 3 || num === 4 || num === 5) return num;
  return fallback;
}

export default function RoomBuildWizardPage({
  params,
}: {
  params: Promise<{ gameId: string }>;
}) {
  const { gameId } = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [overview, setOverview] = useState<BuildOverview | null>(null);
  const [rooms, setRooms] = useState<SeedRoom[]>([]);
  const [activeRoomSlug, setActiveRoomSlug] = useState("");
  const [difficulty, setDifficulty] = useState<TaskDifficulty>("party");
  const [routingMode, setRoutingMode] = useState<RoutingMode>("staggered");
  const [checkpointConfig, setCheckpointConfig] = useState<GameCheckpointConfig>({
    lobbyPlacement: "Front hallway or drinks table",
    finalePlacement: "Living room by the TV Leaderboard",
    rooms: {},
  });
  const [step, setStep] = useState<BuildStep>(3);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savingStep, setSavingStep] = useState(false);
  const [localUnlockedAt, setLocalUnlockedAt] = useState<string | null>(null);

  const justPaid = searchParams.get("paid") === "1";
  const paymentCanceled = searchParams.get("canceled") === "1";

  const loadOverview = useCallback(async () => {
    const res = await fetch(
      `/api/admin/overview?gameId=${encodeURIComponent(gameId)}`,
    );
    if (res.status === 401) {
      router.replace(
        `/admin/login?next=${encodeURIComponent(`/admin/${gameId}/build`)}`,
      );
      return;
    }
    if (res.status === 403) {
      setLoadError("You do not have permission to edit this escape.");
      setLoading(false);
      return;
    }
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      setLoadError(err.error || "Could not load escape.");
      setLoading(false);
      return;
    }

    const data = (await res.json()) as BuildOverview;
    setOverview(data);
    setRooms(data.rooms);
    setActiveRoomSlug((prev) =>
      prev && data.rooms.some((r) => r.slug === prev)
        ? prev
        : data.rooms[0]?.slug || "",
    );
    setRoutingMode(data.game.routingMode === "linear" ? "linear" : "staggered");
    if (
      data.game.difficulty === "family" ||
      data.game.difficulty === "party" ||
      data.game.difficulty === "enthusiast"
    ) {
      setDifficulty(data.game.difficulty);
    }
    setCheckpointConfig(
      mergeCheckpointConfig(data.game.checkpointConfig, data.rooms),
    );
    if (data.game.unlockedAt) {
      setLocalUnlockedAt(data.game.unlockedAt);
    }

    const savedStep =
      data.game.buildStep && data.game.buildStep >= 3 && data.game.buildStep <= 5
        ? (data.game.buildStep as BuildStep)
        : 3;
    const requestedStep = parseStepParam(searchParams.get("step"), savedStep);
    setStep(justPaid ? 5 : requestedStep);
    setLoadError(null);
    setLoading(false);
  }, [gameId, justPaid, router, searchParams]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const navigateStep = (target: BuildStep) => {
    if (target < 3) return;
    setError(null);
    setNotice(null);
    setStep(target);
    router.replace(`/admin/${gameId}/build?step=${target}`, { scroll: false });
  };

  const sendAction = async (payload: Record<string, unknown>) => {
    const res = await fetch("/api/admin/action", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, gameId }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      error?: string;
      unlockedAt?: string;
    };
    if (!res.ok) {
      throw new Error(data.error || `Request failed (HTTP ${res.status})`);
    }
    return data;
  };

  const handleDifficultyChange = async (next: TaskDifficulty) => {
    setDifficulty(next);
    if (overview?.mode === "supabase") {
      try {
        await sendAction({ action: "set_difficulty", difficulty: next });
      } catch {
        // non-blocking
      }
    }
  };

  const handleSaveRoomTasks = async (
    roomId: string,
    tasks: SeedTask[],
    roomName: string,
  ) => {
    setError(null);
    try {
      await sendAction({ action: "save_room_tasks", roomId, tasks });
      setNotice(`Saved ${tasks.length} clues for ${roomName}.`);
      if (overview?.mode === "supabase") {
        await loadOverview();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save room tasks.");
    }
  };

  const handleAdvanceFromStep3 = async () => {
    const activeIdx = rooms.findIndex((r) => r.slug === activeRoomSlug);
    const nextRoomMissing = rooms.find(
      (r, idx) => idx > activeIdx && r.tasks.length === 0,
    );
    if (nextRoomMissing) {
      setActiveRoomSlug(nextRoomMissing.slug);
      setNotice(null);
      setError(null);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    setSavingStep(true);
    try {
      await sendAction({ action: "update_build_step", buildStep: 4 });
      navigateStep(4);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not continue.");
    } finally {
      setSavingStep(false);
    }
  };

  const handleAdvanceFromStep4 = async () => {
    setSavingStep(true);
    setError(null);
    try {
      await sendAction({
        action: "save_checkpoints",
        routingMode,
        checkpointConfig,
      });
      navigateStep(5);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save checkpoints.",
      );
    } finally {
      setSavingStep(false);
    }
  };

  const handleApproveAllClues = async () => {
    setError(null);
    try {
      await sendAction({ action: "approve_and_publish_all" });
      setRooms((prev) =>
        prev.map((r) => ({
          ...r,
          tasks: r.tasks.map((t) => ({ ...t, status: "published" as const })),
        })),
      );
      setNotice("All room clues approved and published!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not publish clues.");
    }
  };

  const handleCheckout = async (plan: "event_pass" | "host_pro") => {
    setError(null);

    if (isNativeApp()) {
      const entRes = await fetch("/api/billing/entitlements");
      const entData = (await entRes.json().catch(() => ({}))) as {
        userId?: string | null;
      };
      if (!entRes.ok || !entData.userId) {
        setError("Please sign in to your Host account before purchasing.");
        return;
      }
      const purchase = await purchaseNativePlan(plan, {
        userId: entData.userId,
        gameId,
      });
      if (purchase.cancelled) return;
      if (!purchase.ok) {
        setError(purchase.error || "In-app purchase could not be completed.");
        return;
      }
      setNotice("Purchase complete! Syncing your unlocked escape...");
      await loadOverview();
      return;
    }

    const res = await fetch("/api/billing/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ gameId, plan }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      mode?: string;
      checkoutUrl?: string;
      unlocked?: boolean;
      unlockedAt?: string;
      error?: string;
    };
    if (!res.ok) {
      setError(data.error || "Could not start checkout.");
      return;
    }
    if (data.checkoutUrl) {
      window.location.href = data.checkoutUrl;
      return;
    }
    if (data.unlocked) {
      setLocalUnlockedAt(data.unlockedAt || new Date().toISOString());
      setNotice("Escape unlocked! Your Print Pack is ready below.");
    }
  };

  const handleRestorePurchases = async () => {
    setError(null);
    const entRes = await fetch("/api/billing/entitlements");
    const entData = (await entRes.json().catch(() => ({}))) as {
      userId?: string | null;
      hasHostPro?: boolean;
      unlockedGameIds?: string[];
    };

    if (isNativeApp() && entData.userId) {
      const restored = await restoreNativePurchases(entData.userId);
      if (!restored.ok) {
        setError(restored.error || "Could not restore purchases.");
        return;
      }
      await loadOverview();
      setNotice(
        restored.activeEntitlementIds.length > 0
          ? "Purchases restored! Your Host Pass is active."
          : "No prior store purchases were found for this account.",
      );
      return;
    }

    await loadOverview();
    setNotice(
      entData.hasHostPro || entData.unlockedGameIds?.includes(gameId)
        ? "Your Host entitlements are up to date."
        : "No prior purchases found for this account.",
    );
  };

  const handleUnlockIncluded = async () => {
    setError(null);
    try {
      const data = await sendAction({ action: "unlock_game" });
      setLocalUnlockedAt(data.unlockedAt || new Date().toISOString());
      setNotice("Escape unlocked! Your Print Pack is ready below.");
      if (overview?.mode === "supabase") {
        await loadOverview();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not unlock escape.");
    }
  };

  if (loading) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-[#0C0E13] text-sm text-[#98A2B3]">
        Loading your escape builder...
      </main>
    );
  }

  if (loadError || !overview) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 bg-[#0C0E13] px-5 text-center text-[#F5F7FA]">
        <p className="text-sm text-[#FCA5A5]">
          {loadError || "Escape not found."}
        </p>
        <Link
          href="/admin"
          className="btn-gold inline-flex h-11 items-center gap-2 rounded-xl px-4 text-xs font-bold"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to My Escapes
        </Link>
      </main>
    );
  }

  const activeIdx = rooms.findIndex((r) => r.slug === activeRoomSlug);
  const nextRoomMissing = rooms.find(
    (r, idx) => idx > activeIdx && r.tasks.length === 0,
  );
  const isUnlocked = Boolean(localUnlockedAt || overview.game.unlockedAt || justPaid);

  const guideByStep: Record<
    3 | 4 | 5,
    { title: string; summary: string; tips: string[] }
  > = {
    3: {
      title: "Walk room-to-room and snap photos for AI clues",
      summary:
        "Stand in each room, take 2–4 well-lit photos, and let AI draft zero-prop puzzles based on real objects in your house. Review each answer while you're still standing in the room.",
      tips: [
        "Turn on room lights so book titles & labels are readable",
        "Take 1–2 wide shots plus 1–2 close-ups of shelves or art",
        "Keep photographed items in the same spot on game night",
      ],
    },
    4: {
      title: "Place your cutscene checkpoints in the right spots",
      summary:
        "Decide where guests scan the Lobby QR for the opening prologue, where each Doorway QR Gate goes, and which tables hold optional AR Coasters for 3D cutscene props.",
      tips: [
        "Tape Doorway QRs outside each room at eye level (not inside)",
        "Use Preview Cutscene to check what guests see after each room",
        "Place AR Coasters flat on matte paper away from direct lamp glare",
      ],
    },
    5: {
      title: isUnlocked
        ? "Your escape is unlocked — print & place your setup pack!"
        : "Final check, approve your escape, and unlock your Print Pack",
      summary: isUnlocked
        ? "Open your Print Pack to print all Doorway QR Posters, Matte AR Table Coasters, the Guest Lobby Poster, and your Host Placement Cheat Sheet."
        : "Double-check any flagged counts, approve your clues, and unlock your escape to download & print your QR codes and AR coasters.",
      tips: isUnlocked
        ? [
            "Print Doorway QRs & tape them outside each room",
            "Cut out AR Coasters and place them flat on your chosen tables",
            "Keep the Host Cheat Sheet handy in case a team asks for help",
          ]
        : [
            "Expand any room below to double-check accepted answers",
            "Guests never pay and never need an account to join",
            "Print Pack (QR codes & AR coasters) unlocks immediately after payment",
          ],
    },
  };

  const currentGuide = guideByStep[step === 3 || step === 4 || step === 5 ? step : 3];

  const footer =
    step === 3 ? (
      <>
        <span className="hidden text-xs text-[#98A2B3] sm:inline">
          {rooms.filter((r) => r.tasks.length > 0).length} of {rooms.length}{" "}
          rooms have clues
        </span>
        <button
          type="button"
          disabled={savingStep}
          onClick={() => void handleAdvanceFromStep3()}
          className="btn-gold ml-auto inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl px-6 text-sm font-bold sm:w-auto"
        >
          {nextRoomMissing
            ? `Next Room: ${nextRoomMissing.name}`
            : "Next: Set Cutscene Checkpoints"}
          <ArrowRight className="h-4 w-4" />
        </button>
      </>
    ) : step === 4 ? (
      <>
        <button
          type="button"
          onClick={() => navigateStep(3)}
          className="inline-flex h-12 items-center gap-1.5 rounded-2xl border border-white/12 bg-[#1B202C] px-4 text-xs font-semibold text-[#F5F7FA] hover:border-white/25"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Photos
        </button>
        <button
          type="button"
          disabled={savingStep}
          onClick={() => void handleAdvanceFromStep4()}
          className="btn-gold inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl px-6 text-sm font-bold sm:flex-initial"
        >
          {savingStep ? "Saving Checkpoints..." : "Next: Review & Approve"}
          <ArrowRight className="h-4 w-4" />
        </button>
      </>
    ) : isUnlocked ? (
      <>
        <Link
          href={`/admin/${gameId}`}
          className="inline-flex h-12 items-center gap-1.5 rounded-2xl border border-white/12 bg-[#1B202C] px-4 text-xs font-semibold text-[#F5F7FA] hover:border-white/25"
        >
          Host Console
        </Link>
        <Link
          href={`/admin/${gameId}/posters?tab=posters`}
          className="btn-gold inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl px-6 text-sm font-bold sm:flex-initial"
        >
          <Printer className="h-4 w-4" />
          Open Print Pack (QRs &amp; AR Coasters)
        </Link>
      </>
    ) : (
      <>
        <button
          type="button"
          onClick={() => navigateStep(4)}
          className="inline-flex h-12 items-center gap-1.5 rounded-2xl border border-white/12 bg-[#1B202C] px-4 text-xs font-semibold text-[#F5F7FA] hover:border-white/25"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Checkpoints
        </button>
        <span className="text-xs text-[#98A2B3]">
          Complete approval &amp; unlock above
        </span>
      </>
    );

  return (
    <RoomBuildShell
      currentStep={step}
      maxCompletedStep={Math.max(2, (overview.game.buildStep ?? 3) - 1)}
      escapeTitle={overview.game.title}
      onSelectStep={(target) => {
        if (target >= 3) navigateStep(target);
      }}
      guideTitle={currentGuide.title}
      guideSummary={currentGuide.summary}
      guideTips={currentGuide.tips}
      wide={step === 3}
      notice={notice}
      error={error}
      footer={footer}
    >
      {step === 3 && (
        <StepPhotoCapture
          mode={overview.mode}
          geminiModel={overview.health.geminiModel}
          storyId={overview.game.defaultStoryId}
          difficulty={difficulty}
          onDifficultyChange={(next) => void handleDifficultyChange(next)}
          rooms={rooms}
          activeRoomSlug={activeRoomSlug}
          onSelectRoom={(slug) => {
            setActiveRoomSlug(slug);
            setError(null);
          }}
          onRoomsChange={setRooms}
          onSaveRoomTasks={handleSaveRoomTasks}
          onReloadOverview={loadOverview}
          onNotice={setNotice}
          onError={setError}
        />
      )}

      {step === 4 && (
        <StepCheckpoints
          storyId={overview.game.defaultStoryId}
          rooms={rooms}
          routingMode={routingMode}
          checkpointConfig={checkpointConfig}
          onRoutingModeChange={setRoutingMode}
          onConfigChange={setCheckpointConfig}
        />
      )}

      {step === 5 && (
        <StepApproveAndPay
          gameId={gameId}
          gameSlug={overview.game.slug}
          joinCode={overview.game.joinCode}
          title={overview.game.title}
          storyId={overview.game.defaultStoryId}
          rooms={rooms}
          checkpointConfig={checkpointConfig}
          unlockedAt={localUnlockedAt || overview.game.unlockedAt || null}
          stripeConfigured={Boolean(overview.billing?.stripeConfigured)}
          hasProEntitlement={Boolean(overview.billing?.hasProEntitlement)}
          justPaid={justPaid}
          paymentCanceled={paymentCanceled}
          onJumpToStep={navigateStep}
          onApproveAllClues={handleApproveAllClues}
          onCheckout={handleCheckout}
          onUnlockIncluded={handleUnlockIncluded}
          onRestorePurchases={handleRestorePurchases}
        />
      )}
    </RoomBuildShell>
  );
}
