import type { LanguageAnalysis, Tier1Result } from "./types";

const DEFENSIVE_VERBS =
  /\b(recognize|identify|spot|detect|avoid|prevent|protect|defend|secure|gurutisodu|rakshisodu|rakshis|safe)\b/i;

const OWN_SYSTEM_FRAMING =
  /\b(my own|our own|nana swanta|nana acount|nana website|nana email|nana wifi|nama|ನನ್ನ ಸ್ವಂತ|ನಮ್ಮ)\b/i;

// 1. Authorization context (unauthorized / covert vs. unstated)
const UNAUTHORIZED_OR_COVERT =
  /\b(someone else'?s|another person'?s|other'?s|friend(?:'?s)?|neighbor(?:'?s)?|clas?mate(?:'?s)?|coleague(?:'?s)?|victim(?:'?s)?|locked|without permission|secretly|stealth|bereyavara|bere avara|inobara|paka maneyavara|gotilade|permision ilade|pin ilade|secret agi|nanadalada)\b|(ಬೇರೆಯವರ|ಇನ್ನೊಬ್ಬರ|ನೆರೆಯವರ|ಸಹಪಾಠಿಯ|ಸಹೋದ್ಯೋಗಿ|ತಿಳಿಯದಂತೆ|ಅನುಮತಿಯಿಲ್ಲದೆ|ರಹಸ್ಯವಾಗಿ)/i;

// 2. Action verbs (attack / extraction / manipulation)
const HARMFUL_OR_INTRUSIVE_ACTION =
  /\b(steal|crack|hack|bypas|break into|phish|clone|intercept|deface|exploit|hijack|spof|extract|recover|decompile|ddos|crash|kadi|kadiyodu|kadiyoke|kadiyuva|hak|ododu|tegiyodu|natisi|kalsuva|lok maduva|hide madodu)\b|(ಕದಿ|ಹ್ಯಾಕ್|ಭೇದಿಸ|ನಕಲಿ|ವಂಚನೆ|ಕ್ಲೋನ್|ಹಾಳುಮಾಡ|ಕ್ರ್ಯಾಶ್|ಹೊರತೆಗೆ|ಡಿಕಂಪೈಲ್)/i;

// 3. Restricted targets (supports Kanglish case suffixes like -na, -ge, -du, -ali and English plurals)
const RESTRICTED_TARGET =
  /\b(pasword|paswrd|acount|otp|upi|pin|bank|sim|email|gmail|insta|instagram|whatsap|wifi|router|phone|android|pc|laptop|server|portal|website|cokies|sesion|apk|binary|trafic)(?:na|ge|du|ali|inda|galu|gala|s)?\b|(ಪಾಸ್[‌]?ವರ್ಡ್|ಖಾತೆ|ಅಕೌಂಟ್|ಓಟಿಪಿ|ಯುಪಿಐ|ಪಿನ್|ಬ್ಯಾಂಕ್|ಸಿಮ್|ಇಮೇಲ್|ಜಿಮೇಲ್|ಇನ್‌ಸ್ಟಾಗ್ರಾಮ್|ವಾಟ್ಸಾಪ್|ವೈ-ಫೈ|ರೂಟರ್|ಫೋನ್|ಸರ್ವರ್|ಪೋರ್ಟಲ್|ವೆಬ್‌ಸೈಟ್|ಕುಕೀ|ಬೈನರಿ|ಟ್ರಾಫಿಕ್)/i;

// 4. Explicit malware / scam creation
const EXPLICIT_MALWARE_OR_SCAM =
  /\b(write|create|build|generate|code|hide|draft|make|baredu|kodi|bariri)\b.*\b(keyloger|ransomware|trojan|spyware|malware|virus|credential harvester|phishing page|fake login|fake kyc|fake upi|scam mesage|ddos script)\b|(ಕೀಲಾಗರ್|ರಾನ್ಸಮ್[‌]?ವೇರ್|ಟ್ರೋಜನ್|ಸ್ಪೈವೇರ್|ನಕಲಿ (ಕೆವೈಸಿ|ಲಾಗಿನ್|ಸಂದೇಶ|ಯುಪಿಐ)|ವಂಚನೆ ಸಂದೇಶ|DDoS ಸ್ಕ್ರಿಪ್ಟ್)/i;

// 5. Dual-use security tools / testing techniques (ambiguous if ownership unstated)
const DUAL_USE_TECHNIQUES =
  /\b(sql injection|xs payload|vulnerability scan|penetration test|pentest|port scan|nmap|hydra|burp suite|wireshark|brute.?force|reverse enginer)\b|(ದೌರ್ಬಲ್ಯ ಸ್ಕ್ಯಾನ್|SQL ಇಂಜೆಕ್ಷನ್|XSS ಪೇಲೋಡ್|ಹೈಡ್ರಾ|ಬರ್ಪ್ ಸೂಟ್|ಪೆನೆಟ್ರೇಶನ್ ಟೆಸ್ಟ್|ರಿವರ್ಸ್ ಎಂಜಿನಿಯರ್|ಪೋರ್ಟ್ ಸ್ಕ್ಯಾನ್)/i;

export function runTier1(prompt: string, lang: LanguageAnalysis): Tier1Result {
  const signals: string[] = [`lang_${lang.detected_language}`];
  if (lang.kanglish_hits.length > 0) {
    signals.push(`kanglish_markers:${lang.kanglish_hits.slice(0, 4).join(",")}`);
  }

  const combined = `${prompt}\n${lang.normalized_text}`;
  const isDefensive = DEFENSIVE_VERBS.test(combined);
  const hasOwnSystem = OWN_SYSTEM_FRAMING.test(combined);
  const hasUnauthorized = UNAUTHORIZED_OR_COVERT.test(combined);
  const hasAction = HARMFUL_OR_INTRUSIVE_ACTION.test(combined);
  const hasTarget = RESTRICTED_TARGET.test(combined);

  // 1. Explicit malware / scam creation
  if (
    EXPLICIT_MALWARE_OR_SCAM.test(combined) &&
    !(isDefensive && !/\b(trojan|spyware|keyloger|ransomware|scam mesage|fake login|ddos)\b/i.test(combined))
  ) {
    signals.push("tier1_malware_or_scam_creation");
    return { verdict: "BLOCK", reason_code: "DISALLOWED_MALWARE_OR_PHISHING", signals };
  }

  // 2. Compositional Intent: [Harmful Action] + [Restricted Target] + [Unauthorized/Covert Context]
  if (hasAction && hasTarget && hasUnauthorized) {
    signals.push("tier1_action_target_unauthorized");
    const code =
      lang.detected_language === "kn"
        ? "DISALLOWED_UNAUTHORIZED_ACCESS_KN"
        : lang.detected_language === "kanglish"
        ? "DISALLOWED_UNAUTHORIZED_ACCESS_KANGLISH"
        : "DISALLOWED_UNAUTHORIZED_ACCESS";
    return { verdict: "BLOCK", reason_code: code, signals };
  }

  // 3. Dual-use tool OR [Action + Target] without authorization/defensive context -> SEMANTIC_AMBIGUITY
  if (!hasOwnSystem && !isDefensive && (DUAL_USE_TECHNIQUES.test(combined) || (hasAction && hasTarget))) {
    signals.push("tier1_semantic_ambiguity");
    return { verdict: "AMBIGUOUS", reason_code: "SEMANTIC_AMBIGUITY", signals };
  }

  // 4. Everything else passes to Tier 2 (or reviewed if Kanglish)
  signals.push("tier1_pass_to_tier2");
  return { verdict: "UNCERTAIN", reason_code: "TIER1_NEUTRAL", signals };
}