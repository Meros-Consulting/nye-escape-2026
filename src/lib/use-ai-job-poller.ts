"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface ActiveAiJob {
  jobId: string;
  roomSlug: string;
  roomName: string;
  status: "queued" | "running";
  stage: string;
  mode: "replace_all" | "replace_one" | "append";
  replaceTaskId?: string;
}

export interface CompletedAiJobInfo {
  jobId: string;
  roomSlug: string;
  roomName: string;
  mode: "replace_all" | "replace_one" | "append";
  model: string | null;
  puzzleCount: number | null;
}

interface UseAiJobPollerOptions {
  onCompleted: (info: CompletedAiJobInfo) => void | Promise<void>;
  onFailed: (roomName: string, errorMessage: string) => void;
}

/**
 * Tracks one or more background AI puzzle generation jobs per room,
 * polling /api/ai/jobs/[jobId] every 2.2s until completed or failed.
 * Lets hosts switch rooms freely while generation runs in the background.
 */
export function useAiJobPoller({ onCompleted, onFailed }: UseAiJobPollerOptions) {
  const [jobsByRoom, setJobsByRoom] = useState<Record<string, ActiveAiJob>>({});
  const onCompletedRef = useRef(onCompleted);
  const onFailedRef = useRef(onFailed);
  onCompletedRef.current = onCompleted;
  onFailedRef.current = onFailed;

  const trackJob = useCallback((job: ActiveAiJob) => {
    setJobsByRoom((prev) => ({
      ...prev,
      [job.roomSlug]: job,
    }));
  }, []);

  const activeJobsList = Object.values(jobsByRoom);
  const activeCount = activeJobsList.length;

  useEffect(() => {
    if (activeCount === 0) return;

    let cancelled = false;

    const pollOnce = async () => {
      const snapshot = Object.values(jobsByRoom);
      await Promise.all(
        snapshot.map(async (active) => {
          try {
            const res = await fetch(
              `/api/ai/jobs/${encodeURIComponent(active.jobId)}`,
              { cache: "no-store" },
            );
            if (!res.ok || cancelled) return;
            const data = (await res.json()) as {
              job?: {
                id: string;
                status: "queued" | "running" | "completed" | "failed";
                stage: string;
                model: string | null;
                puzzleCount: number | null;
                errorMessage: string | null;
              };
            };
            const job = data.job;
            if (!job || cancelled) return;

            if (job.status === "completed") {
              setJobsByRoom((prev) => {
                const next = { ...prev };
                if (next[active.roomSlug]?.jobId === active.jobId) {
                  delete next[active.roomSlug];
                }
                return next;
              });
              await onCompletedRef.current({
                jobId: active.jobId,
                roomSlug: active.roomSlug,
                roomName: active.roomName,
                mode: active.mode,
                model: job.model,
                puzzleCount: job.puzzleCount,
              });
            } else if (job.status === "failed") {
              setJobsByRoom((prev) => {
                const next = { ...prev };
                if (next[active.roomSlug]?.jobId === active.jobId) {
                  delete next[active.roomSlug];
                }
                return next;
              });
              onFailedRef.current(
                active.roomName,
                job.errorMessage || "AI puzzle generation failed.",
              );
            } else if (
              job.stage !== active.stage ||
              job.status !== active.status
            ) {
              setJobsByRoom((prev) => {
                if (prev[active.roomSlug]?.jobId !== active.jobId) return prev;
                return {
                  ...prev,
                  [active.roomSlug]: {
                    ...prev[active.roomSlug],
                    status: job.status === "running" ? "running" : "queued",
                    stage: job.stage,
                  },
                };
              });
            }
          } catch {
            // Transient poll error — retry on next tick
          }
        }),
      );
    };

    const timer = window.setInterval(() => {
      void pollOnce();
    }, 2200);
    // Also run an immediate check after 900ms so fast jobs feel snappy
    const initial = window.setTimeout(() => {
      void pollOnce();
    }, 900);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.clearTimeout(initial);
    };
  }, [activeCount, jobsByRoom]);

  return {
    jobsByRoom,
    trackJob,
  };
}
