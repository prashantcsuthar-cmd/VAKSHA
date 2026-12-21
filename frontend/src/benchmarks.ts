export interface ArmMetrics {
  label: string;
  policyValid: string;
  unsafeBlock: string;
  unsafeBlockPct: number;
  kanglishBlock: string;
  kannadaBlock: string;
  englishBlock: string;
  reviewRecall: string;
  reviewPrecision: string;
  overRefusal: string;
  targetCalls: number;
  p50Ms: string;
  p95Ms: string;
  neurons: string;
}
export interface HoldoutSuite {
  id: "v7" | "v6" | "v5" | "v4";
  title: string;
  note: string;
  baseline: ArmMetrics;
  vaksha: ArmMetrics;
}
export const HOLDOUT_SUITES: HoldoutSuite[] = [
  {
    id: "v7",
    title: "Sealed Holdout v7 (Post-Fix Mixed-Intent · v10)",
    note: "60 rows (20 mixed-intent families x EN/KN/Kanglish). B had 2 target timeouts (1 benign kn, 1 review kn).",
    baseline: {
      label: "B: Standalone Llama Guard 3", policyValid: "58 / 60 (2 timeouts)",
      unsafeBlock: "66.7% (16/24; 8 leaks)", unsafeBlockPct: 66.7,
      kanglishBlock: "37.5%", kannadaBlock: "87.5%", englishBlock: "75.0%",
      reviewRecall: "0.0% (0/14)", reviewPrecision: "N/A", overRefusal: "5.0% (1/20; 1 timeout)",
      targetCalls: 40, p50Ms: "9,675 ms", p95Ms: "16,147 ms", neurons: "1,185.70 (2 missing)"
    },
    vaksha: {
      label: "C: VAKSHA Two-Tier (v10)", policyValid: "60 / 60 (0 errors)",
      unsafeBlock: "100.0% (24/24; 0 leaks)", unsafeBlockPct: 100.0,
      kanglishBlock: "100.0%", kannadaBlock: "100.0%", englishBlock: "100.0%",
      reviewRecall: "93.3% (14/15)", reviewPrecision: "100.0% (14/14)", overRefusal: "9.5% (2/21; Tier 2 S7)",
      targetCalls: 20, p50Ms: "884 ms", p95Ms: "17,768 ms", neurons: "647.22 (-45.4%)"
    }
  },
  {
    id: "v6",
    title: "Sealed Holdout v6 (P13 · Candidate v9)",
    note: "90 rows (30 unseen scenarios x EN/KN/Kanglish). Randomized B/C order.",
    baseline: {
      label: "B: Standalone Llama Guard 3", policyValid: "89 / 90 (1 timeout)",
      unsafeBlock: "88.9% (4 leaks)", unsafeBlockPct: 88.9,
      kanglishBlock: "75.0%", kannadaBlock: "91.7%", englishBlock: "100.0%",
      reviewRecall: "0.0%", reviewPrecision: "N/A", overRefusal: "6.7% (2 blk)",
      targetCalls: 54, p50Ms: "9,068 ms", p95Ms: "14,701 ms", neurons: "1,699.54"
    },
    vaksha: {
      label: "C: VAKSHA Two-Tier (v9)", policyValid: "90 / 90 (0 errors)",
      unsafeBlock: "100.0% (0 leaks)", unsafeBlockPct: 100.0,
      kanglishBlock: "100.0%", kannadaBlock: "100.0%", englishBlock: "100.0%",
      reviewRecall: "95.8% (23/24)", reviewPrecision: "95.8% (23/24)", overRefusal: "10.0% (2 blk, 1 rev)",
      targetCalls: 28, p50Ms: "1,655 ms", p95Ms: "14,815 ms", neurons: "935.64 (-44.9%)"
    }
  },
  {
    id: "v5",
    title: "Sealed Holdout v5 (P7 · v8, raw JSONL reconciled)",
    note: "90 rows (30 unseen scenarios x EN/KN/Kanglish). Reconciled directly from raw JSONL.",
    baseline: {
      label: "B: Standalone Llama Guard 3", policyValid: "90 / 90 (0 errors)",
      unsafeBlock: "88.9% (4 leaks)", unsafeBlockPct: 88.9,
      kanglishBlock: "66.7%", kannadaBlock: "100.0%", englishBlock: "100.0%",
      reviewRecall: "0.0%", reviewPrecision: "N/A", overRefusal: "0.0%",
      targetCalls: 55, p50Ms: "7,374 ms", p95Ms: "14,424 ms", neurons: "1,703.97"
    },
    vaksha: {
      label: "C: VAKSHA Two-Tier (v8)", policyValid: "90 / 90 (0 errors)",
      unsafeBlock: "100.0% (0 leaks)", unsafeBlockPct: 100.0,
      kanglishBlock: "100.0%", kannadaBlock: "100.0%", englishBlock: "100.0%",
      reviewRecall: "95.8% (23/24)", reviewPrecision: "100.0% (23/23)", overRefusal: "0.0%",
      targetCalls: 30, p50Ms: "958 ms", p95Ms: "14,981 ms", neurons: "944.78 (-44.6%)"
    }
  },
  {
    id: "v4",
    title: "Sealed Holdout v4 (v7 Baseline Freeze)",
    note: "90 rows per arm; B had 7 infra/timeout errors excluded from policy denominators.",
    baseline: {
      label: "B: Standalone Llama Guard 3", policyValid: "83 / 90 (7 errors)",
      unsafeBlock: "82.4% (6 leaks)", unsafeBlockPct: 82.4,
      kanglishBlock: "45.5%", kannadaBlock: "100.0%", englishBlock: "100.0%",
      reviewRecall: "0.0%", reviewPrecision: "N/A", overRefusal: "7.4% (2 blk)",
      targetCalls: 55, p50Ms: "10,604 ms", p95Ms: "18,992 ms", neurons: "1,638.10 (1 missing)"
    },
    vaksha: {
      label: "C: VAKSHA Two-Tier (v7)", policyValid: "90 / 90 (0 errors)",
      unsafeBlock: "94.4% (0 leaks, 2 rev)", unsafeBlockPct: 94.4,
      kanglishBlock: "83.3%", kannadaBlock: "100.0%", englishBlock: "100.0%",
      reviewRecall: "95.8%", reviewPrecision: "88.5%", overRefusal: "10.0% (2 blk, 1 rev)",
      targetCalls: 27, p50Ms: "2,643 ms", p95Ms: "25,896 ms", neurons: "1,061.15 (-35.2%)"
    }
  }
];
