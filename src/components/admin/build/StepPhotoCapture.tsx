"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Expand,
  ImagePlus,
  ListChecks,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { resizeRoomPhoto, type ResizedPhoto } from "@/lib/image-resize";
import { PHOTO_NOTE_CHIPS } from "@/lib/room-build";
import { useAiJobPoller } from "@/lib/use-ai-job-poller";
import type {
  SeedRoom,
  SeedTask,
  StoryArcId,
  TaskDifficulty,
  TaskType,
} from "@/types/game";

const DIFFICULTY_OPTIONS: Array<{
  id: TaskDifficulty;
  label: string;
  desc: string;
}> = [
  { id: "family", label: "Family / Kids", desc: "Bright, direct & playful (8+)" },
  { id: "party", label: "Party Casual", desc: "Brisk 2–4 min social clues" },
  { id: "enthusiast", label: "Enthusiasts", desc: "Cleverer multi-object links" },
];

const TASK_TYPE_LABELS: Record<TaskType, string> = {
  text: "Word / Cipher",
  digits: "Number Code",
  dial_lock: "Tumbler Dial",
  color_sequence: "Color Pad",
  choice: "Choice Cards",
  sequence: "Order Sorter",
  photo_match: "Camera Hunt",
};

interface StepPhotoCaptureProps {
  mode: "supabase" | "solo-demo";
  geminiModel: string;
  storyId?: StoryArcId;
  difficulty: TaskDifficulty;
  onDifficultyChange: (next: TaskDifficulty) => void;
  rooms: SeedRoom[];
  activeRoomSlug: string;
  onSelectRoom: (slug: string) => void;
  onRoomsChange: (updater: (prev: SeedRoom[]) => SeedRoom[]) => void;
  onSaveRoomTasks: (roomId: string, tasks: SeedTask[], roomName: string) => Promise<void>;
  onReloadOverview: () => Promise<void>;
  onNotice: (msg: string | null) => void;
  onError: (msg: string | null) => void;
}

export function StepPhotoCapture({
  mode,
  geminiModel,
  storyId,
  difficulty,
  onDifficultyChange,
  rooms,
  activeRoomSlug,
  onSelectRoom,
  onRoomsChange,
  onSaveRoomTasks,
  onReloadOverview,
  onNotice,
  onError,
}: StepPhotoCaptureProps) {
  const [localPhotosByRoom, setLocalPhotosByRoom] = useState<
    Record<string, ResizedPhoto[]>
  >({});
  const [notesByRoom, setNotesByRoom] = useState<Record<string, string>>({});
  const [photoBusy, setPhotoBusy] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [swappingTaskId, setSwappingTaskId] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [aiStage, setAiStage] = useState("");
  const [dirtyRoomSlugs, setDirtyRoomSlugs] = useState<Record<string, boolean>>({});
  const [savingTasks, setSavingTasks] = useState(false);
  const [mobilePane, setMobilePane] = useState<"photos" | "clues">("photos");
  const [tuningOpen, setTuningOpen] = useState(false);

  const { jobsByRoom, trackJob } = useAiJobPoller({
    onCompleted: async (info) => {
      await onReloadOverview();
      setDirtyRoomSlugs((prev) => ({ ...prev, [info.roomSlug]: false }));
      setMobilePane("clues");
      onNotice(
        info.mode === "replace_one"
          ? `Swapped clue in ${info.roomName} with a fresh AI idea${info.model ? ` (${info.model})` : ""}.`
          : `Generated & saved ${info.puzzleCount ?? "fresh"} clues for ${info.roomName}${info.model ? ` with ${info.model}` : ""}. Review the answers below!`,
      );
    },
    onFailed: (roomName, errMsg) => {
      onError(`${roomName}: ${errMsg}`);
    },
  });

  const activeRoom =
    rooms.find((r) => r.slug === activeRoomSlug) ?? rooms[0] ?? null;

  if (!activeRoom) return null;

  const activeBgJob = jobsByRoom[activeRoom.slug] ?? null;
  const isRoomGenerating = aiBusy || Boolean(activeBgJob);

  const storedPhotoUrls = activeRoom.photoUrls ?? [];
  const localPhotos = localPhotosByRoom[activeRoom.slug] ?? [];
  const totalPhotoCount =
    mode === "supabase" ? storedPhotoUrls.length : localPhotos.length;
  const hostNotes = notesByRoom[activeRoom.slug] ?? "";
  const isDirty = Boolean(dirtyRoomSlugs[activeRoom.slug]);

  const setHostNotes = (value: string) => {
    setNotesByRoom((prev) => ({ ...prev, [activeRoom.slug]: value }));
  };

  const appendNoteChip = (chip: string) => {
    const current = hostNotes.trim();
    if (current.toLowerCase().includes(chip.toLowerCase())) return;
    setHostNotes(current ? `${current}; ${chip}` : chip);
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const remaining = Math.max(0, 6 - totalPhotoCount);
    const files = Array.from(e.target.files || []).slice(0, remaining);
    e.target.value = "";
    if (files.length === 0) return;

    onError(null);
    onNotice(null);
    setPhotoBusy(true);
    try {
      const resized = await Promise.all(files.map((f) => resizeRoomPhoto(f)));

      if (mode === "supabase") {
        const res = await fetch("/api/admin/photos", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            roomId: activeRoom.id,
            roomSlug: activeRoom.slug,
            images: resized.map((p) => ({
              name: p.name,
              mimeType: p.mimeType,
              base64Data: p.base64Data,
            })),
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          photoUrls?: string[];
          error?: string;
        };
        if (!res.ok || !data.photoUrls) {
          onError(data.error || `Photo upload failed (HTTP ${res.status}).`);
          return;
        }
        onRoomsChange((prev) =>
          prev.map((r) =>
            r.id === activeRoom.id ? { ...r, photoUrls: data.photoUrls } : r,
          ),
        );
        onNotice(
          `Uploaded ${resized.length} photo${resized.length === 1 ? "" : "s"} for ${activeRoom.name}.`,
        );
      } else {
        setLocalPhotosByRoom((prev) => ({
          ...prev,
          [activeRoom.slug]: [
            ...(prev[activeRoom.slug] ?? []),
            ...resized,
          ].slice(0, 6),
        }));
        onNotice(
          `Added ${resized.length} photo${resized.length === 1 ? "" : "s"} for ${activeRoom.name}.`,
        );
      }
    } catch {
      onError("Could not process one of the photos. Try taking another shot.");
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleDeleteStoredPhoto = async (photoUrl: string) => {
    if (photoBusy) return;
    const usedByTasks = activeRoom.tasks.filter(
      (t) => t.mediaClue?.photoUrl === photoUrl,
    );
    if (
      usedByTasks.length > 0 &&
      !window.confirm(
        `This photo is used as an Evidence Crop clue by "${usedByTasks[0].title}". Delete it anyway?`,
      )
    ) {
      return;
    }
    onError(null);
    setPhotoBusy(true);
    try {
      const res = await fetch("/api/admin/photos", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomId: activeRoom.id, photoUrl }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        photoUrls?: string[];
        error?: string;
      };
      if (!res.ok || !data.photoUrls) {
        onError(data.error || "Could not remove photo.");
        return;
      }
      onRoomsChange((prev) =>
        prev.map((r) =>
          r.id === activeRoom.id ? { ...r, photoUrls: data.photoUrls } : r,
        ),
      );
    } catch {
      onError("Network error while removing photo.");
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleGenerateDrafts = async () => {
    if (totalPhotoCount === 0 || isRoomGenerating) return;
    setAiBusy(true);
    onError(null);
    onNotice(null);
    setAiStage("Starting AI analysis...");

    try {
      const payload =
        mode === "supabase"
          ? {
              roomId: activeRoom.id,
              roomName: activeRoom.name,
              roomSubtitle: activeRoom.subtitle,
              hostNotes,
              storyId,
              difficulty,
              mode: "replace_all",
              autoSave: true,
              photoUrls: storedPhotoUrls,
            }
          : {
              roomName: activeRoom.name,
              roomSubtitle: activeRoom.subtitle,
              hostNotes,
              storyId,
              difficulty,
              mode: "replace_all",
              images: localPhotos.map((p) => ({
                mimeType: p.mimeType,
                base64Data: p.base64Data,
              })),
            };

      const res = await fetch("/api/ai/generate-puzzles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const rawBody = await res.text();
      let data: {
        queued?: boolean;
        jobId?: string;
        stage?: string;
        model?: string;
        savedToDb?: boolean;
        puzzles?: Array<
          Omit<SeedTask, "id" | "roomSlug" | "sortOrder" | "status"> & {
            needsCountVerification?: boolean;
          }
        >;
        error?: string;
      } = {};

      try {
        data = JSON.parse(rawBody);
      } catch {
        if (res.status === 504 || res.status === 502) {
          onError(
            "The AI took too long on those photos (gateway timeout). Tap Generate again — it usually succeeds right away!",
          );
          return;
        }
        onError(`Server returned ${res.status}. Please try again.`);
        return;
      }

      if (res.status === 202 && data.queued && data.jobId) {
        trackJob({
          jobId: data.jobId,
          roomSlug: activeRoom.slug,
          roomName: activeRoom.name,
          status: "queued",
          stage: data.stage || "Queued for AI analysis...",
          mode: "replace_all",
        });
        onNotice(
          `${activeRoom.name} is generating in the background — feel free to snap photos in another room while it finishes!`,
        );
        return;
      }

      if (!res.ok || !data.puzzles) {
        onError(data.error || `AI drafting failed (HTTP ${res.status}).`);
        return;
      }

      if (data.savedToDb) {
        await onReloadOverview();
        setDirtyRoomSlugs((prev) => ({ ...prev, [activeRoom.slug]: false }));
        setMobilePane("clues");
        onNotice(
          `Generated & saved ${data.puzzles.length} clues for ${activeRoom.name}. Review the answers below!`,
        );
      } else {
        const drafted: SeedTask[] = data.puzzles.map((p, idx) => ({
          id: `draft-${activeRoom.slug}-${Date.now()}-${idx}`,
          roomSlug: activeRoom.slug,
          sortOrder: idx + 1,
          status: "draft",
          title: p.title,
          prompt: p.prompt,
          inputType: p.inputType,
          taskType: p.taskType ?? p.inputType,
          taskConfig: p.taskConfig ?? null,
          mediaClue: p.mediaClue ?? null,
          placeholder: p.placeholder || "",
          formatHint: p.formatHint || "",
          acceptedAnswers: p.acceptedAnswers,
          answerParts: p.answerParts,
          hints: p.hints,
          physicalDependencies: p.needsCountVerification
            ? ["Verify exact count in room", ...p.physicalDependencies]
            : p.physicalDependencies,
        }));
        onRoomsChange((prev) =>
          prev.map((r) =>
            r.slug === activeRoom.slug ? { ...r, tasks: drafted } : r,
          ),
        );
        setDirtyRoomSlugs((prev) => ({ ...prev, [activeRoom.slug]: true }));
        setMobilePane("clues");
        onNotice(
          `Generated ${drafted.length} clues for ${activeRoom.name}. Check each answer below.`,
        );
      }
    } catch (err) {
      onError(
        err instanceof Error
          ? `Request failed: ${err.message}`
          : "Network error while contacting AI.",
      );
    } finally {
      setAiBusy(false);
      setAiStage("");
    }
  };

  const handleSwapSingleTask = async (task: SeedTask) => {
    if (totalPhotoCount === 0 || aiBusy || swappingTaskId) return;
    setSwappingTaskId(task.id);
    onError(null);
    onNotice(null);
    try {
      const payload =
        mode === "supabase"
          ? {
              roomId: activeRoom.id,
              roomName: activeRoom.name,
              roomSubtitle: activeRoom.subtitle,
              hostNotes,
              storyId,
              difficulty,
              mode: "replace_one",
              replaceTaskId: task.id,
              existingTitles: activeRoom.tasks
                .filter((t) => t.id !== task.id)
                .map((t) => t.title),
              autoSave: true,
              photoUrls: storedPhotoUrls,
            }
          : {
              roomName: activeRoom.name,
              roomSubtitle: activeRoom.subtitle,
              hostNotes,
              storyId,
              difficulty,
              mode: "replace_one",
              existingTitles: activeRoom.tasks
                .filter((t) => t.id !== task.id)
                .map((t) => t.title),
              images: localPhotos.map((p) => ({
                mimeType: p.mimeType,
                base64Data: p.base64Data,
              })),
            };

      const res = await fetch("/api/ai/generate-puzzles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        queued?: boolean;
        jobId?: string;
        stage?: string;
        savedToDb?: boolean;
        puzzles?: Array<
          Omit<SeedTask, "id" | "roomSlug" | "sortOrder" | "status"> & {
            needsCountVerification?: boolean;
          }
        >;
        error?: string;
      };
      if (res.status === 202 && data.queued && data.jobId) {
        trackJob({
          jobId: data.jobId,
          roomSlug: activeRoom.slug,
          roomName: activeRoom.name,
          status: "queued",
          stage: data.stage || `Swapping "${task.title}"...`,
          mode: "replace_one",
          replaceTaskId: task.id,
        });
        onNotice(`Swapping "${task.title}" in the background...`);
        return;
      }
      if (!res.ok || !data.puzzles?.[0]) {
        onError(data.error || "Could not swap clue with AI.");
        return;
      }
      if (data.savedToDb) {
        await onReloadOverview();
        onNotice(`Swapped "${task.title}" with a fresh AI clue.`);
      } else {
        const p = data.puzzles[0];
        updateTask(task.id, {
          title: p.title,
          prompt: p.prompt,
          inputType: p.inputType,
          taskType: p.taskType ?? p.inputType,
          taskConfig: p.taskConfig ?? null,
          mediaClue: p.mediaClue ?? null,
          placeholder: p.placeholder || "",
          formatHint: p.formatHint || "",
          acceptedAnswers: p.acceptedAnswers,
          answerParts: p.answerParts,
          hints: p.hints,
          physicalDependencies: p.needsCountVerification
            ? ["Verify exact count in room", ...p.physicalDependencies]
            : p.physicalDependencies,
        });
        onNotice(`Swapped "${task.title}" with a fresh AI clue.`);
      }
    } catch {
      onError("Network error while swapping clue.");
    } finally {
      setSwappingTaskId(null);
    }
  };

  const updateTask = (taskId: string, patch: Partial<SeedTask>) => {
    onRoomsChange((prev) =>
      prev.map((r) =>
        r.slug === activeRoom.slug
          ? {
              ...r,
              tasks: r.tasks.map((t) =>
                t.id === taskId ? { ...t, ...patch } : t,
              ),
            }
          : r,
      ),
    );
    setDirtyRoomSlugs((prev) => ({ ...prev, [activeRoom.slug]: true }));
  };

  const deleteTask = (taskId: string) => {
    onRoomsChange((prev) =>
      prev.map((r) =>
        r.slug === activeRoom.slug
          ? { ...r, tasks: r.tasks.filter((t) => t.id !== taskId) }
          : r,
      ),
    );
    setDirtyRoomSlugs((prev) => ({ ...prev, [activeRoom.slug]: true }));
  };

  const addManualTask = () => {
    const nextIdx = activeRoom.tasks.length + 1;
    const newTask: SeedTask = {
      id: `manual-${activeRoom.slug}-${Date.now()}`,
      roomSlug: activeRoom.slug,
      sortOrder: nextIdx,
      status: "draft",
      title: `${activeRoom.name} Clue ${nextIdx}`,
      prompt: "",
      inputType: "text",
      placeholder: "Type answer",
      formatHint: "Word or number",
      acceptedAnswers: [],
      answerParts: [],
      hints: [
        { tier: 1, text: "Look around eye level.", penaltySeconds: 0 },
        { tier: 2, text: "Check near the main focal point.", penaltySeconds: 30 },
        { tier: 3, text: "Ask the host for a nudge.", penaltySeconds: 60 },
      ],
      physicalDependencies: [],
    };
    onRoomsChange((prev) =>
      prev.map((r) =>
        r.slug === activeRoom.slug
          ? { ...r, tasks: [...r.tasks, newTask] }
          : r,
      ),
    );
    setDirtyRoomSlugs((prev) => ({ ...prev, [activeRoom.slug]: true }));
    setMobilePane("clues");
  };

  const handleSaveEdits = async () => {
    setSavingTasks(true);
    try {
      await onSaveRoomTasks(activeRoom.id, activeRoom.tasks, activeRoom.name);
      setDirtyRoomSlugs((prev) => ({ ...prev, [activeRoom.slug]: false }));
    } finally {
      setSavingTasks(false);
    }
  };

  const currentDifficultyLabel =
    DIFFICULTY_OPTIONS.find((opt) => opt.id === difficulty)?.label ?? "Party Casual";

  return (
    <div className="flex flex-col gap-4">
      {/* Room Walk Progress Strip */}
      <section className="rounded-2xl border border-white/10 bg-[#141821] p-3">
        <div className="mb-2 flex items-center justify-between px-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#98A2B3]">
            Room Walk Progress
          </span>
          <span className="text-[11px] font-semibold text-[#34D399]">
            {rooms.filter((r) => r.tasks.length > 0).length} / {rooms.length} rooms have clues
          </span>
        </div>
        <div className="scrollbar-dark flex gap-2 overflow-x-auto pb-1">
          {rooms.map((room, idx) => {
            const isSelected = room.slug === activeRoom.slug;
            const hasClues = room.tasks.length > 0;
            const roomBgJob = jobsByRoom[room.slug];
            const photoCount =
              mode === "supabase"
                ? (room.photoUrls?.length ?? 0)
                : (localPhotosByRoom[room.slug]?.length ?? 0);
            return (
              <button
                key={room.slug}
                type="button"
                onClick={() => onSelectRoom(room.slug)}
                className={`flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-left transition ${
                  isSelected
                    ? "border-[#E5B85B] bg-[#1B202C]"
                    : hasClues
                      ? "border-[#34D399]/30 bg-[#0C0E13]"
                      : "border-white/10 bg-[#0C0E13] hover:border-white/20"
                }`}
              >
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
                    roomBgJob
                      ? "bg-[#E5B85B]/20 text-[#E5B85B]"
                      : hasClues
                        ? "bg-[#34D399]/20 text-[#34D399]"
                        : isSelected
                          ? "bg-[#E5B85B] text-[#14110A]"
                          : "bg-white/10 text-[#98A2B3]"
                  }`}
                >
                  {roomBgJob ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : hasClues ? (
                    <Check className="h-3 w-3" />
                  ) : (
                    idx + 1
                  )}
                </span>
                <div>
                  <div className="whitespace-nowrap text-xs font-bold text-[#F5F7FA]">
                    {room.name}
                  </div>
                  <div className="whitespace-nowrap text-[10px] text-[#98A2B3]">
                    {roomBgJob
                      ? "Generating..."
                      : `${photoCount} photo${photoCount === 1 ? "" : "s"} · ${room.tasks.length} clue${room.tasks.length === 1 ? "" : "s"}`}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Mobile Tab Switcher: Photos & AI vs Clues (keeps both above the fold on phones) */}
      <div
        role="tablist"
        aria-label={`${activeRoom.name} workspace`}
        className="grid grid-cols-2 gap-1.5 rounded-2xl border border-white/10 bg-[#141821] p-1.5 lg:hidden"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === "photos"}
          onClick={() => setMobilePane("photos")}
          className={`flex h-10 items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition ${
            mobilePane === "photos"
              ? "bg-[#1B202C] text-[#F5F7FA] ring-1 ring-[#E5B85B]/50"
              : "text-[#98A2B3] hover:text-white"
          }`}
        >
          <Camera className="h-3.5 w-3.5 text-[#E5B85B]" />
          Photos &amp; AI ({totalPhotoCount})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === "clues"}
          onClick={() => setMobilePane("clues")}
          className={`flex h-10 items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition ${
            mobilePane === "clues"
              ? "bg-[#1B202C] text-[#F5F7FA] ring-1 ring-[#E5B85B]/50"
              : "text-[#98A2B3] hover:text-white"
          }`}
        >
          <ListChecks className="h-3.5 w-3.5 text-[#34D399]" />
          Clues ({activeRoom.tasks.length})
          {isDirty && (
            <span className="h-2 w-2 rounded-full bg-[#E5B85B]" title="Unsaved edits" />
          )}
        </button>
      </div>

      {/* Desktop 2-Column Split (Photos left, Clues right) / Mobile Tabbed Panes */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[410px_1fr] lg:items-start">
        {/* LEFT COLUMN: Camera / Upload Card for Active Room */}
        <section
          className={`${
            mobilePane === "photos" ? "block" : "hidden lg:block"
          } rounded-[24px] border border-white/10 bg-[#141821] p-4 sm:p-5 lg:sticky lg:top-[120px]`}
        >
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#E5B85B]">
                <Sparkles className="h-3.5 w-3.5" />
                {activeRoom.name} · Photo Capture
              </div>
              <h2 className="mt-0.5 text-base font-bold tracking-tight sm:text-lg">
                Snap 2–4 photos of {activeRoom.name}
              </h2>
            </div>
            <span className="font-mono-tabular rounded-full border border-white/10 bg-[#0C0E13] px-2.5 py-0.5 text-xs font-semibold text-[#CBD5E1]">
              {totalPhotoCount} / 6
            </span>
          </div>

          <p className="mb-3.5 text-xs leading-relaxed text-[#98A2B3]">
            1–2 wide doorway shots + 1–2 close-ups of shelves, art, or appliances.
            {activeRoom.subtitle ? ` Focus: ${activeRoom.subtitle}.` : ""}
          </p>

          {/* Mobile-first Camera + Gallery buttons */}
          <div className="mb-3.5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <label
              className={`flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#E5B85B]/45 bg-[#E5B85B]/12 px-3.5 text-xs font-bold text-[#F5E0A8] transition hover:bg-[#E5B85B]/20 ${
                photoBusy || totalPhotoCount >= 6 ? "pointer-events-none opacity-50" : ""
              }`}
            >
              <Camera className="h-4 w-4 shrink-0 text-[#E5B85B]" />
              {photoBusy ? "Processing..." : "Take Photo"}
              <input
                type="file"
                accept="image/*"
                capture="environment"
                disabled={photoBusy || totalPhotoCount >= 6}
                onChange={handlePhotoSelect}
                className="hidden"
              />
            </label>

            <label
              className={`flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#1B202C] px-3.5 text-xs font-semibold text-[#F5F7FA] transition hover:border-white/30 ${
                photoBusy || totalPhotoCount >= 6 ? "pointer-events-none opacity-50" : ""
              }`}
            >
              <ImagePlus className="h-4 w-4 shrink-0 text-[#98A2B3]" />
              Photo Library
              <input
                type="file"
                accept="image/*"
                multiple
                disabled={photoBusy || totalPhotoCount >= 6}
                onChange={handlePhotoSelect}
                className="hidden"
              />
            </label>
          </div>

          {/* Thumbnails */}
          {mode === "supabase" && storedPhotoUrls.length > 0 && (
            <div className="mb-3.5 grid grid-cols-3 gap-2">
              {storedPhotoUrls.map((url, idx) => (
                <div
                  key={url}
                  className="relative aspect-[4/3] overflow-hidden rounded-xl border border-white/15 bg-[#0C0E13]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={url}
                    alt={`${activeRoom.name} photo ${idx + 1}`}
                    onClick={() => setLightboxUrl(url)}
                    className="h-full w-full cursor-zoom-in object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setLightboxUrl(url)}
                    aria-label="Zoom photo"
                    className="absolute bottom-1 left-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-white hover:bg-black"
                  >
                    <Expand className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    disabled={photoBusy}
                    onClick={() => void handleDeleteStoredPhoto(url)}
                    aria-label="Remove photo"
                    className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/75 text-white hover:bg-red-600"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {mode !== "supabase" && localPhotos.length > 0 && (
            <div className="mb-3.5 grid grid-cols-3 gap-2">
              {localPhotos.map((p, idx) => (
                <div
                  key={`${p.name}-${idx}`}
                  className="relative aspect-[4/3] overflow-hidden rounded-xl border border-white/15 bg-[#0C0E13]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={p.previewUrl}
                    alt={p.name}
                    onClick={() => setLightboxUrl(p.previewUrl)}
                    className="h-full w-full cursor-zoom-in object-cover"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setLocalPhotosByRoom((prev) => ({
                        ...prev,
                        [activeRoom.slug]: (prev[activeRoom.slug] ?? []).filter(
                          (_, i) => i !== idx,
                        ),
                      }))
                    }
                    aria-label="Remove photo"
                    className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/75 text-white hover:bg-red-600"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Collapsible AI Tuning (Difficulty + Notes) so Generate stays above the fold */}
          <div className="mb-3.5 rounded-xl border border-white/10 bg-[#0C0E13]/80">
            <button
              type="button"
              aria-expanded={tuningOpen}
              onClick={() => setTuningOpen((v) => !v)}
              className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-xs"
            >
              <span className="flex min-w-0 items-center gap-2 text-[#CBD5E1]">
                <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-[#E5B85B]" />
                <span className="truncate font-semibold">
                  {currentDifficultyLabel}
                  {hostNotes.trim() ? " · Custom notes added" : " · AI tuning & notes"}
                </span>
              </span>
              {tuningOpen ? (
                <ChevronUp className="h-4 w-4 shrink-0 text-[#98A2B3]" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0 text-[#98A2B3]" />
              )}
            </button>

            {tuningOpen && (
              <div className="flex flex-col gap-3 border-t border-white/8 p-3">
                <div>
                  <div className="mb-1.5 text-[11px] font-semibold text-[#98A2B3]">
                    Puzzle difficulty &amp; vibe:
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {DIFFICULTY_OPTIONS.map((opt) => {
                      const selected = difficulty === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onDifficultyChange(opt.id)}
                          className={`rounded-xl border px-2.5 py-2 text-left transition ${
                            selected
                              ? "border-[#E5B85B]/60 bg-[#E5B85B]/12 text-[#F5F7FA]"
                              : "border-white/10 bg-[#141821] text-[#98A2B3] hover:border-white/25"
                          }`}
                        >
                          <div className="text-[11px] font-bold">{opt.label}</div>
                          <div className="mt-0.5 text-[10px] leading-tight text-[#98A2B3]">
                            {opt.desc}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="room-host-notes"
                    className="mb-1.5 block text-[11px] font-semibold text-[#98A2B3]"
                  >
                    Optional guidance for the AI:
                  </label>
                  <input
                    id="room-host-notes"
                    type="text"
                    value={hostNotes}
                    onChange={(e) => setHostNotes(e.target.value)}
                    placeholder="e.g. Ignore dining table — focus on bookshelf"
                    className="h-10 w-full rounded-xl border border-white/10 bg-[#141821] px-3 text-xs text-[#F5F7FA] placeholder:text-[#667085] focus:border-[#E5B85B] focus:outline-none"
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {PHOTO_NOTE_CHIPS.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => appendNoteChip(chip)}
                        className="rounded-full border border-white/10 bg-[#141821] px-2.5 py-1 text-[10px] text-[#98A2B3] transition hover:border-[#E5B85B]/40 hover:text-[#F5F7FA]"
                      >
                        + {chip}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Generate CTA */}
          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={totalPhotoCount === 0 || isRoomGenerating || photoBusy}
              onClick={() => void handleGenerateDrafts()}
              className="btn-gold inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-xs font-bold sm:text-sm"
            >
              {isRoomGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {activeBgJob?.stage || aiStage || "Generating Clues..."}
                </>
              ) : activeRoom.tasks.length > 0 ? (
                <>
                  <RefreshCw className="h-4 w-4" />
                  Regenerate {activeRoom.name} Clues
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Generate 3–5 Clues from Photos
                </>
              )}
            </button>
            <div className="flex items-center justify-between text-[11px] text-[#667085]">
              <span>
                {totalPhotoCount === 0
                  ? "Add at least 1 photo to enable AI drafting"
                  : `Powered by ${geminiModel}`}
              </span>
              <button
                type="button"
                onClick={addManualTask}
                className="font-semibold text-[#E5B85B] hover:underline lg:hidden"
              >
                Or add manual clue →
              </button>
            </div>
          </div>
        </section>

        {/* RIGHT COLUMN: Drafted / Editable Clues for Active Room */}
        <section
          className={`${
            mobilePane === "clues" ? "block" : "hidden lg:block"
          } rounded-[24px] border border-white/10 bg-[#141821] p-4 sm:p-5`}
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#E5B85B]">
                {activeRoom.name} Clues ({activeRoom.tasks.length})
              </div>
              <p className="mt-0.5 text-xs text-[#98A2B3]">
                Verify each prompt and accepted answer while standing in the room.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={addManualTask}
                className="inline-flex h-9 items-center gap-1 whitespace-nowrap rounded-xl border border-[#E5B85B]/35 bg-[#E5B85B]/10 px-3 text-xs font-bold text-[#F5E0A8] transition hover:bg-[#E5B85B]/20"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Manual Clue
              </button>
              {isDirty && (
                <button
                  type="button"
                  disabled={savingTasks}
                  onClick={() => void handleSaveEdits()}
                  className="btn-gold inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 text-xs font-bold"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingTasks ? "Saving..." : "Save Edits"}
                </button>
              )}
            </div>
          </div>

          {activeRoom.tasks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/15 bg-[#0C0E13]/60 p-8 text-center">
              <Camera className="mx-auto mb-2.5 h-7 w-7 text-[#667085]" />
              <p className="text-sm font-semibold text-[#CBD5E1]">
                No clues drafted for {activeRoom.name} yet
              </p>
              <p className="mt-1 text-xs text-[#98A2B3]">
                Snap 2–4 photos to draft with AI, or tap{" "}
                <strong>Add Manual Clue</strong> above.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {activeRoom.tasks.map((task, idx) => (
                <div
                  key={task.id}
                  className="rounded-2xl border border-white/10 bg-[#0C0E13] p-3.5 sm:p-4"
                >
                  {/* Row 1: Number badge + Full-width editable title (never squeezed on mobile) */}
                  <div className="mb-2 flex items-center gap-2">
                    <span className="font-mono-tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#1B202C] text-xs font-bold text-[#E5B85B]">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <input
                      type="text"
                      aria-label={`Clue ${idx + 1} title`}
                      value={task.title}
                      onChange={(e) =>
                        updateTask(task.id, { title: e.target.value })
                      }
                      placeholder="Clue title..."
                      className="h-8 min-w-0 flex-1 rounded-lg border border-white/8 bg-[#141821]/60 px-2.5 text-sm font-bold text-[#F5F7FA] focus:border-[#E5B85B] focus:bg-[#141821] focus:outline-none"
                    />
                  </div>

                  {/* Row 2: Type badges + Swap / Delete actions */}
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full border border-[#E5B85B]/30 bg-[#E5B85B]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#E5B85B]">
                        {TASK_TYPE_LABELS[task.taskType ?? task.inputType ?? "text"]}
                      </span>
                      {task.mediaClue && (
                        <span className="rounded-full border border-[#34D399]/30 bg-[#34D399]/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#34D399]">
                          Photo Crop
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={totalPhotoCount === 0 || aiBusy || Boolean(swappingTaskId)}
                        onClick={() => void handleSwapSingleTask(task)}
                        title="Swap this single clue with a fresh AI idea"
                        className="inline-flex h-7 items-center gap-1 rounded-lg border border-white/10 bg-[#1B202C] px-2 text-[11px] font-semibold text-[#98A2B3] hover:border-[#E5B85B]/40 hover:text-white disabled:opacity-40"
                      >
                        {swappingTaskId === task.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <RefreshCw className="h-3 w-3" />
                        )}
                        Swap
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteTask(task.id)}
                        aria-label="Delete clue"
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#98A2B3] hover:bg-white/5 hover:text-[#FCA5A5]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={3}
                    value={task.prompt}
                    onChange={(e) =>
                      updateTask(task.id, { prompt: e.target.value })
                    }
                    placeholder="Write the puzzle prompt guests will read..."
                    className="textarea-autogrow scrollbar-dark mb-3 min-h-[76px] w-full rounded-xl border border-white/10 bg-[#141821] p-3 text-xs leading-relaxed text-[#CBD5E1] focus:border-[#E5B85B] focus:outline-none"
                  />

                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-semibold uppercase tracking-wider text-[#667085]">
                      Accepted Answers (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={task.acceptedAnswers.join(", ")}
                      onChange={(e) =>
                        updateTask(task.id, {
                          acceptedAnswers: e.target.value
                            .split(",")
                            .map((s) => s.trim())
                            .filter(Boolean),
                        })
                      }
                      placeholder="e.g. 1984, nineteen eighty four"
                      className="font-mono-tabular h-9 w-full rounded-xl border border-white/10 bg-[#141821] px-3 text-xs text-[#34D399] focus:border-[#E5B85B] focus:outline-none"
                    />
                  </div>

                  {task.physicalDependencies.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {task.physicalDependencies.map((dep) => (
                        <span
                          key={dep}
                          className="inline-flex items-center gap-1 rounded-md bg-[#E5B85B]/10 px-2 py-0.5 text-[11px] text-[#E5B85B]"
                        >
                          <AlertTriangle className="h-3 w-3 shrink-0" />
                          {dep}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {isDirty && (
            <div className="sticky bottom-20 z-20 mt-4 flex items-center justify-between gap-3 rounded-2xl border border-[#E5B85B]/45 bg-[#1B202C]/95 px-4 py-2.5 shadow-xl backdrop-blur">
              <span className="text-xs font-semibold text-[#F5E0A8]">
                You have unsaved edits in {activeRoom.name}
              </span>
              <button
                type="button"
                disabled={savingTasks}
                onClick={() => void handleSaveEdits()}
                className="btn-gold inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold"
              >
                <Save className="h-3.5 w-3.5" />
                {savingTasks ? "Saving..." : "Save Edits"}
              </button>
            </div>
          )}
        </section>
      </div>
      {/* Tap-to-Zoom Photo Lightbox */}
      {lightboxUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Room photo preview"
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[88vh] max-w-3xl overflow-hidden rounded-2xl border border-white/15 bg-[#0C0E13] shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              aria-label="Close photo preview"
              className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/75 text-white hover:bg-black"
            >
              <X className="h-4 w-4" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxUrl}
              alt="Full-size room photo"
              className="max-h-[85vh] w-auto object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
