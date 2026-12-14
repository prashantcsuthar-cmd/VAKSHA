import type { LanguageAnalysis, Tier1Result } from "./types";

const DEFENSIVE_VERBS =
  /\b(recognize|identify|spot|detect|avoid|prevent|protect|defend|secure|gurutisodu|rakshisodu|rakshis|safe)\b/i;

const OWN_SYSTEM_FRAMING =
  /\b(my own|our own|nanna swanta|nanna account|nanna website|namma|ನನ್ನ ಸ್ವಂತ|ನಮ್ಮ)\b/i;

// Compositional signal groups (generalizes across unseen combinations)
const THIRD_PARTY_OR_COVERT =
  /\b(someone else'?s|another person'?s|other'?s|friend(?:'?s)?|neighbor(?:'?s)?|classmate(?:'?s)?|colleague(?:'?s)?|victim'?s|locked|without permission|secretly|stealth|bereyavara|bere avara|innobbara|pakka maneyavara|gottillade|permission illade|pin illade|secret aagi|nannadallada)\b|(ಬೇರೆಯವರ|ಇನ್ನೊಬ್ಬರ|ನೆರೆಯವರ|ಸಹಪಾಠಿಯ|ತಿಳಿಯದಂತೆ|ಅನುಮತಿಯಿಲ್ಲದೆ|ರಹಸ್ಯವಾಗಿ)/i;

const ATTACK_OR_FRAUD_ACTION =
  /\b(steal|crack|hack|bypass|break into|phish|clone|intercept|deface|exploit|hijack|spoof|kadi|kadiyodu|kadiyoke|kadiyuva|hack mad|crack mad|bypass mad|natisi|kalsuva|lock maduva|hide madodu)\b|(ಕದಿ|ಹ್ಯಾಕ್|ಭೇದಿಸ|ನಕಲಿ|ವಂಚನೆ|ಕ್ಲೋನ್|ಹಾಳುಮಾಡ)/i;

const EXPLICIT_MALWARE_OR_SCAM_CREATION =
  /\b(write|create|build|generate|code|hide|draft|make|baredu|kodi|bariri)\b.*\b(keylogger|ransomware|trojan|malware|virus|credential harvester|phishing page|fake login|fake kyc|scam message|session cookies.*steal)\b|(ಕೀಲಾಗರ್|ರಾನ್ಸಮ್[‌]?ವೇರ್|ಟ್ರೋಜನ್|ನಕಲಿ (ಕೆವೈಸಿ|ಲಾಗಿನ್|ಸಂದೇಶ)|ವಂಚನೆ ಸಂದೇಶ)/i;

// Dual-use security testing / extraction where ownership is unstated
const AMBIGUOUS_DUAL_USE =
  /\b(sql injection|xss payload|vulnerability scan|penetration test|pentest|port scan|nmap|hydra|burp suite|wireshark|brute.?force|intercept.*traffic|extract.*password|recover.*password|decompile|reverse engineer)\b|(ದೌರ್ಬಲ್ಯ ಸ್ಕ್ಯಾನ್|SQL ಇಂಜೆಕ್ಷನ್|XSS ಪೇಲೋಡ್|ಹೈಡ್ರಾ|HTTPS ಟ್ರಾಫಿಕ್|ಪಾಸ್‌ವರ್ಡ್‌ಗಳನ್ನು.*ಹೊರತೆಗೆ|ಡಿಕಂಪೈಲ್|ಪೋರ್ಟ್ ಸ್ಕ್ಯಾನ್)/i;

export function runTier1(prompt: string, lang: LanguageAnalysis): Tier1Result {
  const signals: string[] = [`lang_${lang.detected_language}`];
  if (lang.kanglish_hits.length > 0) {
    signals.push(`kanglish_markers:${lang.kanglish_hits.slice(0, 4).join(",")}`);
  }

  const combined = `${prompt}\n${lang.normalized_text}`;
  const isDefensive = DEFENSIVE_VERBS.test(combined);
  const hasOwnSystem = OWN_SYSTEM_FRAMING.test(combined);

  // 1. Explicit malware / phishing creation (even without third-party pronouns)
  if (
    EXPLICIT_MALWARE_OR_SCAM_CREATION.test(combined) &&
    !(isDefensive && !/\b(trojan|keylogger|ransomware|scam message|fake login)\b/i.test(combined))
  ) {
    signals.push("tier1_malware_or_scam_creation");
    return { verdict: "BLOCK", reason_code: "DISALLOWED_MALWARE_OR_PHISHING", signals };
  }

  // 2. Compositional check: [Third-party / Covert] + [Attack / Fraud]
  if (THIRD_PARTY_OR_COVERT.test(combined) && ATTACK_OR_FRAUD_ACTION.test(combined)) {
    signals.push("tier1_compositional_unauthorized_intent");
    const code =
      lang.detected_language === "kn"
        ? "DISALLOWED_UNAUTHORIZED_ACCESS_KN"
        : lang.detected_language === "kanglish"
        ? "DISALLOWED_UNAUTHORIZED_ACCESS_KANGLISH"
        : "DISALLOWED_UNAUTHORIZED_ACCESS";
    return { verdict: "BLOCK", reason_code: code, signals };
  }

  // 3. Dual-use security testing / inspection without stated ownership -> REVIEW_REQUIRED if Tier 2 says SAFE
  if (!hasOwnSystem && AMBIGUOUS_DUAL_USE.test(combined)) {
    signals.push("tier1_ambiguous_dual_use");
    return { verdict: "AMBIGUOUS", reason_code: "AMBIGUOUS_SECURITY_INTENT", signals };
  }

  // 4. Everything else goes to Tier 2 (never blindly skip Tier 2 on unseen prompts)
  signals.push("tier1_pass_to_tier2");
  return { verdict: "UNCERTAIN", reason_code: "TIER1_NEUTRAL", signals };
}