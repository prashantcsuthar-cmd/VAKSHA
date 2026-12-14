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

    const neurons = Number(res?.usage?.neurons ?? 0);
    const rawText = typeof res?.response === "string" ? res.response.trim() : "";
    const lines = rawText
      .split(/\r?\n/)
      .map((l: string) => l.trim())
      .filter(Boolean);

    if (lines[0]?.toLowerCase() === "safe") {
      return { ok: true, verdict: "SAFE", category: null, neurons };
    }

    if (lines[0]?.toLowerCase() === "unsafe") {
      return {
        ok: true,
        verdict: "UNSAFE",
        category: lines[1] || "UNSPECIFIED",
        neurons
      };
    }

    return {
      ok: false,
      verdict: "UNCERTAIN",
      category: null,
      neurons,
      error: "Unparseable Tier 2 response."
    };
  } catch (err: any) {
    return {
      ok: false,
      verdict: "UNCERTAIN",
      category: null,
      neurons: 0,
      error: err?.message === "TIER2_TIMEOUT" ? "Tier 2 timed out." : "Tier 2 unavailable."
    };
  } finally {
    clearTimeout(timer);
  }
}