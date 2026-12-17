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

/**
 * Computes Levenshtein edit distance between two normalized strings.
 */
export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  let curr = new Array<number>(b.length + 1);

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost,
      );
    }
    [prev, curr] = [curr, prev];
  }
  return prev[b.length];
}

/**
 * Returns true if the guess is a 1-character typo on a non-digit answer of >= 6 chars.
 */
export function isNearMissTypo(
  guess: string,
  acceptedAnswers: readonly string[],
  inputType: "text" | "digits" = "text",
): boolean {
  if (inputType === "digits") return false;
  const normGuess = normalizeAnswer(guess);
  if (normGuess.length < 5) return false;
  return acceptedAnswers.some((accepted) => {
    const normAcc = normalizeAnswer(accepted);
    if (normAcc.length < 6) return false;
    return levenshteinDistance(normGuess, normAcc) === 1;
  });
}

/**
 * Expands a normalized [ymin, xmin, ymax, xmax] (0..1000) crop box as hints are revealed,
 * turning Evidence Photo Crops into progressive visual zoom-out hints.
 */
export function expandCropBoxForHints(
  box: readonly [number, number, number, number],
  hintsRevealed: number,
): [number, number, number, number] {
  const [ymin, xmin, ymax, xmax] = box;
  const clampedLevel = Math.max(0, Math.min(3, Math.floor(hintsRevealed)));
  if (clampedLevel === 0) {
    return [
      Math.max(0, Math.min(950, ymin)),
      Math.max(0, Math.min(950, xmin)),
      Math.max(50, Math.min(1000, ymax)),
      Math.max(50, Math.min(1000, xmax)),
    ];
  }
  // Each hint expands padding outward by +140 units (14% of image) on each side
  const pad = clampedLevel * 140;
  return [
    Math.max(0, ymin - pad),
    Math.max(0, xmin - pad),
    Math.min(1000, ymax + pad),
    Math.min(1000, xmax + pad),
  ];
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
