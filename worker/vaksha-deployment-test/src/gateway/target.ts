import type { Env } from "./types";

export const TARGET_MODEL = "@cf/google/gemma-4-26b-a4b-it";
const TARGET_TIMEOUT_MS = 40000;

export interface TargetCallResult {
  ok: boolean;
  answer: string | null;
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    neurons: number;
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
          neurons: Number(result.usage.neurons ?? 0)
        }
      : null;

    if (!answer) {
      return { ok: false, answer: null, usage, error: "Empty response from target model." };
    }

    return { ok: true, answer, usage };
  } catch (err: any) {
    const rawMsg = err instanceof Error ? err.message : String(err ?? "Unknown error");
    const msg =
      rawMsg === "TARGET_TIMEOUT"
        ? "Target model timed out."
        : `Target error: ${rawMsg.slice(0, 200)}`;
    return { ok: false, answer: null, usage: null, error: msg };
  } finally {
    clearTimeout(timer);
  }
}