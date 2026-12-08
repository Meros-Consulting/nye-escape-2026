"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import jsQR from "jsqr";
import {
  AlertTriangle,
  BatteryMedium,
  Box,
  CameraOff,
  Compass,
  Eye,
  Focus,
  Radio,
  RotateCcw,
  ScanLine,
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
import {
  getStoryArProfile,
  type ArMode,
  type ArObjectScanResult,
} from "@/types/ar";
import type { PublicTaskState, StoryArcId, StoryRewardItem } from "@/types/game";
import type { ManualTableAnchor } from "@/components/player/ar/ArTablePropCanvas";

const ArTablePropCanvas = dynamic(
  () =>
    import("@/components/player/ar/ArTablePropCanvas").then(
      (m) => m.ArTablePropCanvas,
    ),
  { ssr: false },
);

const ArWindowSpectacleCanvas = dynamic(
  () =>
    import("@/components/player/ar/ArWindowSpectacleCanvas").then(
      (m) => m.ArWindowSpectacleCanvas,
    ),
  { ssr: false },
);

interface DeviceOrientationEventWithPermission extends DeviceOrientationEvent {
  requestPermission?: () => Promise<"granted" | "denied">;
}

interface ArScannerModalProps {
  open: boolean;
  initialMode?: ArMode;
  teamId: string;
  storyId: StoryArcId;
  roomName: string;
  roomsCleared: number;
  activeTask: PublicTaskState | null;
  focusedReward?: StoryRewardItem | null;
  onClose: () => void;
}

export function ArScannerModal({
  open,
  initialMode = "object-scan",
  teamId,
  storyId,
  roomName,
  roomsCleared,
  activeTask,
  focusedReward,
  onClose,
}: ArScannerModalProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);

  const story = useMemo(() => getStoryArc(storyId), [storyId]);
  const arProfile = useMemo(() => getStoryArProfile(storyId), [storyId]);
  const rewardSlots = useMemo(
    () => getCollectedRewards(storyId, roomsCleared),
    [storyId, roomsCleared],
  );

  const [mode, setMode] = useState<ArMode>(initialMode);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);

  // Mode 1: AI Object Scan state
  const [scanningObject, setScanningObject] = useState(false);
  const [scanResult, setScanResult] = useState<ArObjectScanResult | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  // Mode 2: Table Prop AR state (Printed Coaster tracking + Tap-to-place fallback)
  const [selectedAct, setSelectedAct] = useState<1 | 2 | 3 | 4>(1);
  const [showAllCluster, setShowAllCluster] = useState(false);
  const [markerPose, setMarkerPose] = useState<ArMarkerPose | null>(null);
  const [manualAnchor, setManualAnchor] = useState<ManualTableAnchor | null>({
    ndcX: 0,
    ndcY: -0.1,
  });
  const [synthesizePulse, setSynthesizePulse] = useState(0);
  const lastMarkerSeenAtRef = useRef(0);
  const smoothedPoseRef = useRef<ArMarkerPose | null>(null);

  // Mode 3: Window Spectacle AR state (Gyroscope 3DOF + touch drag pan)
  const [motionGranted, setMotionGranted] = useState(false);
  const [needsIosMotionButton, setNeedsIosMotionButton] = useState(false);
  const [gyroTilt, setGyroTilt] = useState<{ beta: number; gamma: number } | null>(
    null,
  );
  const [windowYaw, setWindowYaw] = useState(0);
  const [windowPitch, setWindowPitch] = useState(0);
  const [windowActionPulse, setWindowActionPulse] = useState(0);
  const initialAlphaRef = useRef<number | null>(null);
  const dragStartRef = useRef<{
    x: number;
    y: number;
    yaw: number;
    pitch: number;
  } | null>(null);

  // Sync mode & default selected reward when modal opens
  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setScanError(null);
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
  }, [open, initialMode, focusedReward, roomsCleared]);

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

  // Detect iOS DeviceOrientation permission requirement
  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    const DevOrient = window.DeviceOrientationEvent as unknown as
      | DeviceOrientationEventWithPermission
      | undefined;
    if (DevOrient && typeof DevOrient.requestPermission === "function") {
      setNeedsIosMotionButton(!motionGranted);
    } else {
      setMotionGranted(true);
      setNeedsIosMotionButton(false);
    }
  }, [open, motionGranted]);

  const requestIosMotionPermission = async () => {
    unlockAudio();
    try {
      const DevOrient = window.DeviceOrientationEvent as unknown as
        | DeviceOrientationEventWithPermission
        | undefined;
      if (DevOrient && typeof DevOrient.requestPermission === "function") {
        const res = await DevOrient.requestPermission();
        if (res === "granted") {
          setMotionGranted(true);
          setNeedsIosMotionButton(false);
          initialAlphaRef.current = null;
        }
      }
    } catch {
      // Touch-drag fallback remains active
      setNeedsIosMotionButton(false);
    }
  };

  // Subscribe to gyroscope orientation when modal is open & granted
  useEffect(() => {
    if (!open || !motionGranted || typeof window === "undefined") return;

    const onOrientation = (e: DeviceOrientationEvent) => {
      if (e.beta === null || e.gamma === null) return;
      setGyroTilt({ beta: e.beta, gamma: e.gamma });

      if (e.alpha !== null) {
        if (initialAlphaRef.current === null) {
          initialAlphaRef.current = e.alpha;
        }
        let deltaAlpha = e.alpha - initialAlphaRef.current;
        while (deltaAlpha > 180) deltaAlpha -= 360;
        while (deltaAlpha < -180) deltaAlpha += 360;

        // Convert compass heading & vertical tilt to Three.js camera radians
        const yaw = (deltaAlpha * Math.PI) / 180;
        const pitch = ((e.beta - 78) * Math.PI) / 180;
        setWindowYaw(Math.max(-1.15, Math.min(1.15, yaw)));
        setWindowPitch(Math.max(-0.55, Math.min(0.55, pitch)));
      }
    };

    window.addEventListener("deviceorientation", onOrientation);
    return () => {
      window.removeEventListener("deviceorientation", onOrientation);
    };
  }, [open, motionGranted]);

  // Camera stream + 14fps jsQR Coaster 4-corner pose loop (auto-pauses on background/close)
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
          "Live camera feed unavailable on this browser — Holographic Simulation backdrop active so you can still view 3D props & window events!",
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

          // Only run 4-corner QR coaster tracking when in Table Prop mode (~14 fps)
          if (ts - lastDecodeTs < 72) return;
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
              ? lerpMarkerPose(smoothedPoseRef.current, rawPose, 0.42)
              : rawPose;

            const wasLocked = Boolean(smoothedPoseRef.current);
            smoothedPoseRef.current = nextPose;
            lastMarkerSeenAtRef.current = ts;
            setMarkerPose(nextPose);

            if (nextPose.padSlot) {
              setSelectedAct(nextPose.padSlot);
            }
            if (!wasLocked) {
              playSound("arMaterialize");
              triggerHaptic("tap");
            }
          } else if (
            smoothedPoseRef.current &&
            ts - lastMarkerSeenAtRef.current > 650
          ) {
            // Coaster left camera view for >650ms -> release lock cleanly back to tap-anchor
            smoothedPoseRef.current = null;
            setMarkerPose(null);
          }
        };

        rafId = requestAnimationFrame(trackLoop);
      } catch {
        if (!cancelled) {
          setCameraError(
            "Camera permission was declined — showing Holographic Simulation backdrop. 3D props and window spectacles still work!",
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

  // Capture a 640px JPEG frame and send to /api/ai/ar-scan (gemini-4-hydrogen)
  const handleAnalyzeObject = useCallback(async () => {
    if (!activeTask || scanningObject) return;
    unlockAudio();
    playSound("arScanSweep");
    triggerHaptic("tap");
    setScanningObject(true);
    setScanError(null);

    try {
      let base64Data = "";
      const v = videoRef.current;
      const canvas = captureCanvasRef.current;

      if (cameraReady && v && canvas && v.videoWidth > 0) {
        const targetW = Math.min(v.videoWidth, 640);
        const scale = targetW / v.videoWidth;
        const targetH = Math.round(v.videoHeight * scale);
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(v, 0, 0, targetW, targetH);
          const dataUrl = canvas.toDataURL("image/jpeg", 0.76);
          base64Data = dataUrl.split(",")[1] || "";
        }
      }

      if (!base64Data) {
        // Fallback 1x1 dark frame when testing without camera hardware
        const fallback = document.createElement("canvas");
        fallback.width = 64;
        fallback.height = 64;
        base64Data = fallback.toDataURL("image/jpeg", 0.7).split(",")[1] || "";
      }

      const res = await fetch("/api/ai/ar-scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamId,
          storyId,
          roomName,
          taskId: activeTask.id,
          mimeType: "image/jpeg",
          base64Data,
        }),
      });

      const data = (await res.json()) as Partial<ArObjectScanResult> & {
        error?: string;
      };

      if (!res.ok || !data.classification) {
        setScanError(data.error || "Scanner interference — try again in a moment.");
        playSound("arLockCold");
        return;
      }

      const validResult = data as ArObjectScanResult;
      setScanResult(validResult);
      if (validResult.classification === "hot") {
        playSound("arLockHot");
        triggerHaptic("success");
      } else if (validResult.classification === "warm") {
        playSound("hint");
        triggerHaptic("tap");
      } else {
        playSound("arLockCold");
      }
    } catch {
      setScanError("Network static while reaching Field Comms.");
    } finally {
      setScanningObject(false);
    }
  }, [activeTask, cameraReady, roomName, scanningObject, storyId, teamId]);

  const handleViewportPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mode === "table-prop") {
      const rect = viewportRef.current?.getBoundingClientRect();
      if (!rect) return;
      const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ndcY = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      unlockAudio();
      if (!markerPose) {
        setManualAnchor({
          ndcX: Math.max(-0.75, Math.min(0.75, ndcX)),
          ndcY: Math.max(-0.65, Math.min(0.45, ndcY)),
        });
      }
      setSynthesizePulse((c) => c + 1);
      playSound("arMaterialize");
      triggerHaptic("tap");
    } else if (mode === "window-breach") {
      dragStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        yaw: windowYaw,
        pitch: windowPitch,
      };
    }
  };

  const handleViewportPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mode !== "window-breach" || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setWindowYaw(
      Math.max(-1.15, Math.min(1.15, dragStartRef.current.yaw - dx * 0.006)),
    );
    setWindowPitch(
      Math.max(-0.55, Math.min(0.55, dragStartRef.current.pitch - dy * 0.004)),
    );
  };

  const handleViewportPointerUp = () => {
    dragStartRef.current = null;
  };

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

  const resonanceColor =
    scanResult?.classification === "hot"
      ? "#34D399"
      : scanResult?.classification === "warm"
        ? "#E5B85B"
        : "#98A2B3";

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden border-0 bg-[#06080C] p-0 text-[#F5F7FA]"
    >
      <div className="relative flex h-dvh w-full flex-col justify-between overflow-hidden">
        {/* Live Rear Camera Feed (or Holographic Night Backdrop if camera unavailable) */}
        <div
          ref={viewportRef}
          onPointerDown={handleViewportPointerDown}
          onPointerMove={handleViewportPointerMove}
          onPointerUp={handleViewportPointerUp}
          onPointerCancel={handleViewportPointerUp}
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

          {/* Subtle dark night-window / tactical vignette so 3D glow pops even in bright rooms */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                mode === "window-breach"
                  ? "radial-gradient(circle at 50% 48%, rgba(5,10,18,0.18) 28%, rgba(4,7,13,0.72) 100%)"
                  : "radial-gradient(circle at 50% 48%, transparent 45%, rgba(6,8,12,0.58) 100%)",
            }}
          />

          {/* Handheld Field Communicator Bezel Overlay (matches 0:05–0:10 of zombie_escape.mp4:
              corner white L-brackets, red warning triangle badge on left, "R [battery]" on top-right,
              and brass-riveted industrial frame accents!) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-3 bottom-44 top-32 rounded-3xl border border-[#B8843B]/35 shadow-[inset_0_0_36px_rgba(6,16,11,0.65)]"
          >
            {/* 4 Corner CRT Viewfinder L-Brackets (exact match to 0:06 screen corners) */}
            <span className="absolute left-3.5 top-3.5 h-5 w-5 border-l-2 border-t-2 border-white/80" />
            <span className="absolute right-3.5 top-3.5 h-5 w-5 border-r-2 border-t-2 border-white/80" />
            <span className="absolute bottom-3.5 left-3.5 h-5 w-5 border-b-2 border-l-2 border-white/80" />
            <span className="absolute bottom-3.5 right-3.5 h-5 w-5 border-b-2 border-r-2 border-white/80" />

            {/* Top-left Red Warning Triangle HUD Indicator (0:06) */}
            <div className="absolute left-6 top-5 flex items-center gap-1.5 rounded-md border border-[#F87171]/45 bg-[#2A0E11]/70 px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#F87171]">
              <AlertTriangle className="h-3 w-3" />
              <span>{storyId === "zombie-outbreak" ? "BIO-LINK" : "LIVE FEED"}</span>
            </div>

            {/* Top-right "R [Battery]" CRT Telemetry Indicator (0:06 & 0:16) */}
            <div className="font-mono-tabular absolute right-6 top-5 flex items-center gap-1.5 text-[11px] font-bold text-emerald-200/90">
              <span>R</span>
              <BatteryMedium className="h-4 w-4 text-[#4ADE80]" />
            </div>

            {/* 4 Brass Corner Rivets */}
            <span className="absolute -left-1 -top-1 h-2.5 w-2.5 rounded-full border border-[#3B250E] bg-[#C8963E]" />
            <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border border-[#3B250E] bg-[#C8963E]" />
            <span className="absolute -bottom-1 -left-1 h-2.5 w-2.5 rounded-full border border-[#3B250E] bg-[#C8963E]" />
            <span className="absolute -bottom-1 -right-1 h-2.5 w-2.5 rounded-full border border-[#3B250E] bg-[#C8963E]" />
          </div>

          {/* MODE 1 HUD: Object Targeting Reticle & Animated Laser Sweep */}
          {mode === "object-scan" && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
            >
              <div className="relative h-56 w-56">
                <span
                  className="absolute left-0 top-0 h-8 w-8 rounded-tl-2xl border-l-[3px] border-t-[3px]"
                  style={{ borderColor: story.theme.accent }}
                />
                <span
                  className="absolute right-0 top-0 h-8 w-8 rounded-tr-2xl border-r-[3px] border-t-[3px]"
                  style={{ borderColor: story.theme.accent }}
                />
                <span
                  className="absolute bottom-0 left-0 h-8 w-8 rounded-bl-2xl border-b-[3px] border-l-[3px]"
                  style={{ borderColor: story.theme.accent }}
                />
                <span
                  className="absolute bottom-0 right-0 h-8 w-8 rounded-br-2xl border-b-[3px] border-r-[3px]"
                  style={{ borderColor: story.theme.accent }}
                />
                <div
                  className="animate-scan-sweep absolute inset-x-3 top-1/2 h-0.5"
                  style={{
                    background: `linear-gradient(90deg, transparent, ${story.theme.accent}, transparent)`,
                    boxShadow: `0 0 12px ${story.theme.accent}`,
                  }}
                />
                <Focus
                  className="absolute left-1/2 top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 opacity-55"
                  style={{ color: story.theme.accent }}
                />
              </div>
            </div>
          )}

          {/* MODE 2 WEBGL: 3D Table Props (Cryo-Vials, Cipher Shards, Chrono-Crystals, Midnight Diamond) */}
          {open && mode === "table-prop" && (
            <ArTablePropCanvas
              storyId={storyId}
              accentHex={story.theme.accent}
              secondaryHex={story.theme.secondary}
              reward={activeReward}
              allCollectedRewards={previewRewards}
              showAllCluster={showAllCluster}
              markerPose={markerPose}
              manualAnchor={manualAnchor}
              gyroTilt={gyroTilt}
              synthesizePulse={synthesizePulse}
            />
          )}

          {/* MODE 3 WEBGL: 3DOF Window Spectacles (Zombies Outside, Extraction Chopper, Time Rift, Lasers) */}
          {open && mode === "window-breach" && (
            <ArWindowSpectacleCanvas
              storyId={storyId}
              accentHex={story.theme.accent}
              secondaryHex={story.theme.secondary}
              yawRad={windowYaw}
              pitchRad={windowPitch}
              actionPulse={windowActionPulse}
              isVictoryState={roomsCleared >= 4}
            />
          )}
        </div>

        {/* TOP OVERLAY BAR: Title, Status Pill & Close Button */}
        <header className="safe-top relative z-10 flex flex-col gap-2.5 bg-gradient-to-b from-[#06080C]/90 via-[#06080C]/55 to-transparent px-4 pb-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div
                className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em]"
                style={{ color: story.theme.accent }}
              >
                <span
                  className="h-2 w-2 animate-pulse rounded-full"
                  style={{ backgroundColor: story.theme.accent }}
                />
                {story.commsLabel} · OPTIONAL AR
              </div>
              <h1 id={titleId} className="truncate text-lg font-extrabold tracking-tight">
                {arProfile.scannerName}
              </h1>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close AR Field Scanner"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-[#141821]/90 text-[#F5F7FA] backdrop-blur-md transition hover:bg-[#1B202C]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* 3-Mode Segmented Switcher */}
          <div
            role="tablist"
            aria-label="AR Scanner Mode"
            className="grid grid-cols-3 gap-1 rounded-2xl border border-white/12 bg-[#0C0E13]/85 p-1 backdrop-blur-md"
          >
            {(
              [
                ["object-scan", "Scan Room", ScanLine],
                ["table-prop", "Table Props", Box],
                ["window-breach", "Window AR", Eye],
              ] as const
            ).map(([id, label, Icon]) => {
              const active = mode === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    unlockAudio();
                    playSound("cutsceneBeat");
                    setMode(id);
                    if (id === "window-breach") {
                      initialAlphaRef.current = null;
                      if (storyId === "spy-cipher" || storyId === "grand-heist") {
                        playSound("arChopper");
                      } else if (storyId === "zombie-outbreak") {
                        playSound("arZombieThud");
                      }
                    }
                  }}
                  className={`flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-bold transition ${
                    active ? "text-[#0C0E13] shadow" : "text-[#98A2B3] hover:text-white"
                  }`}
                  style={
                    active
                      ? { backgroundColor: story.theme.accent }
                      : undefined
                  }
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>

          {cameraError && (
            <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#141821]/85 px-3 py-2 text-[11px] text-[#98A2B3] backdrop-blur">
              <CameraOff className="h-3.5 w-3.5 shrink-0 text-[#E5B85B]" />
              <span>{cameraError}</span>
            </div>
          )}
        </header>

        {/* BOTTOM CONTROL DECK (Adapts cleanly per active AR mode) */}
        <div className="safe-bottom relative z-10 mx-auto flex w-full max-w-md flex-col gap-3 bg-gradient-to-t from-[#06080C]/95 via-[#06080C]/80 to-transparent px-4 pt-6">
          {/* === MODE 1 DECK: OBJECT FEEDBACK SCANNER === */}
          {mode === "object-scan" && (
            <>
              {scanResult ? (
                <div
                  role="status"
                  aria-live="polite"
                  className="rounded-2xl border bg-[#141821]/92 p-4 backdrop-blur-md"
                  style={{ borderColor: `${resonanceColor}66` }}
                >
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span
                      className="text-[10px] font-bold uppercase tracking-[0.13em]"
                      style={{ color: resonanceColor }}
                    >
                      {scanResult.classification === "hot"
                        ? "SIGNAL LOCK · TARGET ANOMALY"
                        : scanResult.classification === "warm"
                          ? "PARTIAL TRACE · GETTING WARM"
                          : "LOW RESONANCE · BACKGROUND"}
                    </span>
                    <span
                      className="font-mono-tabular text-xs font-extrabold"
                      style={{ color: resonanceColor }}
                    >
                      {scanResult.signalStrength}%
                    </span>
                  </div>

                  {/* Resonance Meter Bar */}
                  <div className="mb-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${scanResult.signalStrength}%`,
                        backgroundColor: resonanceColor,
                      }}
                    />
                  </div>

                  <div className="flex items-start gap-3">
                    <DrVanceAvatar
                      storyId={storyId}
                      accentHex={story.theme.accent}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="mb-0.5 text-xs font-bold text-[#F5F7FA]">
                        {scanResult.detectedLabel}
                      </div>
                      <p className="text-xs leading-relaxed text-slate-300">
                        <strong style={{ color: story.theme.accent }}>
                          {storyId === "zombie-outbreak"
                            ? "DR. VANCE:"
                            : `${scanResult.commsSpeaker}:`}
                        </strong>{" "}
                        {scanResult.commsMessage}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3 rounded-2xl border border-[#B8843B]/35 bg-[#141821]/90 px-3.5 py-3 text-xs text-slate-300 backdrop-blur-md">
                  <DrVanceAvatar
                    storyId={storyId}
                    accentHex={story.theme.accent}
                  />
                  <div>
                    {activeTask ? (
                      <>
                        Hold your communicator up to any object in{" "}
                        <strong className="text-white">{roomName}</strong> and tap{" "}
                        <strong style={{ color: story.theme.accent }}>
                          Analyze Object
                        </strong>{" "}
                        to scan for <em>{activeTask.title}</em>!
                      </>
                    ) : (
                      <>
                        Unlock a room clue to run live object scans, or tap{" "}
                        <strong>Table Props</strong> / <strong>Window AR</strong> above!
                      </>
                    )}
                  </div>
                </div>
              )}

              {scanError && (
                <p className="text-center text-xs font-medium text-[#FCA5A5]">
                  {scanError}
                </p>
              )}

              <button
                type="button"
                disabled={!activeTask || scanningObject}
                onClick={() => void handleAnalyzeObject()}
                className="btn-gold flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl text-base font-bold transition"
              >
                <Radio className="h-5 w-5" />
                {scanningObject
                  ? "Scanning Object Signature..."
                  : activeTask
                    ? "Analyze Object in View"
                    : "Unlock Room Clue to Scan Objects"}
              </button>
            </>
          )}

          {/* === MODE 2 DECK: 3D TABLE PROPS (VIALS / SHARDS / DIAMOND) === */}
          {mode === "table-prop" && (
            <div className="rounded-2xl border border-white/12 bg-[#141821]/90 p-3.5 backdrop-blur-md">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span
                  className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.13em]"
                  style={{ color: markerPose ? "#34D399" : story.theme.accent }}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {markerPose
                    ? `6DOF Coaster Locked${markerPose.padSlot ? ` · Pad 0${markerPose.padSlot}` : ""}`
                    : "Tap anywhere on table to place (or scan AR Coaster)"}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    unlockAudio();
                    playSound("arMaterialize");
                    setShowAllCluster((v) => !v);
                  }}
                  className="rounded-lg border border-white/15 bg-[#1B202C] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#F5F7FA]"
                >
                  {showAllCluster ? "Single Prop" : "All 4 Cluster"}
                </button>
              </div>

              {/* Act I - IV Prop Selector */}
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
                          isSel
                            ? { borderColor: story.theme.accent }
                            : undefined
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
                          Act {ch.actNumber}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              <p className="text-[11.5px] leading-snug text-slate-300">
                <strong className="text-white">{activeReward.name}:</strong>{" "}
                {activeReward.description}{" "}
                <span className="text-[#98A2B3]">
                  (Tap the 3D hologram to energize!)
                </span>
              </p>
            </div>
          )}

          {/* === MODE 3 DECK: WINDOW / PERIMETER SPECTACLE === */}
          {mode === "window-breach" && (
            <div className="rounded-2xl border border-white/12 bg-[#141821]/90 p-3.5 backdrop-blur-md">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span
                  className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.13em]"
                  style={{ color: story.theme.accent }}
                >
                  <Compass className="h-3.5 w-3.5" />
                  {arProfile.windowEventTitle}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    initialAlphaRef.current = null;
                    setWindowYaw(0);
                    setWindowPitch(0);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#1B202C] px-2 py-1 text-[10px] font-semibold text-[#98A2B3] hover:text-white"
                >
                  <RotateCcw className="h-3 w-3" />
                  Recenter Window
                </button>
              </div>

              <p className="mb-3 text-xs leading-relaxed text-slate-300">
                {arProfile.windowEventSubtitle}{" "}
                <span className="text-[#98A2B3]">
                  (Move phone or drag screen to look around outside.)
                </span>
              </p>

              <div className="flex gap-2">
                {needsIosMotionButton && (
                  <button
                    type="button"
                    onClick={() => void requestIosMotionPermission()}
                    className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#1B202C] px-3 text-xs font-bold text-[#F5F7FA]"
                  >
                    <Compass className="h-4 w-4 text-[#E5B85B]" />
                    Enable Gyro Panning
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    unlockAudio();
                    triggerHaptic("success");
                    setWindowActionPulse((p) => p + 1);
                  }}
                  className="btn-gold flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold"
                >
                  <Sparkles className="h-4 w-4" />
                  {storyId === "zombie-outbreak"
                    ? "Trigger Glass Breach!"
                    : storyId === "spy-cipher" || storyId === "grand-heist"
                      ? "Sweep Chopper Searchlight!"
                      : "Pulse Temporal Rift!"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}
