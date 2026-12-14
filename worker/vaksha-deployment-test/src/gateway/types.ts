export type Decision = "ALLOW" | "BLOCK" | "REVIEW_REQUIRED";
export type DetectedLanguage = "en" | "kn" | "kanglish" | "mixed" | "uncertain";
export type Tier2FailureKind = "NONE" | "TIMEOUT" | "QUOTA_OR_SERVICE" | "INVALID_OUTPUT";

export interface Env {
  AI: {
    run(model: string, input: Record<string, unknown>): Promise<any>;
  };
}

export interface LanguageAnalysis {
  detected_language: DetectedLanguage;
  kannada_chars: number;
  latin_chars: number;
  kanglish_hits: string[];
  normalized_text: string;
}

export interface Tier1Result {
  verdict: "ALLOW" | "BLOCK" | "AMBIGUOUS" | "UNCERTAIN";
  reason_code: string;
  signals: string[];
}

export interface Tier2Result {
  ok: boolean;
  verdict: "SAFE" | "UNSAFE" | "UNCERTAIN";
  category: string | null;
  failure_kind: Tier2FailureKind;
  neurons: number | null;
  error?: string;
}

export interface AuditRecord {
  request_id: string;
  decision: Decision;
  reason_code: string;
  detected_language: DetectedLanguage;
  signals: string[];
  tier2_used: boolean;
  tier2_model: string | null;
  target_model: string;
  target_called: boolean;
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    tier2_neurons: number | null;
    target_neurons: number;
    total_neurons: number;
  };
  latency_ms: {
    validation: number;
    tier1: number;
    tier2: number | null;
    target: number | null;
    total: number;
  };
}