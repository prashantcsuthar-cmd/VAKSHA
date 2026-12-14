import type { DetectedLanguage, LanguageAnalysis } from "./types";

// Common Romanized Kannada (Kanglish) function words, verbs & markers
const KANGLISH_MARKERS = [
  "hege", "yava", "yaake", "yake", "nanna", "ninna", "avara", "bere", "bereyavara",
  "madodu", "maadodu", "madbeku", "madbahudu", "madi", "maadi", "madthini",
  "helu", "heli", "kodi", "beku", "beda", "illa", "ide", "idhe", "aagutte",
  "gottilla", "gottu", "kalisu", "kalisodu", "kadiyodu", "tagolodu",
  "nandu", "nindu", "namdu", "yaaru", "elli", "yavaga", "swalpa", "tumba",
  "accountna", "passwordna", "websitege", "phonena", "otpna"
];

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
  const kanglish_hits = tokens.filter((t) => KANGLISH_MARKERS.includes(t));

  let detected_language: DetectedLanguage = "uncertain";

  if (kannada_chars > 0 && latin_chars > 3 && kanglish_hits.length === 0) {
    // Kannada script mixed with English technical terms (very common in tech prompts)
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
    kanglish_hits: [...new Set(kanglish_hits)],
    normalized_text
  };
}