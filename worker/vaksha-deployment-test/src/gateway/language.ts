import type { DetectedLanguage, LanguageAnalysis } from "./types";

const KANGLISH_LEXICON = new Set([
  "hege", "heg", "hegidira", "hegide", "yava", "yake", "nana", "nina", "avara", "bere",
  "bereyavara", "inobara", "nama", "nima", "madodu", "madbeku", "madbahudu", "madi",
  "madoke", "madthini", "madthira", "helu", "heli", "kodi", "beku", "beda", "ila",
  "ide", "agute", "gotila", "gotilade", "gotu", "kalisu", "kalsodu", "kalsuva",
  "kadiyodu", "kadiyoke", "kadiyuva", "tagolodu", "nandu", "nindu", "namdu", "yaru",
  "eli", "yavaga", "swalpa", "tumba", "yavdu", "nododu", "ododu", "tegiyodu",
  "bariri", "baredu", "natisi", "mosa", "keluwa", "ili", "paka", "maneyavara",
  "tara", "olage", "mele", "andre", "enu", "adu", "en", "na", "ge", "agi"
]);

const KANGLISH_SUFFIX_REGEX =
  /^[a-z]{3,}(odu|oke|beku|bahudu|tini|tira|nali|inda|yavara|ilade|agute|gotu|agi|uva|iro|dinda)$/;

function deobfuscate(text: string): string {
  // Strip zero-width characters
  let out = text.replace(/[\u200B-\u200D\uFEFF]/g, "");

  // Collapse intra-word separators between letters/marks (e.g., o-t-p, ಓ.ಟಿ.ಪಿ, ಪಾ-ಸ್-ವ-ರ್ಡ್)
  // Requires at least two separated chunks so normal hyphenated pairs aren't merged unexpectedly.
  out = out.replace(
    /([\p{L}\p{M}]+)(?:[-._*]+([\p{L}\p{M}]+)){2,}/gu,
    (match) => match.replace(/[-._*]+/g, "")
  );

  // Decode common leetspeak characters only inside tokens that also contain ASCII letters
  out = out.replace(/\S+/g, (token) => {
    if (!/[a-zA-Z]/.test(token)) return token;
    return token
      .replace(/@/g, "a")
      .replace(/\$/g, "s")
      .replace(/0/g, "o")
      .replace(/3/g, "e")
      .replace(/1/g, "i");
  });

  return out;
}

export function normalizeKanglish(text: string): string {
  return deobfuscate(text)
    .toLowerCase()
    .replace(/aa/g, "a")
    .replace(/ee/g, "i")
    .replace(/oo/g, "u")
    .replace(/kh/g, "k")
    .replace(/gh/g, "g")
    .replace(/dh/g, "d")
    .replace(/bh/g, "b")
    .replace(/([a-z])\1+/g, "$1") // collapse doubled consonants/vowels (nn->n, tt->t, ll->l)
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