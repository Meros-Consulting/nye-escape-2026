"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Plus, Sparkles, Trash2 } from "lucide-react";
import { DEFAULT_STORY_ID, STORY_ARC_LIST } from "@/data/stories";
import {
  ROOM_LAYOUT_TEMPLATES,
  slugifyText,
  type RoomTemplateItem,
} from "@/lib/escape-helpers";
import type { StoryArcId } from "@/types/game";

export default function NewEscapeWizardPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [customSlug, setCustomSlug] = useState("");
  const [defaultStoryId, setDefaultStoryId] =
    useState<StoryArcId>(DEFAULT_STORY_ID);
  const [templateId, setTemplateId] = useState(ROOM_LAYOUT_TEMPLATES[0].id);
  const [rooms, setRooms] = useState<RoomTemplateItem[]>(
    ROOM_LAYOUT_TEMPLATES[0].rooms,
  );
  const [seedStarterTasks, setSeedStarterTasks] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const previewSlug = slugifyText(customSlug || title, "my-escape");

  const applyTemplate = (id: string) => {
    setTemplateId(id);
    const tpl = ROOM_LAYOUT_TEMPLATES.find((t) => t.id === id);
    if (tpl) {
      setRooms(tpl.rooms.map((r) => ({ ...r })));
    }
  };

  const updateRoom = (
    index: number,
    field: keyof RoomTemplateItem,
    value: string,
  ) => {
    setRooms((prev) =>
      prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)),
    );
  };

  const addRoom = () => {
    setRooms((prev) => [
      ...prev,
      {
        name: `Room ${prev.length + 1}`,
        subtitle: "",
        rewardMessage: "Room cleared! Proceed to your next doorway.",
      },
    ]);
  };

  const removeRoom = (index: number) => {
    if (rooms.length <= 1) return;
    setRooms((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || rooms.length === 0 || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/games", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          slug: customSlug.trim() || undefined,
          defaultStoryId,
          seedStarterTasks,
          rooms: rooms
            .filter((r) => r.name.trim())
            .map((r) => ({
              name: r.name.trim(),
              subtitle: r.subtitle.trim() || null,
              rewardMessage: r.rewardMessage.trim(),
            })),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        game?: { id: string };
        error?: string;
      };
      if (!res.ok || !data.game) {
        setError(data.error || "Could not create escape.");
        setBusy(false);
        return;
      }
      router.push(`/admin/${data.game.id}`);
    } catch {
      setError("Network error while creating escape.");
      setBusy(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#0C0E13] text-[#F5F7FA]">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#141821]/95 px-6 py-4 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-[#1B202C] text-[#98A2B3] hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="text-base font-bold tracking-tight">
                Set Up a New Escape
              </h1>
              <p className="text-xs text-[#98A2B3]">
                Name your event, pick rooms, then upload photos to draft puzzles
                with AI.
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-6 py-8">
        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          {/* Step 1: Basics */}
          <section className="rounded-[24px] border border-white/10 bg-[#141821] p-6">
            <div className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#E5B85B]">
              <Sparkles className="h-3.5 w-3.5" />
              1. Escape Details
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <label
                  htmlFor="escape-title"
                  className="text-xs font-semibold uppercase tracking-wider text-[#98A2B3]"
                >
                  Escape Title
                </label>
                <input
                  id="escape-title"
                  type="text"
                  required
                  maxLength={80}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Sarah's 30th House Escape"
                  className="h-12 w-full rounded-2xl border border-white/12 bg-[#1B202C] px-4 text-sm text-[#F5F7FA] placeholder:text-[#667085] focus:border-[#E5B85B] focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <label
                  htmlFor="escape-slug"
                  className="text-xs font-semibold uppercase tracking-wider text-[#98A2B3]"
                >
                  Guest Lobby URL Slug (optional)
                </label>
                <div className="flex items-center rounded-2xl border border-white/12 bg-[#1B202C] px-4">
                  <span className="text-xs text-[#667085]">/g/</span>
                  <input
                    id="escape-slug"
                    type="text"
                    maxLength={48}
                    value={customSlug}
                    onChange={(e) => setCustomSlug(e.target.value)}
                    placeholder={previewSlug}
                    className="h-12 flex-1 bg-transparent px-1 text-sm text-[#F5F7FA] placeholder:text-[#667085] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="mt-5">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#98A2B3]">
                Default Story Arc
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {STORY_ARC_LIST.map((arc) => {
                  const selected = defaultStoryId === arc.id;
                  return (
                    <button
                      key={arc.id}
                      type="button"
                      onClick={() => setDefaultStoryId(arc.id)}
                      className={`flex items-start justify-between gap-2 rounded-2xl border p-3.5 text-left transition ${
                        selected
                          ? "border-[#E5B85B]/60 bg-[#1B202C]"
                          : "border-white/10 bg-[#0C0E13]/60 hover:border-white/20"
                      }`}
                    >
                      <div>
                        <div className="text-sm font-bold text-[#F5F7FA]">
                          {arc.title}
                        </div>
                        <div className="text-xs text-[#98A2B3]">
                          {arc.genreBadge}
                        </div>
                      </div>
                      {selected && (
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#E5B85B]" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Step 2: Rooms */}
          <section className="rounded-[24px] border border-white/10 bg-[#141821] p-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="text-xs font-bold uppercase tracking-wider text-[#E5B85B]">
                2. Rooms Layout
              </div>
              <button
                type="button"
                onClick={addRoom}
                className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#1B202C] px-3 py-1.5 text-xs font-semibold text-[#F5F7FA] hover:border-white/25"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Room
              </button>
            </div>

            <div className="mb-5 grid grid-cols-1 gap-2 sm:grid-cols-3">
              {ROOM_LAYOUT_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => applyTemplate(tpl.id)}
                  className={`rounded-2xl border p-3 text-left transition ${
                    templateId === tpl.id
                      ? "border-[#E5B85B]/60 bg-[#1B202C]"
                      : "border-white/10 bg-[#0C0E13]/60 hover:border-white/20"
                  }`}
                >
                  <div className="text-xs font-bold text-[#F5F7FA]">
                    {tpl.label}
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-[#98A2B3]">
                    {tpl.description}
                  </p>
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-3">
              {rooms.map((room, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 gap-2 rounded-2xl border border-white/8 bg-[#0C0E13] p-3.5 sm:grid-cols-[1fr_1fr_auto]"
                >
                  <input
                    type="text"
                    required
                    value={room.name}
                    onChange={(e) => updateRoom(idx, "name", e.target.value)}
                    placeholder="Room name (e.g. The Kitchen)"
                    className="h-10 rounded-xl border border-white/10 bg-[#1B202C] px-3 text-sm text-[#F5F7FA] focus:border-[#E5B85B] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={room.subtitle}
                    onChange={(e) =>
                      updateRoom(idx, "subtitle", e.target.value)
                    }
                    placeholder="Subtitle / zone hint (optional)"
                    className="h-10 rounded-xl border border-white/10 bg-[#1B202C] px-3 text-sm text-[#F5F7FA] placeholder:text-[#667085] focus:border-[#E5B85B] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => removeRoom(idx)}
                    disabled={rooms.length <= 1}
                    aria-label="Remove room"
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-[#1B202C] text-[#98A2B3] hover:text-[#FCA5A5] disabled:opacity-40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <label className="mt-4 flex cursor-pointer items-center gap-2.5 text-xs text-[#98A2B3]">
              <input
                type="checkbox"
                checked={seedStarterTasks}
                onChange={(e) => setSeedStarterTasks(e.target.checked)}
                className="h-4 w-4 rounded border-white/20 bg-[#1B202C] accent-[#E5B85B]"
              />
              Add 1 starter draft clue per room (easy to replace with AI photo
              drafts)
            </label>
          </section>

          {error && (
            <div
              role="alert"
              className="rounded-2xl border border-[#F87171]/35 bg-[#F87171]/10 px-4 py-3 text-sm text-[#FCA5A5]"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy || !title.trim()}
            className="btn-gold flex h-14 items-center justify-center gap-2 rounded-2xl text-sm font-bold disabled:opacity-60"
          >
            {busy ? "Creating Escape..." : "Create Escape & Open Room Studio"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </main>
    </div>
  );
}
