"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Sparkles,
} from "lucide-react";
import { BUILD_STEPS } from "@/lib/room-build";
import type { BuildStep } from "@/types/game";

interface RoomBuildShellProps {
  currentStep: BuildStep;
  maxCompletedStep: number;
  escapeTitle?: string;
  onSelectStep?: (step: BuildStep) => void;
  guideTitle: string;
  guideSummary: string;
  guideTips?: string[];
  defaultGuideOpen?: boolean;
  children: ReactNode;
  footer?: ReactNode;
  notice?: string | null;
  error?: string | null;
}

export function RoomBuildShell({
  currentStep,
  maxCompletedStep,
  escapeTitle,
  onSelectStep,
  guideTitle,
  guideSummary,
  guideTips,
  defaultGuideOpen = true,
  children,
  footer,
  notice,
  error,
}: RoomBuildShellProps) {
  const [guideOpen, setGuideOpen] = useState(defaultGuideOpen);
  const meta = BUILD_STEPS.find((s) => s.step === currentStep) ?? BUILD_STEPS[0];

  return (
    <div className="flex min-h-dvh flex-col bg-[#0C0E13] text-[#F5F7FA]">
      {/* Sticky Top Header + 5-Step Progress Bar */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#141821]/95 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              href="/admin"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#1B202C] text-[#98A2B3] transition hover:text-white"
              title="Save & Exit to My Escapes"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#E5B85B]">
                <Sparkles className="h-3 w-3 shrink-0" />
                <span>Step {currentStep} of 5</span>
                {escapeTitle && (
                  <span className="truncate font-normal normal-case tracking-normal text-[#98A2B3]">
                    · {escapeTitle}
                  </span>
                )}
              </div>
              <h1 className="truncate text-sm font-bold tracking-tight sm:text-base">
                {meta.title}
              </h1>
            </div>
          </div>

          <Link
            href="/admin"
            className="shrink-0 rounded-xl border border-white/10 bg-[#1B202C] px-3 py-1.5 text-xs font-semibold text-[#98A2B3] transition hover:text-white"
          >
            Save &amp; Exit
          </Link>
        </div>

        {/* 5-Step Progress Strip */}
        <div className="border-t border-white/8 bg-[#0C0E13]/70">
          <nav
            aria-label="Room build steps"
            className="mx-auto grid max-w-4xl grid-cols-5 gap-1 px-3 py-2 sm:gap-2 sm:px-6"
          >
            {BUILD_STEPS.map((item) => {
              const isCurrent = item.step === currentStep;
              const isCompleted = item.step < currentStep || item.step <= maxCompletedStep;
              const canJump =
                Boolean(onSelectStep) &&
                !isCurrent &&
                (item.step <= Math.max(currentStep, maxCompletedStep + 1));

              const inner = (
                <>
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                      isCurrent
                        ? "bg-[#E5B85B] text-[#14110A]"
                        : isCompleted
                          ? "bg-[#34D399]/20 text-[#34D399]"
                          : "bg-white/8 text-[#667085]"
                    }`}
                  >
                    {isCompleted && !isCurrent ? (
                      <Check className="h-3 w-3" />
                    ) : (
                      item.step
                    )}
                  </span>
                  <span
                    className={`truncate text-[11px] font-semibold ${
                      isCurrent
                        ? "text-[#F5F7FA]"
                        : isCompleted
                          ? "text-[#A7F3D0]"
                          : "text-[#667085]"
                    }`}
                  >
                    {item.shortTitle}
                  </span>
                </>
              );

              const baseClass = `flex items-center justify-center gap-1.5 rounded-xl border px-2 py-1.5 transition sm:justify-start sm:px-3 ${
                isCurrent
                  ? "border-[#E5B85B]/55 bg-[#1B202C]"
                  : isCompleted
                    ? "border-[#34D399]/20 bg-[#141821]/80"
                    : "border-transparent bg-transparent"
              }`;

              if (canJump && onSelectStep) {
                return (
                  <button
                    key={item.step}
                    type="button"
                    onClick={() => onSelectStep(item.step)}
                    className={`${baseClass} cursor-pointer hover:border-white/25`}
                  >
                    {inner}
                  </button>
                );
              }

              return (
                <div key={item.step} className={baseClass}>
                  {inner}
                </div>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-5 px-4 pb-28 pt-5 sm:px-6 sm:pt-7">
        {/* Contextual Host Guide Callout */}
        <section className="rounded-2xl border border-[#E5B85B]/25 bg-gradient-to-br from-[#1B202C] to-[#141821] p-4 shadow-lg">
          <button
            type="button"
            onClick={() => setGuideOpen((v) => !v)}
            className="flex w-full items-center justify-between gap-3 text-left"
          >
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#E5B85B]/15 text-[#E5B85B]">
                <Compass className="h-4 w-4" />
              </span>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-[#E5B85B]">
                  Host Guide
                </div>
                <div className="text-sm font-bold text-[#F5F7FA]">
                  {guideTitle}
                </div>
              </div>
            </div>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/5 text-[#98A2B3]">
              {guideOpen ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </span>
          </button>

          {guideOpen && (
            <div className="mt-3 border-t border-white/8 pt-3 text-xs leading-relaxed text-[#CBD5E1]">
              <p>{guideSummary}</p>
              {guideTips && guideTips.length > 0 && (
                <ul className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                  {guideTips.map((tip, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 rounded-xl border border-white/8 bg-[#0C0E13]/65 px-3 py-2 text-[11px] text-[#98A2B3]"
                    >
                      <span className="font-mono-tabular mt-0.5 font-bold text-[#E5B85B]">
                        {idx + 1}.
                      </span>
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>

        {notice && (
          <div className="rounded-2xl border border-[#34D399]/30 bg-[#34D399]/10 px-4 py-3 text-xs font-medium text-[#A7F3D0]">
            {notice}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-2xl border border-[#F87171]/35 bg-[#F87171]/10 px-4 py-3 text-xs font-medium text-[#FCA5A5]"
          >
            {error}
          </div>
        )}

        {children}
      </main>

      {/* Sticky Bottom Action Bar */}
      {footer && (
        <div className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-[#141821]/95 backdrop-blur">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            {footer}
          </div>
        </div>
      )}
    </div>
  );
}
