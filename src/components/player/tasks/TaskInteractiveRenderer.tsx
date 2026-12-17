"use client";

import { ArrowRight } from "lucide-react";
import { ChoiceCardsInput } from "@/components/player/tasks/ChoiceCardsInput";
import { ColorSequenceInput } from "@/components/player/tasks/ColorSequenceInput";
import { DialLockInput } from "@/components/player/tasks/DialLockInput";
import { EvidencePhotoClue } from "@/components/player/tasks/EvidencePhotoClue";
import { PhotoMatchInput } from "@/components/player/tasks/PhotoMatchInput";
import { SequenceOrderInput } from "@/components/player/tasks/SequenceOrderInput";
import type {
  PublicTaskState,
  StoryArcId,
  StoryTheme,
  SubmitAnswerResult,
} from "@/types/game";

interface TaskInteractiveRendererProps {
  task: PublicTaskState;
  teamId: string;
  deviceId: string;
  storyId: StoryArcId;
  roomName: string;
  theme: StoryTheme;
  guess: string;
  onGuessChange: (value: string) => void;
  submitting: boolean;
  cooldownLeft: number;
  shake: boolean;
  feedback: string | null;
  onSubmitAnswerValue: (value: string) => Promise<void>;
  onPhotoVerifiedSolve: (solveResult: SubmitAnswerResult | null) => Promise<void>;
}

export function TaskInteractiveRenderer({
  task,
  teamId,
  deviceId,
  storyId,
  roomName,
  theme,
  guess,
  onGuessChange,
  submitting,
  cooldownLeft,
  shake,
  feedback,
  onSubmitAnswerValue,
  onPhotoVerifiedSolve,
}: TaskInteractiveRendererProps) {
  const effectiveType = task.taskType ?? task.inputType ?? "text";
  const cfg = task.taskConfig ?? null;

  return (
    <div key={task.id}>
      {/* Optional Evidence Crop from Host's Stored Room Photo */}
      {task.mediaClue && (
        <EvidencePhotoClue
          mediaClue={task.mediaClue}
          hintsRevealed={task.hintsRevealed}
          theme={theme}
        />
      )}

      {effectiveType === "dial_lock" ? (
        <DialLockInput
          dialLength={cfg?.dialLength ?? 3}
          dialLabels={cfg?.dialLabels}
          theme={theme}
          submitting={submitting}
          cooldownLeft={cooldownLeft}
          shake={shake}
          feedback={feedback}
          demoAnswerHint={task.demoAnswerHint}
          onSubmit={(val) => void onSubmitAnswerValue(val)}
        />
      ) : effectiveType === "color_sequence" &&
        cfg?.colorSwatches &&
        cfg.colorSwatches.length >= 2 ? (
        <ColorSequenceInput
          swatches={cfg.colorSwatches}
          sequenceLength={cfg.sequenceLength ?? 4}
          theme={theme}
          submitting={submitting}
          cooldownLeft={cooldownLeft}
          shake={shake}
          feedback={feedback}
          demoAnswerHint={task.demoAnswerHint}
          onSubmit={(val) => void onSubmitAnswerValue(val)}
        />
      ) : effectiveType === "sequence" &&
        cfg?.sequenceItems &&
        cfg.sequenceItems.length >= 2 ? (
        <SequenceOrderInput
          items={cfg.sequenceItems}
          theme={theme}
          submitting={submitting}
          cooldownLeft={cooldownLeft}
          shake={shake}
          feedback={feedback}
          demoAnswerHint={task.demoAnswerHint}
          onSubmit={(val) => void onSubmitAnswerValue(val)}
        />
      ) : effectiveType === "choice" &&
        cfg?.choices &&
        cfg.choices.length >= 2 ? (
        <ChoiceCardsInput
          choices={cfg.choices}
          theme={theme}
          submitting={submitting}
          cooldownLeft={cooldownLeft}
          shake={shake}
          feedback={feedback}
          demoAnswerHint={task.demoAnswerHint}
          onSubmit={(val) => void onSubmitAnswerValue(val)}
        />
      ) : effectiveType === "photo_match" ? (
        <PhotoMatchInput
          taskId={task.id}
          teamId={teamId}
          deviceId={deviceId}
          storyId={storyId}
          roomName={roomName}
          photoTargetPrompt={cfg?.photoTargetPrompt}
          theme={theme}
          onVerifiedSolve={onPhotoVerifiedSolve}
        />
      ) : (
        /* Classic Text / Digits Input */
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!guess.trim()) return;
            void onSubmitAnswerValue(guess);
          }}
          className="flex flex-col gap-3"
        >
          <label
            htmlFor="answer-input"
            className="text-xs font-semibold uppercase tracking-wider text-[#98A2B3]"
          >
            Your Answer
          </label>
          <input
            id="answer-input"
            type="text"
            inputMode={task.inputType === "digits" ? "numeric" : "text"}
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            value={guess}
            onChange={(e) => {
              const val =
                task.inputType === "digits"
                  ? e.target.value.replace(/[^0-9]/g, "")
                  : e.target.value.toUpperCase();
              onGuessChange(val);
            }}
            placeholder={
              task.demoAnswerHint
                ? `Hint: ${task.demoAnswerHint}`
                : task.placeholder || "Type your answer"
            }
            className={`font-mono-tabular h-[58px] w-full rounded-2xl border bg-[#1B202C] px-4 text-lg font-semibold tracking-wider text-[#F5F7FA] placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:tracking-normal placeholder:text-[#667085] focus:outline-none focus:ring-4 ${
              shake
                ? "animate-shake border-[#F87171]/70 focus:ring-[#F87171]/20"
                : "border-[#E5B85B]/40 focus:border-[#E5B85B] focus:ring-[#E5B85B]/15"
            }`}
          />

          <div
            role="status"
            aria-live="polite"
            className="min-h-[20px] text-xs font-medium text-[#FCA5A5]"
          >
            {feedback}
          </div>

          <button
            type="submit"
            disabled={!guess.trim() || submitting || cooldownLeft > 0}
            className="btn-gold flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl text-base font-bold transition"
          >
            {cooldownLeft > 0
              ? `Try again in ${cooldownLeft}s`
              : submitting
                ? "Checking..."
                : "Submit Answer"}
            {cooldownLeft === 0 && !submitting && (
              <ArrowRight className="h-5 w-5" />
            )}
          </button>
        </form>
      )}
    </div>
  );
}
