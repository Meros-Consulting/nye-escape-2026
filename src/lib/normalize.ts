/**
 * Deterministic answer normalization.
 * Mirrors `public.normalize_answer(text)` in supabase/migrations/001_schema.sql.
 */
export function normalizeAnswer(raw: string): string {
  return raw
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

export function isAnswerCorrect(
  guess: string,
  acceptedAnswers: readonly string[],
): boolean {
  const normalizedGuess = normalizeAnswer(guess);
  if (!normalizedGuess) return false;
  return acceptedAnswers.some(
    (accepted) => normalizeAnswer(accepted) === normalizedGuess,
  );
}

export interface PartialMatchScore {
  partsCorrect: number;
  partsTotal: number;
}

/**
 * Computes deterministic partial-match feedback without leaking WHICH parts matched.
 * - For text puzzles with `answerParts`: counts how many required part groups appear in the guess.
 * - For digit-lock puzzles (`inputType === "digits"`): counts positional digit matches.
 */
export function scoreAnswerParts(
  guess: string,
  acceptedAnswers: readonly string[],
  answerParts: readonly (readonly string[])[],
  inputType: "text" | "digits",
): PartialMatchScore {
  const normalizedGuess = normalizeAnswer(guess);
  if (!normalizedGuess) {
    return {
      partsCorrect: 0,
      partsTotal:
        inputType === "digits"
          ? normalizeAnswer(acceptedAnswers[0] ?? "").length
          : answerParts.length,
    };
  }

  if (inputType === "digits" && acceptedAnswers.length > 0) {
    const target = normalizeAnswer(acceptedAnswers[0]);
    let matches = 0;
    for (let i = 0; i < Math.min(target.length, normalizedGuess.length); i++) {
      if (normalizedGuess[i] === target[i]) {
        matches += 1;
      }
    }
    return { partsCorrect: matches, partsTotal: target.length };
  }

  if (answerParts.length === 0) {
    return { partsCorrect: 0, partsTotal: 0 };
  }

  let partsCorrect = 0;
  for (const group of answerParts) {
    const matched = group.some((option) => {
      const normOpt = normalizeAnswer(option);
      return normOpt.length > 0 && normalizedGuess.includes(normOpt);
    });
    if (matched) partsCorrect += 1;
  }

  return { partsCorrect, partsTotal: answerParts.length };
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const BLOCKED_CODES = new Set([
  "FUCK",
  "SHIT",
  "CUNT",
  "DICK",
  "COCK",
  "PISS",
  "TWAT",
  "ARSE",
  "SLUT",
  "WHOR",
  "NAZI",
  "RAPE",
  "PORN",
  "SUCK",
  "DAMN",
  "HELL",
  "BOOB",
  "TITS",
  "ANUS",
  "WANK",
  "JIZZ",
  "FART",
  "CRAP",
  "TURD",
]);

export function generateTeamCode(
  existingCodes: ReadonlySet<string> = new Set(),
  randomFn: () => number = Math.random,
): string {
  for (let attempt = 0; attempt < 200; attempt++) {
    let code = "";
    for (let i = 0; i < 4; i++) {
      const idx = Math.floor(randomFn() * CODE_ALPHABET.length);
      code += CODE_ALPHABET[idx];
    }
    if (!BLOCKED_CODES.has(code) && !existingCodes.has(code)) {
      return code;
    }
  }
  return "NY26";
}
