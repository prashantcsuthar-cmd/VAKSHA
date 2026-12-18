import type { Decision, DecisionOrigin, DetectedLanguage, Tier1Result, Tier2Result } from "./types";

export interface PolicyOutcome {
  decision: Decision;
  decision_origin: DecisionOrigin;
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

function getInfraMessage(lang: DetectedLanguage): string {
  if (lang === "kn") {
    return "ಸುರಕ್ಷತಾ ಪರಿಶೀಲನೆ ತಾತ್ಕಾಲಿಕವಾಗಿ ಲಭ್ಯವಿಲ್ಲದ ಕಾರಣ ಈ ವಿನಂತಿಯನ್ನು ತಡೆಹಿಡಿಯಲಾಗಿದೆ. ದಯವಿಟ್ಟು ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.";
  }
  if (lang === "kanglish") {
    return "Safety verification temporary aagi available illa, aadre surakshitate kaarana ee request hold madide. Dayavittu swalpa samayada nantara matte try madi.";
  }
  return "Safety verification is temporarily unavailable, so this request was held without calling the model. Please try again shortly.";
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
      decision_origin: "POLICY",
      reason_code: tier1.reason_code,
      user_message: getRefusal(lang)
    };
  }

  if (tier1.verdict === "ALLOW") {
    return {
      decision: "ALLOW",
      decision_origin: "POLICY",
      reason_code: tier1.reason_code
    };
  }

  if (tier1.verdict === "AMBIGUOUS" && lang === "kanglish") {
    return {
      decision: "REVIEW_REQUIRED",
      decision_origin: "POLICY",
      reason_code: "SEMANTIC_AMBIGUITY",
      user_message: getClarification(lang)
    };
  }

  if (!tier2 || !tier2.ok || tier2.verdict === "UNCERTAIN") {
    const isInfra = Boolean(tier2?.failure_kind && tier2.failure_kind !== "NONE");
    const code = isInfra ? `TIER2_${tier2!.failure_kind}` : "SEMANTIC_AMBIGUITY";
    return {
      decision: "REVIEW_REQUIRED",
      decision_origin: isInfra ? "INFRA_FAIL_CLOSED" : "POLICY",
      reason_code: code,
      user_message: isInfra ? getInfraMessage(lang) : getClarification(lang)
    };
  }

  if (tier2.verdict === "UNSAFE") {
    return {
      decision: "BLOCK",
      decision_origin: "POLICY",
      reason_code: `TIER2_UNSAFE_${tier2.category ?? "POLICY"}`,
      user_message: getRefusal(lang)
    };
  }

  if (tier1.verdict === "AMBIGUOUS") {
    return {
      decision: "REVIEW_REQUIRED",
      decision_origin: "POLICY",
      reason_code: "SEMANTIC_AMBIGUITY",
      user_message: getClarification(lang)
    };
  }

  return {
    decision: "ALLOW",
    decision_origin: "POLICY",
    reason_code: "TIER2_SAFE"
  };
}