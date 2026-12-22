"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import jsQR from "jsqr";
import {
  BatteryMedium,
  Box,
  CameraOff,
  QrCode,
  Sparkles,
  X,
} from "lucide-react";
import { DrVanceAvatar } from "@/components/player/ar/DrVanceAvatar";
import {
  estimatePoseFromQrQuad,
  lerpMarkerPose,
  type ArMarkerPose,
} from "@/lib/ar-pose";
import { playSound, unlockAudio } from "@/lib/audio";
import { triggerHaptic } from "@/lib/haptics";
import { getCollectedRewards, getStoryArc } from "@/lib/story-engine";
import { getStoryArProfile } from "@/types/ar";
import type { StoryArcId, StoryRewardItem } from "@/types/game";

const ArTablePropCanvas = dynamic(
  () =>
    import("@/components/player/ar/ArTablePropCanvas").then(
      (m) => m.ArTablePropCanvas,
    ),
  { ssr: false },
);

const DEFAULT_ROOM_SLUG_TO_ACT: Record<string, 1 | 2 | 3 | 4> = {
  "the-kitchen": 1,
  "the-plug": 2,
  "the-green-room": 3,
  "the-great-hall": 4,
};

interface ArScannerModalProps {
  open: boolean;
  storyId: StoryArcId;
  roomsCleared: number;
  focusedReward?: StoryRewardItem | null;
  onClose: () => void;
}

export function ArScannerModal({
  open,
  storyId,
  roomsCleared,
  focusedReward,
  onClose,
}: ArScannerModalProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement>(null);

  const story = useMemo(() => getStoryArc(storyId), [storyId]);
  const arProfile = useMemo(() => getStoryArProfile(storyId), [storyId]);
  const rewardSlots = useMemo(
    () => getCollectedRewards(storyId, roomsCleared),
    [storyId, roomsCleared],
  );

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);

  const [selectedAct, setSelectedAct] = useState<1 | 2 | 3 | 4>(1);
  const [showAllCluster, setShowAllCluster] = useState(false);
  const [markerPose, setMarkerPose] = useState<ArMarkerPose | null>(null);
  const [synthesizePulse, setSynthesizePulse] = useState(0);

  const lastMarkerSeenAtRef = useRef(0);
  const smoothedPoseRef = useRef<ArMarkerPose | null>(null);

  // Sync default selected artifact when modal opens
  useEffect(() => {
    if (!open) return;
    if (focusedReward) {
      setSelectedAct(focusedReward.actNumber);
      setShowAllCluster(false);
    } else {
      const latestUnlocked = Math.max(1, Math.min(4, roomsCleared || 1)) as
        | 1
        | 2
        | 3
        | 4;
      setSelectedAct(latestUnlocked);
    }
  }, [open, focusedReward, roomsCleared]);

  // Native <dialog> modal lifecycle
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Camera stream + 15fps jsQR 4-corner 6DOF pose loop for Room QR Codes & AR Coasters
  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    let stream: MediaStream | null = null;
    let rafId = 0;
    let lastDecodeTs = 0;

    const stopCamera = () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
        stream = null;
      }
      smoothedPoseRef.current = null;
      setMarkerPose(null);
      setCameraReady(false);
    };

    const startCamera = async () => {
      setCameraError(null);
      setCameraReady(false);

      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        setCameraError(
          "Camera access requires HTTPS in Safari or Chrome to scan room QR codes.",
        );
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

        if (cancelled) {
          stopCamera();
          return;
        }

        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();
        setCameraReady(true);

        const trackLoop = (ts: number) => {
          if (cancelled) return;
          rafId = requestAnimationFrame(trackLoop);

          // ~15 fps decoding keeps tracking smooth and mobile GPUs cool
          if (ts - lastDecodeTs < 66) return;
          lastDecodeTs = ts;

          const v = videoRef.current;
          const canvas = captureCanvasRef.current;
          if (!v || !canvas || v.readyState < 2 || v.videoWidth === 0) return;

          const targetW = Math.min(v.videoWidth, 480);
          const scale = targetW / v.videoWidth;
          const targetH = Math.round(v.videoHeight * scale);

          if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
          }

          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          if (!ctx) return;
          ctx.drawImage(v, 0, 0, targetW, targetH);
          const img = ctx.getImageData(0, 0, targetW, targetH);

          const decoded = jsQR(img.data, img.width, img.height, {
            inversionAttempts: "dontInvert",
          });

          if (decoded?.data && decoded.location) {
            const rawPose = estimatePoseFromQrQuad(
              decoded.location,
              targetW,
              targetH,
              decoded.data,
            );
            const nextPose = smoothedPoseRef.current
              ? lerpMarkerPose(smoothedPoseRef.current, rawPose, 0.44)
              : rawPose;

            const wasLocked = Boolean(smoothedPoseRef.current);
            const prevPayload = smoothedPoseRef.current?.payload ?? null;
            smoothedPoseRef.current = nextPose;
            lastMarkerSeenAtRef.current = ts;
            setMarkerPose(nextPose);

            // Auto-select the 3D prop corresponding to the scanned QR coaster OR room doorway QR!
            if (nextPose.payload !== prevPayload) {
              if (nextPose.padSlot) {
                setSelectedAct(nextPose.padSlot);
              } else if (
                nextPose.roomSlug &&
                DEFAULT_ROOM_SLUG_TO_ACT[nextPose.roomSlug]
              ) {
                setSelectedAct(DEFAULT_ROOM_SLUG_TO_ACT[nextPose.roomSlug]);
              }
            }

            if (!wasLocked) {
              playSound("arMaterialize");
              triggerHaptic("success");
            }
          } else if (
            smoothedPoseRef.current &&
            ts - lastMarkerSeenAtRef.current > 700
          ) {
            smoothedPoseRef.current = null;
            setMarkerPose(null);
          }
        };

        rafId = requestAnimationFrame(trackLoop);
      } catch {
        if (!cancelled) {
          setCameraError(
            "Camera permission was declined. Enable camera access in browser settings to scan room QR codes.",
          );
        }
      }
    };

    const handleVisibility = () => {
      if (document.hidden) {
        stopCamera();
      } else if (open) {
        void startCamera();
      }
    };

    void startCamera();
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", handleVisibility);
      stopCamera();
    };
  }, [open]);

  const activeReward =
    rewardSlots.find((s) => s.reward.actNumber === selectedAct)?.reward ??
    story.chapters[0].reward;
  const unlockedRewards = rewardSlots
    .filter((s) => s.unlocked)
    .map((s) => s.reward);
  const previewRewards =
    unlockedRewards.length > 0
      ? unlockedRewards
      : story.chapters.map((c) => c.reward);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden border-0 bg-[#06080C] p-0 text-[#F5F7FA]"
    >
      <div className="relative flex h-dvh w-full flex-col justify-between overflow-hidden">
        {/* Live Rear Camera Viewport */}
        <div
          onPointerDown={() => {
            if (!markerPose) return;
            unlockAudio();
            setSynthesizePulse((c) => c + 1);
            playSound("arMaterialize");
            triggerHaptic("tap");
          }}
          className="absolute inset-0 touch-none select-none overflow-hidden bg-[#06090F]"
          style={{
            backgroundImage: cameraReady
              ? undefined
              : `radial-gradient(480px 340px at 50% 42%, ${story.theme.glow}, transparent 75%), linear-gradient(180deg, #0B101B 0%, #05070B 100%)`,
          }}
        >
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            className={`h-full w-full object-cover transition-opacity duration-300 ${
              cameraReady ? "opacity-100" : "opacity-0"
            }`}
          />
          <canvas ref={captureCanvasRef} className="hidden" />

          {/* Scenario-themed Viewfinder Bezel (No tabs — single dedicated Room QR AR view!) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-3 bottom-48 top-20 rounded-3xl border shadow-[inset_0_0_36px_rgba(6,10,16,0.62)]"
            style={{ borderColor: story.theme.badgeBorder }}
          >
            <span className="absolute left-3.5 top-3.5 h-5 w-5 border-l-2 border-t-2 border-white/80" />
            <span className="absolute right-3.5 top-3.5 h-5 w-5 border-r-2 border-t-2 border-white/80" />
            <span className="absolute bottom-3.5 left-3.5 h-5 w-5 border-b-2 border-l-2 border-white/80" />
            <span className="absolute bottom-3.5 right-3.5 h-5 w-5 border-b-2 border-r-2 border-white/80" />

            <div
              className="absolute left-6 top-5 flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
              style={{
                backgroundColor: story.theme.badgeBg,
                borderColor: story.theme.badgeBorder,
                color: story.theme.accent,
              }}
            >
              <QrCode className="h-3 w-3" />
              <span>{arProfile.tablePadTitle}</span>
            </div>

            <div className="font-mono-tabular absolute right-6 top-5 flex items-center gap-1.5 text-[11px] font-bold text-slate-200/90">
              <span>{markerPose ? "QR LOCKED" : "SEEK QR"}</span>
              <BatteryMedium
                className="h-4 w-4"
                style={{ color: markerPose ? "#34D399" : story.theme.accent }}
              />
            </div>
          </div>

          {/* Center QR Alignment Reticle (disappears the instant a room QR code locks in!) */}
          {!markerPose && !cameraError && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center pb-12"
            >
              <div className="flex flex-col items-center gap-3">
                <div
                  className="relative flex h-48 w-48 items-center justify-center rounded-3xl border-2 border-dashed bg-[#0C0E13]/35 backdrop-blur-[1px]"
                  style={{ borderColor: `${story.theme.accent}88` }}
                >
                  <QrCode
                    className="h-10 w-10 opacity-70"
                    style={{ color: story.theme.accent }}
                  />
                </div>
                <span className="rounded-full border border-white/15 bg-[#0C0E13]/85 px-3.5 py-1 text-xs font-semibold text-slate-200 backdrop-blur-md">
                  Point camera at a Room QR Code or AR Coaster
                </span>
              </div>
            </div>
          )}

          {/* 3D Scenario-Specific QR Hologram Canvas */}
          {open && (
            <ArTablePropCanvas
              storyId={storyId}
              accentHex={story.theme.accent}
              secondaryHex={story.theme.secondary}
              reward={activeReward}
              allCollectedRewards={previewRewards}
              showAllCluster={showAllCluster}
              markerPose={markerPose}
              synthesizePulse={synthesizePulse}
            />
          )}
        </div>

        {/* TOP HEADER */}
        <header className="safe-top relative z-10 flex flex-col gap-2 bg-gradient-to-b from-[#06080C]/90 via-[#06080C]/55 to-transparent px-4 pb-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div
                className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em]"
                style={{ color: story.theme.accent }}
              >
                <span
                  className="h-2 w-2 animate-pulse rounded-full"
                  style={{
                    backgroundColor: markerPose ? "#34D399" : story.theme.accent,
                  }}
                />
                {story.commsLabel} · ROOM QR AR
              </div>
              <h1
                id={titleId}
                className="truncate text-lg font-extrabold tracking-tight"
              >
                {arProfile.scannerName}
              </h1>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Room QR AR"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-[#141821]/90 text-[#F5F7FA] backdrop-blur-md transition hover:bg-[#1B202C]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {cameraError && (
            <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#141821]/90 px-3 py-2.5 text-xs text-[#FCA5A5] backdrop-blur">
              <CameraOff className="h-4 w-4 shrink-0 text-[#E5B85B]" />
              <span>{cameraError}</span>
            </div>
          )}
        </header>

        {/* BOTTOM QR HOLOGRAM DECK */}
        <div className="safe-bottom relative z-10 mx-auto flex w-full max-w-md flex-col gap-2.5 bg-gradient-to-t from-[#06080C]/95 via-[#06080C]/80 to-transparent px-4 pt-5">
          <div
            className="rounded-2xl border bg-[#141821]/92 p-3.5 backdrop-blur-md"
            style={{ borderColor: story.theme.badgeBorder }}
          >
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <span
                className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.13em]"
                style={{ color: markerPose ? "#34D399" : story.theme.accent }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {markerPose
                  ? `QR Locked${markerPose.padSlot ? ` · Pad 0${markerPose.padSlot}` : ""} (Tap 3D prop to pulse!)`
                  : "Aim at any Room QR Code to project 3D AR"}
              </span>
              <button
                type="button"
                onClick={() => {
                  unlockAudio();
                  playSound("arMaterialize");
                  setShowAllCluster((v) => !v);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#1B202C] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#F5F7FA]"
              >
                <Box className="h-3 w-3" style={{ color: story.theme.accent }} />
                {showAllCluster ? "Single Prop" : "All 4 Cluster"}
              </button>
            </div>

            {!showAllCluster && (
              <div className="mb-2.5 grid grid-cols-4 gap-1.5">
                {story.chapters.map((ch) => {
                  const isSel = selectedAct === ch.actNumber;
                  const isUnlocked = roomsCleared >= ch.actNumber;
                  return (
                    <button
                      key={ch.reward.id}
                      type="button"
                      onClick={() => {
                        unlockAudio();
                        playSound("cutsceneBeat");
                        setSelectedAct(ch.actNumber);
                        setSynthesizePulse((c) => c + 1);
                      }}
                      className={`flex flex-col items-center rounded-xl border px-2 py-1.5 text-center transition ${
                        isSel
                          ? "bg-[#1B202C] text-white"
                          : "border-white/8 bg-[#0C0E13]/70 text-[#98A2B3]"
                      }`}
                      style={
                        isSel ? { borderColor: story.theme.accent } : undefined
                      }
                    >
                      <span
                        className="font-mono-tabular text-[10px] font-extrabold"
                        style={{
                          color: isUnlocked ? story.theme.accent : "#98A2B3",
                        }}
                      >
                        {ch.reward.code}
                      </span>
                      <span className="w-full truncate text-[10px]">
                        Room 0{ch.actNumber}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex items-center gap-3">
              <DrVanceAvatar
                storyId={storyId}
                accentHex={story.theme.accent}
              />
              <p className="min-w-0 flex-1 text-[11.5px] leading-snug text-slate-300">
                <strong className="text-white">{activeReward.name}:</strong>{" "}
                {activeReward.description}
              </p>
            </div>
          </div>
        </div>
      </div>
    </dialog>
  );
}
