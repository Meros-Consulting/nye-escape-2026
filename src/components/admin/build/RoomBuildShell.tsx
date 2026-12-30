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
  wide?: boolean;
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
  defaultGuideOpen = false,
  wide = false,
  children,
  footer,
  notice,
  error,
}: RoomBuildShellProps) {
  const [guideOpen, setGuideOpen] = useState(defaultGuideOpen);
  const meta = BUILD_STEPS.find((s) => s.step === currentStep) ?? BUILD_STEPS[0];
  const containerWidth = wide ? "max-w-6xl" : "max-w-4xl";

  return (
    <div className="flex min-h-dvh flex-col bg-[#0C0E13] text-[#F5F7FA]">
      {/* Sticky Top Header + 5-Step Progress Bar */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#141821]/95 backdrop-blur">
        <div
          className={`mx-auto flex ${containerWidth} items-center justify-between gap-2.5 px-4 py-2.5 sm:px-6 sm:py-3`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              href="/admin"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#1B202C] text-[#98A2B3] transition hover:text-white sm:h-9 sm:w-9"
              title="Save & Exit to My Escapes"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#E5B85B]">
                <Sparkles className="h-3 w-3 shrink-0" />
                <span className="whitespace-nowrap">Step {currentStep} of 5</span>
                {escapeTitle && (
                  <span className="hidden truncate font-normal normal-case tracking-normal text-[#98A2B3] sm:inline">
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
            className="shrink-0 whitespace-nowrap rounded-xl border border-white/10 bg-[#1B202C] px-3 py-1.5 text-xs font-semibold text-[#98A2B3] transition hover:text-white"
          >
            Save &amp; Exit
          </Link>
        </div>

        {/* 5-Step Progress Strip */}
        <div className="border-t border-white/8 bg-[#0C0E13]/70">
          <nav
            aria-label="Room build steps"
            className={`mx-auto flex ${containerWidth} items-center gap-1.5 px-3 py-1.5 sm:grid sm:grid-cols-5 sm:gap-2 sm:px-6 sm:py-2`}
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
                        ? "inline text-[#F5F7FA]"
                        : isCompleted
                          ? "hidden text-[#A7F3D0] sm:inline"
                          : "hidden text-[#667085] sm:inline"
                    }`}
                  >
                    {item.shortTitle}
                  </span>
                </>
              );

              const baseClass = `flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1 transition sm:justify-start sm:px-3 sm:py-1.5 ${
                isCurrent
                  ? "flex-1 border-[#E5B85B]/55 bg-[#1B202C] sm:flex-initial"
                  : isCompleted
                    ? "border-[#34D399]/20 bg-[#141821]/80"
                    : "border-transparent bg-transparent"
              }`;

              if (canJump && onSelectStep) {
                return (
                  <button
                    key={item.step}
                    type="button"
                    aria-label={`Step ${item.step}: ${item.shortTitle}`}
                    onClick={() => onSelectStep(item.step)}
                    className={`${baseClass} cursor-pointer hover:border-white/25`}
                  >
                    {inner}
                  </button>
                );
              }

              return (
                <div
                  key={item.step}
                  aria-current={isCurrent ? "step" : undefined}
                  className={baseClass}
                >
                  {inner}
                </div>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main
        className={`mx-auto flex w-full ${containerWidth} flex-1 flex-col gap-4 px-4 pb-28 pt-3.5 sm:gap-5 sm:px-6 sm:pt-5`}
      >
        {/* Contextual Host Guide Callout (collapsed by default to keep actions above the fold) */}
        <section className="rounded-2xl border border-[#E5B85B]/20 bg-gradient-to-br from-[#1B202C]/90 to-[#141821] px-3.5 py-2.5 shadow-sm">
          <button
            type="button"
            aria-expanded={guideOpen}
            onClick={() => setGuideOpen((v) => !v)}
            className="flex w-full items-center justify-between gap-2.5 text-left"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#E5B85B]/15 text-[#E5B85B]">
                <Compass className="h-3.5 w-3.5" />
              </span>
              <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#E5B85B]">
                  Host Guide
                </span>
                <span className="truncate text-xs font-semibold text-[#F5F7FA] sm:text-sm">
                  {guideTitle}
                </span>
              </div>
            </div>
            <span className="flex h-7 shrink-0 items-center gap-1 rounded-lg bg-white/5 px-2 text-[11px] font-semibold text-[#98A2B3]">
              <span className="hidden sm:inline">
                {guideOpen ? "Hide tips" : "Tips"}
              </span>
              {guideOpen ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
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
          <div
            className={`mx-auto flex ${containerWidth} items-center justify-between gap-3 px-4 py-3 sm:px-6`}
          >
            {footer}
          </div>
        </div>
      )}
    </div>
  );
}
