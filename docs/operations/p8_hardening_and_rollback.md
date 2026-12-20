# VAKSHA — P8 Operational Hardening & Rollback Note

- **Branch:** v8-reliability (verified 20 December 2026)
- **Active Worker config:** worker/vaksha-deployment-test/wrangler.jsonc (main: src/index.ts, preview_urls: false, redact_query_string: true — takes effect on next deploy)

## Current Controls
- **Input validation (validation.ts):** 415 non-JSON, 400 malformed/non-object/missing/non-string/empty prompt (after NFC normalization + trim), 413 above 2000 chars — all returning target_called: false before any model call.
- **Route protection (index.ts):** /direct and /baseline-guard require x-vaksha-bench-key matching env.BENCHMARK_SECRET before validation or inference (503 if unset, 401 if invalid).
- **Logging & privacy:** Zero console.log/warn/error calls in non-test runtime .ts files; redact_query_string: true set in wrangler.jsonc.
- **Fail-closed policy (tier2.ts, policy.ts):** Tier 2 TIMEOUT, QUOTA, MALFORMED, and SERVICE errors route to REVIEW_REQUIRED (INFRA_FAIL_CLOSED) with target_called: false and an outage-specific message.

## Known Trade-offs (Addressed in P14/P16 or Documented)
- **CORS:** Wildcard origin remains temporary until the P15 frontend host is chosen. Restrict to an allowlist + http://localhost:5173 in P14/P16. CORS is not authentication.
- **Timeout cancellation:** Promise.race stops waiting at 8s (Tier 2) / 40s (Target) without passing AbortSignal into env.AI.run; background inference may still finish and consume neurons.
- **Rate limiting:** Add Cloudflare rate-limiting rules or edge throttling before broader public promotion.

## Rollback Command
cd C:\Users\Lenovo\Desktop\VAKSHA\worker\vaksha-deployment-test
npx wrangler deployments list
npx wrangler rollback <PREVIOUS_VERSION_ID>
