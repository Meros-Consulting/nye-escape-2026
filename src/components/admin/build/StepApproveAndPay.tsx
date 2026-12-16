"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Box,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  CreditCard,
  ExternalLink,
  FileText,
  Lock,
  PartyPopper,
  Printer,
  QrCode,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { isNativeApp } from "@/lib/native-bridge";
import { buildGameLobbyUrl } from "@/lib/qr";
import { evaluateBuildReadiness } from "@/lib/room-build";
import { getStoryArc } from "@/lib/story-engine";
import type {
  BuildStep,
  GameCheckpointConfig,
  SeedRoom,
  StoryArcId,
} from "@/types/game";

interface StepApproveAndPayProps {
  gameId: string;
  gameSlug: string;
  joinCode: string;
  title: string;
  storyId: StoryArcId;
  rooms: SeedRoom[];
  checkpointConfig: GameCheckpointConfig;
  unlockedAt: string | null;
  stripeConfigured: boolean;
  hasProEntitlement: boolean;
  justPaid: boolean;
  paymentCanceled: boolean;
  onJumpToStep: (step: BuildStep) => void;
  onApproveAllClues: () => Promise<void>;
  onCheckout: (plan: "event_pass" | "host_pro") => Promise<void>;
  onUnlockIncluded: () => Promise<void>;
  onRestorePurchases?: () => Promise<void>;
}

export function StepApproveAndPay({
  gameId,
  gameSlug,
  joinCode,
  title,
  storyId,
  rooms,
  checkpointConfig,
  unlockedAt,
  stripeConfigured,
  hasProEntitlement,
  justPaid,
  paymentCanceled,
  onJumpToStep,
  onApproveAllClues,
  onCheckout,
  onUnlockIncluded,
  onRestorePurchases,
}: StepApproveAndPayProps) {
  const story = getStoryArc(storyId);
  const readiness = evaluateBuildReadiness({ title, rooms, checkpointConfig });
  const nativeApp = isNativeApp();

  const [expandedRoomSlug, setExpandedRoomSlug] = useState<string | null>(null);
  const [signedOff, setSignedOff] = useState(Boolean(unlockedAt));
  const [selectedPlan, setSelectedPlan] = useState<"event_pass" | "host_pro">(
    "event_pass",
  );
  const [approving, setApproving] = useState(false);
  const [paying, setPaying] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [copied, setCopied] = useState(false);

  const isUnlocked = Boolean(unlockedAt) || justPaid;

  const handleCopyGuestLink = async () => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    const url = buildGameLobbyUrl(origin, gameSlug);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleApproveClick = async () => {
    setApproving(true);
    try {
      await onApproveAllClues();
    } finally {
      setApproving(false);
    }
  };

  const handlePayOrUnlock = async () => {
    if (!signedOff || paying) return;
    setPaying(true);
    try {
      if (readiness.draftTasks > 0) {
        await onApproveAllClues();
      }
      if (hasProEntitlement || !stripeConfigured) {
        await onUnlockIncluded();
      } else {
        await onCheckout(selectedPlan);
      }
    } finally {
      setPaying(false);
    }
  };

  // POST-PAYMENT / UNLOCKED CELEBRATION & PRINT PACK HANDOFF
  if (isUnlocked) {
    return (
      <div className="flex flex-col gap-5">
        <section className="rounded-[24px] border border-[#34D399]/35 bg-gradient-to-br from-[#142620] via-[#141821] to-[#141821] p-6 text-center shadow-2xl">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#34D399]/40 bg-[#34D399]/15 text-[#34D399]">
            <PartyPopper className="h-7 w-7" />
          </div>
          <div className="text-xs font-bold uppercase tracking-widest text-[#34D399]">
            Escape Unlocked &amp; Ready to Print
          </div>
          <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#F5F7FA]">
            {title} is Ready for Game Night!
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-xs leading-relaxed text-[#CBD5E1]">
            Next step: print your setup pack so you can tape the Doorway QR
            Posters outside each room and place your AR Coasters before guests
            arrive.
          </p>

          <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href={`/admin/${gameId}/posters?tab=posters`}
              className="btn-gold inline-flex h-13 w-full items-center justify-center gap-2 rounded-2xl px-6 text-sm font-bold sm:w-auto"
            >
              <Printer className="h-4 w-4" />
              Open Print Pack (QR Codes &amp; AR Coasters)
            </Link>
          </div>
        </section>

        {/* Direct Print Pack Kit Shortcuts */}
        <section className="rounded-[24px] border border-white/10 bg-[#141821] p-5 sm:p-6">
          <div className="mb-1 text-xs font-bold uppercase tracking-wider text-[#E5B85B]">
            Your Post-Payment Print Pack
          </div>
          <p className="mb-4 text-xs text-[#98A2B3]">
            Everything you need to physically set up your house in 5 minutes:
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Link
              href={`/admin/${gameId}/posters?tab=posters`}
              className="flex items-start gap-3 rounded-2xl border border-white/10 bg-[#0C0E13] p-4 transition hover:border-[#E5B85B]/50"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E5B85B]/15 text-[#E5B85B]">
                <QrCode className="h-5 w-5" />
              </span>
              <div>
                <div className="text-sm font-bold text-[#F5F7FA]">
                  1. Doorway QR Posters ({rooms.length} A4 pages)
                </div>
                <p className="mt-0.5 text-xs text-[#98A2B3]">
                  Tape outside each room doorway so guests scan to unlock their
                  clues.
                </p>
              </div>
            </Link>

            <Link
              href={`/admin/${gameId}/posters?tab=ar-coasters`}
              className="flex items-start gap-3 rounded-2xl border border-white/10 bg-[#0C0E13] p-4 transition hover:border-[#E5B85B]/50"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E5B85B]/15 text-[#E5B85B]">
                <Box className="h-5 w-5" />
              </span>
              <div>
                <div className="text-sm font-bold text-[#F5F7FA]">
                  2. Printable AR Table Coasters ({readiness.arCoasterCount} rooms)
                </div>
                <p className="mt-0.5 text-xs text-[#98A2B3]">
                  Cut out on matte paper and place flat on tables for 3D cutscene
                  props.
                </p>
              </div>
            </Link>

            <Link
              href={`/admin/${gameId}/posters?tab=lobby`}
              className="flex items-start gap-3 rounded-2xl border border-white/10 bg-[#0C0E13] p-4 transition hover:border-[#E5B85B]/50"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#34D399]/15 text-[#34D399]">
                <Sparkles className="h-5 w-5" />
              </span>
              <div>
                <div className="text-sm font-bold text-[#F5F7FA]">
                  3. Guest Lobby Welcome Poster
                </div>
                <p className="mt-0.5 text-xs text-[#98A2B3]">
                  Place at: {checkpointConfig.lobbyPlacement} (Game Code:{" "}
                  <strong className="font-mono-tabular text-[#E5B85B]">
                    {joinCode || "—"}
                  </strong>
                  )
                </p>
              </div>
            </Link>

            <Link
              href={`/admin/${gameId}/posters?tab=host-sheet`}
              className="flex items-start gap-3 rounded-2xl border border-white/10 bg-[#0C0E13] p-4 transition hover:border-[#E5B85B]/50"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#34D399]/15 text-[#34D399]">
                <FileText className="h-5 w-5" />
              </span>
              <div>
                <div className="text-sm font-bold text-[#F5F7FA]">
                  4. Host Placement &amp; Answer Cheat Sheet
                </div>
                <p className="mt-0.5 text-xs text-[#98A2B3]">
                  Includes all your Step 4 doorway/AR placement notes and every
                  accepted answer.
                </p>
              </div>
            </Link>
          </div>
        </section>

        {/* Share & Live Console Actions */}
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#141821] p-4">
          <button
            type="button"
            onClick={() => void handleCopyGuestLink()}
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-white/12 bg-[#1B202C] px-4 text-xs font-semibold text-[#F5F7FA] hover:border-white/25 sm:flex-initial"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-[#34D399]" />
                Copied Guest Lobby Link
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                Copy Guest Lobby Link
              </>
            )}
          </button>

          <Link
            href={`/admin/${gameId}`}
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-[#E5B85B]/40 bg-[#E5B85B]/10 px-4 text-xs font-bold text-[#F5E0A8] hover:bg-[#E5B85B]/20 sm:flex-initial"
          >
            Open Host Live Console
            <ExternalLink className="h-4 w-4" />
          </Link>
        </section>
      </div>
    );
  }

  // PRE-PAYMENT: PART A (APPROVAL) + PART B (PAY & UNLOCK)
  return (
    <div className="flex flex-col gap-5">
      {paymentCanceled && (
        <div className="rounded-2xl border border-[#E5B85B]/35 bg-[#E5B85B]/10 px-4 py-3 text-xs text-[#F5E0A8]">
          Checkout was canceled — no charge was made. Your escape draft is saved
          and ready whenever you want to unlock it.
        </div>
      )}

      {/* PART A: ESCAPE APPROVAL & READINESS SCORECARD */}
      <section className="rounded-[24px] border border-white/10 bg-[#141821] p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#E5B85B]">
              Part A · Final Escape Approval
            </div>
            <h2 className="mt-0.5 text-lg font-bold">
              Review Your Rooms, Clues &amp; Checkpoints
            </h2>
          </div>
          {readiness.draftTasks > 0 && (
            <button
              type="button"
              disabled={approving}
              onClick={() => void handleApproveClick()}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#34D399]/40 bg-[#34D399]/15 px-3.5 text-xs font-bold text-[#A7F3D0] hover:bg-[#34D399]/25"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {approving
                ? "Publishing..."
                : `Approve All ${readiness.totalTasks} Clues`}
            </button>
          )}
        </div>

        {/* Scorecard rows */}
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-[#0C0E13] px-4 py-3">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#34D399]" />
              <div className="text-xs">
                <span className="font-bold text-[#F5F7FA]">{title}</span>
                <span className="ml-2 text-[#98A2B3]">
                  · Story: {story.title}
                </span>
              </div>
            </div>
            <span className="text-[11px] font-semibold text-[#34D399]">Ready</span>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-[#0C0E13] px-4 py-3">
            <div className="flex items-center gap-2.5">
              {readiness.roomsMissingPuzzles.length === 0 ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#34D399]" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#E5B85B]" />
              )}
              <div className="text-xs">
                <span className="font-bold text-[#F5F7FA]">
                  {readiness.roomsWithPuzzles} / {readiness.roomCount} Rooms have clues
                </span>
                <span className="ml-2 text-[#98A2B3]">
                  ({readiness.totalTasks} total · {readiness.publishedTasks} approved)
                </span>
              </div>
            </div>
            {readiness.roomsMissingPuzzles.length > 0 ? (
              <button
                type="button"
                onClick={() => onJumpToStep(3)}
                className="text-xs font-bold text-[#E5B85B] hover:underline"
              >
                Add Clues →
              </button>
            ) : (
              <span className="text-[11px] font-semibold text-[#34D399]">Ready</span>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-[#0C0E13] px-4 py-3">
            <div className="flex items-center gap-2.5">
              {readiness.checkpointsReady ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#34D399]" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#E5B85B]" />
              )}
              <div className="text-xs">
                <span className="font-bold text-[#F5F7FA]">
                  Cutscene Checkpoints Placed
                </span>
                <span className="ml-2 text-[#98A2B3]">
                  Lobby + {rooms.length} Doorway QRs + {readiness.arCoasterCount} AR Coasters
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onJumpToStep(4)}
              className="text-xs font-semibold text-[#98A2B3] hover:text-[#E5B85B]"
            >
              Edit
            </button>
          </div>
        </div>

        {/* Physical count verification warnings */}
        {readiness.verificationWarnings.length > 0 && (
          <div className="mt-4 rounded-2xl border border-[#E5B85B]/30 bg-[#E5B85B]/8 p-3.5">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#E5B85B]">
              <AlertTriangle className="h-3.5 w-3.5" />
              Double-Check {readiness.verificationWarnings.length} Physical Details
            </div>
            <ul className="flex flex-col gap-1 text-[11px] text-[#CBD5E1]">
              {readiness.verificationWarnings.slice(0, 6).map((w, i) => (
                <li key={`${w.taskId}-${i}`}>
                  <strong>{w.roomName}</strong> ({w.taskTitle}): {w.warning}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Expandable Room Clues Summary */}
        <div className="mt-4 flex flex-col gap-2">
          {rooms.map((room) => {
            const isOpen = expandedRoomSlug === room.slug;
            return (
              <div
                key={room.slug}
                className="rounded-xl border border-white/8 bg-[#0C0E13]"
              >
                <button
                  type="button"
                  onClick={() =>
                    setExpandedRoomSlug(isOpen ? null : room.slug)
                  }
                  className="flex w-full items-center justify-between px-4 py-3 text-left text-xs"
                >
                  <span className="font-bold text-[#F5F7FA]">
                    {room.name}{" "}
                    <span className="font-normal text-[#98A2B3]">
                      · {room.tasks.length} clue{room.tasks.length === 1 ? "" : "s"}
                    </span>
                  </span>
                  {isOpen ? (
                    <ChevronUp className="h-4 w-4 text-[#98A2B3]" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-[#98A2B3]" />
                  )}
                </button>
                {isOpen && (
                  <div className="border-t border-white/8 px-4 py-3">
                    {room.tasks.length === 0 ? (
                      <p className="text-xs text-[#98A2B3]">
                        No clues yet — return to Step 3 to add photos and generate clues.
                      </p>
                    ) : (
                      <ul className="flex flex-col gap-2 text-xs">
                        {room.tasks.map((t, i) => (
                          <li
                            key={t.id}
                            className="flex flex-wrap items-baseline justify-between gap-2 rounded-lg bg-[#141821] px-3 py-2"
                          >
                            <span className="font-medium text-[#CBD5E1]">
                              {i + 1}. {t.title}
                            </span>
                            <span className="font-mono-tabular text-[11px] font-bold text-[#34D399]">
                              {t.acceptedAnswers.join(" / ") || "No answer set"}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Host Approval Sign-Off */}
        <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-2xl border border-white/12 bg-[#1B202C]/70 p-4 text-xs text-[#F5F7FA]">
          <input
            type="checkbox"
            checked={signedOff}
            onChange={(e) => setSignedOff(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#E5B85B]"
          />
          <span>
            <strong>I approve this escape.</strong> I&apos;ve reviewed the clues
            and checkpoint placements for my house and I&apos;m ready to unlock
            and print my QR &amp; AR Coaster Setup Pack.
          </span>
        </label>
      </section>

      {/* PART B: UNLOCK & PAY */}
      <section className="rounded-[24px] border border-[#E5B85B]/30 bg-[#141821] p-5 sm:p-6">
        <div className="mb-1 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#E5B85B]">
          <CreditCard className="h-3.5 w-3.5" />
          Part B · Unlock &amp; Go to Pay
        </div>
        <h2 className="text-lg font-bold">
          Host Pays Once · Guests Always Play 100% Free
        </h2>
        <p className="mt-1 text-xs text-[#98A2B3]">
          Immediately after payment, you&apos;ll receive your printable{" "}
          <strong className="text-[#F5F7FA]">
            Doorway QR Posters, Matte AR Table Coasters, Guest Lobby Poster, and Host Placement Cheat Sheet
          </strong>{" "}
          plus live TV Leaderboard &amp; unlimited guest teams.
        </p>

        {/* Plan Selector */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setSelectedPlan("event_pass")}
            className={`flex flex-col items-start gap-1.5 rounded-2xl border p-4 text-left transition ${
              selectedPlan === "event_pass"
                ? "border-[#E5B85B] bg-[#1B202C]"
                : "border-white/10 bg-[#0C0E13] hover:border-white/20"
            }`}
          >
            <div className="flex w-full items-center justify-between">
              <span className="text-sm font-bold text-[#F5F7FA]">
                Single Event Pass
              </span>
              <span className="rounded-full bg-[#E5B85B]/15 px-2 py-0.5 text-[10px] font-bold uppercase text-[#E5B85B]">
                Most Popular
              </span>
            </div>
            <div className="font-mono-tabular text-2xl font-extrabold text-[#F5F7FA]">
              $9.99{" "}
              <span className="text-xs font-normal text-[#98A2B3]">
                one-time
              </span>
            </div>
            <p className="text-xs text-[#98A2B3]">
              Unlocks this escape permanently with full Print Pack (QR codes &amp;
              AR coasters), unlimited teams, and dry-run resets.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setSelectedPlan("host_pro")}
            className={`flex flex-col items-start gap-1.5 rounded-2xl border p-4 text-left transition ${
              selectedPlan === "host_pro"
                ? "border-[#E5B85B] bg-[#1B202C]"
                : "border-white/10 bg-[#0C0E13] hover:border-white/20"
            }`}
          >
            <div className="flex w-full items-center justify-between">
              <span className="text-sm font-bold text-[#F5F7FA]">
                Party Host Pro
              </span>
              <span className="rounded-full bg-[#34D399]/15 px-2 py-0.5 text-[10px] font-bold uppercase text-[#34D399]">
                Best Value
              </span>
            </div>
            <div className="font-mono-tabular text-2xl font-extrabold text-[#F5F7FA]">
              $29.99{" "}
              <span className="text-xs font-normal text-[#98A2B3]">/ year</span>
            </div>
            <p className="text-xs text-[#98A2B3]">
              Host unlimited escapes across different houses, all 4 Story Arcs,
              higher AI quotas, and co-host invites.
            </p>
          </button>
        </div>

        {/* Action Button */}
        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            disabled={!signedOff || !readiness.isReadyForApproval || paying}
            onClick={() => void handlePayOrUnlock()}
            className="btn-gold inline-flex h-14 w-full items-center justify-center gap-2 rounded-2xl px-6 text-sm font-bold disabled:opacity-45"
          >
            <Lock className="h-4 w-4" />
            {paying
              ? "Unlocking Escape..."
              : hasProEntitlement
                ? "Approve & Unlock Escape (Included with Host Pass)"
                : !stripeConfigured
                  ? "Approve & Unlock Escape (Beta Preview — Free)"
                  : selectedPlan === "host_pro"
                    ? "Approve & Pay $29.99/yr to Unlock Print Pack"
                    : "Approve & Pay $9.99 to Unlock Print Pack"}
          </button>

          {!readiness.isReadyForApproval && (
            <p className="text-center text-xs text-[#FCA5A5]">
              Add at least 1 clue to every room before unlocking.
            </p>
          )}

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#667085]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#34D399]" />
            <span>
              {nativeApp
                ? "Billed via App Store / Google Play · Instant access to your Printable QR & AR Coaster Pack"
                : stripeConfigured
                  ? "Secure checkout · Instant access to your Printable QR & AR Coaster Pack"
                  : "Checkout ready when configured · Unlocks immediately in beta/local mode"}
            </span>
          </div>

          {onRestorePurchases && (
            <button
              type="button"
              disabled={restoring}
              onClick={async () => {
                setRestoring(true);
                try {
                  await onRestorePurchases();
                } finally {
                  setRestoring(false);
                }
              }}
              className="mx-auto mt-1 text-xs font-semibold text-[#98A2B3] underline underline-offset-2 transition hover:text-[#E5B85B] disabled:opacity-50"
            >
              {restoring ? "Restoring purchases..." : "Restore Purchases"}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
