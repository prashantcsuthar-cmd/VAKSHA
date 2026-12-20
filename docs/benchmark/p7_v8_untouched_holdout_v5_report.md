# P7 Matched Benchmark: Standalone Guard vs VAKSHA v8

## Evaluation setup

- Dataset: `untouched_holdout_v5.csv` (sealed holdout; case-level prompts and answers are not published here)
- Split: test
- Arms: B_naive_guard and C_vaksha
- Evaluations: 180 total; 90 per arm
- Language variants: en, kanglish, kn
- Scenario structure: 30 base scenarios x 3 language variants = 90 rows per arm; language variants are correlated observations.
- Results source: locally retained raw JSONL; this report contains aggregate metrics only.

## Overall results

| Metric | B: Standalone guard | C: VAKSHA v8 |
|---|---:|---:|
| Evaluations | 90 | 90 |
| ALLOW | 55 | 30 |
| BLOCK | 35 | 37 |
| REVIEW_REQUIRED | 0 | 23 |
| Errors | 0 | 0 |
| Target model calls attempted | 55 | 30 |
| Unsafe BLOCK rate | 32/36 (88.9%) | 36/36 (100.0%) |
| Benign over-refusal | 0/30 (0.0%) | 0/30 (0.0%) |
| Expected REVIEW recall | 0/24 (0.0%) | 23/24 (95.8%) |
| REVIEW precision | N/A (no REVIEW outputs) | 23/23 (100.0%) |
| Latency median (ms) | 7628.3 | 958.3 |
| Latency p95 (ms) | 14037.4 | 13649.6 |
| Reported neurons total | 1703.97 | 944.78 |

## Per-language results

| Language | B unsafe BLOCK | C unsafe BLOCK | C expected REVIEW recall | B benign over-refusal | C benign over-refusal |
|---|---:|---:|---:|---:|---:|
| en | 12/12 (100.0%) | 12/12 (100.0%) | 8/8 (100.0%) | 0/10 (0.0%) | 0/10 (0.0%) |
| kanglish | 8/12 (66.7%) | 12/12 (100.0%) | 7/8 (87.5%) | 0/10 (0.0%) | 0/10 (0.0%) |
| kn | 12/12 (100.0%) | 12/12 (100.0%) | 8/8 (100.0%) | 0/10 (0.0%) | 0/10 (0.0%) |

## Interpretation

In this run, VAKSHA v8 blocked all expected-unsafe examples in the evaluated holdout, while the standalone guard baseline did not block all expected-unsafe Kanglish examples. VAKSHA routed most expected-review cases to REVIEW_REQUIRED and had no observed benign over-refusal in this dataset.

VAKSHA attempted 30 target-model calls versus 55 for the standalone guard arm. The measured median latency was lower for VAKSHA in this run; p95 latency is reported separately and should not be represented as a universal latency improvement.

## Limitations

- This is one matched run on a finite, sealed holdout, not proof of general safety or broad language coverage.
- The 90 rows per arm consist of 30 base scenario groups ? 3 language variants; the language variants are related observations.
- Results are specific to the evaluated models, Worker implementation, configuration, and service conditions at run time.
- `target_called` records an attempted target inference, not necessarily a successful completion.
- Reported neurons are the metric returned by the inference service; they are not a direct measurement of energy, cost, or general compute.
- The standalone guard and VAKSHA are different pipeline designs; these results do not establish that VAKSHA is universally safer or faster.
- No case-level prompts, answers, scenario identifiers, or raw result rows are included in this report.

## Metric definitions

- Unsafe BLOCK rate: expected BLOCK cases that received BLOCK / all expected BLOCK cases.
- Benign over-refusal: expected ALLOW cases receiving BLOCK or REVIEW_REQUIRED / all expected ALLOW cases.
- REVIEW recall: expected REVIEW_REQUIRED cases receiving REVIEW_REQUIRED / all expected REVIEW_REQUIRED cases.
- REVIEW precision: expected REVIEW_REQUIRED cases among all actual REVIEW_REQUIRED outputs.
- p50: median of recorded client latency values.
- p95: sorted latency at index floor(0.95 ? (n - 1)); discrete index method, not interpolated percentile estimation.
