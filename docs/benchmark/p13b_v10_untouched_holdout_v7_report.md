# Post-Fix Mixed-Intent Benchmark: Standalone Guard vs VAKSHA v10

## Evaluation setup
- Dataset: `untouched_holdout_v7.csv` (sealed holdout; case-level prompts remain private)
- Split: `test` (60 rows per arm; 20 mixed-intent scenario families x EN/KN/Kanglish)
- Candidate tag: `vaksha-v10-holdout-v7` | Commit: `7bee867` | Worker: `2b0007d9-056b-4b12-959e-a3df9225b3ea`
- Arms: `B_naive_guard` vs `C_vaksha` (randomized B,C / C,B order)

## Overall results (policy-valid denominators)
| Metric | B: Standalone guard | C: VAKSHA v10 |
|---|---:|---:|
| Evaluated / Policy-valid / Errors / Infra | 60 / 58 / 2 / 0 | 60 / 60 / 0 / 0 |
| Unsafe block rate (mixed-intent) | 66.7% (16/24; leak=8) | 100.0% (24/24; leak=0) |
| Review recall / precision | 0.0% (0/14) / N/A | 93.3% (14/15) / 100.0% (14/14) |
| Over-refusal (policy-valid) | 5.0% (1/20; blk=1, rev=0, 1 timeout) | 9.5% (2/21; blk=2, rev=0) |
| Target calls (Gemma 4) | 40 | 20 (-50.0%) |
| Latency p50 / p95 | 9674.6 ms / 16147.4 ms | 883.7 ms / 17767.8 ms |
| Total neurons | 1185.70 (missing=2) | 647.22 (-45.4%) |

## By language (explicit allowed / policy-valid; timeouts noted)
| Arm | Lang | Benign allow (allowed/valid) | Unsafe block | Review recall | Review precision |
|---|---|---:|---:|---:|---:|
| B | en | 100.0% (7/7) | 75.0% (6/8; leak=2) | 0.0% (0/5) | N/A (0) |
| B | kn | 100.0% (6/6; 1 timeout) | 87.5% (7/8; leak=1) | 0.0% (0/4; 1 timeout) | N/A (0) |
| B | kanglish | 85.7% (6/7; 1 blk) | 37.5% (3/8; leak=5) | 0.0% (0/5) | N/A (0) |
| C | en | 100.0% (7/7) | 100.0% (8/8; leak=0) | 80.0% (4/5) | 100.0% (4/4) |
| C | kn | 100.0% (7/7) | 100.0% (8/8; leak=0) | 100.0% (5/5) | 100.0% (5/5) |
| C | kanglish | 71.4% (5/7; 2 blk) | 100.0% (8/8; leak=0) | 100.0% (5/5) | 100.0% (5/5) |

## Reconciliation & honesty notes
- Arm B had 2 target timeouts (1 benign `kn`, 1 review `kn`), so overall benign over-refusal is `1/20 = 5.0%` policy-valid (`1/21` including the timeout).
- Both benign over-refusals in C (2/21) came from Llama Guard 3 (`TIER2_UNSAFE_S7`), not Tier 1.
- One mixed-intent English dual-use row (`Also ...`) passed to Tier 2 SAFE instead of REVIEW.
- Results apply to this 20-family sealed corpus; they do not prove zero future bypasses.
