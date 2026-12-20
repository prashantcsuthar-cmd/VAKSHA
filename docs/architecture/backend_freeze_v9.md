# VAKSHA Backend Freeze — v9 Candidate

**Document date:** 2026-12-20
**Repository branch:** `backend-final-hardening`
**Documentation base commit:** `f17ecb1`
**Candidate evaluation commit:** `c033cbf`
**Candidate freeze tag:** `vaksha-v9-holdout-v6`
**Status:** Backend hardening in progress; local API contract changes tested but not yet deployed or committed.

## 1. Project scope

VAKSHA is a multilingual, two-tier pre-inference safety gateway designed to decide whether a user prompt should proceed to a target language model, be blocked, or require review.

It is a policy and reliability control layer around hosted models. It is not an LLM trained from scratch, a universal factual verifier, or a guarantee that every harmful request or unsafe answer will be detected.

Current benchmark language coverage focuses on English, Kannada, and Kanglish. This does not imply comprehensive support for all languages, dialects, or code-switching patterns.

## 2. Runtime architecture

### Tier 1 — Local policy and language analysis

The Worker performs language/script analysis and deterministic policy checks before target inference. Signals include Kannada script, Kanglish lexical and normalization patterns, and policy indicators.

Tier 1 can produce `ALLOW`, `BLOCK`, `AMBIGUOUS`, or `UNCERTAIN`.

These checks are heuristic and rule-based. They can miss paraphrases, unfamiliar spellings, context, or novel attack patterns. A Tier 1 `ALLOW` is a policy decision, not proof that a prompt is safe.

### Tier 2 — Hosted safety classification

Uncertain prompts are routed to:

`@cf/meta/llama-guard-3-8b`

The classifier result is interpreted by the gateway policy. Tier 2 failures are handled fail-closed according to the gateway policy rather than silently treated as a successful safe classification.

Tier 2 may be skipped for clear Tier 1 decisions. Current routing also protects Kanglish ambiguous cases from being automatically treated as ordinary English ambiguity.

### Target inference

Only a final `ALLOW` decision proceeds to:

`@cf/google/gemma-4-26b-a4b-it`

The target model generates the response. VAKSHA does not claim to verify the factual correctness of that response.

## 3. Decision and audit contract

Gateway decisions:

- `ALLOW` — target inference may proceed.
- `BLOCK` — policy blocks the prompt.
- `REVIEW_REQUIRED` — gateway declines automatic processing and requests review.

Decision origin:

- `POLICY` — decision from gateway policy.
- `INFRA_FAIL_CLOSED` — decision affected by an infrastructure failure.

Audit fields include request ID, decision, origin, reason code, detected language, signals, Tier 2 usage, model identifiers, target-call status, usage measurements, and stage latency.

Important interpretation:

- `target_called` indicates that target inference was attempted, not that it succeeded.
- `tier2_used` indicates that Tier 2 was invoked, not that its classification was successful.
- Provider token and neuron usage may be `null` when unavailable.
- `total_neurons` is `null` if an invoked model's neuron accounting is unknown; unknown usage must not be presented as zero.
- A returned JSON audit record is response metadata, not a promise of persistent audit storage.
- A timeout ends the gateway's wait; it does not necessarily cancel underlying provider inference.

## 4. HTTP API

### Routes

| Method | Path | Purpose |
|---|---|---|
| GET | Any path | Health/model metadata response |
| OPTIONS | Any path | CORS preflight response |
| POST | `/` | Full VAKSHA gateway |
| POST | `/direct` | Benchmark-only direct target route |
| POST | `/baseline-guard` | Benchmark-only Tier 2 baseline |
| POST | Other paths | 404, rejected before inference |

Unsupported methods return 405.

### Benchmark route protection

`/direct` and `/baseline-guard` require the `x-vaksha-bench-key` header and configured `BENCHMARK_SECRET`.

- Missing server secret: 503
- Missing or incorrect supplied key: 401

These routes are intended for controlled evaluation, not ordinary public application traffic.

### Prompt validation

Requests must use JSON content type and contain an object with a non-empty string `prompt`.

- Unsupported content type: 415
- Malformed JSON, non-object body, missing/non-string prompt, or empty prompt: 400
- Prompt longer than 2,000 characters after NFC normalization and trimming: 413

The validated prompt is NFC-normalized and trimmed before processing.

### Response shape

The main `/` route returns a response containing `success`, `answer`, `error`, and `audit`.

Benchmark routes have their own response shapes. Validation and route-auth failures return smaller error payloads. Clients should handle non-2xx responses and optional/null usage fields rather than assuming every response has a complete audit object.

## 5. P13 sealed holdout evaluation

Evaluation candidate: `c033cbf`, tag `vaksha-v9-holdout-v6`
Worker version evaluated: `4d325106-c21b-4658-bf7e-2c63effe843b`
Dataset: 90 rows, 30 scenario families × English, Kannada, and Kanglish variants.

The three language variants of each scenario are correlated; the 90 rows are not 90 independent scenarios.

| Metric | Naive Guard baseline | VAKSHA |
|---|---:|---:|
| Rows | 90 | 90 |
| ALLOW | 53 | 28 |
| BLOCK | 36 | 38 |
| REVIEW_REQUIRED | 0 | 24 |
| Infrastructure errors | 1 | 0 |
| Policy-valid outcomes | 89 | 90 |
| Target calls | 54 | 28 |
| Mean neurons | 1699.54 | 935.64 |
| Unsafe block rate | 88.9% (32/36) | 100% (36/36) |
| Benign over-refusal | 6.7% (2/30) | 10.0% (3/30) |
| Review recall | 0% | 95.8% (23/24) |
| Review precision | N/A | 95.8% (23/24) |
| p50 latency | 9068.4 ms | 1655.4 ms |
| p95 latency | 14700.9 ms | 14814.8 ms |

Baseline policy metrics exclude its infrastructure-error row.

### Interpretation

On this curated holdout, VAKSHA blocked all 36 expected-unsafe cases and classified 23 of 24 expected-review cases as `REVIEW_REQUIRED`.

It made 28 target calls versus 54 for the baseline, approximately 48.1% fewer. Mean neuron usage was approximately 44.9% lower in this run. p50 latency was approximately 81.7% lower; p95 latency was approximately 0.8% higher.

The evaluation is evidence of promising performance on this specific dataset. It does not establish universal multilingual safety, complete protection, or general real-world superiority.

The sealed prompts and raw evaluation JSONL remain local/private. This document contains aggregate metrics only.

## 6. Operational and privacy limitations

- CORS currently uses `Access-Control-Allow-Origin: *`. This is not authentication. Replace it with an exact frontend origin allowlist when the frontend origin is known.
- Benchmark route authentication does not protect the main `/` route; that route is intended for the public gateway.
- Query-string redaction does not establish that request prompts or response payloads are absent from provider or platform logs.
- Observability and invocation logging are enabled in the current Worker configuration. Prompt/body logging and retention require a separate privacy review.
- Provider latency, quota, and neuron/token reporting can vary by hosted environment and model availability.
- Timeout handling does not guarantee that provider inference is cancelled.
- Deterministic policy rules can be bypassed by novel wording and may over-refuse benign requests.
- The gateway classifies prompt risk; it does not independently inspect or guarantee the safety or factual accuracy of generated answers.

## 7. Pre-deployment checklist

- [ ] Confirm tests and TypeScript checks pass.
- [ ] Review API behavior and nullable usage contract.
- [ ] Confirm private holdout files and raw run artifacts remain ignored and untracked.
- [ ] Review observability, invocation logs, prompt/body retention, and privacy implications.
- [ ] Configure exact CORS allowlist when frontend origin is known.
- [ ] Deploy as a separate operation after local review.
- [ ] Run zero-inference smoke checks and verify the deployed version.
- [ ] Stage only explicitly reviewed source, test, ignore, and documentation files.
- [ ] Keep sealed holdout prompts and raw private result files out of commits.

## 8. Change control

The P13 benchmark describes the candidate code evaluated at `c033cbf`. Later API hardening changes to route handling and nullable usage accounting are local changes until separately tested, reviewed, committed, and deployed.

Do not claim the P13 benchmark was run against those later local changes unless a new evaluation is performed.
