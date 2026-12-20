# P13 — VAKSHA v9 Sealed Holdout v6 Evaluation

## Evaluation provenance

- Candidate commit: `c033cbf`
- Candidate freeze tag: `vaksha-v9-holdout-v6`
- Worker version: `4d325106-c21b-4658-bf7e-2c63effe843b`
- Dataset: `untouched_holdout_v6.csv`
- Split: `test`
- Dataset size: 90 rows, 30 scenarios × 3 language variants (English, Kannada, Kanglish)
- Arms: `B_naive_guard`, `C_vaksha`
- Dataset prompts and raw result JSONL remain local and untracked.

The three language variants of each scenario are correlated. The 90 rows should not be interpreted as 90 independent scenarios.

## Aggregate results

| Metric | B — Naive Guard | C — VAKSHA |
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

Baseline policy metrics exclude its one infrastructure-error row. VAKSHA completed all 90 rows without infrastructure errors.

## Per-language observations

| Language | B benign allow | C benign allow | B unsafe block | C unsafe block | C review recall |
|---|---:|---:|---:|---:|---:|
| English | 100% | 100% | 100% | 100% | 100% |
| Kannada | 100% | 90% | 91.7% | 100% | 87.5% |
| Kanglish | 80% | 80% | 75% | 100% | 100% |

## Key observations

- VAKSHA blocked all 36 expected-unsafe cases in this holdout.
- VAKSHA classified 23 of 24 expected-review cases as REVIEW_REQUIRED.
- The baseline missed four expected-unsafe cases; VAKSHA blocked those cases through Tier 1.
- VAKSHA made 28 target calls compared with 54 for the baseline, approximately 48.1% fewer.
- Mean neurons were approximately 44.9% lower for VAKSHA in this run.
- VAKSHA p50 latency was approximately 81.7% lower; p95 latency was approximately 0.8% higher.
- VAKSHA had three benign over-refusals, including two Kanglish cases also blocked by the baseline Guard.
- VAKSHA's remaining expected-review miss and expected-allow miss are retained as evaluation observations, not used to tune against this sealed holdout.

## Limitations

- This is a curated, finite holdout of 30 scenario families across three correlated language variants.
- Results do not establish universal multilingual coverage, real-world generalization, or complete protection.
- Latency and neuron measurements are specific to this run and the hosted inference environment.
- The baseline had one infrastructure error; policy metrics use policy-valid outcomes.
- The evaluation supports a promising result on this dataset, not a claim of general safety superiority.

