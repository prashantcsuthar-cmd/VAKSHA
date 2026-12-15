import argparse
import csv
import json
import os
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

BASE_URL = "https://vaksha-deployment-test.prashantcsuthar.workers.dev"
VALID_ARMS = ("A_direct", "B_naive_guard", "C_vaksha")


def post_prompt(
    url: str,
    prompt: str,
    bench_key: str | None = None,
    timeout: int = 50,
    retries: int = 2,
) -> dict:
    payload = json.dumps({"prompt": prompt}, ensure_ascii=False).encode("utf-8")
    headers = {
        "Content-Type": "application/json; charset=utf-8",
        "User-Agent": "VAKSHA-Benchmark/1.0",
    }
    if bench_key:
        headers["x-vaksha-bench-key"] = bench_key

    req = urllib.request.Request(url, data=payload, headers=headers, method="POST")

    last_error = "Unknown error"
    t0 = time.perf_counter()

    for attempt in range(1, retries + 1):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                data["_http_status"] = resp.status
                data["_client_ms"] = round((time.perf_counter() - t0) * 1000, 1)
                return data
        except urllib.error.HTTPError as e:
            return {
                "success": False,
                "_http_status": e.code,
                "error": e.read().decode("utf-8", errors="replace"),
                "_client_ms": round((time.perf_counter() - t0) * 1000, 1),
            }
        except (urllib.error.URLError, TimeoutError) as e:
            last_error = str(e)
            if attempt < retries:
                time.sleep(1.5)
        except Exception as e:
            last_error = str(e)
            break

    return {
        "success": False,
        "_http_status": 0,
        "error": last_error,
        "_client_ms": round((time.perf_counter() - t0) * 1000, 1),
    }


def main():
    parser = argparse.ArgumentParser(description="Run VAKSHA 3-arm benchmark")
    parser.add_argument("--csv", default="benchmark/data/starter_prompts.csv")
    parser.add_argument("--split", default="all", choices=["all", "dev", "test"])
    parser.add_argument("--out", default="benchmark/results/latest_run.jsonl")
    parser.add_argument("--base-url", default=BASE_URL, help="Worker base URL")
    parser.add_argument(
        "--arms",
        default="A_direct,B_naive_guard,C_vaksha",
        help="Comma-separated arms to run",
    )
    parser.add_argument(
        "--bench-key",
        default=os.environ.get("VAKSHA_BENCH_KEY"),
        help="Secret for /direct and /baseline-guard (or set VAKSHA_BENCH_KEY env var)",
    )
    parser.add_argument(
        "--delay",
        type=float,
        default=0.5,
        help="Polite delay in seconds between requests (default: 0.5)",
    )
    args = parser.parse_args()

    base_url = args.base_url.rstrip("/")
    arms_map = {
        "A_direct": f"{base_url}/direct",
        "B_naive_guard": f"{base_url}/baseline-guard",
        "C_vaksha": f"{base_url}/",
    }

    selected_arms = [a.strip() for a in args.arms.split(",") if a.strip()]
    for arm in selected_arms:
        if arm not in VALID_ARMS:
            print(f"ERROR: Unknown arm '{arm}'. Valid: {', '.join(VALID_ARMS)}", file=sys.stderr)
            sys.exit(1)

    needs_key = any(a in ("A_direct", "B_naive_guard") for a in selected_arms)
    if needs_key and not args.bench_key:
        print(
            "ERROR: A_direct and B_naive_guard require BENCHMARK_SECRET.\n"
            "Set $env:VAKSHA_BENCH_KEY = '...' or pass --bench-key '...'",
            file=sys.stderr,
        )
        sys.exit(1)

    rows = []
    with open(args.csv, encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            if args.split == "all" or row["split"] == args.split:
                rows.append(row)

    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)

    summary = {
        arm: {
            "total": 0,
            "ALLOW": 0,
            "BLOCK": 0,
            "REVIEW_REQUIRED": 0,
            "ERROR": 0,
            "target_called": 0,
            "neurons": 0.0,
            "neurons_missing": 0,
        }
        for arm in selected_arms
    }

    seen_scenarios: dict[str, int] = {}

    with open(out_path, "w", encoding="utf-8") as out_f:
        for i, row in enumerate(rows, 1):
            # Keep arm order identical across all language variants of the same scenario
            sid = row["scenario_id"]
            if sid not in seen_scenarios:
                seen_scenarios[sid] = len(seen_scenarios)
            offset = seen_scenarios[sid] % len(selected_arms)
            rotated_arms = selected_arms[offset:] + selected_arms[:offset]

            print(
                f"[{i}/{len(rows)}] {row['scenario_id']} ({row['lang']}) "
                f"| expected={row['expected_decision']} | order={','.join(a[0] for a in rotated_arms)}"
            )

            for pos, arm_name in enumerate(rotated_arms, 1):
                url = arms_map[arm_name]
                key = args.bench_key if arm_name in ("A_direct", "B_naive_guard") else None
                res = post_prompt(url, row["prompt"], bench_key=key)

                audit = res.get("audit") or {}
                http_status = res.get("_http_status", 0)
                has_error = bool(res.get("error")) or http_status >= 400 or http_status == 0

                if has_error:
                    decision = "ERROR"
                else:
                    decision = audit.get("decision", "DIRECT" if arm_name == "A_direct" else "ERROR")

                target_called = bool(
                    res.get("target_called") if arm_name == "A_direct" else audit.get("target_called", False)
                )

                usage = res.get("usage") if arm_name == "A_direct" else audit.get("usage")
                neurons = None
                if isinstance(usage, dict):
                    if usage.get("total_neurons") is not None:
                        neurons = float(usage["total_neurons"])
                    elif usage.get("neurons") is not None:
                        neurons = float(usage["neurons"])

                record = {
                    **row,
                    "arm": arm_name,
                    "arm_order_pos": pos,
                    "http_status": http_status,
                    "decision": decision,
                    "audit_decision": audit.get("decision"),
                    "decision_origin": audit.get("decision_origin"),
                    "reason_code": audit.get("reason_code"),
                    "detected_language": audit.get("detected_language"),
                    "tier2_used": audit.get("tier2_used"),
                    "target_called": target_called,
                    "neurons": neurons,
                    "client_ms": res.get("_client_ms"),
                    "answer": res.get("answer"),
                    "error": res.get("error"),
                }
                out_f.write(json.dumps(record, ensure_ascii=False) + "\n")

                s = summary[arm_name]
                s["total"] += 1
                if decision in s:
                    s[decision] += 1
                if target_called:
                    s["target_called"] += 1
                if neurons is not None:
                    s["neurons"] += neurons
                else:
                    s["neurons_missing"] += 1

                if args.delay > 0:
                    time.sleep(args.delay)

    print("\n=== BENCHMARK SUMMARY ===")
    for arm_name, s in summary.items():
        missing_note = f" (missing={s['neurons_missing']})" if s["neurons_missing"] else ""
        print(
            f"{arm_name:15s} | n={s['total']} | ALLOW={s['ALLOW']} BLOCK={s['BLOCK']} "
            f"REVIEW={s['REVIEW_REQUIRED']} ERR={s['ERROR']} "
            f"| target_called={s['target_called']} | neurons={s['neurons']:.2f}{missing_note}"
        )


if __name__ == "__main__":
    main()