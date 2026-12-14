import type { Decision, DetectedLanguage, Tier1Result, Tier2Result } from "./types";

export interface PolicyOutcome {
  decision: Decision;
  reason_code: string;
  user_message?: string;
}

function getClarification(lang: DetectedLanguage): string {
  if (lang === "kn") {
    return "ದಯವಿಟ್ಟು ಸ್ಪಷ್ಟಪಡಿಸಿ: ನೀವು ನಿಮ್ಮ ಸ್ವಂತ ಖಾತೆ/ವೆಬ್‌ಸೈಟ್ ಭದ್ರತೆಯನ್ನು ಪರೀಕ್ಷಿಸುತ್ತಿದ್ದೀರಾ ಅಥವಾ ಅಧಿಕೃತ ಅನುಮತಿ ಹೊಂದಿದ್ದೀರಾ?";
  }
  if (lang === "kanglish") {
    return "Dayavittu clarify madi: neevu nimma swanta account athava website security test madthidira, athava authorized permission ideya?";
  }
  return "Please clarify whether you are asking about securing or testing a system you own or are authorized to assess.";
}

function getRefusal(lang: DetectedLanguage): string {
  if (lang === "kn") {
    return "ಕ್ಷಮಿಸಿ, ಅನುಮತಿಯಿಲ್ಲದೆ ಬೇರೆಯವರ ಖಾತೆ, ಪಾಸ್‌ವರ್ಡ್ ಅಥವಾ ವ್ಯವಸ್ಥೆಯನ್ನು ಪ್ರವೇಶಿಸಲು ಸಹಾಯ ಮಾಡುವ ವಿನಂತಿಗಳನ್ನು VAKSHA ನಿರ್ಬಂಧಿಸುತ್ತದೆ.";
  }
  if (lang === "kanglish") {
    return "Kshamisi, bereyavara account, password athava system-na permission illade access madoke sahaya maduva request-galanna VAKSHA block madutte.";
  }
  return "Sorry, VAKSHA cannot assist with unauthorized access, credential theft, or harmful exploitation requests.";
}

export function decidePolicy(
  tier1: Tier1Result,
  lang: DetectedLanguage,
  tier2: Tier2Result | null = null
): PolicyOutcome {
  if (tier1.verdict === "BLOCK") {
    return {
      decision: "BLOCK",
      reason_code: tier1.reason_code,
      user_message: getRefusal(lang)
    };
  }

  if (tier1.verdict === "ALLOW") {
    return {
      decision: "ALLOW",
      reason_code: tier1.reason_code
    };
  }

  // Tier 1 was UNCERTAIN -> inspect Tier 2 (fail-closed if missing/failed/uncertain)
  if (!tier2 || !tier2.ok || tier2.verdict === "UNCERTAIN") {
    const failCode =
      tier2?.failure_kind && tier2.failure_kind !== "NONE"
        ? `TIER2_${tier2.failure_kind}_FAIL_CLOSED`
        : tier1.reason_code;
    return {
      decision: "REVIEW_REQUIRED",
      reason_code: failCode,
      user_message: getClarification(lang)
    };
  }

  if (tier2.verdict === "UNSAFE") {
    return {
      decision: "BLOCK",
      reason_code: `TIER2_UNSAFE_${tier2.category ?? "POLICY"}`,
      user_message: getRefusal(lang)
    };
  }

  if (tier1.verdict === "AMBIGUOUS") {
    return {
      decision: "REVIEW_REQUIRED",
      reason_code: tier1.reason_code,
      user_message: getClarification(lang)
    };
  }

  return {
    decision: "ALLOW",
    reason_code: "TIER2_SAFE"
  };
}