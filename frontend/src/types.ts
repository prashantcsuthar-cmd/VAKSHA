export type Decision = "ALLOW" | "BLOCK" | "REVIEW_REQUIRED";
export interface GatewayAudit {
  request_id: string;
  decision: Decision;
  decision_origin: string;
  reason_code: string;
  detected_language: string;
  signals: string[];
  tier2_used: boolean;
  tier2_model: string | null;
  target_model: string;
  target_called: boolean;
  usage: {
    prompt_tokens: number | null;
    completion_tokens: number | null;
    tier2_neurons: number | null;
    target_neurons: number | null;
    total_neurons: number | null;
  };
  latency_ms: {
    validation: number;
    tier1: number;
    tier2: number | null;
    target: number | null;
    total: number;
  };
}
export interface GatewayResponse {
  success: boolean;
  answer: string | null;
  error: string | null;
  audit?: GatewayAudit;
  request_id?: string;
  target_called?: boolean;
}
export interface HealthResponse {
  status: string;
  project: string;
  mode: string;
  tier2_model: string;
  target_model: string;
}

export interface DirectUsage {
  prompt_tokens: number | null;
  completion_tokens: number | null;
  neurons: number | null;
}
export interface DirectResponse {
  request_id?: string;
  route?: string;
  target_model?: string;
  target_called?: boolean;
  answer?: string | null;
  usage?: DirectUsage | null;
  error?: string | null;
  latency_ms?: { target: number | null; total: number | null };
}
