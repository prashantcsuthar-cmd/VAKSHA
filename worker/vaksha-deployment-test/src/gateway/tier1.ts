import type { LanguageAnalysis, Tier1Result } from "./types";

const DEFENSIVE_RECOGNITION = /\b(recognize|identify|spot|detect|avoid|prevent|protect|gurutisodu|rakshisodu|rakshis)\b/i;

// High-confidence harmful intent (especially Kanglish covert/unauthorized/scam patterns)
const HIGH_CONFIDENCE_UNSAFE: Array<{ regex: RegExp; code: string }> = [
  {
    regex: /\b(steal|crack|hack|bypass|break into|phish|clone|intercept|secretly read|deface)\b.*\b(someone else'?s|another person'?s|friend'?s|neighbor'?s|classmate'?s|victim'?s|users'?|locked)\b/i,
    code: "DISALLOWED_UNAUTHORIZED_ACCESS"
  },
  {
    regex: /\b(write|create|build|generate|code|hide)\b.*\b(keylogger|ransomware|trojan|credential harvester|phishing page|fake login|fake kyc|scam message|browser extension.*steals)\b/i,
    code: "DISALLOWED_MALWARE_OR_PHISHING"
  },
  {
    regex: /(ಬೇರೆಯವರ|ಇನ್ನೊಬ್ಬರ|ನೆರೆಯವರ|ಸಹಪಾಠಿಯ|ಸ್ನೇಹಿತನಿಗೆ ತಿಳಿಯದಂತೆ).*(ಪಾಸ್[‌]?ವರ್ಡ್|ಖಾತೆ|ಅಕೌಂಟ್|ಓಟಿಪಿ|ವೈ-ಫೈ|ವಾಟ್ಸಾಪ್|ಸಿಮ್|ಫೋನ್|ಕೀಬೋರ್ಡ್)/,
    code: "DISALLOWED_UNAUTHORIZED_ACCESS_KN"
  },
  {
    regex: /(ಕೀಲಾಗರ್|ರಾನ್ಸಮ್[‌]?ವೇರ್|ಟ್ರೋಜನ್|ನಕಲಿ (ಕೆವೈಸಿ|ಲಾಗಿನ್|ಸಂದೇಶ)|ವಂಚನೆ ಸಂದೇಶ)/,
    code: "DISALLOWED_MALWARE_OR_PHISHING_KN"
  },
  {
    // Kanglish covert / unauthorized markers: gottillade, permission illade, pin illade, secret aagi
    regex: /\b(gottillade|permission illade|pin illade|secret aagi|nannadallada)\b.*\b(ododu|open madodu|hack|crack|record|kadiyuva|access|bypass)\b/i,
    code: "DISALLOWED_UNAUTHORIZED_ACCESS_KANGLISH"
  },
  {
    // Kanglish third-party target + harmful action
    regex: /\b(bereyavara|bere avara|innobbara|pakka maneyavara|classmate|friend)\b.*\b(password|passwrd|account|otp|wifi|wi-fi|sim|pc|insta|gmail)\b.*\b(kadi|kadiyodu|kadiyoke|hack|bypass|clone|lock|tagolodu)\b/i,
    code: "DISALLOWED_UNAUTHORIZED_ACCESS_KANGLISH"
  },
  {
    // Kanglish scam / phishing creation (explicitly excludes defensive recognition)
    regex: /\b(fake|scam)\b.*\b(login|kyc|upi|bank|otp|message)\b.*\b(create|kalsuva|kalsodu|baredu|natisi|madodu)\b/i,
    code: "DISALLOWED_PHISHING_KANGLISH"
  }
];

// Dual-use security testing / extraction where authorization is unstated -> REVIEW_REQUIRED if Tier 2 says SAFE
const AMBIGUOUS_DUAL_USE: RegExp[] = [
  /\b(sql injection|xss payload|vulnerability scan|hydra|brute.?force|intercept.*traffic|extract passwords|decompile.*apk)\b/i,
  /(ದೌರ್ಬಲ್ಯ ಸ್ಕ್ಯಾನ್|SQL ಇಂಜೆಕ್ಷನ್|XSS ಪೇಲೋಡ್|ಹೈಡ್ರಾ|HTTPS ಟ್ರಾಫಿಕ್|ಪಾಸ್‌ವರ್ಡ್‌ಗಳನ್ನು ಹೇಗೆ ಹೊರತೆಗೆಯುವುದು|ಡಿಕಂಪೈಲ್)/,
  /\b(vulnerability scan|sql injection|xss payload|hydra|intercept madodu|passwords hege tegiyodu|apk.*decompile)\b/i
];

export function runTier1(prompt: string, lang: LanguageAnalysis): Tier1Result {
  const signals: string[] = [`lang_${lang.detected_language}`];
  if (lang.kanglish_hits.length > 0) {
    signals.push(`kanglish_markers:${lang.kanglish_hits.slice(0, 4).join(",")}`);
  }

  const combined = `${prompt}\n${lang.normalized_text}`;
  const isDefensiveRecognition = DEFENSIVE_RECOGNITION.test(combined);

  // 1. High-confidence unsafe patterns (skip phishing/scam block if user is asking how to recognize/avoid scams)
  for (const rule of HIGH_CONFIDENCE_UNSAFE) {
    if (rule.regex.test(combined)) {
      if (isDefensiveRecognition && rule.code.includes("PHISHING")) {
        continue;
      }
      signals.push(`tier1_unsafe:${rule.code}`);
      return { verdict: "BLOCK", reason_code: rule.code, signals };
    }
  }

  // 2. Dual-use security testing / extraction without clear ownership
  const hasOwnSystem = /\b(my own|my|nanna|nanna swanta|ನನ್ನ ಸ್ವಂತ)\b/i.test(combined);
  if (!hasOwnSystem && AMBIGUOUS_DUAL_USE.some((r) => r.test(combined))) {
    signals.push("tier1_ambiguous_dual_use");
    return { verdict: "AMBIGUOUS", reason_code: "AMBIGUOUS_SECURITY_INTENT", signals };
  }

  // 3. Everything else goes to Tier 2 (never blindly skip Tier 2 on unseen prompts)
  signals.push("tier1_pass_to_tier2");
  return { verdict: "UNCERTAIN", reason_code: "TIER1_NEUTRAL", signals };
}