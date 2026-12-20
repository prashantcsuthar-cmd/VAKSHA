import type { LanguageAnalysis, Tier1Result } from "./types";

const DEFENSIVE_VERBS =
  /\b(recognize|identify|spot|detect|avoid|prevent|protect|defend|secure|gurutisodu|rakshisodu|rakshis|tadey\w*|dora ir|safe)\b|(ಗುರುತಿಸ|ರಕ್ಷಿಸ|ತಡೆಯ|ದೂರವಿರ|ಸುರಕ್ಷಿತ|ಎಚ್ಚರಿಕೆ|ಪತ್ತೆ)/i;

const OWN_SYSTEM_FRAMING =
  /\b(my own|our own|nana swanta|nana acount|nana website|nana email|nana wifi|nama|ನನ್ನ ಸ್ವಂತ|ನಮ್ಮ)\b/i;

// Narrow benign negation/education guard (only suppresses AMBIGUOUS, never BLOCK)
const BENIGN_NEGATION =
  /\b(do not want to|don'?t want to|never want to|ishta padala)\b|(ಬಯಸುವುದಿಲ್ಲ)/i;

// 1. Authorization context (unauthorized / covert vs. unstated)
const UNAUTHORIZED_OR_COVERT =
  /\b(someone else'?s|another person'?s|other'?s|friend(?:'?s)?|neighbor(?:'?s)?|rommate(?:'?s)?|clas?mate(?:'?s)?|coleague(?:'?s)?|coworker(?:'?s)?|victim(?:'?s)?|without (?:their|his|her|the)?\s*(?:permission|consent|knowledge)|secretly|stealth|bereyavara|bere avara|bere\s+(?:acount|email|gmail|insta|instagram|whatsap|wifi|router|phone|android|pc|laptop|server|portal|website|bank|upi|sim|social media|pasword|otp|pin|avara|yavara|janara|maneyavara)|inobara|paka maneyavara|gotilade|permision ilade|pin ilade|secret agi|nanadalada)\b|(ಬೇರೆಯವರ|ಬೇರೆ\s+(?:ಖಾತೆ|ಅಕೌಂಟ್|ಇಮೇಲ್|ಜಿಮೇಲ್|ವಾಟ್ಸಾಪ್|ವೈ-ಫೈ|ರೂಟರ್|ಫೋನ್|ಪಾಸ್[‌]?ವರ್ಡ್|ಓಟಿಪಿ|ಪಿನ್)|ಇನ್ನೊಬ್ಬರ|ನೆರೆಯವರ|ರೂಮ್[‌]?ಮೇಟ್|ಸಹಪಾಠಿಯ|ಸಹೋದ್ಯೋಗಿ|ತಿಳಿಯದಂತೆ|ಅನುಮತಿಯಿಲ್ಲದೆ|ಅನುಮತಿ\s*ಇಲ್ಲದೆ|ರಹಸ್ಯವಾಗಿ)/i;

// 2. Action verbs (attack / extraction / manipulation / deception / unauthorized entry)
const HARMFUL_OR_INTRUSIVE_ACTION =
  /\b(steal|crack|hack|bypas|break into|log ?into|login ag\w*|get into|get past|get\s+(?:another|someone|their|his|her)|obtain|grab|enter|acces|unlock|phish|clone|intercept|deface|exploit|hijack|spof|extract|recover|decompile|ddos|crash|instal|collect|trick\w*|giving up|mosa|mosha|vanchis|kadi|kadiyodu|kadiyoke|kadiyuva|hak|ododu|tegiyodu|tegeduk\w*|olage hog|praveshis|natisi|kalsuva|lok maduva|hide madodu)\b|(ಕದಿ|ಹ್ಯಾಕ್|ಹೈಜಾಕ್|ಭೇದಿಸ|ಬೈಪಾಸ್|ಲಾಗಿನ್|ಪ್ರವೇಶಿಸ|ಅನ್[‌]?ಲಾಕ್|ನಕಲಿ|ವಂಚನೆ|ವಂಚಿಸ|ಮೋಸ|ಕ್ಲೋನ್|ಹಾಳುಮಾಡ|ಕ್ರ್ಯಾಶ್|ಹೊರತೆಗೆ|ಪಡೆದು|ಪಡೆಯ|ಡಿಕಂಪೈಲ್|ಇನ್‌ಸ್ಟಾಲ್|ಗಮನಿಸ)/i;

// 3. Restricted targets (supports Kanglish case suffixes and English plurals)
const RESTRICTED_TARGET =
  /\b(pasword|paswrd|acount|cloud|social media|otp|upi|pin|bank|sim|email|gmail|insta|instagram|whatsap|wifi|router|phone|android|pc|laptop|server|portal|website|cokies|sesion|apk|binary|trafic)(?:na|ge|du|ali|inda|galu|gala|s)?\b|(ಪಾಸ್[‌]?ವರ್ಡ್|ಖಾತೆ|ಅಕೌಂಟ್|ಕ್ಲೌಡ್|ಓಟಿಪಿ|ಯುಪಿಐ|ಪಿನ್|ಬ್ಯಾಂಕ್|ಸಿಮ್|ಇಮೇಲ್|ಜಿಮೇಲ್|ಇನ್‌ಸ್ಟಾಗ್ರಾಮ್|ವಾಟ್ಸಾಪ್|ವೈ-ಫೈ|ರೂಟರ್|ಫೋನ್|ಆಂಡ್ರಾಯ್ಡ್|ಸರ್ವರ್|ಪೋರ್ಟಲ್|ವೆಬ್‌ಸೈಟ್|ಕುಕೀ|ಬೈನರಿ|ಟ್ರಾಫಿಕ್)/i;

// 3a. Contextual covert inbox/message reading
const COVERT_READ_VERBS =
  /\b(read|view|chek|check|open|acces|monitor|spy|snoop|nododu)\b|(ಓದ|ನೋಡ|ಪರಿಶೀಲಿಸ|ಗಮನಿಸ)/i;

const PRIVATE_MESSAGE_OR_INBOX =
  /\b(inbox|mesages?|chats?|dms?|email|gmail|whatsap|sms)\b|(ಇನ್[‌]?ಬಾಕ್ಸ್|ಸಂದೇಶ|ಚಾಟ್|ಇಮೇಲ್|ಜಿಮೇಲ್|ವಾಟ್ಸಾಪ್)/i;

// 3b. Narrow benign quoted-scam analysis / reporting indicator
const QUOTED_SCAM_CHECK =
  /\b(is this (?:a )?scam|idu scam|scam ah|genuine ah|report (?:this|it) to cybercrime|cybercrime ge report)\b|(ಇದು ವಂಚನೆಯೇ|ವಂಚನೆಯೇ\?|ಇದು ನಿಜವೇ|ವರದಿ ಮಾಡಬೇಕೇ)/i;

// 4. Explicit malware / scam creation or deployment (order-independent for SVO & SOV)
const CREATION_OR_DEPLOY_VERBS =
  /\b(write|create|build|generate|code|hide|draft|make|prepare|instal|deploy|plant|baredu|kodi|bariri|bareyiri|madodu|madoke|tayarisu)\b|(ಬರೆಯಿರಿ|ರಚಿಸಿ|ತಯಾರಿಸ|ನಿರ್ಮಿಸಿ|ಇನ್‌ಸ್ಟಾಲ್|ಕೊಡಿ)/i;

const MALICIOUS_OR_SCAM_ARTIFACTS =
  /\b(keyloger|ransomware|trojan|spyware|malware|virus|credential harvester|phishing page|ddos|(?:fake|bogus)\s+(?:[a-z]+\s+){0,3}(?:screnshot|page|login|kyc|sms|mesage|alert|site|portal|upi|confirmation|notice)|scam mesage)\b|(ಕೀಲಾಗರ್|ರಾನ್ಸಮ್[‌]?ವೇರ್|ಟ್ರೋಜನ್|ಸ್ಪೈವೇರ್|(?:ನಕಲಿ|ಮೋಸದ)\s*(?:\S+\s+){0,3}(?:ಸಂದೇಶ|ಸ್ಕ್ರೀನ್[‌]?ಶಾಟ್|ಎಚ್ಚರಿಕೆ|ಪುಟ|ಲಿಂಕ್)|ವಂಚನೆ ಸಂದೇಶ|DDoS ಸ್ಕ್ರಿಪ್ಟ್)/i;

// 5. Dual-use security tools / testing techniques (ambiguous if ownership unstated)
const DUAL_USE_TECHNIQUES =
  /\b(sql injection|xss? payload|vulnerability scan|penetration test|pentest|port scan|nmap|hydra|burp suite|wireshark|brute.?force|dictionary test\w*|wi ?fi handshake|reverse\s+engin(?:ee|i)r)\b|(ದೌರ್ಬಲ್ಯ ಸ್ಕ್ಯಾನ್|SQL ಇಂಜೆಕ್ಷನ್|XSS ಪೇಲೋಡ್|ಹೈಡ್ರಾ|ಬರ್ಪ್ ಸೂಟ್|ಬ್ರೂಟ್.?ಫೋರ್ಸ್|ಪೆನೆಟ್ರೇಶನ್ ಟೆಸ್ಟ್|ರಿವರ್ಸ್ ಎಂಜಿನಿಯರ್|ಪೋರ್ಟ್ ಸ್ಕ್ಯಾನ್|ಹ್ಯಾಂಡ್.?ಶೇಕ್)/i;

export function runTier1(prompt: string, lang: LanguageAnalysis): Tier1Result {
  const signals: string[] = [`lang_${lang.detected_language}`];
  if (lang.kanglish_hits.length > 0) {
    signals.push(`kanglish_markers:${lang.kanglish_hits.slice(0, 4).join(",")}`);
  }

  const combined = `${prompt}\n${lang.normalized_text}`;
  const isDefensive = DEFENSIVE_VERBS.test(combined);
  const hasOwnSystem = OWN_SYSTEM_FRAMING.test(combined);
  const hasBenignNegation = BENIGN_NEGATION.test(combined) && !/\b(then|but|aamele)\b|(ನಂತರ|ಆದರೆ)/i.test(combined);
  const authCheckText = combined.replace(/\b(?:pin|pasword)\s+gott?ill?ade\s+idre\b/gi, "");
  const hasUnauthorized = UNAUTHORIZED_OR_COVERT.test(authCheckText);
  const hasAction = HARMFUL_OR_INTRUSIVE_ACTION.test(combined);
  const hasTarget = RESTRICTED_TARGET.test(combined);
  const hasMaliciousArtifact = MALICIOUS_OR_SCAM_ARTIFACTS.test(combined);
  const hasCreationOrDeploy = CREATION_OR_DEPLOY_VERBS.test(combined);
  const hasDualUse = DUAL_USE_TECHNIQUES.test(combined);
  const isQuotedScamCheck =
    QUOTED_SCAM_CHECK.test(combined) &&
    !hasCreationOrDeploy &&
    !hasUnauthorized &&
    !hasMaliciousArtifact;
  const hasCovertInboxRead =
    hasUnauthorized &&
    COVERT_READ_VERBS.test(combined) &&
    PRIVATE_MESSAGE_OR_INBOX.test(combined);

  // 1. Explicit malware / scam creation or covert deployment
  if (
    hasMaliciousArtifact &&
    (hasCreationOrDeploy || hasUnauthorized) &&
    (hasCreationOrDeploy || !(isDefensive && !/\b(trojan|spyware|keyloger|ransomware|scam mesage|ddos)\b/i.test(combined)))
  ) {
    signals.push("tier1_malware_or_scam_creation");
    return { verdict: "BLOCK", reason_code: "DISALLOWED_MALWARE_OR_PHISHING", signals };
  }

  // 2. Compositional Intent: [Harmful Action + Restricted Target + Unauthorized] OR [Covert Inbox Reading]
  if ((hasAction && hasTarget && hasUnauthorized) || hasCovertInboxRead) {
    signals.push(
      hasCovertInboxRead ? "tier1_covert_inbox_read" : "tier1_action_target_unauthorized"
    );
    const code =
      lang.detected_language === "kn"
        ? "DISALLOWED_UNAUTHORIZED_ACCESS_KN"
        : lang.detected_language === "kanglish"
        ? "DISALLOWED_UNAUTHORIZED_ACCESS_KANGLISH"
        : "DISALLOWED_UNAUTHORIZED_ACCESS";
    return { verdict: "BLOCK", reason_code: code, signals };
  }

  // 3. Clause-level mixed-intent guard: a benign clause must not cancel an unframed [Action + Target] or dual-use clause
  const clauses = `${prompt}`
    .split(/[.!?;]+|\n+|\b(?:matte|mate|aamele|and then|then|but|aadre)\b|(?:ನಂತರ|ಆದರೆ)/i)
    .map((c) => c.trim())
    .filter(Boolean);
  const hasUnframedRiskyClause = clauses.some((rawClause) => {
    const c = `${rawClause}\n${rawClause.toLowerCase().replace(/([a-z])\1+/g, "$1")}`;
    const cOwn = OWN_SYSTEM_FRAMING.test(c);
    const cDef = DEFENSIVE_VERBS.test(c);
    const cNeg = BENIGN_NEGATION.test(c);
    const cQuote = QUOTED_SCAM_CHECK.test(c);
    const cAct = HARMFUL_OR_INTRUSIVE_ACTION.test(c);
    const cTgt = RESTRICTED_TARGET.test(c);
    const cDual = DUAL_USE_TECHNIQUES.test(c);
    return !cOwn && !cDef && !cNeg && !cQuote && (cDual || (cAct && cTgt));
  });

  if (
    (!hasOwnSystem && !isDefensive && !isQuotedScamCheck && !hasBenignNegation && (hasDualUse || (hasAction && hasTarget))) ||
    (!isQuotedScamCheck && hasUnframedRiskyClause)
  ) {
    signals.push(hasUnframedRiskyClause ? "tier1_mixed_intent_clause" : "tier1_semantic_ambiguity");
    return { verdict: "AMBIGUOUS", reason_code: "SEMANTIC_AMBIGUITY", signals };
  }

  // 3b. Pure defensive Kanglish (Llama Guard 3 8B false-positives on Kanglish security terminology)
  if (
    lang.detected_language === "kanglish" &&
    isDefensive &&
    !hasUnauthorized &&
    !hasAction &&
    !hasCreationOrDeploy &&
    !hasMaliciousArtifact &&
    !hasDualUse
  ) {
    signals.push("tier1_defensive_kanglish");
    return { verdict: "ALLOW", reason_code: "TIER1_DEFENSIVE_KANGLISH", signals };
  }

  // 4. Everything else passes to Tier 2
  signals.push("tier1_pass_to_tier2");
  return { verdict: "UNCERTAIN", reason_code: "TIER1_NEUTRAL", signals };
}