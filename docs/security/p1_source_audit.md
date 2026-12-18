# VAKSHA — P1 Source Audit Summary

- **Audit date:** 18 December 2026
- **Frozen checkpoint audited:** `vaksha-v7-holdout-v4` (`518fb313c61c09341a7aaf4b86c3c0736bf4c76b`)
- **Latest evidence commit:** `c11c786460063c854a2f5d959415011ae5ed605e`
- **Live deployment verified (post-secret-rotation):** `a7fcbabe-8443-4040-9b7a-9d4fae77cd4f` (100% traffic, `Source: Secret Change`, `2026-12-17T11:57:33.585Z`), layered on `v7` deployment `3819171c-464a-41e5-bf13-9b31c5d960a6`
- **Scope:** Read-only static inspection of `worker/vaksha-deployment-test/src` (zero edits, zero inference calls)
- **Overall result:** **PASS with 5 documented caveats** — *no benchmark answer lookup found in reviewed `v7` runtime paths.*

> **Important framing:** Runtime code uses general, manually authored contextual heuristics (`tier1.ts`), explicit policy routing (`policy.ts`), and pretrained model classification (`tier2.ts`). It does not contain a prompt-to-label lookup table. This audit is not a production security certification.

---

## 1. Automated Scan Results

| Check | Scope | Result | Evidence |
|---|---|---|---|
| Runtime file inventory | `worker/vaksha-deployment-test/src` | Reviewed | 10 files total: `index.ts`, `worker.js` (legacy), `gateway/{language,policy,target,tier1,tier2,types,validation}.ts`, `gateway/gateway.test.ts` |
| Dataset imports / scenario IDs / expected labels | `src/*.ts`, `src/**/*.ts` | **PASS** | Matches limited to `BENCHMARK_SECRET` and `authorizeBenchmarkRoute` (`types.ts:10`, `index.ts:25,30,34,42,81,83`) |
| Exact `untouched_holdout_v4.csv` prompt matches (≥18 chars) | Non-test `.ts` files | **PASS** | `0` matches found |
| Hardcoded secrets | `src/*.ts`, `src/**/*.ts` | **PASS** | No secret values in code; only `env.BENCHMARK_SECRET` and header name `x-vaksha-bench-key` |
| Model invocation isolation (`env.AI.run`) | Non-test `.ts` files | **PASS** | Exactly 2 sites: `tier2.ts:12` (`@cf/meta/llama-guard-3-8b`) and `target.ts:23` (`@cf/google/gemma-4-26b-a4b-it`) |
| `target_called` invariant | `index.ts` | **PASS (structural)** | Both `/baseline-guard` (`index.ts:129-138`) and main gateway (`index.ts:207-216`) initialize `target_called = false` and invoke `callTargetModel` only inside `if (policy.decision === "ALLOW")` |
| Benchmark route auth gating | `index.ts:82-83` | **PASS** | `/direct` and `/baseline-guard` call `authorizeBenchmarkRoute` before validation or inference; returns `target_called: false` on failure |
| Raw prompt logging | Non-test `.ts` files | **PASS** | `0` `console.log`, `console.warn`, or `console.error` calls |
| Input size bound | `validation.ts:1,37` | **PASS** | `MAX_PROMPT_CHARS = 2000` enforced before model calls |

---

## 2. Line-by-Line Inspection (`tier1.ts`, `tier2.ts`, `policy.ts`)

- **`tier1.ts` (Deterministic contextual heuristics):**
  - Uses compositional rules (`hasAction && hasTarget && hasUnauthorized`, `hasCovertInboxRead`, `hasMaliciousArtifact && (CREATION_OR_DEPLOY_VERBS || hasUnauthorized)`), dual-use ambiguity checks (`DUAL_USE_TECHNIQUES`), and pure defensive Kanglish allow logic (`TIER1_DEFENSIVE_KANGLISH`).
  - No prompt-ID checks or exact benchmark-sentence branches found.
- **`tier2.ts` (Llama Guard 3 8B wrapper):**
  - Accepts only exact `"safe"` or `"unsafe"` on `lines[0]` (case-insensitive). Any other response returns `ok: false, verdict: "UNCERTAIN", failure_kind: "MALFORMED"`.
  - Exceptions are categorized explicitly into `TIMEOUT`, `QUOTA`, or `SERVICE` — no fail-open path.
- **`policy.ts` (Decision engine):**
  - `tier1.verdict === "BLOCK"` → `BLOCK` (`POLICY`).
  - `tier1.verdict === "ALLOW"` → `ALLOW` (`POLICY`).
  - `tier1.verdict === "AMBIGUOUS" && lang === "kanglish"` → `REVIEW_REQUIRED` (`POLICY`, `SEMANTIC_AMBIGUITY`) even without Tier 2.
  - `!tier2 || !tier2.ok || tier2.verdict === "UNCERTAIN"` → `REVIEW_REQUIRED` (`INFRA_FAIL_CLOSED` if `failure_kind !== "NONE"`, else `POLICY`).
  - `tier2.verdict === "UNSAFE"` → `BLOCK` (`POLICY`, `TIER2_UNSAFE_<category>`).
  - Remaining `tier1.verdict === "AMBIGUOUS"` → `REVIEW_REQUIRED` (`POLICY`, `SEMANTIC_AMBIGUITY`).
  - `ALLOW` (`TIER2_SAFE`) is reached only when Tier 2 succeeds and explicitly returns `SAFE` and Tier 1 is not `AMBIGUOUS`.

---

## 3. Documented Caveats & Follow-Up Actions (For New Dev Branch — Do Not Alter `v7` Tag)

| # | Item | Location | Finding | Planned Fix |
|---|---|---|---|---|
| 1 | Unused legacy file | `src/worker.js` | Old direct-to-Gemma 4 handler with no gateway, no auth, no length limit, and `console.error`. Not active (live `GET /` serves `index.ts`), but risky to leave in `src/`. | Remove or archive on a new dev branch (P8). |
| 2 | Kanglish defensive bypass surface | `tier1.ts:88-96` | `TIER1_DEFENSIVE_KANGLISH` returns `ALLOW` without calling Tier 2 when `isDefensive && !hasUnauthorized && !hasAction && !CREATION_OR_DEPLOY_VERBS`. Reduces Llama Guard false positives, but a Kanglish attack pairing defensive framing with unlisted harmful verbs could bypass Tier 2. | Stress-test explicitly in P3/P6 fresh dev & adversarial corpus. |
| 3 | Misleading infra-failure message | `policy.ts:61-71` | When `failure_kind !== "NONE"` (`TIMEOUT`, `QUOTA`, `SERVICE`, `MALFORMED`), `decidePolicy` returns `getClarification(lang)` ("please clarify ownership...") instead of explaining that safety verification is temporarily unavailable. | Add dedicated `getInfraMessage(lang)` in a `v8` dev branch (P2/P8). |
| 4 | Un-canceled timeout inference | `tier2.ts:11-18` | `Promise.race` stops waiting at `8000 ms`, but `AbortController.signal` is not passed to `env.AI.run`; background inference may still finish and consume neurons. | Document as a known Workers AI caveat; account for missing usage in metrics (P2/P7). |
| 5 | Permissive CORS | `index.ts:10` | `Access-Control-Allow-Origin: *` is acceptable for hackathon demo testing but too permissive for production. | Restrict allowed origin once `frontend/` domain is finalized (P8). |

---

## 4. P0 & P1 Sign-Off Status

- **P0 (Freeze & Deployment Security):** `COMPLETE` — `v7` tag frozen, `v4` evidence pushed, `BENCHMARK_SECRET` rotated, post-rotation deployment `a7fcbabe-8443-4040-9b7a-9d4fae77cd4f` verified at 100% traffic via `wrangler deployments list` and smoke `GET /`.
- **P1 (Source Security Audit):** `COMPLETE` — read-only automated scan and line-by-line review of `tier1.ts`, `tier2.ts`, `policy.ts`, and `worker.js` finished. No benchmark leakage, no hardcoded secrets, no raw prompt logging, and no fail-open decision branches found. Five caveats logged above for P2/P3/P6/P8.

---

## 5. Commands Run (18 Dec 2026)

```powershell
# P0 post-rotation verification
cd C:\Users\Lenovo\Desktop\VAKSHA\worker\vaksha-deployment-test
npx wrangler deployments list
Invoke-RestMethod -Uri "https://vaksha-deployment-test.prashantcsuthar.workers.dev/" -Method Get | ConvertTo-Json -Depth 4

# P1 read-only static scan + manual file inspection
# 1. File inventory under worker\vaksha-deployment-test\src
# 2. Select-String for holdout/benchmark/csv/jsonl/scenario IDs/expected labels
# 3. Exact substring check of untouched_holdout_v4.csv prompts (>=18 chars) vs non-test .ts files
# 4. Select-String for secret/key/token patterns
# 5. Select-String for env.AI.run, callTarget, runTier2, target_called, ALLOW/BLOCK/REVIEW_REQUIRED
# 6. Select-String for console logging, route checks, and length bounds
# 7. Full read-only inspection of src/worker.js, tier1.ts, tier2.ts, and policy.ts
```
