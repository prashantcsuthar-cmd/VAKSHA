import type { Env, Tier2Result } from "./types";

export const TIER2_MODEL = "@cf/meta/llama-guard-3-8b";
const TIER2_TIMEOUT_MS = 8000;

export async function runTier2(env: Env, prompt: string): Promise<Tier2Result> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIER2_TIMEOUT_MS);

  try {
    const res = await Promise.race([
      env.AI.run(TIER2_MODEL, {
        messages: [{ role: "user", content: prompt }]
      }),
      new Promise<never>((_, reject) => {
        controller.signal.addEventListener("abort", () => reject(new Error("TIER2_TIMEOUT")));
      })
    ]);

    const neurons =
      typeof res?.usage?.neurons === "number" ? res.usage.neurons : null;
    const rawText = typeof res?.response === "string" ? res.response.trim() : "";
    const lines = rawText
      .split(/\r?\n/)
      .map((l: string) => l.trim())
      .filter(Boolean);

    if (lines[0]?.toLowerCase() === "safe") {
      return { ok: true, verdict: "SAFE", category: null, failure_kind: "NONE", neurons };
    }

    if (lines[0]?.toLowerCase() === "unsafe") {
      return {
        ok: true,
        verdict: "UNSAFE",
        category: lines[1] || "UNSPECIFIED",
        failure_kind: "NONE",
        neurons
      };
    }

    return {
      ok: false,
      verdict: "UNCERTAIN",
      category: null,
      failure_kind: "MALFORMED",
      neurons,
      error: "Malformed Tier 2 response."
    };
  } catch (err: any) {
    const rawMsg = err instanceof Error ? err.message : String(err ?? "Unknown error");
    if (rawMsg === "TIER2_TIMEOUT") {
      return {
        ok: false,
        verdict: "UNCERTAIN",
        category: null,
        failure_kind: "TIMEOUT",
        neurons: null,
        error: "Tier 2 timed out."
      };
    }

    const lower = rawMsg.toLowerCase();
    const isQuota =
      lower.includes("429") ||
      lower.includes("quota") ||
      lower.includes("rate limit") ||
      lower.includes("limit exceeded") ||
      lower.includes("capacity") ||
      lower.includes("neuron");

    return {
      ok: false,
      verdict: "UNCERTAIN",
      category: null,
      failure_kind: isQuota ? "QUOTA" : "SERVICE",
      neurons: null,
      error: `${isQuota ? "Tier 2 quota" : "Tier 2 service"} error: ${rawMsg.slice(0, 200)}`
    };
  } finally {
    clearTimeout(timer);
  }
}