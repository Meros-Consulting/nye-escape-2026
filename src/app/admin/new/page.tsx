"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronDown,
  Eye,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { RoomBuildShell } from "@/components/admin/build/RoomBuildShell";
import { DEFAULT_STORY_ID, STORY_ARC_LIST } from "@/data/stories";
import {
  ROOM_LAYOUT_TEMPLATES,
  slugifyText,
  type RoomTemplateItem,
} from "@/lib/escape-helpers";
import { QUICK_ROOM_CHIPS } from "@/lib/room-build";
import type { BuildStep, StoryArcId } from "@/types/game";

export default function NewEscapeWizardPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);

  // Step 1 state
  const [title, setTitle] = useState("");
  const [customSlug, setCustomSlug] = useState("");
  const [showSlugField, setShowSlugField] = useState(false);
  const [defaultStoryId, setDefaultStoryId] =
    useState<StoryArcId>(DEFAULT_STORY_ID);
  const [previewArcId, setPreviewArcId] = useState<StoryArcId | null>(null);

  // Step 2 state
  const [templateId, setTemplateId] = useState(ROOM_LAYOUT_TEMPLATES[0].id);
  const [rooms, setRooms] = useState<RoomTemplateItem[]>(
    ROOM_LAYOUT_TEMPLATES[0].rooms.map((r) => ({ ...r })),
  );

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const previewSlug = slugifyText(customSlug || title, "my-house-escape");
  const canContinueStep1 = title.trim().length >= 2;
  const validRooms = rooms.filter((r) => r.name.trim().length > 0);
  const canContinueStep2 = validRooms.length >= 1 && !busy;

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

  const addRoom = (name?: string, subtitle?: string) => {
    setTemplateId("custom");
    setRooms((prev) => [
      ...prev,
      {
        name: name || `Room ${prev.length + 1}`,
        subtitle: subtitle || "",
        rewardMessage: `${name || `Room ${prev.length + 1}`} cleared! Proceed to your next doorway.`,
      },
    ]);
  };

  const removeRoom = (index: number) => {
    if (rooms.length <= 1) return;
    setTemplateId("custom");
    setRooms((prev) => prev.filter((_, i) => i !== index));
  };

  const moveRoom = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= rooms.length) return;
    setRooms((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const handleSelectStep = (target: BuildStep) => {
    if (target === 1) {
      setStep(1);
    } else if (target === 2 && canContinueStep1) {
      setStep(2);
    }
  };

  const handleCreateEscape = async () => {
    if (!canContinueStep1 || !canContinueStep2) return;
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
          seedStarterTasks: false,
          rooms: validRooms.map((r) => ({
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
      router.push(`/admin/${data.game.id}/build?step=3`);
    } catch {
      setError("Network error while creating escape.");
      setBusy(false);
    }
  };

  const previewArc = previewArcId
    ? STORY_ARC_LIST.find((a) => a.id === previewArcId) ?? null
    : null;

  return (
    <RoomBuildShell
      currentStep={step}
      maxCompletedStep={step === 2 ? 1 : 0}
      escapeTitle={title.trim() || undefined}
      onSelectStep={handleSelectStep}
      error={error}
      guideTitle={
        step === 1
          ? "Start your house escape in under a minute"
          : "Choose the real rooms in your house"
      }
      guideSummary={
        step === 1
          ? "Give your party a name and pick the story theme. Everything you build is free to draft and preview — you only pay at Step 5 when you're ready to unlock and print your setup pack."
          : "Pick 3–4 rooms with interesting visual details (bookshelves, kitchen counters, framed photos, mantels). Avoid bedrooms or cluttered storage areas. Teams automatically stagger so nobody crowds."
      }
      guideTips={
        step === 1
          ? [
              "Total setup takes ~15 minutes walking around your house",
              "Zero props to buy — clues use objects already in your rooms",
              "Guests join on their phones with no app download or login",
            ]
          : [
              "4 rooms maps 1-to-1 with all 4 Story Acts (~60 min game)",
              "Add a quick hint of what's inside each room to guide the AI",
              "You can still add or rename rooms later before printing",
            ]
      }
      footer={
        step === 1 ? (
          <>
            <span className="hidden text-xs text-[#98A2B3] sm:inline">
              Free to build &amp; preview · Pay only at Step 5
            </span>
            <button
              type="button"
              disabled={!canContinueStep1}
              onClick={() => {
                setError(null);
                setStep(2);
              }}
              className="btn-gold ml-auto inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl px-6 text-sm font-bold sm:w-auto"
            >
              Next: Select Your Rooms
              <ArrowRight className="h-4 w-4" />
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setStep(1)}
              disabled={busy}
              className="inline-flex h-12 items-center gap-1.5 rounded-2xl border border-white/12 bg-[#1B202C] px-4 text-xs font-semibold text-[#F5F7FA] hover:border-white/25"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
            <button
              type="button"
              disabled={!canContinueStep2}
              onClick={() => void handleCreateEscape()}
              className="btn-gold inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl px-6 text-sm font-bold sm:flex-initial"
            >
              {busy ? "Saving Rooms..." : "Save Rooms & Start Photo Walk"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </>
        )
      }
    >
      {/* STEP 1: CREATE ESCAPE */}
      {step === 1 && (
        <div className="flex flex-col gap-5">
          <section className="rounded-[24px] border border-white/10 bg-[#141821] p-5 sm:p-6">
            <div className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#E5B85B]">
              <Sparkles className="h-3.5 w-3.5" />
              Event Name
            </div>

            <div className="flex flex-col gap-3">
              <div>
                <label
                  htmlFor="escape-title"
                  className="mb-1.5 block text-xs font-semibold text-[#CBD5E1]"
                >
                  What are you calling this escape?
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

              <div>
                <button
                  type="button"
                  onClick={() => setShowSlugField((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#98A2B3] hover:text-[#E5B85B]"
                >
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition ${showSlugField ? "rotate-180" : ""}`}
                  />
                  Guest link: <code className="font-mono-tabular text-[#CBD5E1]">/g/{previewSlug}</code> (customize)
                </button>
                {showSlugField && (
                  <div className="mt-2 flex items-center rounded-2xl border border-white/12 bg-[#1B202C] px-4">
                    <span className="text-xs text-[#667085]">/g/</span>
                    <input
                      id="escape-slug"
                      type="text"
                      maxLength={48}
                      value={customSlug}
                      onChange={(e) => setCustomSlug(e.target.value)}
                      placeholder={previewSlug}
                      className="h-11 flex-1 bg-transparent px-1 text-sm text-[#F5F7FA] placeholder:text-[#667085] focus:outline-none"
                    />
                  </div>
                )}
              </div>
            </div>
          </section>

          <section className="rounded-[24px] border border-white/10 bg-[#141821] p-5 sm:p-6">
            <div className="mb-1 text-xs font-bold uppercase tracking-wider text-[#E5B85B]">
              Choose Your Story Arc
            </div>
            <p className="mb-4 text-xs text-[#98A2B3]">
              Sets the cutscenes, mission voice, and 3D AR rewards guests unlock between rooms.
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {STORY_ARC_LIST.map((arc) => {
                const selected = defaultStoryId === arc.id;
                return (
                  <div
                    key={arc.id}
                    className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 transition ${
                      selected
                        ? "bg-[#1B202C] shadow-lg"
                        : "border-white/10 bg-[#0C0E13]/60 hover:border-white/20"
                    }`}
                    style={
                      selected
                        ? { borderColor: arc.theme.badgeBorder }
                        : undefined
                    }
                  >
                    <button
                      type="button"
                      onClick={() => setDefaultStoryId(arc.id)}
                      className="flex flex-col items-start text-left"
                    >
                      <div className="mb-1.5 flex w-full items-center justify-between gap-2">
                        <span
                          className="rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                          style={{
                            backgroundColor: arc.theme.badgeBg,
                            borderColor: arc.theme.badgeBorder,
                            color: arc.theme.accent,
                          }}
                        >
                          {arc.genreBadge}
                        </span>
                        {selected && (
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#E5B85B] text-[#14110A]">
                            <Check className="h-3.5 w-3.5" />
                          </span>
                        )}
                      </div>
                      <div className="text-base font-bold text-[#F5F7FA]">
                        {arc.title}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#98A2B3]">
                        {arc.tagline}
                      </p>
                    </button>

                    <div className="flex items-center justify-between border-t border-white/8 pt-2.5">
                      <span className="text-[11px] text-[#667085]">
                        4 Acts · {arc.commsLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewArcId(previewArcId === arc.id ? null : arc.id)
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-[#CBD5E1] hover:bg-white/10"
                      >
                        <Eye className="h-3 w-3" />
                        {previewArcId === arc.id ? "Hide Intro" : "Preview Intro"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {previewArc && (
              <div
                className="mt-4 rounded-2xl border p-4"
                style={{
                  borderColor: previewArc.theme.badgeBorder,
                  backgroundColor: previewArc.theme.badgeBg,
                }}
              >
                <div
                  className="mb-1 text-[10px] font-bold uppercase tracking-widest"
                  style={{ color: previewArc.theme.accent }}
                >
                  Prologue Preview · {previewArc.title}
                </div>
                <div className="mb-2 text-sm font-bold text-[#F5F7FA]">
                  {previewArc.prologue.headline}
                </div>
                <div className="flex flex-col gap-1.5 text-xs text-[#CBD5E1]">
                  {previewArc.prologue.beats.slice(0, 2).map((b, i) => (
                    <p key={i}>
                      <strong className="text-[#F5F7FA]">{b.speaker}:</strong>{" "}
                      {b.text.replace(/\{\{\w+\}\}/g, "your house")}
                    </p>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* STEP 2: SELECT YOUR ROOMS */}
      {step === 2 && (
        <div className="flex flex-col gap-5">
          {/* Quick Layout Presets */}
          <section className="rounded-[24px] border border-white/10 bg-[#141821] p-5 sm:p-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold uppercase tracking-wider text-[#E5B85B]">
                Start from a House Preset
              </div>
              <span className="rounded-full border border-[#34D399]/30 bg-[#34D399]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#A7F3D0]">
                {validRooms.length} room{validRooms.length === 1 ? "" : "s"} selected
                {validRooms.length === 4 ? " · Ideal 4-Act pace" : ""}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {ROOM_LAYOUT_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => applyTemplate(tpl.id)}
                  className={`rounded-2xl border p-3.5 text-left transition ${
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

            {/* 1-Tap Quick-Add Room Chips */}
            <div className="mt-4 border-t border-white/8 pt-4">
              <div className="mb-2 text-[11px] font-semibold text-[#98A2B3]">
                Quick-add a room from your house:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_ROOM_CHIPS.map((chip) => {
                  const alreadyAdded = rooms.some(
                    (r) => r.name.toLowerCase() === chip.name.toLowerCase(),
                  );
                  return (
                    <button
                      key={chip.name}
                      type="button"
                      disabled={alreadyAdded || rooms.length >= 10}
                      onClick={() => addRoom(chip.name, chip.subtitle)}
                      className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                        alreadyAdded
                          ? "border-[#34D399]/30 bg-[#34D399]/10 text-[#A7F3D0] opacity-70"
                          : "border-white/12 bg-[#1B202C] text-[#F5F7FA] hover:border-[#E5B85B]/50"
                      }`}
                    >
                      {alreadyAdded ? (
                        <Check className="h-3 w-3" />
                      ) : (
                        <Plus className="h-3 w-3 text-[#E5B85B]" />
                      )}
                      {chip.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Editable Room List */}
          <section className="rounded-[24px] border border-white/10 bg-[#141821] p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#E5B85B]">
                  Your House Rooms ({rooms.length})
                </div>
                <p className="mt-0.5 text-xs text-[#98A2B3]">
                  Name each room and optionally note what objects the AI should focus on.
                </p>
              </div>
              <button
                type="button"
                disabled={rooms.length >= 10}
                onClick={() => addRoom()}
                className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border border-white/12 bg-[#1B202C] px-3 text-xs font-semibold text-[#F5F7FA] hover:border-white/25 disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
                Custom Room
              </button>
            </div>

            <div className="flex flex-col gap-3">
              {rooms.map((room, idx) => (
                <div
                  key={idx}
                  className="flex flex-col gap-2.5 rounded-2xl border border-white/8 bg-[#0C0E13] p-3.5 sm:flex-row sm:items-center"
                >
                  <div className="flex items-center justify-between gap-2 sm:flex-col sm:gap-1">
                    <span className="font-mono-tabular flex h-7 w-7 items-center justify-center rounded-lg bg-[#1B202C] text-xs font-bold text-[#E5B85B]">
                      {idx + 1}
                    </span>
                    <div className="flex items-center gap-1 sm:flex-col">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveRoom(idx, -1)}
                        aria-label="Move room up"
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-[#141821] text-[#98A2B3] hover:text-white disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === rooms.length - 1}
                        onClick={() => moveRoom(idx, 1)}
                        aria-label="Move room down"
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-[#141821] text-[#98A2B3] hover:text-white disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      required
                      value={room.name}
                      onChange={(e) => updateRoom(idx, "name", e.target.value)}
                      placeholder="Room name (e.g. The Kitchen)"
                      className="h-11 rounded-xl border border-white/10 bg-[#1B202C] px-3.5 text-sm font-medium text-[#F5F7FA] focus:border-[#E5B85B] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={room.subtitle}
                      onChange={(e) =>
                        updateRoom(idx, "subtitle", e.target.value)
                      }
                      placeholder="Key items inside (e.g. Spice rack, books)"
                      className="h-11 rounded-xl border border-white/10 bg-[#1B202C] px-3.5 text-sm text-[#F5F7FA] placeholder:text-[#667085] focus:border-[#E5B85B] focus:outline-none"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => removeRoom(idx)}
                    disabled={rooms.length <= 1}
                    aria-label="Remove room"
                    className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#1B202C] text-xs text-[#98A2B3] hover:text-[#FCA5A5] disabled:opacity-35 sm:h-11 sm:w-11"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span className="sm:hidden">Remove Room</span>
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </RoomBuildShell>
  );
}
