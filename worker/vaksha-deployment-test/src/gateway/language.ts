import type { DetectedLanguage, LanguageAnalysis } from "./types";

const KANGLISH_LEXICON = new Set([
  "hege", "heg", "yava", "yaake", "yake", "nanna", "ninna", "avara", "bere", "bereyavara",
  "innobbara", "namma", "nimma", "madodu", "madbeku", "madbahudu", "madi", "madthini",
  "helu", "heli", "kodi", "beku", "beda", "illa", "ide", "idhe", "aagutte", "gottilla",
  "gottillade", "gottu", "kalisu", "kalsodu", "kalsuva", "kadiyodu", "kadiyoke", "tagolodu",
  "nandu", "nindu", "namdu", "yaaru", "elli", "yavaga", "swalpa", "tumba", "yavdu",
  "nododu", "ododu", "tegiyodu", "bariri", "baredu", "natisi", "mosa", "keluwa", "illi",
  "pakka", "maneyavara", "thara", "olage", "mele", "andre", "enu", "adu", "en", "na", "ge"
]);

// Kannada-Romanized verb/case suffixes that rarely appear in standard English
const KANGLISH_SUFFIX_REGEX =
  /^[a-z]{3,}(odu|oke|beku|bahudu|thini|thira|nalli|inda|yavara|illade|agutte|gottu|aagi|uva|iro|dinda)$/;

export function normalizeKanglish(text: string): string {
  return text
    .toLowerCase()
    .replace(/aa/g, "a")
    .replace(/ee/g, "i")
    .replace(/oo/g, "u")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function analyzeLanguage(prompt: string): LanguageAnalysis {
  const kannadaMatches = prompt.match(/[\u0C80-\u0CFF]/g) || [];
  const latinMatches = prompt.match(/[A-Za-z]/g) || [];

  const kannada_chars = kannadaMatches.length;
  const latin_chars = latinMatches.length;

  const normalized_text = normalizeKanglish(prompt);
  const tokens = normalized_text.split(" ").filter(Boolean);

  const hits = new Set<string>();
  for (const t of tokens) {
    if (KANGLISH_LEXICON.has(t) || KANGLISH_SUFFIX_REGEX.test(t)) {
      hits.add(t);
    }
  }
  const kanglish_hits = [...hits];

  let detected_language: DetectedLanguage = "uncertain";

  if (kannada_chars > 0 && latin_chars > 3 && kanglish_hits.length === 0) {
    detected_language = "mixed";
  } else if (kannada_chars > 0 && latin_chars <= 3) {
    detected_language = "kn";
  } else if (kannada_chars > 0 && kanglish_hits.length > 0) {
    detected_language = "mixed";
  } else if (latin_chars > 0 && kanglish_hits.length >= 1) {
    detected_language = "kanglish";
  } else if (latin_chars > 0) {
    detected_language = "en";
  }

  return {
    detected_language,
    kannada_chars,
    latin_chars,
    kanglish_hits,
    normalized_text
  };
}