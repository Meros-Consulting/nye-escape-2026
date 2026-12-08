"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Box, CheckSquare, FileText, Printer, QrCode } from "lucide-react";
import { ArCoastersSheet } from "@/components/admin/ArCoastersSheet";
import { PosterCard } from "@/components/admin/PosterCard";
import { SEED_ROOMS } from "@/data/seed-nye";

type PrintTab = "posters" | "ar-coasters" | "clues" | "host-sheet";

export default function PostersPrintPage() {
  const [tab, setTab] = useState<PrintTab>("posters");
  const [baseUrl, setBaseUrl] = useState("https://nye-escape.netlify.app");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setBaseUrl(window.location.origin);
    }
  }, []);

  return (
    <div className="min-h-dvh bg-[#0C0E13] text-[#F5F7FA]">
      {/* Screen-only toolbar (hidden when printing) */}
      <header className="no-print sticky top-0 z-20 border-b border-white/10 bg-[#141821]/95 px-6 py-4 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-[#1B202C] text-[#98A2B3] hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="text-base font-bold tracking-tight">
                Print Pack · NYE Escape 2026
              </h1>
              <p className="text-xs text-[#98A2B3]">
                A4 Doorway QR Posters, Paper Clue Backup &amp; Host Answer Sheet
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#0C0E13] p-1">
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
              QR Posters (4)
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
              Paper Backup Clues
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

        {tab === "posters" && (
          <div className="mx-auto mt-3 flex max-w-5xl flex-wrap items-center gap-3 text-xs text-[#98A2B3]">
            <label htmlFor="poster-base-url" className="font-semibold">
              QR Base URL:
            </label>
            <input
              id="poster-base-url"
              type="url"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              className="font-mono-tabular h-9 w-full max-w-md rounded-lg border border-white/10 bg-[#0C0E13] px-3 text-xs text-[#F5F7FA]"
            />
            <span className="text-[11px] text-[#667085]">
              Set this to your live Netlify HTTPS URL before printing for 31 Dec.
            </span>
          </div>
        )}
      </header>

      {/* Printable Body */}
      <main className="mx-auto max-w-5xl px-6 py-8">
        {tab === "posters" && (
          <div className="flex flex-col gap-10">
            {SEED_ROOMS.map((room) => (
              <PosterCard key={room.slug} room={room} baseUrl={baseUrl} />
            ))}
          </div>
        )}

        {tab === "ar-coasters" && <ArCoastersSheet rooms={SEED_ROOMS} />}

        {tab === "clues" && (
          <div className="flex flex-col gap-8">
            {SEED_ROOMS.map((room) => (
              <section
                key={room.slug}
                className="print-page rounded-2xl bg-white p-10 text-[#0C0E13] shadow-xl"
              >
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-500">
                  NYE Escape 2026 · Offline Paper Backup
                </p>
                <h2 className="mt-1 text-3xl font-extrabold">
                  {room.name}
                  {room.subtitle ? ` (${room.subtitle})` : ""}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Hand this sheet to a team only if Wi-Fi drops in this room.
                </p>

                <div className="mt-6 flex flex-col gap-5">
                  {room.tasks.map((task) => (
                    <div
                      key={task.id}
                      className="rounded-xl border border-slate-200 p-5"
                    >
                      <div className="mb-1 text-xs font-bold uppercase tracking-wider text-slate-500">
                        Task {task.sortOrder} · {task.formatHint}
                      </div>
                      <h3 className="mb-2 text-lg font-bold">{task.title}</h3>
                      <p className="text-sm leading-relaxed text-slate-700">
                        {task.prompt}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}

        {tab === "host-sheet" && (
          <section className="print-page rounded-2xl bg-white p-10 text-[#0C0E13] shadow-xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-500">
              Host Eyes Only · NYE Escape 2026
            </p>
            <h2 className="mt-1 text-3xl font-extrabold">
              Master Answer Key &amp; Pre-Game Room Check
            </h2>

            <div className="mt-6 flex flex-col gap-6">
              {SEED_ROOMS.map((room) => (
                <div
                  key={room.slug}
                  className="rounded-xl border border-slate-300 p-5"
                >
                  <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-2">
                    <h3 className="text-lg font-extrabold">
                      0{room.sortOrder}. {room.name}
                      {room.subtitle ? ` (${room.subtitle})` : ""}
                    </h3>
                    <span className="font-mono-tabular rounded-lg bg-slate-100 px-3 py-1 text-sm font-bold">
                      PIN: {room.entryCode}
                    </span>
                  </div>

                  <div className="flex flex-col gap-3">
                    {room.tasks.map((task) => (
                      <div key={task.id} className="text-sm">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <span className="font-bold">
                            {task.sortOrder}. {task.title}
                          </span>
                          <span className="font-mono-tabular rounded bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-800">
                            {task.acceptedAnswers.join(" / ")}
                          </span>
                        </div>
                        {task.physicalDependencies.length > 0 && (
                          <ul className="mt-1 list-disc pl-5 text-xs text-slate-600">
                            {task.physicalDependencies.map((dep) => (
                              <li key={dep}>☐ {dep}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
