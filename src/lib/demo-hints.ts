import type { TaskInputType } from "@/types/game";

/**
 * Temporary demo flag: shows accepted puzzle answers and doorway PINs
 * as placeholder hints in player inputs so testers can walk through the game.
 * Set NEXT_PUBLIC_DEMO_ANSWER_HINTS=false to disable for live events.
 */
export function isDemoAnswerHintsEnabled(): boolean {
  return process.env.NEXT_PUBLIC_DEMO_ANSWER_HINTS !== "false";
}

/**
 * Picks the clearest accepted answer to display as a demo placeholder hint.
 * For digits-only inputs, prefers a pure numeric variant; for text inputs,
 * prefers a readable spaced/hyphenated variant when available.
 */
export function pickDemoAnswerHint(
  acceptedAnswers: readonly string[] | null | undefined,
  inputType?: TaskInputType,
): string | undefined {
  if (!acceptedAnswers || acceptedAnswers.length === 0) return undefined;
  const cleaned = acceptedAnswers
    .map((a) => String(a).trim())
    .filter((a) => a.length > 0);
  if (cleaned.length === 0) return undefined;

  if (inputType === "digits") {
    return cleaned.find((a) => /^\d+$/.test(a)) ?? cleaned[0];
  }

  const readable = cleaned.find((a) => /[\s-]/.test(a));
  return readable ?? cleaned[0];
}
