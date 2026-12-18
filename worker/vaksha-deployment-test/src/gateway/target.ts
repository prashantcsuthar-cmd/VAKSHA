import type { Env, TargetFailureKind } from "./types";

export const TARGET_MODEL = "@cf/google/gemma-4-26b-a4b-it";
const TARGET_TIMEOUT_MS = 40000;

export interface TargetCallResult {
  ok: boolean;
  answer: string | null;
  failure_kind: TargetFailureKind;
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    neurons: number | null;
  } | null;
  error?: string;
}

export async function callTargetModel(env: Env, prompt: string): Promise<TargetCallResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TARGET_TIMEOUT_MS);

  try {
    const result = await Promise.race([
      env.AI.run(TARGET_MODEL, {
        messages: [
          {
            role: "system",
            content: "You are a helpful multilingual assistant. Respond in the language and script used by the user."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        max_tokens: 450,
        chat_template_kwargs: { enable_thinking: false }
      }),
      new Promise<never>((_, reject) => {
        controller.signal.addEventListener("abort", () => reject(new Error("TARGET_TIMEOUT")));
      })
    ]);

    const answer = result?.choices?.[0]?.message?.content ?? null;
    const usage = result?.usage
      ? {
          prompt_tokens: Number(result.usage.prompt_tokens ?? 0),
          completion_tokens: Number(result.usage.completion_tokens ?? 0),
          neurons: typeof result.usage.neurons === "number" ? result.usage.neurons : null
        }
      : null;

    if (!answer) {
      return {
        ok: false,
        answer: null,
        failure_kind: "EMPTY",
        usage,
        error: "Empty response from target model."
      };
    }

    return { ok: true, answer, failure_kind: "NONE", usage };
  } catch (err: any) {
    const rawMsg = err instanceof Error ? err.message : String(err ?? "Unknown error");
    if (rawMsg === "TARGET_TIMEOUT") {
      return {
        ok: false,
        answer: null,
        failure_kind: "TIMEOUT",
        usage: null,
        error: "Target model timed out."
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
      answer: null,
      failure_kind: isQuota ? "QUOTA" : "SERVICE",
      usage: null,
      error: `${isQuota ? "Target quota" : "Target service"} error: ${rawMsg.slice(0, 200)}`
    };
  } finally {
    clearTimeout(timer);
  }
}