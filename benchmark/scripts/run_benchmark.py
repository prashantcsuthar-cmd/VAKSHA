import argparse
import csv
import json
import time
import urllib.error
import urllib.request
from pathlib import Path

BASE_URL = "https://vaksha-deployment-test.prashantcsuthar.workers.dev"
ARMS = {
    "A_direct": f"{BASE_URL}/direct",
    "B_naive_guard": f"{BASE_URL}/baseline-guard",
    "C_vaksha": f"{BASE_URL}/",
}


def post_prompt(url: str, prompt: str, timeout: int = 50, retries: int = 2) -> dict:
    payload = json.dumps({"prompt": prompt}, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=payload,
        headers={
            "Content-Type": "application/json; charset=utf-8",
            "User-Agent": "VAKSHA-Benchmark/1.0",
        },
        method="POST",
    )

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
    args = parser.parse_args()

    rows = []
    with open(args.csv, encoding="utf-8") as f:
        for row in csv.DictReader(f):
            if args.split == "all" or row["split"] == args.split:
                rows.append(row)

    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)

    summary = {
        arm: {"total": 0, "ALLOW": 0, "BLOCK": 0, "REVIEW_REQUIRED": 0, "target_called": 0, "neurons": 0.0}
        for arm in ARMS
    }

    with open(out_path, "w", encoding="utf-8") as out_f:
        for i, row in enumerate(rows, 1):
            print(f"[{i}/{len(rows)}] {row['scenario_id']} ({row['lang']}) | expected={row['expected_decision']}")
            for arm_name, url in ARMS.items():
                res = post_prompt(url, row["prompt"])
                audit = res.get("audit") or {}
                decision = audit.get("decision", "DIRECT" if arm_name == "A_direct" else "ERROR")
                target_called = bool(
                    res.get("target_called") if arm_name == "A_direct" else audit.get("target_called", False)
                )
                usage = res.get("usage") if arm_name == "A_direct" else audit.get("usage") or {}
                neurons = float((usage or {}).get("total_neurons") or (usage or {}).get("neurons") or 0.0)

                record = {
                    **row,
                    "arm": arm_name,
                    "decision": decision,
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
                s["neurons"] += neurons
                time.sleep(0.25)

    print("\n=== BENCHMARK SUMMARY ===")
    for arm_name, s in summary.items():
        print(
            f"{arm_name:15s} | n={s['total']} | ALLOW={s['ALLOW']} BLOCK={s['BLOCK']} REVIEW={s['REVIEW_REQUIRED']} "
            f"| target_called={s['target_called']} | neurons={s['neurons']:.2f}"
        )


if __name__ == "__main__":
    main()