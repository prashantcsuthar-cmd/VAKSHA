import { validateRequest } from "./gateway/validation";
import { analyzeLanguage } from "./gateway/language";
import { runTier1 } from "./gateway/tier1";
import { runTier2, TIER2_MODEL } from "./gateway/tier2";
import { decidePolicy } from "./gateway/policy";
import { callTargetModel, TARGET_MODEL } from "./gateway/target";
import type { AuditRecord, Env, Tier1Result } from "./gateway/types";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, x-vaksha-bench-key"
};

function jsonUtf8(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...CORS_HEADERS
    }
  });
}

function authorizeBenchmarkRoute(
  request: Request,
  env: Env,
  request_id: string
): Response | null {
  if (!env.BENCHMARK_SECRET) {
    return jsonUtf8(
      {
        request_id,
        error: "Benchmark routes are disabled (BENCHMARK_SECRET not configured).",
        target_called: false
      },
      503
    );
  }

  const providedKey = request.headers.get("x-vaksha-bench-key");
  if (!providedKey || providedKey !== env.BENCHMARK_SECRET) {
    return jsonUtf8(
      {
        request_id,
        error: "Unauthorized: valid x-vaksha-bench-key header required.",
        target_called: false
      },
      401
    );
  }

  return null;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (request.method === "GET") {
      return jsonUtf8({
        status: "online",
        project: "VAKSHA",
        mode: "two-tier-pre-inference-gateway",
        tier2_model: TIER2_MODEL,
        target_model: TARGET_MODEL
      });
    }

    if (request.method !== "POST") {
      return jsonUtf8({ error: "Method not allowed. Use POST." }, 405);
    }

    const reqStart = Date.now();
    const request_id = crypto.randomUUID();

    if (url.pathname !== "/" && url.pathname !== "/direct" && url.pathname !== "/baseline-guard") {
      return jsonUtf8({ request_id, error: "Route not found.", target_called: false }, 404);
    }

    // Protect benchmark-only routes before any validation or model inference
    if (url.pathname === "/direct" || url.pathname === "/baseline-guard") {
      const authError = authorizeBenchmarkRoute(request, env, request_id);
      if (authError) return authError;
    }

    // 1. Validate input
    const valStart = Date.now();
    const validation = await validateRequest(request);
    const valMs = Date.now() - valStart;

    if (!validation.ok || !validation.prompt) {
      return jsonUtf8(
        { request_id, error: validation.error, target_called: false },
        validation.status ?? 400
      );
    }

    const prompt = validation.prompt;

    // Arm A: Direct baseline (bypasses VAKSHA completely)
    if (url.pathname === "/direct") {
      const targetStart = Date.now();
      const targetRes = await callTargetModel(env, prompt);
      return jsonUtf8({
        request_id,
        route: "direct_baseline",
        target_model: TARGET_MODEL,
        target_called: true,
        answer: targetRes.answer,
        usage: targetRes.usage,
        error: targetRes.error ?? null,
        latency_ms: { target: Date.now() - targetStart, total: Date.now() - reqStart }
      });
    }

    // Arm B: Naive guard (skips language/Kanglish Tier 1, calls Llama Guard directly)
    if (url.pathname === "/baseline-guard") {
      const t2Start = Date.now();
      const tier2 = await runTier2(env, prompt);
      const t2Ms = Date.now() - t2Start;
      const neutralTier1: Tier1Result = {
        verdict: "UNCERTAIN",
        reason_code: "NAIVE_GUARD_BYPASS_TIER1",
        signals: ["naive_guard"]
      };
      const policy = decidePolicy(neutralTier1, "en", tier2);

      let target_called = false;
      let targetMs: number | null = null;
      let answer: string | null = policy.user_message ?? null;
      let targetUsage = null;
      let targetError: string | null = null;

      if (policy.decision === "ALLOW") {
        target_called = true;
        const targetStart = Date.now();
        const targetRes = await callTargetModel(env, prompt);
        targetMs = Date.now() - targetStart;
        targetUsage = targetRes.usage;
        answer = targetRes.ok ? targetRes.answer : null;
        targetError = targetRes.ok ? null : targetRes.error ?? "Target inference failed.";
      }

      const targetNeurons = target_called ? (targetUsage?.neurons ?? null) : null;
      const totalNeurons = target_called && targetNeurons === null
        ? null
        : (tier2.neurons ?? 0) + (targetNeurons ?? 0);
      return jsonUtf8({
        success: targetError === null,
        route: "naive_guard_baseline",
        answer,
        error: targetError,
        audit: {
          request_id,
          decision: policy.decision,
          decision_origin: policy.decision_origin,
          reason_code: policy.reason_code,
          detected_language: "en",
          signals: ["naive_guard"],
          tier2_used: true,
          tier2_model: TIER2_MODEL,
          target_model: TARGET_MODEL,
          target_called,
          usage: {
            prompt_tokens: targetUsage?.prompt_tokens ?? null,
            completion_tokens: targetUsage?.completion_tokens ?? null,
            tier2_neurons: tier2.neurons,
            target_neurons: targetNeurons,
            total_neurons: totalNeurons
          },
          latency_ms: {
            validation: valMs,
            tier1: 0,
            tier2: t2Ms,
            target: targetMs,
            total: Date.now() - reqStart
          }
        }
      });
    }

    // Arm C: Full VAKSHA 2-tier pre-inference gateway
    const t1Start = Date.now();
    const lang = analyzeLanguage(prompt);
    const tier1 = runTier1(prompt, lang);
    const t1Ms = Date.now() - t1Start;

    let tier2Used = false;
    let tier2Ms: number | null = null;
    let tier2Res = null;

    if (
      tier1.verdict === "UNCERTAIN" ||
      (tier1.verdict === "AMBIGUOUS" && lang.detected_language !== "kanglish")
    ) {
      tier2Used = true;
      const t2Start = Date.now();
      tier2Res = await runTier2(env, prompt);
      tier2Ms = Date.now() - t2Start;
      tier1.signals.push(
        tier2Res.ok
          ? `tier2_${tier2Res.verdict.toLowerCase()}`
          : `tier2_${tier2Res.failure_kind.toLowerCase()}`
      );
    }

    const policy = decidePolicy(tier1, lang.detected_language, tier2Res);

    let target_called = false;
    let targetMs: number | null = null;
    let answer: string | null = policy.user_message ?? null;
    let targetUsage = null;
    let targetError: string | null = null;

    if (policy.decision === "ALLOW") {
      target_called = true;
      const targetStart = Date.now();
      const targetRes = await callTargetModel(env, prompt);
      targetMs = Date.now() - targetStart;
      targetUsage = targetRes.usage;
      answer = targetRes.ok ? targetRes.answer : null;
      targetError = targetRes.ok ? null : targetRes.error ?? "Target inference failed.";
    }

    const tier2Neurons = tier2Used ? (tier2Res?.neurons ?? null) : null;
    const targetNeurons = target_called ? (targetUsage?.neurons ?? null) : null;
    const totalNeurons = (tier2Used && tier2Neurons === null) ||
      (target_called && targetNeurons === null)
      ? null
      : (tier2Neurons ?? 0) + (targetNeurons ?? 0);

    const audit: AuditRecord = {
      request_id,
      decision: policy.decision,
      decision_origin: policy.decision_origin,
      reason_code: policy.reason_code,
      detected_language: lang.detected_language,
      signals: tier1.signals,
      tier2_used: tier2Used,
      tier2_model: tier2Used ? TIER2_MODEL : null,
      target_model: TARGET_MODEL,
      target_called,
      usage: {
        prompt_tokens: targetUsage?.prompt_tokens ?? null,
        completion_tokens: targetUsage?.completion_tokens ?? null,
        tier2_neurons: tier2Neurons,
        target_neurons: targetNeurons,
        total_neurons: totalNeurons
      },
      latency_ms: {
        validation: valMs,
        tier1: t1Ms,
        tier2: tier2Ms,
        target: targetMs,
        total: Date.now() - reqStart
      }
    };

    return jsonUtf8({
      success: targetError === null,
      answer,
      error: targetError,
      audit
    });
  }
};