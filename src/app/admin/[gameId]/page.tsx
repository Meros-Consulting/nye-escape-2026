"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import {
  AlertTriangle,
  ArrowLeft,
  BellRing,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  ImagePlus,
  LogOut,
  Plus,
  Printer,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  Unlock,
} from "lucide-react";
import { STORY_ARC_LIST } from "@/data/stories";
import { resizeRoomPhoto, type ResizedPhoto } from "@/lib/image-resize";
import { buildGameLobbyUrl, buildRoomEnterUrl } from "@/lib/qr";
import { getStoryArc } from "@/lib/story-engine";
import { useAiJobPoller } from "@/lib/use-ai-job-poller";
import type { GameStatus, SeedRoom, SeedTask, StoryArcId } from "@/types/game";

interface AdminOverview {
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
  game: {
    id: string;
    slug: string;
    joinCode: string;
    title: string;
    status: GameStatus;
    defaultStoryId?: StoryArcId;
    broadcast: string | null;
    endAt: string | null;
  };
  rooms: SeedRoom[];
  teams: Array<{
    id: string;
    code: string;
    name: string;
    story_id?: string | null;
    current_room_slug: string | null;
    current_room_unlocked: boolean;
    visited_rooms: string[];
  }>;
  helpRequests: Array<{
    id: string;
    team_id: string;
    room_slug: string | null;
    created_at: string;
  }>;
}

type AdminTab = "rooms" | "live" | "check";

const CHECKLIST_STORAGE_KEY = "nye_escape_pregame_checks_v1";

export default function HostGameConsolePage({
  params,
}: {
  params: Promise<{ gameId: string }>;
}) {
  const { gameId } = use(params);
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const [tab, setTab] = useState<AdminTab>("rooms");
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [selectedSlug, setSelectedSlug] = useState("");
  const [roomsDraft, setRoomsDraft] = useState<SeedRoom[]>([]);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [newRoomName, setNewRoomName] = useState("");
  const [addingRoom, setAddingRoom] = useState(false);

  // AI Photo Drafting state
  const [localPhotosByRoom, setLocalPhotosByRoom] = useState<
    Record<string, ResizedPhoto[]>
  >({});
  const [photoBusy, setPhotoBusy] = useState(false);
  const [hostNotes, setHostNotes] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const { jobsByRoom, trackJob } = useAiJobPoller({
    onCompleted: async (info) => {
      await loadOverview();
      setStatusNotice(
        `Drafted & stored ${info.puzzleCount ?? "fresh"} challenges for ${info.roomName}${info.model ? ` with ${info.model}` : ""}. Review, publish, and save when ready.`,
      );
    },
    onFailed: (roomName, errMsg) => {
      setAiError(`${roomName}: ${errMsg}`);
    },
  });

  // Live Control state
  const [broadcastInput, setBroadcastInput] = useState("");
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [qrSvg, setQrSvg] = useState("");

  const loadOverview = useCallback(async () => {
    const res = await fetch(
      `/api/admin/overview?gameId=${encodeURIComponent(gameId)}`,
    );
    if (res.status === 401) {
      router.replace(`/admin/login?next=${encodeURIComponent(`/admin/${gameId}`)}`);
      return;
    }
    if (res.status === 403) {
      setLoadError("You do not have permission to manage this escape.");
      setLoading(false);
      return;
    }
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      setLoadError(err.error || "Could not load escape.");
      setLoading(false);
      return;
    }
    const data = (await res.json()) as AdminOverview;
    setOverview(data);
    setRoomsDraft(data.rooms);
    setSelectedSlug((prev) =>
      prev && data.rooms.some((r) => r.slug === prev)
        ? prev
        : data.rooms[0]?.slug || "",
    );
    setBroadcastInput(data.game.broadcast || "");
    setLoadError(null);
    setLoading(false);
  }, [gameId, router]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(`${CHECKLIST_STORAGE_KEY}_${gameId}`);
      if (saved) setCheckedItems(JSON.parse(saved));
    } catch {
      // ignore
    }
    void loadOverview();
  }, [gameId, loadOverview]);

  const activeRoom =
    roomsDraft.find((r) => r.slug === selectedSlug) ?? roomsDraft[0] ?? null;

  useEffect(() => {
    if (!activeRoom || !overview) return;
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://nye-escape.netlify.app";
    const url = buildRoomEnterUrl(
      origin,
      activeRoom.slug,
      activeRoom.qrToken,
      overview.game.slug,
    );
    void QRCode.toString(url, {
      type: "svg",
      margin: 1,
      color: { dark: "#0C0E13", light: "#FFFFFF" },
    }).then(setQrSvg);
  }, [activeRoom, overview]);

  const handleLogout = async () => {
    await fetch("/api/admin/auth/signout", { method: "POST" });
    router.replace("/admin/login");
  };

  const handleCopyGuestLink = async () => {
    if (!overview) return;
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    const url = buildGameLobbyUrl(origin, overview.game.slug);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setStatusNotice(`Guest Lobby URL: ${url}`);
    }
  };

  const handleAddRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoomName.trim() || addingRoom) return;
    setAddingRoom(true);
    try {
      await sendAdminAction(
        { action: "add_room", name: newRoomName.trim() },
        `Added room "${newRoomName.trim()}".`,
      );
      setNewRoomName("");
    } finally {
      setAddingRoom(false);
    }
  };

  const storedPhotoUrls = activeRoom?.photoUrls ?? [];
  const localPhotos = activeRoom ? localPhotosByRoom[activeRoom.slug] ?? [] : [];
  const totalPhotoCount =
    overview?.mode === "supabase" ? storedPhotoUrls.length : localPhotos.length;

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 6);
    e.target.value = "";
    if (!activeRoom || files.length === 0) return;

    setAiError(null);
    setPhotoBusy(true);
    try {
      const resized = await Promise.all(files.map((f) => resizeRoomPhoto(f)));

      if (overview?.mode === "supabase") {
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
          setAiError(data.error || `Photo upload failed (HTTP ${res.status}).`);
          return;
        }
        setRoomsDraft((prev) =>
          prev.map((r) =>
            r.id === activeRoom.id ? { ...r, photoUrls: data.photoUrls } : r,
          ),
        );
        setStatusNotice(
          `Stored ${resized.length} photo${resized.length === 1 ? "" : "s"} for ${activeRoom.name}.`,
        );
      } else {
        setLocalPhotosByRoom((prev) => ({
          ...prev,
          [activeRoom.slug]: [...(prev[activeRoom.slug] ?? []), ...resized].slice(
            0,
            6,
          ),
        }));
      }
    } catch {
      setAiError("Could not process or upload one of the selected photos.");
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleDeleteStoredPhoto = async (photoUrl: string) => {
    if (!activeRoom || photoBusy) return;
    setAiError(null);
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
        setAiError(data.error || "Could not remove photo.");
        return;
      }
      setRoomsDraft((prev) =>
        prev.map((r) =>
          r.id === activeRoom.id ? { ...r, photoUrls: data.photoUrls } : r,
        ),
      );
      setStatusNotice(`Removed photo from ${activeRoom.name}.`);
    } catch {
      setAiError("Network error while removing photo.");
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleGenerateDrafts = async () => {
    if (!activeRoom || totalPhotoCount === 0 || aiBusy) return;
    setAiBusy(true);
    setAiError(null);
    try {
      const payload =
        overview?.mode === "supabase"
          ? {
              roomId: activeRoom.id,
              roomName: activeRoom.name,
              roomSubtitle: activeRoom.subtitle,
              hostNotes,
              autoSave: true,
              photoUrls: storedPhotoUrls,
            }
          : {
              roomName: activeRoom.name,
              roomSubtitle: activeRoom.subtitle,
              hostNotes,
              storyId: overview?.game.defaultStoryId,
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
        // Non-JSON response (e.g. Netlify 502/504 timeout or 413 payload limit)
        if (res.status === 504 || res.status === 502) {
          setAiError(
            "The AI took too long on those photos (server timeout). Tap Draft again — it usually succeeds right away!",
          );
          return;
        }
        if (res.status === 413) {
          setAiError("Photos were too large to upload together. Try 2–3 photos at a time.");
          return;
        }
        setAiError(`Server returned ${res.status}. Please try again.`);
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
        setStatusNotice(
          `${activeRoom.name} is drafting in the background — you can switch rooms while it finishes.`,
        );
        return;
      }

      if (!res.ok || !data.puzzles) {
        setAiError(data.error || `AI drafting failed (HTTP ${res.status}).`);
        return;
      }

      if (data.savedToDb) {
        await loadOverview();
        setStatusNotice(
          `Drafted & stored ${data.puzzles.length} challenges in Supabase with ${data.model}. Review, publish, and save when ready.`,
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
            ? ["⚠ Verify exact count in room", ...p.physicalDependencies]
            : p.physicalDependencies,
        }));

        setRoomsDraft((prev) =>
          prev.map((r) =>
            r.slug === activeRoom.slug ? { ...r, tasks: drafted } : r,
          ),
        );
        setStatusNotice(
          `Drafted ${drafted.length} puzzles with ${data.model}. Verify in room and click Save Room Tasks.`,
        );
      }
    } catch (err) {
      setAiError(
        err instanceof Error
          ? `Request failed: ${err.message}`
          : "Network error while contacting Gemini.",
      );
    } finally {
      setAiBusy(false);
    }
  };

  const toggleTaskPublished = (taskId: string) => {
    if (!activeRoom) return;
    const updatedTasks = activeRoom.tasks.map((t) =>
      t.id === taskId
        ? {
            ...t,
            status: (t.status === "published" ? "draft" : "published") as
              | "draft"
              | "published",
          }
        : t,
    );
    setRoomsDraft((prev) =>
      prev.map((r) =>
        r.slug === activeRoom.slug ? { ...r, tasks: updatedTasks } : r,
      ),
    );
    if (overview?.mode === "supabase") {
      void sendAdminAction(
        {
          action: "save_room_tasks",
          roomId: activeRoom.id,
          tasks: updatedTasks,
        },
        `Updated publish status for ${activeRoom.name}.`,
      );
    }
  };

  const updateTask = (taskId: string, patch: Partial<SeedTask>) => {
    if (!activeRoom) return;
    setRoomsDraft((prev) =>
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
  };

  const deleteTask = (taskId: string) => {
    if (!activeRoom) return;
    setRoomsDraft((prev) =>
      prev.map((r) =>
        r.slug === activeRoom.slug
          ? { ...r, tasks: r.tasks.filter((t) => t.id !== taskId) }
          : r,
      ),
    );
  };

  const addManualTask = () => {
    if (!activeRoom) return;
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
    setRoomsDraft((prev) =>
      prev.map((r) =>
        r.slug === activeRoom.slug
          ? { ...r, tasks: [...r.tasks, newTask] }
          : r,
      ),
    );
  };

  const updateTaskAnswers = (taskId: string, csv: string) => {
    const list = csv
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    updateTask(taskId, { acceptedAnswers: list });
  };

  const sendAdminAction = async (
    payload: Record<string, unknown>,
    successMsg: string,
  ) => {
    setStatusNotice(null);
    setAiError(null);
    const res = await fetch("/api/admin/action", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, gameId }),
    });
    if (res.ok) {
      setStatusNotice(successMsg);
      await loadOverview();
    } else {
      const errData = (await res.json().catch(() => ({}))) as { error?: string };
      setAiError(errData.error || `Action failed (HTTP ${res.status}).`);
    }
  };

  const togglePreGameCheck = (key: string) => {
    setCheckedItems((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        window.localStorage.setItem(
          `${CHECKLIST_STORAGE_KEY}_${gameId}`,
          JSON.stringify(next),
        );
      } catch {
        // ignore
      }
      return next;
    });
  };

  if (loading) {
    return (
      <main className="flex min-h-dvh items-center justify-center text-sm text-[#98A2B3]">
        Loading escape console...
      </main>
    );
  }

  if (loadError || !overview) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-5 text-center">
        <p className="text-sm text-[#FCA5A5]">{loadError || "Escape not found."}</p>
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

  return (
    <div className="flex min-h-dvh flex-col bg-[#0C0E13] text-[#F5F7FA]">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#141821]/95 px-4 py-2.5 backdrop-blur sm:px-6 sm:py-3">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              href="/admin"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#1B202C] text-[#98A2B3] hover:text-white sm:h-9 sm:w-9"
              title="All Escapes"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E5B85B]/40 bg-[#E5B85B]/15 text-[#E5B85B] sm:flex">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold tracking-tight">
                {overview.game.title}
              </div>
              <div className="flex items-center gap-2 text-[11px] text-[#98A2B3]">
                <span className="whitespace-nowrap">
                  Code:{" "}
                  <strong className="font-mono-tabular text-[#E5B85B]">
                    {overview.game.joinCode || "—"}
                  </strong>
                </span>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => void handleCopyGuestLink()}
                  className="inline-flex items-center gap-1 whitespace-nowrap text-[#98A2B3] hover:text-white"
                >
                  {copiedLink ? (
                    <>
                      <Check className="h-3 w-3 text-[#34D399]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Guest Link
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 lg:order-3">
            <span className="hidden items-center gap-1.5 rounded-full bg-[#34D399]/15 px-3 py-1.5 text-xs font-semibold text-[#34D399] xl:inline-flex">
              <Unlock className="h-3.5 w-3.5" />
              {overview.host?.email || "Host"}
            </span>
            <Link
              href={`/g/${overview.game.slug}/leaderboard`}
              target="_blank"
              className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/10 bg-[#1B202C] px-2.5 text-xs font-semibold text-[#F5F7FA] hover:border-white/20 sm:h-9 sm:px-3"
            >
              <span className="hidden sm:inline">Open TV Cast</span>
              <span className="sm:hidden">TV</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={() => void handleLogout()}
              aria-label="Sign out"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#1B202C] text-[#98A2B3] hover:text-white sm:h-9 sm:w-9"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>

          <nav className="scrollbar-dark flex w-full items-center gap-1 overflow-x-auto rounded-xl border border-white/10 bg-[#0C0E13] p-1 lg:order-2 lg:w-auto">
            {(
              [
                ["rooms", "Rooms & Clues"],
                ["live", "Live Control"],
                ["check", "Pre-Game Check"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:px-3.5 sm:py-2 ${
                  tab === id
                    ? "bg-[#1B202C] text-white"
                    : "text-[#98A2B3] hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
            <Link
              href={`/admin/${gameId}/build`}
              className="shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold text-[#E5B85B] hover:bg-white/5 sm:px-3.5 sm:py-2"
            >
              Build Wizard
            </Link>
            <Link
              href={`/admin/${gameId}/posters`}
              className="shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold text-[#98A2B3] hover:text-white sm:px-3.5 sm:py-2"
            >
              Print Pack
            </Link>
          </nav>
        </div>
      </header>

      {statusNotice && (
        <div className="border-b border-[#34D399]/25 bg-[#34D399]/10 px-6 py-2.5 text-center text-xs font-medium text-[#A7F3D0]">
          {statusNotice}
        </div>
      )}

      {/* TAB 1: Rooms & AI Puzzles */}
      {tab === "rooms" && activeRoom && (
        <div className="mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-1 lg:grid-cols-[260px_1fr_360px]">
          {/* Mobile Compact Room Switcher (keeps active room & clues above the fold on phones) */}
          <div className="border-b border-white/10 bg-[#10131A]/80 px-4 py-3 lg:hidden">
            <div className="scrollbar-dark flex items-center gap-2 overflow-x-auto pb-1">
              {roomsDraft.map((room) => {
                const isSelected = room.slug === activeRoom.slug;
                const publishedCount = room.tasks.filter(
                  (t) => t.status === "published",
                ).length;
                return (
                  <button
                    key={room.slug}
                    type="button"
                    onClick={() => {
                      setSelectedSlug(room.slug);
                      setAiError(null);
                    }}
                    className={`flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-left transition ${
                      isSelected
                        ? "border-[#E5B85B]/60 bg-[#1B202C]"
                        : "border-white/10 bg-[#141821]"
                    }`}
                  >
                    <span className="whitespace-nowrap text-xs font-bold text-[#F5F7FA]">
                      {room.name}
                    </span>
                    <span
                      className={`font-mono-tabular shrink-0 whitespace-nowrap rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                        publishedCount > 0
                          ? "bg-[#34D399]/15 text-[#34D399]"
                          : "bg-white/8 text-[#98A2B3]"
                      }`}
                    >
                      {publishedCount > 0 ? `${publishedCount} live` : "Draft"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Left Sidebar: Desktop Room List */}
          <aside className="hidden border-r border-white/10 bg-[#10131A]/60 p-5 lg:block">
            <div className="mb-3 px-2 text-[11px] font-bold uppercase tracking-widest text-[#667085]">
              House Rooms ({roomsDraft.length})
            </div>
            <div className="flex flex-col gap-2">
              {roomsDraft.map((room) => {
                const isSelected = room.slug === activeRoom.slug;
                const publishedCount = room.tasks.filter(
                  (t) => t.status === "published",
                ).length;
                return (
                  <button
                    key={room.slug}
                    type="button"
                    onClick={() => {
                      setSelectedSlug(room.slug);
                      setAiError(null);
                    }}
                    className={`flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-3 text-left transition ${
                      isSelected
                        ? "border-[#E5B85B]/40 bg-[#141821]"
                        : "border-transparent hover:bg-white/[0.03]"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-[#F5F7FA]">
                        {room.name}
                      </div>
                      <div className="truncate text-xs text-[#98A2B3]">
                        {room.subtitle ? `${room.subtitle} · ` : ""}PIN{" "}
                        {room.entryCode}
                      </div>
                    </div>
                    <span
                      className={`font-mono-tabular shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] ${
                        publishedCount > 0
                          ? "bg-[#34D399]/15 text-[#34D399]"
                          : "bg-white/5 text-[#98A2B3]"
                      }`}
                    >
                      {publishedCount > 0 ? `${publishedCount} live` : "Draft"}
                    </span>
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleAddRoom} className="mt-4 flex gap-1.5">
              <input
                type="text"
                value={newRoomName}
                onChange={(e) => setNewRoomName(e.target.value)}
                placeholder="Add room name..."
                className="h-9 min-w-0 flex-1 rounded-xl border border-white/10 bg-[#141821] px-3 text-xs text-[#F5F7FA] placeholder:text-[#667085] focus:border-[#E5B85B] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!newRoomName.trim() || addingRoom}
                className="flex h-9 shrink-0 items-center gap-1 rounded-xl border border-[#E5B85B]/35 bg-[#E5B85B]/15 px-2.5 text-xs font-semibold text-[#E5B85B] hover:bg-[#E5B85B]/25 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </form>

            <div className="mt-5 rounded-2xl border border-white/8 bg-[#141821] p-4">
              <div className="mb-1 text-xs font-semibold text-[#E5B85B]">
                Dynamic Routing Active
              </div>
              <p className="text-xs leading-relaxed text-[#98A2B3]">
                Teams stagger across your {roomsDraft.length} rooms automatically
                — no waiting or room sharing.
              </p>
              <button
                type="button"
                onClick={() => {
                  if (
                    window.confirm(
                      "Reset all teams and progress for this escape? Rooms and puzzles will stay intact.",
                    )
                  ) {
                    void sendAdminAction(
                      { action: "reset_game" },
                      "Cleared all teams and reset escape to Lobby.",
                    );
                  }
                }}
                className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#98A2B3] hover:text-[#FCA5A5]"
              >
                <RotateCcw className="h-3 w-3" />
                Reset Teams (Dry-Run Cleanup)
              </button>
            </div>
          </aside>

          {/* Center: Gemini Photo Puzzle Drafter + Tasks */}
          <main className="flex flex-col gap-5 p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold tracking-tight">
                  {activeRoom.name}
                </h1>
                <p className="text-xs text-[#98A2B3]">
                  Slug: <code className="font-mono-tabular">{activeRoom.slug}</code>{" "}
                  · Reward: Animated Celebration Card
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  sendAdminAction(
                    {
                      action: "save_room_tasks",
                      roomId: activeRoom.id,
                      tasks: activeRoom.tasks,
                    },
                    `Saved ${activeRoom.tasks.length} tasks for ${activeRoom.name}.`,
                  )
                }
                className="btn-gold h-10 rounded-xl px-4 text-xs font-bold"
              >
                Save Room Tasks
              </button>
            </div>

            {/* Multimodal Photo Puzzle Drafter */}
            <section className="rounded-2xl border border-white/10 bg-[#141821] p-5">
              <div className="mb-1 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#E5B85B]">
                <Sparkles className="h-3.5 w-3.5" />
                {overview?.health.geminiModel || "gemini-4-hydrogen"} · Multimodal
                Puzzle Drafter
              </div>
              <h2 className="mb-1 text-base font-bold">
                Draft Zero-Prop Puzzles from Room Photos
              </h2>
              <p className="mb-4 text-xs leading-relaxed text-[#98A2B3]">
                Attach 1–6 photos (auto-resized to ≤1600px). Drafts land as
                unpublished so you can verify counts and clues in the room first.
              </p>

              <div className="mb-3 flex flex-wrap items-center gap-2.5">
                <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-[#1B202C] px-3.5 text-xs font-semibold hover:border-white/30">
                  <ImagePlus className="h-4 w-4 text-[#E5B85B]" />
                  {photoBusy
                    ? "Uploading..."
                    : `Upload Room Photos (${totalPhotoCount}/6)`}
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={photoBusy || totalPhotoCount >= 6}
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>

                <button
                  type="button"
                  disabled={
                    totalPhotoCount === 0 ||
                    aiBusy ||
                    Boolean(jobsByRoom[activeRoom.slug]) ||
                    photoBusy
                  }
                  onClick={handleGenerateDrafts}
                  className="btn-gold h-10 rounded-xl px-4 text-xs font-bold"
                >
                  {jobsByRoom[activeRoom.slug]
                    ? jobsByRoom[activeRoom.slug].stage
                    : aiBusy
                      ? "Starting AI..."
                      : "Draft 3–5 Puzzles"}
                </button>
              </div>

              <input
                type="text"
                value={hostNotes}
                onChange={(e) => setHostNotes(e.target.value)}
                placeholder="Optional host notes (e.g. ignore the dining table — focus on fireplace & bookshelf)"
                className="mb-3 h-10 w-full rounded-xl border border-white/10 bg-[#0C0E13] px-3 text-xs text-[#F5F7FA] placeholder:text-[#667085]"
              />

              {overview?.mode === "supabase" && storedPhotoUrls.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {storedPhotoUrls.map((url, idx) => (
                    <div
                      key={url}
                      className="relative h-16 w-24 overflow-hidden rounded-xl border border-white/15"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={url}
                        alt={`${activeRoom.name} photo ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                      <button
                        type="button"
                        disabled={photoBusy}
                        onClick={() => void handleDeleteStoredPhoto(url)}
                        aria-label="Delete stored photo"
                        className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/75 text-white hover:bg-red-600"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {overview?.mode !== "supabase" && localPhotos.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {localPhotos.map((p, idx) => (
                    <div
                      key={`${p.name}-${idx}`}
                      className="relative h-16 w-24 overflow-hidden rounded-xl border border-white/15"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={p.previewUrl}
                        alt={p.name}
                        className="h-full w-full object-cover"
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
                        className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/75 text-white"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {aiError && (
                <p className="mt-3 text-xs text-[#FCA5A5]">{aiError}</p>
              )}
            </section>

            {/* Room Tasks List */}
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold uppercase tracking-widest text-[#667085]">
                    Room Clues ({activeRoom.tasks.length})
                  </span>
                  <span className="ml-2 hidden text-xs text-[#98A2B3] sm:inline">
                    Edit titles, prompts, and accepted answers live
                  </span>
                </div>
                <button
                  type="button"
                  onClick={addManualTask}
                  className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-xl border border-[#E5B85B]/35 bg-[#E5B85B]/10 px-3 text-xs font-bold text-[#F5E0A8] transition hover:bg-[#E5B85B]/20"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Manual Clue
                </button>
              </div>

              {activeRoom.tasks.map((task, idx) => (
                <div
                  key={task.id}
                  className="rounded-2xl border border-white/10 bg-[#141821] p-4"
                >
                  {/* Row 1: Number + Editable Title */}
                  <div className="mb-2 flex items-center gap-2">
                    <span className="font-mono-tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#1B202C] text-xs font-bold text-[#E5B85B]">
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
                      className="h-8 min-w-0 flex-1 rounded-lg border border-white/8 bg-[#0C0E13]/60 px-2.5 text-sm font-bold text-[#F5F7FA] focus:border-[#E5B85B] focus:bg-[#0C0E13] focus:outline-none"
                    />
                  </div>

                  {/* Row 2: Publish toggle + Delete */}
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => toggleTaskPublished(task.id)}
                      className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                        task.status === "published"
                          ? "bg-[#34D399]/15 text-[#34D399]"
                          : "bg-[#E5B85B]/15 text-[#E5B85B]"
                      }`}
                    >
                      {task.status === "published"
                        ? "Published ✓"
                        : "Draft · Tap to Publish"}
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

                  <textarea
                    rows={3}
                    value={task.prompt}
                    onChange={(e) =>
                      updateTask(task.id, { prompt: e.target.value })
                    }
                    placeholder="Write the puzzle prompt guests will read..."
                    className="textarea-autogrow scrollbar-dark mb-3 min-h-[72px] w-full rounded-xl border border-white/10 bg-[#0C0E13] p-3 text-xs leading-relaxed text-[#CBD5E1] focus:border-[#E5B85B] focus:outline-none"
                  />

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-semibold uppercase tracking-wider text-[#667085]">
                      Accepted Answers (auto-normalized)
                    </label>
                    <input
                      type="text"
                      value={task.acceptedAnswers.join(", ")}
                      onChange={(e) => updateTaskAnswers(task.id, e.target.value)}
                      className="font-mono-tabular h-9 w-full rounded-xl border border-white/10 bg-[#0C0E13] px-3 text-xs text-[#34D399]"
                    />
                  </div>

                  {task.physicalDependencies.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {task.physicalDependencies.map((dep) => (
                        <span
                          key={dep}
                          className="inline-flex items-center gap-1 rounded-md bg-[#E5B85B]/10 px-2 py-0.5 text-[11px] text-[#E5B85B]"
                        >
                          <AlertTriangle className="h-3 w-3" />
                          {dep}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </main>

          {/* Right Panel: Printable A4 Doorway Poster Preview */}
          <aside className="flex flex-col items-center border-t border-white/10 bg-[#10131A]/60 p-6 lg:border-l lg:border-t-0">
            <div className="mb-4 flex w-full items-center justify-between text-[11px] font-bold uppercase tracking-widest text-[#667085]">
              <span>Printable A4 Doorway Poster</span>
              <span className="font-mono-tabular">210 × 297mm</span>
            </div>

            <div className="flex w-full max-w-[300px] flex-col items-center rounded-2xl bg-white px-6 py-7 text-center text-[#0C0E13] shadow-2xl">
              <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
                NYE Escape 2026 · Room 0{activeRoom.sortOrder}
              </div>
              <div className="mt-1 text-2xl font-extrabold tracking-tight">
                {activeRoom.name.toUpperCase()}
              </div>
              <div className="mb-4 text-[11px] text-slate-500">
                Doorway Entry Gate · Anti-Skip Verified
              </div>
              <div className="mb-4 rounded-2xl border-2 border-[#0C0E13] p-3">
                {qrSvg ? (
                  <div
                    className="h-40 w-40 [&>svg]:h-full [&>svg]:w-full"
                    dangerouslySetInnerHTML={{ __html: qrSvg }}
                  />
                ) : (
                  <div className="h-40 w-40" />
                )}
              </div>
              <div className="mb-3 text-xs font-semibold text-slate-700">
                Scan with NYE Escape or Phone Camera
              </div>
              <div className="w-full border-t border-dashed border-slate-300 pt-3">
                <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
                  Backup Entry Code
                </div>
                <div className="font-mono-tabular pl-1 text-2xl font-extrabold tracking-[0.22em]">
                  {activeRoom.entryCode}
                </div>
              </div>
            </div>

            <Link
              href={`/admin/${gameId}/posters`}
              className="btn-gold mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-xl text-xs font-bold"
            >
              <Printer className="h-4 w-4" />
              Print All 4 A4 Posters &amp; Backup Pack
            </Link>
          </aside>
        </div>
      )}

      {/* TAB 2: Live Control */}
      {tab === "live" && (
        <main className="mx-auto grid w-full max-w-5xl grid-cols-1 gap-6 p-6 md:grid-cols-2">
          <section className="rounded-2xl border border-white/10 bg-[#141821] p-5">
            <h2 className="mb-1 text-base font-bold">Game Window &amp; Status</h2>
            <p className="mb-4 text-xs text-[#98A2B3]">
              Current status:{" "}
              <strong className="uppercase text-[#E5B85B]">
                {overview?.game.status || "live"}
              </strong>
            </p>
            <div className="mb-4 flex flex-wrap gap-2">
              {(["lobby", "live", "paused", "wrap_up", "ended"] as const).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() =>
                      sendAdminAction(
                        { action: "game_status", status: st },
                        `Game status changed to ${st}.`,
                      )
                    }
                    className={`rounded-xl border px-3.5 py-2 text-xs font-semibold capitalize ${
                      overview?.game.status === st
                        ? "border-[#E5B85B] bg-[#E5B85B]/15 text-[#E5B85B]"
                        : "border-white/10 bg-[#1B202C] text-[#98A2B3]"
                    }`}
                  >
                    {st.replace("_", " ")}
                  </button>
                ),
              )}
            </div>
            <button
              type="button"
              onClick={() =>
                sendAdminAction(
                  { action: "extend_time" },
                  "Extended game window by +10 minutes.",
                )
              }
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#E5B85B]/40 bg-[#E5B85B]/10 px-4 text-xs font-semibold text-[#E5B85B]"
            >
              <Clock className="h-4 w-4" />
              Extend Game Window (+10 min)
            </button>
          </section>

          <section className="rounded-2xl border border-white/10 bg-[#141821] p-5">
            <h2 className="mb-1 text-base font-bold">Host Broadcast</h2>
            <p className="mb-4 text-xs text-[#98A2B3]">
              Displays a calm announcement banner on all phones and the TV.
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={broadcastInput}
                onChange={(e) => setBroadcastInput(e.target.value)}
                placeholder="e.g. Prosecco topped up at the bar between rooms!"
                className="h-11 flex-1 rounded-xl border border-white/10 bg-[#0C0E13] px-3 text-xs text-[#F5F7FA]"
              />
              <button
                type="button"
                onClick={() =>
                  sendAdminAction(
                    { action: "broadcast", message: broadcastInput },
                    broadcastInput.trim()
                      ? "Broadcast sent to all screens."
                      : "Broadcast cleared.",
                  )
                }
                className="btn-gold inline-flex h-11 items-center gap-1.5 rounded-xl px-4 text-xs font-bold"
              >
                <Send className="h-3.5 w-3.5" />
                Send
              </button>
            </div>
          </section>

          <section className="rounded-2xl border border-white/10 bg-[#141821] p-5 md:col-span-2">
            <h2 className="mb-1 text-base font-bold">Default Story Arc</h2>
            <p className="mb-4 text-xs text-[#98A2B3]">
              Sets the default narrative for new teams (teams can still choose
              their own arc in the lobby; physical room clues remain identical).
            </p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
              {STORY_ARC_LIST.map((arc) => {
                const isDefault =
                  (overview?.game.defaultStoryId || "spy-cipher") === arc.id;
                return (
                  <button
                    key={arc.id}
                    type="button"
                    onClick={() =>
                      sendAdminAction(
                        { action: "set_default_story", storyId: arc.id },
                        `Default story arc set to ${arc.title}.`,
                      )
                    }
                    className={`rounded-xl border p-3 text-left transition ${
                      isDefault
                        ? "bg-[#1B202C]"
                        : "border-white/10 bg-[#0C0E13] hover:border-white/20"
                    }`}
                    style={
                      isDefault
                        ? { borderColor: arc.theme.badgeBorder }
                        : undefined
                    }
                  >
                    <div
                      className="mb-1 text-[10px] font-bold uppercase tracking-wider"
                      style={{ color: arc.theme.accent }}
                    >
                      {arc.genreBadge}
                    </div>
                    <div className="text-xs font-bold text-[#F5F7FA]">
                      {arc.title}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="rounded-2xl border border-white/10 bg-[#141821] p-5">
            <h2 className="mb-3 text-base font-bold">
              Active Teams ({overview?.teams.length ?? 0})
            </h2>
            {!overview?.teams.length ? (
              <p className="text-xs text-[#98A2B3]">
                No teams connected in Supabase yet.
              </p>
            ) : (
              <div className="flex flex-col gap-2.5">
                {overview.teams.map((t) => {
                  const teamStory = getStoryArc(t.story_id);
                  return (
                    <div
                      key={t.id}
                      className="flex items-center justify-between rounded-xl border border-white/8 bg-[#1B202C] p-3"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-sm font-bold">
                          <span>
                            {t.name}{" "}
                            <span className="font-mono-tabular text-xs font-normal text-[#98A2B3]">
                              ({t.code})
                            </span>
                          </span>
                          <span
                            className="rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                            style={{
                              backgroundColor: teamStory.theme.badgeBg,
                              borderColor: teamStory.theme.badgeBorder,
                              color: teamStory.theme.accent,
                            }}
                          >
                            {teamStory.shortTitle}
                          </span>
                        </div>
                        <div className="text-xs text-[#98A2B3]">
                          Room: {t.current_room_slug || "Finished"} · Cleared:{" "}
                          {t.visited_rooms?.length ?? 0}/4
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {!t.current_room_unlocked && t.current_room_slug && (
                          <button
                            type="button"
                            onClick={() =>
                              sendAdminAction(
                                { action: "force_unlock_room", teamId: t.id },
                                `Unlocked ${t.current_room_slug} for ${t.name}.`,
                              )
                            }
                            className="rounded-lg border border-[#E5B85B]/40 bg-[#E5B85B]/15 px-3 py-1.5 text-xs font-semibold text-[#E5B85B]"
                          >
                            Force Unlock
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            const nextName = window.prompt(
                              `Rename team "${t.name}":`,
                              t.name,
                            );
                            if (nextName && nextName.trim() !== t.name) {
                              void sendAdminAction(
                                {
                                  action: "rename_team",
                                  teamId: t.id,
                                  name: nextName.trim(),
                                },
                                `Renamed team to ${nextName.trim()}.`,
                              );
                            }
                          }}
                          className="rounded-lg border border-white/15 bg-[#141821] px-2.5 py-1.5 text-xs font-semibold text-[#D0D5DD] hover:border-white/30"
                        >
                          Rename
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (
                              window.confirm(
                                `Remove team "${t.name}" from this escape?`,
                              )
                            ) {
                              void sendAdminAction(
                                { action: "remove_team", teamId: t.id },
                                `Removed team ${t.name}.`,
                              );
                            }
                          }}
                          className="rounded-lg border border-[#F87171]/35 bg-[#F87171]/10 px-2.5 py-1.5 text-xs font-semibold text-[#FCA5A5] hover:bg-[#F87171]/20"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-white/10 bg-[#141821] p-5">
            <h2 className="mb-3 inline-flex items-center gap-2 text-base font-bold">
              <BellRing className="h-4 w-4 text-[#E5B85B]" />
              Help Requests ({overview?.helpRequests.length ?? 0})
            </h2>
            {!overview?.helpRequests.length ? (
              <p className="text-xs text-[#98A2B3]">
                All clear — no teams are currently calling for the host.
              </p>
            ) : (
              <div className="flex flex-col gap-2.5">
                {overview.helpRequests.map((h) => (
                  <div
                    key={h.id}
                    className="flex items-center justify-between rounded-xl border border-[#E5B85B]/35 bg-[#E5B85B]/10 p-3"
                  >
                    <div className="text-xs">
                      <div className="font-bold text-[#F5E0A8]">
                        Room: {h.room_slug || "Unknown"}
                      </div>
                      <div className="text-[#98A2B3]">Team ID: {h.team_id}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        sendAdminAction(
                          { action: "resolve_help", helpId: h.id },
                          "Help request resolved.",
                        )
                      }
                      className="rounded-lg bg-[#34D399]/20 px-3 py-1.5 text-xs font-semibold text-[#34D399]"
                    >
                      Mark Resolved
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </main>
      )}

      {/* TAB 3: Pre-Game Room Check */}
      {tab === "check" && (
        <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 p-6">
          <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-[#141821] p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#98A2B3]">
                Supabase Sync
              </div>
              <div
                className={`mt-1 text-sm font-bold ${
                  overview?.health.supabaseConfigured
                    ? "text-[#34D399]"
                    : "text-[#E5B85B]"
                }`}
              >
                {overview?.health.supabaseConfigured
                  ? "Connected ✓"
                  : "Solo/Demo Mode"}
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#141821] p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#98A2B3]">
                Gemini API Key
              </div>
              <div
                className={`mt-1 text-sm font-bold ${
                  overview?.health.geminiConfigured
                    ? "text-[#34D399]"
                    : "text-[#E5B85B]"
                }`}
              >
                {overview?.health.geminiConfigured
                  ? "Configured ✓"
                  : "Not Set Yet"}
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#141821] p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#98A2B3]">
                Active AI Model
              </div>
              <div className="font-mono-tabular mt-1 text-sm font-bold text-[#F5F7FA]">
                {overview?.health.geminiModel || "gemini-4-hydrogen"}
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-white/10 bg-[#141821] p-6">
            <h2 className="mb-1 text-lg font-bold">
              31 Dec Physical Room Walk-Through
            </h2>
            <p className="mb-5 text-xs text-[#98A2B3]">
              Walk each room before guests arrive to make sure nothing was moved
              or used for cooking dinner.
            </p>

            <div className="flex flex-col gap-5">
              {roomsDraft.map((room) => {
                const deps = room.tasks.flatMap((t) =>
                  t.physicalDependencies.map((d, i) => ({
                    key: `${room.slug}:${t.id}:${i}`,
                    taskTitle: t.title,
                    text: d,
                  })),
                );
                return (
                  <div
                    key={room.slug}
                    className="rounded-2xl border border-white/8 bg-[#0C0E13] p-4"
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="text-sm font-bold text-[#E5B85B]">
                        {room.name}
                      </h3>
                      <span className="font-mono-tabular text-xs text-[#98A2B3]">
                        Doorway PIN {room.entryCode}
                      </span>
                    </div>
                    <div className="flex flex-col gap-2">
                      {deps.map((item) => {
                        const done = Boolean(checkedItems[item.key]);
                        return (
                          <button
                            key={item.key}
                            type="button"
                            onClick={() => togglePreGameCheck(item.key)}
                            className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${
                              done
                                ? "border-[#34D399]/30 bg-[#34D399]/10 text-[#A7F3D0] line-through"
                                : "border-white/8 bg-[#141821] text-slate-200"
                            }`}
                          >
                            <span
                              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                                done
                                  ? "border-[#34D399] bg-[#34D399] text-[#0C0E13]"
                                  : "border-white/25"
                              }`}
                            >
                              {done && <Check className="h-3.5 w-3.5" />}
                            </span>
                            <span>
                              <strong className="font-semibold">
                                {item.taskTitle}:
                              </strong>{" "}
                              {item.text}
                            </span>
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() =>
                          togglePreGameCheck(`${room.slug}:poster-hung`)
                        }
                        className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${
                          checkedItems[`${room.slug}:poster-hung`]
                            ? "border-[#34D399]/30 bg-[#34D399]/10 text-[#A7F3D0] line-through"
                            : "border-white/8 bg-[#141821] text-slate-200"
                        }`}
                      >
                        <CheckCircle2
                          className={`h-4 w-4 shrink-0 ${
                            checkedItems[`${room.slug}:poster-hung`]
                              ? "text-[#34D399]"
                              : "text-[#667085]"
                          }`}
                        />
                        A4 Doorway QR Poster taped outside {room.name}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </main>
      )}
    </div>
  );
}
