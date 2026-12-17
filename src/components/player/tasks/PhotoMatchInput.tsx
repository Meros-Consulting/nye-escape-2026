"use client";

import { useState } from "react";
import { Camera, CheckCircle2, Loader2, ScanLine } from "lucide-react";
import { triggerHaptic } from "@/lib/haptics";
import { resizeRoomPhoto } from "@/lib/image-resize";
import type {
  StoryArcId,
  StoryTheme,
  SubmitAnswerResult,
} from "@/types/game";

interface PhotoMatchInputProps {
  taskId: string;
  teamId: string;
  deviceId: string;
  storyId: StoryArcId;
  roomName: string;
  photoTargetPrompt?: string;
  theme: StoryTheme;
  onVerifiedSolve: (solveResult: SubmitAnswerResult | null) => Promise<void>;
}

interface VisionFeedback {
  matched: boolean;
  confidence: number;
  detectedLabel: string;
  commsSpeaker: string;
  commsMessage: string;
}

export function PhotoMatchInput({
  taskId,
  teamId,
  deviceId,
  storyId,
  roomName,
  photoTargetPrompt,
  theme,
  onVerifiedSolve,
}: PhotoMatchInputProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [vision, setVision] = useState<VisionFeedback | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCapture = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || scanning) return;

    triggerHaptic("tap");
    setScanning(true);
    setError(null);
    setVision(null);

    try {
      const resized = await resizeRoomPhoto(file, 1024);
      setPreviewUrl(resized.previewUrl);

      const res = await fetch("/api/ai/verify-photo-task", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamId,
          deviceId,
          taskId,
          storyId,
          roomName,
          mimeType: resized.mimeType,
          base64Data: resized.base64Data,
        }),
      });

      const data = (await res.json()) as VisionFeedback & {
        solveResult?: SubmitAnswerResult | null;
        error?: string;
      };

      if (!res.ok) {
        setError(data.error || "Could not verify photo right now.");
        triggerHaptic("error");
        return;
      }

      setVision({
        matched: data.matched,
        confidence: data.confidence,
        detectedLabel: data.detectedLabel,
        commsSpeaker: data.commsSpeaker,
        commsMessage: data.commsMessage,
      });

      if (data.matched) {
        triggerHaptic("success");
        await onVerifiedSolve(data.solveResult ?? null);
      } else {
        triggerHaptic("error");
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not process camera frame. Try again.",
      );
      triggerHaptic("error");
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {photoTargetPrompt && (
        <div
          className="rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed text-slate-200"
          style={{
            backgroundColor: theme.badgeBg,
            borderColor: theme.badgeBorder,
          }}
        >
          <span
            className="mr-1.5 font-bold uppercase tracking-wider"
            style={{ color: theme.accent }}
          >
            Target:
          </span>
          {photoTargetPrompt}
        </div>
      )}

      {/* Snapped Photo Preview or Viewfinder Placeholder */}
      <div
        className="relative flex h-44 w-full items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed bg-[#0C0E13]"
        style={{
          borderColor: vision?.matched ? "#34D399" : theme.badgeBorder,
        }}
      >
        {previewUrl ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt="Captured object for verification"
              className="h-full w-full object-cover"
            />
            {scanning && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/65 backdrop-blur-[2px]">
                <Loader2
                  className="h-7 w-7 animate-spin"
                  style={{ color: theme.accent }}
                />
                <span className="font-mono-tabular text-xs font-bold uppercase tracking-wider text-white">
                  Verifying Target...
                </span>
              </div>
            )}
          </>
        ) : (
          <div className="flex flex-col items-center gap-2 px-6 text-center">
            <ScanLine
              className="h-8 w-8 opacity-80"
              style={{ color: theme.accent }}
            />
            <p className="text-xs leading-relaxed text-[#98A2B3]">
              Point your camera directly at the object in{" "}
              <strong className="text-[#F5F7FA]">{roomName}</strong> and snap a
              clear photo.
            </p>
          </div>
        )}
      </div>

      {/* Camera Trigger */}
      <label
        className={`btn-gold flex min-h-[56px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl text-base font-bold transition ${
          scanning ? "pointer-events-none opacity-60" : ""
        }`}
      >
        {scanning ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin" />
            Analyzing Photo...
          </>
        ) : vision?.matched ? (
          <>
            <CheckCircle2 className="h-5 w-5" />
            Target Verified!
          </>
        ) : (
          <>
            <Camera className="h-5 w-5" />
            Snap to Verify Object
          </>
        )}
        <input
          type="file"
          accept="image/*"
          capture="environment"
          disabled={scanning}
          onChange={handleCapture}
          className="hidden"
        />
      </label>

      {vision && (
        <div
          role="status"
          aria-live="polite"
          className={`rounded-xl border px-3.5 py-3 text-xs leading-relaxed ${
            vision.matched
              ? "border-[#34D399]/35 bg-[#34D399]/12 text-[#A7F3D0]"
              : "border-[#E5B85B]/35 bg-[#E5B85B]/12 text-[#F5E0A8]"
          }`}
        >
          <div className="mb-0.5 font-bold">
            {vision.detectedLabel} · {vision.confidence}% match
          </div>
          <div>{vision.commsMessage}</div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#F87171]/35 bg-[#F87171]/10 px-3.5 py-2.5 text-xs text-[#FCA5A5]"
        >
          {error}
        </div>
      )}
    </div>
  );
}
