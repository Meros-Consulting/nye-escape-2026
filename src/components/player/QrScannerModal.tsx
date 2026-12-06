"use client";

import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { CameraOff, QrCode, X } from "lucide-react";
import { parseRoomQrPayload, type ParsedRoomQr } from "@/lib/qr";

interface QrScannerModalProps {
  open: boolean;
  expectedRoomName?: string;
  onClose: () => void;
  onDetected: (parsed: ParsedRoomQr) => void;
}

export function QrScannerModal({
  open,
  expectedRoomName,
  onClose,
  onDetected,
}: QrScannerModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [statusText, setStatusText] = useState("Point your camera at the doorway QR poster");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    let stream: MediaStream | null = null;
    let rafId = 0;
    let lastTick = 0;

    const stopCamera = () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
        stream = null;
      }
    };

    const startCamera = async () => {
      setCameraError(null);
      setStatusText("Starting camera...");

      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        setCameraError(
          "Camera scanning requires HTTPS or a supported browser. Use the 4-digit doorway code instead.",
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
        setStatusText("Point your camera at the doorway QR poster");

        const scanLoop = (ts: number) => {
          if (cancelled) return;
          rafId = requestAnimationFrame(scanLoop);

          // Throttle decoding to ~6 fps to keep mobile batteries cool
          if (ts - lastTick < 160) return;
          lastTick = ts;

          const v = videoRef.current;
          const canvas = canvasRef.current;
          if (!v || !canvas || v.readyState < 2 || v.videoWidth === 0) return;

          const targetWidth = Math.min(v.videoWidth, 640);
          const scale = targetWidth / v.videoWidth;
          const targetHeight = Math.round(v.videoHeight * scale);

          if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
            canvas.width = targetWidth;
            canvas.height = targetHeight;
          }

          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          if (!ctx) return;
          ctx.drawImage(v, 0, 0, targetWidth, targetHeight);
          const imageData = ctx.getImageData(0, 0, targetWidth, targetHeight);

          const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: "dontInvert",
          });

          if (decoded?.data) {
            const parsed = parseRoomQrPayload(decoded.data);
            if (parsed) {
              stopCamera();
              onDetected(parsed);
            } else {
              setStatusText("That QR code isn't a NYE Escape doorway poster.");
            }
          }
        };

        rafId = requestAnimationFrame(scanLoop);
      } catch {
        if (!cancelled) {
          setCameraError(
            "Camera access was blocked or unavailable. You can always type the 4-digit code on the poster instead.",
          );
        }
      }
    };

    void startCamera();
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [open, onDetected]);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-sm overflow-hidden rounded-[28px] border border-white/15 bg-[#131720] p-0 text-[#F5F7FA] shadow-2xl"
    >
      <div className="flex flex-col gap-4 p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <QrCode className="h-5 w-5 text-[#E5B85B]" />
            <div>
              <h2 className="text-base font-bold tracking-tight">
                Scan Doorway QR
              </h2>
              {expectedRoomName && (
                <p className="text-xs text-[#98A2B3]">
                  Looking for {expectedRoomName}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR scanner"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1B202C] text-[#98A2B3] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {cameraError ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-white/10 bg-[#0C0E13] px-5 py-8 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/5 text-[#98A2B3]">
              <CameraOff className="h-6 w-6" />
            </div>
            <p className="text-sm leading-relaxed text-slate-300">
              {cameraError}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="btn-gold mt-1 min-h-11 rounded-xl px-5 text-sm font-bold"
            >
              Use 4-Digit Code
            </button>
          </div>
        ) : (
          <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-white/10 bg-black">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className="h-full w-full object-cover"
            />
            <canvas ref={canvasRef} className="hidden" />

            {/* Clean viewfinder frame with warm-gold corner guides */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
            >
              <div className="relative h-52 w-52 rounded-2xl shadow-[0_0_0_9999px_rgba(12,14,19,0.52)]">
                <span className="absolute left-0 top-0 h-7 w-7 rounded-tl-xl border-l-4 border-t-4 border-[#E5B85B]" />
                <span className="absolute right-0 top-0 h-7 w-7 rounded-tr-xl border-r-4 border-t-4 border-[#E5B85B]" />
                <span className="absolute bottom-0 left-0 h-7 w-7 rounded-bl-xl border-b-4 border-l-4 border-[#E5B85B]" />
                <span className="absolute bottom-0 right-0 h-7 w-7 rounded-br-xl border-b-4 border-r-4 border-[#E5B85B]" />
              </div>
            </div>
          </div>
        )}

        {!cameraError && (
          <p className="text-center text-xs text-[#98A2B3]">{statusText}</p>
        )}
      </div>
    </dialog>
  );
}
