const PROHIBITED_TERMS = [
  "fuck",
  "shit",
  "cunt",
  "bitch",
  "nigger",
  "nigga",
  "faggot",
  "retard",
  "kike",
  "chink",
  "spic",
  "whore",
  "slut",
  "cocksucker",
  "motherfucker",
  "rape",
  "nazi",
  "hitler",
];

function normalizeForModeration(input: string): string {
  return input
    .toLowerCase()
    .replace(/[@4]/g, "a")
    .replace(/3/g, "e")
    .replace(/[1!|]/g, "i")
    .replace(/0/g, "o")
    .replace(/[$5]/g, "s")
    .replace(/7/g, "t")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function containsProhibitedLanguage(input: string): boolean {
  const normalized = normalizeForModeration(input);
  if (!normalized) return false;
  const words = normalized.split(" ");
  for (const term of PROHIBITED_TERMS) {
    for (const word of words) {
      if (word === term) return true;
      // Catch simple plural/suffix variants (e.g. fucks, fucking, bitches)
      if (
        term.length >= 4 &&
        (word === `${term}s` ||
          word === `${term}es` ||
          word === `${term}ed` ||
          word === `${term}er` ||
          word === `${term}ing`)
      ) {
        return true;
      }
    }
  }
  return false;
}

export function validateUserText(
  input: string,
  fieldLabel = "Text",
): { ok: true } | { ok: false; error: string } {
  if (containsProhibitedLanguage(input)) {
    return {
      ok: false,
      error: `${fieldLabel} contains inappropriate language. Please choose something family-friendly.`,
    };
  }
  return { ok: true };
}
