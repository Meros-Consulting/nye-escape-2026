"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import QRCode from "qrcode";
import {
  ArrowLeft,
  Box,
  CheckSquare,
  FileText,
  Lock,
  MapPin,
  Printer,
  QrCode,
  Sparkles,
} from "lucide-react";
import { ArCoastersSheet } from "@/components/admin/ArCoastersSheet";
import { PosterCard } from "@/components/admin/PosterCard";
import { buildGameLobbyUrl } from "@/lib/qr";
import type {
  GameCheckpointConfig,
  GameStatus,
  SeedRoom,
  StoryArcId,
} from "@/types/game";

type PrintTab = "lobby" | "posters" | "ar-coasters" | "clues" | "host-sheet";

interface PosterOverview {
  game: {
    id: string;
    slug: string;
    joinCode: string;
    title: string;
    status?: GameStatus;
    defaultStoryId?: StoryArcId;
    unlockedAt?: string | null;
    checkpointConfig?: GameCheckpointConfig;
  };
  rooms: SeedRoom[];
}

function parsePrintTab(raw: string | null): PrintTab {
  if (
    raw === "lobby" ||
    raw === "posters" ||
    raw === "ar-coasters" ||
    raw === "clues" ||
    raw === "host-sheet"
  ) {
    return raw;
  }
  return "posters";
}

export default function GamePostersPrintPage({
  params,
}: {
  params: Promise<{ gameId: string }>;
}) {
  const { gameId } = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<PrintTab>(() =>
    parsePrintTab(searchParams.get("tab")),
  );
  const [baseUrl, setBaseUrl] = useState("https://nye-escape.netlify.app");
  const [overview, setOverview] = useState<PosterOverview | null>(null);
  const [lobbyQrSvg, setLobbyQrSvg] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setBaseUrl(window.location.origin);
    }
  }, []);

  useEffect(() => {
    void fetch(`/api/admin/overview?gameId=${encodeURIComponent(gameId)}`)
      .then(async (res) => {
        if (res.status === 401 || res.status === 403) {
          router.replace("/admin/login");
          return null;
        }
        if (!res.ok) return null;
        return (await res.json()) as PosterOverview;
      })
      .then((data) => {
        if (data) setOverview(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [gameId, router]);

  useEffect(() => {
    if (!overview) return;
    const lobbyUrl = buildGameLobbyUrl(baseUrl, overview.game.slug);
  const isLockedSetup =
    overview.game.status === "setup" && !overview.game.unlockedAt;
  const checkpointCfg = overview.game.checkpointConfig;
    void QRCode.toString(lobbyUrl, {
      type: "svg",
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: "#0C0E13", light: "#FFFFFF" },
    }).then(setLobbyQrSvg);
  }, [baseUrl, overview]);

  if (loading) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-[#0C0E13] text-sm text-[#98A2B3]">
        Loading print pack...
      </main>
    );
  }

  if (!overview) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-[#0C0E13] text-[#F5F7FA]">
        <p className="text-sm text-[#FCA5A5]">Could not load escape print pack.</p>
        <Link href="/admin" className="btn-gold rounded-xl px-4 py-2 text-xs font-bold">
          Back to My Escapes
        </Link>
      </main>
    );
  }

  const lobbyUrl = buildGameLobbyUrl(baseUrl, overview.game.slug);
  const isLockedSetup =
    overview.game.status === "setup" && !overview.game.unlockedAt;
  const checkpointCfg = overview.game.checkpointConfig;

  return (
    <div className="min-h-dvh bg-[#0C0E13] text-[#F5F7FA]">
      <header className="no-print sticky top-0 z-20 border-b border-white/10 bg-[#141821]/95 px-6 py-4 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href={`/admin/${gameId}`}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-[#1B202C] text-[#98A2B3] hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="text-base font-bold tracking-tight">
                Print Pack · {overview.game.title}
              </h1>
              <p className="text-xs text-[#98A2B3]">
                Guest Lobby Poster, Doorway QRs, Paper Backup &amp; Host Cheat Sheet
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/10 bg-[#0C0E13] p-1">
            <button
              type="button"
              onClick={() => setTab("lobby")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                tab === "lobby"
                  ? "bg-[#1B202C] text-white"
                  : "text-[#98A2B3] hover:text-white"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Guest Lobby QR
            </button>
            <button
              type="button"
              onClick={() => setTab("posters")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                tab === "posters"
                  ? "bg-[#1B202C] text-white"
                  : "text-[#98A2B3] hover:text-white"
              }`}
            >
              <QrCode className="h-3.5 w-3.5" />
              Doorway QRs ({overview.rooms.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("ar-coasters")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                tab === "ar-coasters"
                  ? "bg-[#1B202C] text-white"
                  : "text-[#98A2B3] hover:text-white"
              }`}
            >
              <Box className="h-3.5 w-3.5" />
              AR Coasters (4)
            </button>
            <button
              type="button"
              onClick={() => setTab("clues")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                tab === "clues"
                  ? "bg-[#1B202C] text-white"
                  : "text-[#98A2B3] hover:text-white"
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              Paper Clues
            </button>
            <button
              type="button"
              onClick={() => setTab("host-sheet")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                tab === "host-sheet"
                  ? "bg-[#1B202C] text-white"
                  : "text-[#98A2B3] hover:text-white"
              }`}
            >
              <CheckSquare className="h-3.5 w-3.5" />
              Host Cheat Sheet
            </button>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="btn-gold inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-bold"
          >
            <Printer className="h-4 w-4" />
            Print Current View
          </button>
        </div>

        {(tab === "posters" || tab === "lobby") && (
          <div className="mx-auto mt-3 flex max-w-5xl flex-wrap items-center gap-3 text-xs text-[#98A2B3]">
            <label htmlFor="poster-base-url" className="font-semibold">
              QR Base URL:
            </label>
            <input
              id="poster-base-url"
              type="url"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              className="h-9 flex-1 rounded-xl border border-white/12 bg-[#1B202C] px-3 text-xs text-[#F5F7FA] focus:border-[#E5B85B] focus:outline-none"
            />
          </div>
        )}
      </header>

      <main className="mx-auto max-w-5xl px-6 py-8">
        {isLockedSetup && (
          <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5B85B]/40 bg-[#E5B85B]/12 px-5 py-4 text-xs text-[#F5E0A8]">
            <div className="flex items-center gap-2.5">
              <Lock className="h-4 w-4 shrink-0 text-[#E5B85B]" />
              <span>
                <strong>Setup Draft:</strong> Complete Step 5 (Approve &amp; Pay)
                to unlock your escape before printing for game night.
              </span>
            </div>
            <Link
              href={`/admin/${gameId}/build?step=5`}
              className="btn-gold inline-flex h-9 items-center rounded-xl px-4 text-xs font-bold"
            >
              Go to Approve &amp; Pay →
            </Link>
          </div>
        )}

        {tab === "lobby" && (
          <article className="print-page mx-auto flex min-h-[255mm] w-full max-w-[460px] flex-col items-center justify-between rounded-2xl bg-white px-10 py-12 text-center text-[#0C0E13] shadow-2xl">
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.22em] text-slate-500">
                House Escape Room · No Account Needed
              </p>
              <h2 className="text-4xl font-extrabold tracking-tight text-[#0C0E13]">
                {overview.game.title}
              </h2>
              <p className="mt-2 text-sm font-medium text-slate-500">
                Scan to create or join your team on your phone
              </p>
            </div>

            <div className="my-6 flex flex-col items-center">
              <div className="rounded-3xl border-[3px] border-[#0C0E13] bg-white p-5">
                {lobbyQrSvg ? (
                  <div
                    className="h-64 w-64 [&>svg]:h-full [&>svg]:w-full"
                    dangerouslySetInnerHTML={{ __html: lobbyQrSvg }}
                  />
                ) : (
                  <div className="flex h-64 w-64 items-center justify-center text-xs text-slate-400">
                    Generating QR...
                  </div>
                )}
              </div>
              <p className="mt-5 text-base font-semibold text-slate-800">
                Point your phone camera here to start
              </p>
            </div>

            <div className="w-full border-t-2 border-dashed border-slate-300 pt-6">
              <p className="mb-1 text-xs font-bold uppercase tracking-[0.18em] text-slate-500">
                Or Enter Game Code at {baseUrl.replace(/^https?:\/\//, "")}
              </p>
              <p className="font-mono-tabular pl-2 text-5xl font-extrabold tracking-[0.25em] text-[#0C0E13]">
                {overview.game.joinCode || "—"}
              </p>
              <p className="font-mono-tabular mt-4 break-all text-[10px] text-slate-400">
                {lobbyUrl}
              </p>
            </div>
          </article>
        )}

        {tab === "posters" && (
          <div className="flex flex-col gap-10">
            {overview.rooms.map((room) => (
              <PosterCard
                key={room.id}
                room={room}
                baseUrl={baseUrl}
                gameSlug={overview.game.slug}
                gameTitle={overview.game.title}
              />
            ))}
          </div>
        )}

        {tab === "ar-coasters" && (
          <ArCoastersSheet
            rooms={overview.rooms}
            gameTitle={overview.game.title}
            storyId={overview.game.defaultStoryId || "zombie-outbreak"}
          />
        )}

        {tab === "clues" && (
          <div className="flex flex-col gap-8">
            {overview.rooms.map((room) => (
              <section
                key={room.id}
                className="print-page rounded-2xl bg-white p-8 text-[#0C0E13] shadow-xl"
              >
                <div className="mb-4 border-b-2 border-slate-200 pb-3">
                  <p className="text-xs font-bold uppercase tracking-widest text-slate-500">
                    {overview.game.title} · Paper Backup · Room{" "}
                    {String(room.sortOrder).padStart(2, "0")}
                  </p>
                  <h2 className="text-2xl font-extrabold">{room.name}</h2>
                  {room.subtitle && (
                    <p className="text-sm text-slate-500">{room.subtitle}</p>
                  )}
                </div>
                <ol className="flex flex-col gap-5">
                  {room.tasks.map((task, idx) => (
                    <li
                      key={task.id}
                      className="rounded-xl border border-slate-200 p-4"
                    >
                      <div className="mb-1 text-xs font-bold uppercase tracking-wider text-slate-500">
                        Challenge {idx + 1} · {task.title}
                      </div>
                      <p className="text-sm leading-relaxed text-slate-800">
                        {task.prompt}
                      </p>
                      {task.formatHint && (
                        <p className="mt-2 text-xs text-slate-500">
                          Format: {task.formatHint}
                        </p>
                      )}
                    </li>
                  ))}
                </ol>
              </section>
            ))}
          </div>
        )}

        {tab === "host-sheet" && (
          <div className="flex flex-col gap-6">
            {checkpointCfg && (
              <section className="rounded-2xl bg-white p-6 text-[#0C0E13] shadow-xl">
                <div className="mb-3 flex items-center gap-2 border-b border-slate-200 pb-2">
                  <MapPin className="h-4 w-4 text-amber-600" />
                  <h2 className="text-lg font-extrabold">
                    House Setup &amp; Cutscene Checkpoint Placement Guide
                  </h2>
                </div>
                <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <div className="font-bold uppercase tracking-wider text-slate-500">
                      Guest Lobby QR Poster (Prologue)
                    </div>
                    <div className="mt-0.5 font-semibold text-slate-900">
                      {checkpointCfg.lobbyPlacement}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <div className="font-bold uppercase tracking-wider text-slate-500">
                      Finale Gathering Spot
                    </div>
                    <div className="mt-0.5 font-semibold text-slate-900">
                      {checkpointCfg.finalePlacement}
                    </div>
                  </div>
                </div>
              </section>
            )}
            {overview.rooms.map((room) => {
              const roomPlacement = checkpointCfg?.rooms?.[room.slug];
              return (
              <section
                key={room.id}
                className="rounded-2xl bg-white p-6 text-[#0C0E13] shadow-xl"
              >
                <div className="mb-3 flex items-baseline justify-between border-b border-slate-200 pb-2">
                  <h2 className="text-lg font-extrabold">
                    {room.sortOrder}. {room.name}
                  </h2>
                  <span className="font-mono-tabular text-xs font-bold text-slate-600">
                    Door PIN: {room.entryCode}
                  </span>
                </div>
                {roomPlacement && (
                  <div className="mb-3 flex flex-wrap gap-2 text-[11px] text-slate-700">
                    <span className="rounded-lg bg-slate-100 px-2.5 py-1">
                      <strong>Doorway QR:</strong> {roomPlacement.doorwayPlacement}
                    </span>
                    {roomPlacement.arCoasterEnabled && (
                      <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-amber-900">
                        <strong>AR Coaster:</strong> {roomPlacement.arCoasterPlacement}
                      </span>
                    )}
                  </div>
                )}
                <div className="flex flex-col gap-3">
                  {room.tasks.map((task, idx) => (
                    <div
                      key={task.id}
                      className="rounded-xl border border-slate-200 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold">
                          {idx + 1}. {task.title}
                        </span>
                        <span className="font-mono-tabular rounded bg-emerald-100 px-2 py-0.5 font-bold text-emerald-900">
                          {task.acceptedAnswers.join(" / ") || "No answer set"}
                        </span>
                      </div>
                      {task.physicalDependencies.length > 0 && (
                        <p className="mt-1.5 text-amber-800">
                          Setup check: {task.physicalDependencies.join(" · ")}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
