"use client";

import { useState } from "react";
import {
  Box,
  DoorOpen,
  Film,
  Flag,
  MapPin,
  Play,
  QrCode,
  Shuffle,
  Sparkles,
  Trophy,
} from "lucide-react";
import { StoryCutsceneModal } from "@/components/player/StoryCutsceneModal";
import {
  AR_COASTER_PRESETS,
  DOORWAY_PLACEMENT_PRESETS,
  FINALE_PLACEMENT_PRESETS,
  getRoomCutsceneAct,
  LOBBY_PLACEMENT_PRESETS,
} from "@/lib/room-build";
import { getStoryArc } from "@/lib/story-engine";
import { getStoryArProfile } from "@/types/ar";
import type {
  GameCheckpointConfig,
  RoomCheckpointConfig,
  RoutingMode,
  SeedRoom,
  StoryArcId,
} from "@/types/game";

interface StepCheckpointsProps {
  storyId: StoryArcId;
  rooms: SeedRoom[];
  routingMode: RoutingMode;
  checkpointConfig: GameCheckpointConfig;
  onRoutingModeChange: (mode: RoutingMode) => void;
  onConfigChange: (next: GameCheckpointConfig) => void;
}

export function StepCheckpoints({
  storyId,
  rooms,
  routingMode,
  checkpointConfig,
  onRoutingModeChange,
  onConfigChange,
}: StepCheckpointsProps) {
  const story = getStoryArc(storyId);
  const arProfile = getStoryArProfile(storyId);

  const [previewState, setPreviewState] = useState<{
    open: boolean;
    roomsCleared: number;
    escapedRoomSlug: string | null;
    escapedRoomName: string;
    nextRoomSlug: string | null;
    nextRoomName: string | null;
    gameFinished: boolean;
  } | null>(null);
  const [prologueOpen, setPrologueOpen] = useState(false);

  const updateRoomCfg = (
    slug: string,
    patch: Partial<RoomCheckpointConfig>,
  ) => {
    const prev = checkpointConfig.rooms[slug];
    if (!prev) return;
    onConfigChange({
      ...checkpointConfig,
      rooms: {
        ...checkpointConfig.rooms,
        [slug]: { ...prev, ...patch },
      },
    });
  };

  return (
    <div className="flex flex-col gap-5">
      {/* 1. House Routing Mode */}
      <section className="rounded-[24px] border border-white/10 bg-[#141821] p-5 sm:p-6">
        <div className="mb-1 text-xs font-bold uppercase tracking-wider text-[#E5B85B]">
          1. How Teams Move Through Your House
        </div>
        <p className="mb-4 text-xs text-[#98A2B3]">
          Choose whether teams stagger across rooms simultaneously or follow one fixed route.
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => onRoutingModeChange("staggered")}
            className={`flex flex-col items-start gap-1.5 rounded-2xl border p-4 text-left transition ${
              routingMode === "staggered"
                ? "border-[#E5B85B]/60 bg-[#1B202C]"
                : "border-white/10 bg-[#0C0E13]/60 hover:border-white/20"
            }`}
          >
            <div className="flex w-full items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#F5F7FA]">
                <Shuffle className="h-4 w-4 text-[#E5B85B]" />
                Staggered Multi-Team
              </span>
              <span className="rounded-full bg-[#34D399]/15 px-2 py-0.5 text-[10px] font-bold uppercase text-[#34D399]">
                Recommended
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#98A2B3]">
              Best for 2+ teams. Each team starts in a different room so nobody queues. Story Cutscenes Acts I–IV play automatically in order as they clear each room.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onRoutingModeChange("linear")}
            className={`flex flex-col items-start gap-1.5 rounded-2xl border p-4 text-left transition ${
              routingMode === "linear"
                ? "border-[#E5B85B]/60 bg-[#1B202C]"
                : "border-white/10 bg-[#0C0E13]/60 hover:border-white/20"
            }`}
          >
            <div className="flex w-full items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#F5F7FA]">
                <Flag className="h-4 w-4 text-[#E5B85B]" />
                Linear House Tour
              </span>
              <span className="rounded-full bg-white/8 px-2 py-0.5 text-[10px] font-bold uppercase text-[#98A2B3]">
                Fixed Order
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#98A2B3]">
              Best for 1 team or a guided sequential tour. Pin a specific Story Act cutscene to each room in order.
            </p>
          </button>
        </div>
      </section>

      {/* 2. Physical Checkpoint & Cutscene Timeline */}
      <section className="rounded-[24px] border border-white/10 bg-[#141821] p-5 sm:p-6">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#E5B85B]">
              2. Place Your Cutscene Checkpoints
            </div>
            <p className="mt-0.5 text-xs text-[#98A2B3]">
              Your placement notes will be printed directly onto your Host Cheat Sheet in the Print Pack after payment.
            </p>
          </div>
        </div>

        <div className="relative mt-5 flex flex-col gap-4 pl-4 before:absolute before:bottom-6 before:left-[15px] before:top-6 before:w-0.5 before:bg-white/10 sm:pl-6 sm:before:left-[23px]">
          {/* CHECKPOINT 0: LOBBY / PROLOGUE */}
          <div className="relative rounded-2xl border border-white/10 bg-[#0C0E13] p-4">
            <span className="absolute -left-[25px] top-5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#0C0E13] bg-[#E5B85B] text-[10px] font-bold text-[#14110A] sm:-left-[33px]">
              0
            </span>

            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#E5B85B]" />
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[#E5B85B]">
                    Start Checkpoint · Guest Lobby QR
                  </div>
                  <div className="text-sm font-bold text-[#F5F7FA]">
                    Triggers Opening Prologue: &ldquo;{story.prologue.headline}&rdquo;
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPrologueOpen((v) => !v)}
                className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-white/12 bg-[#1B202C] px-3 text-[11px] font-semibold text-[#F5F7FA] hover:border-[#E5B85B]/50"
              >
                <Play className="h-3 w-3 text-[#E5B85B]" />
                {prologueOpen ? "Hide Prologue" : "Preview Prologue"}
              </button>
            </div>

            {prologueOpen && (
              <div
                className="mb-3 rounded-xl border p-3 text-xs text-[#CBD5E1]"
                style={{
                  borderColor: story.theme.badgeBorder,
                  backgroundColor: story.theme.badgeBg,
                }}
              >
                {story.prologue.beats.map((b, i) => (
                  <p key={i} className="mb-1 last:mb-0">
                    <strong className="text-[#F5F7FA]">{b.speaker}:</strong>{" "}
                    {b.text.replace(/\{\{\w+\}\}/g, rooms[0]?.name || "Room 1")}
                  </p>
                ))}
              </div>
            )}

            <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-[#98A2B3]">
              <MapPin className="h-3.5 w-3.5 text-[#E5B85B]" />
              Where will you place the Guest Lobby QR Poster?
            </label>
            <input
              type="text"
              value={checkpointConfig.lobbyPlacement}
              onChange={(e) =>
                onConfigChange({
                  ...checkpointConfig,
                  lobbyPlacement: e.target.value,
                })
              }
              placeholder="e.g. Front hallway by the coat stand"
              className="h-10 w-full rounded-xl border border-white/10 bg-[#141821] px-3 text-xs text-[#F5F7FA] focus:border-[#E5B85B] focus:outline-none"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {LOBBY_PLACEMENT_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() =>
                    onConfigChange({ ...checkpointConfig, lobbyPlacement: preset })
                  }
                  className="rounded-full border border-white/10 bg-[#141821] px-2.5 py-1 text-[10px] text-[#98A2B3] hover:border-[#E5B85B]/40 hover:text-white"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {/* ROOM CHECKPOINTS 1..N */}
          {rooms.map((room, idx) => {
            const cfg = checkpointConfig.rooms[room.slug];
            if (!cfg) return null;
            const resolvedAct = getRoomCutsceneAct(
              idx,
              rooms.length,
              routingMode,
              cfg.cutsceneActOverride,
            );
            const chapter = story.chapters[resolvedAct - 1];
            const nextRoom = rooms[idx + 1] ?? null;

            return (
              <div
                key={room.slug}
                className="relative rounded-2xl border border-white/10 bg-[#0C0E13] p-4"
              >
                <span className="absolute -left-[25px] top-5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#0C0E13] bg-[#34D399] text-[10px] font-bold text-[#0C0E13] sm:-left-[33px]">
                  {idx + 1}
                </span>

                <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#F5F7FA]">
                        {room.name}
                      </span>
                      <span className="font-mono-tabular inline-flex items-center gap-1 rounded-full bg-white/8 px-2 py-0.5 text-[10px] font-semibold text-[#CBD5E1]">
                        <QrCode className="h-3 w-3 text-[#E5B85B]" />
                        Door PIN {room.entryCode}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-xs text-[#98A2B3]">
                      <Film className="h-3.5 w-3.5 text-[#E5B85B]" />
                      {routingMode === "linear" ? (
                        <span>
                          Plays <strong className="text-[#F5F7FA]">{chapter.actLabel}</strong>: {chapter.headline}
                        </span>
                      ) : (
                        <span>
                          Triggers next Story Act cutscene when cleared (e.g.{" "}
                          <strong className="text-[#F5F7FA]">{chapter.actLabel}</strong>)
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setPreviewState({
                        open: true,
                        roomsCleared: resolvedAct,
                        escapedRoomSlug: room.slug,
                        escapedRoomName: room.name,
                        nextRoomSlug: nextRoom?.slug ?? null,
                        nextRoomName: nextRoom?.name ?? null,
                        gameFinished: resolvedAct === 4,
                      })
                    }
                    className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl border border-[#E5B85B]/40 bg-[#E5B85B]/10 px-3 text-[11px] font-semibold text-[#F5E0A8] hover:bg-[#E5B85B]/20"
                  >
                    <Play className="h-3 w-3 text-[#E5B85B]" />
                    Preview Cutscene
                  </button>
                </div>

                {/* Linear Mode Act Selector */}
                {routingMode === "linear" && (
                  <div className="mb-3 rounded-xl border border-white/8 bg-[#141821] p-3">
                    <label className="mb-1.5 block text-[11px] font-semibold text-[#98A2B3]">
                      Cutscene Act triggered when clearing {room.name}:
                    </label>
                    <select
                      value={cfg.cutsceneActOverride ?? resolvedAct}
                      onChange={(e) =>
                        updateRoomCfg(room.slug, {
                          cutsceneActOverride: Number(e.target.value) as 1 | 2 | 3 | 4,
                        })
                      }
                      className="h-9 w-full rounded-lg border border-white/12 bg-[#0C0E13] px-3 text-xs text-[#F5F7FA] focus:border-[#E5B85B] focus:outline-none"
                    >
                      {story.chapters.map((ch) => (
                        <option key={ch.actNumber} value={ch.actNumber}>
                          {ch.actLabel} — {ch.headline} ({ch.reward.name})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Doorway QR Placement */}
                <div className="mb-3">
                  <label className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-[#98A2B3]">
                    <DoorOpen className="h-3.5 w-3.5 text-[#34D399]" />
                    Doorway QR Gate Spot (Required)
                  </label>
                  <input
                    type="text"
                    value={cfg.doorwayPlacement}
                    onChange={(e) =>
                      updateRoomCfg(room.slug, {
                        doorwayPlacement: e.target.value,
                      })
                    }
                    placeholder="e.g. Taped outside doorway at eye level"
                    className="h-10 w-full rounded-xl border border-white/10 bg-[#141821] px-3 text-xs text-[#F5F7FA] focus:border-[#E5B85B] focus:outline-none"
                  />
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {DOORWAY_PLACEMENT_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() =>
                          updateRoomCfg(room.slug, { doorwayPlacement: preset })
                        }
                        className="rounded-full border border-white/10 bg-[#141821] px-2.5 py-0.5 text-[10px] text-[#98A2B3] hover:border-white/25 hover:text-white"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Optional AR Table Coaster Checkpoint */}
                <div className="rounded-xl border border-white/8 bg-[#141821] p-3">
                  <label className="flex cursor-pointer items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#F5F7FA]">
                      <Box className="h-3.5 w-3.5 text-[#E5B85B]" />
                      Place {arProfile.tablePadTitle} (AR Coaster) here
                    </span>
                    <input
                      type="checkbox"
                      checked={cfg.arCoasterEnabled}
                      onChange={(e) =>
                        updateRoomCfg(room.slug, {
                          arCoasterEnabled: e.target.checked,
                        })
                      }
                      className="h-4 w-4 rounded accent-[#E5B85B]"
                    />
                  </label>

                  {cfg.arCoasterEnabled && (
                    <div className="mt-2.5">
                      <input
                        type="text"
                        value={cfg.arCoasterPlacement}
                        onChange={(e) =>
                          updateRoomCfg(room.slug, {
                            arCoasterPlacement: e.target.value,
                          })
                        }
                        placeholder="Where will you place the printable AR coaster?"
                        className="h-9 w-full rounded-lg border border-white/10 bg-[#0C0E13] px-3 text-xs text-[#F5F7FA] focus:border-[#E5B85B] focus:outline-none"
                      />
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {AR_COASTER_PRESETS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() =>
                              updateRoomCfg(room.slug, {
                                arCoasterPlacement: preset,
                              })
                            }
                            className="rounded-full border border-white/10 bg-[#0C0E13] px-2 py-0.5 text-[10px] text-[#98A2B3] hover:text-white"
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {/* FINAL CHECKPOINT: FINALE */}
          <div className="relative rounded-2xl border border-[#E5B85B]/30 bg-[#0C0E13] p-4">
            <span className="absolute -left-[25px] top-5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#0C0E13] bg-[#E5B85B] text-[10px] font-bold text-[#14110A] sm:-left-[33px]">
              ★
            </span>

            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-[#E5B85B]" />
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[#E5B85B]">
                    Final Checkpoint · Finale Cutscene &amp; Trophy
                  </div>
                  <div className="text-sm font-bold text-[#F5F7FA]">
                    {story.chapters[3].finaleTitle || story.chapters[3].headline}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setPreviewState({
                    open: true,
                    roomsCleared: 4,
                    escapedRoomSlug: rooms[rooms.length - 1]?.slug ?? null,
                    escapedRoomName: rooms[rooms.length - 1]?.name ?? "Final Room",
                    nextRoomSlug: null,
                    nextRoomName: null,
                    gameFinished: true,
                  })
                }
                className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-[#E5B85B]/40 bg-[#E5B85B]/10 px-3 text-[11px] font-semibold text-[#F5E0A8] hover:bg-[#E5B85B]/20"
              >
                <Play className="h-3 w-3 text-[#E5B85B]" />
                Preview Finale
              </button>
            </div>

            <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-[#98A2B3]">
              <MapPin className="h-3.5 w-3.5 text-[#E5B85B]" />
              Where should teams gather after their final room?
            </label>
            <input
              type="text"
              value={checkpointConfig.finalePlacement}
              onChange={(e) =>
                onConfigChange({
                  ...checkpointConfig,
                  finalePlacement: e.target.value,
                })
              }
              placeholder="e.g. Living room by the TV Leaderboard"
              className="h-10 w-full rounded-xl border border-white/10 bg-[#141821] px-3 text-xs text-[#F5F7FA] focus:border-[#E5B85B] focus:outline-none"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {FINALE_PLACEMENT_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() =>
                    onConfigChange({
                      ...checkpointConfig,
                      finalePlacement: preset,
                    })
                  }
                  className="rounded-full border border-white/10 bg-[#141821] px-2.5 py-1 text-[10px] text-[#98A2B3] hover:border-[#E5B85B]/40 hover:text-white"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Live Cutscene Preview Modal */}
      {previewState && (
        <StoryCutsceneModal
          open={previewState.open}
          storyId={storyId}
          teamName="Preview Team"
          gameFinished={previewState.gameFinished}
          escapedRoomSlug={previewState.escapedRoomSlug}
          escapedRoomName={previewState.escapedRoomName}
          roomsCleared={previewState.roomsCleared}
          totalRooms={rooms.length}
          tasksSolvedInRoom={3}
          nextRoomSlug={previewState.nextRoomSlug}
          nextRoomName={previewState.nextRoomName}
          nextRoomSubtitle={null}
          onContinue={() => setPreviewState(null)}
        />
      )}
    </div>
  );
}
