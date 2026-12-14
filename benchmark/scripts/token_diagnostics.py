import csv
import json
import statistics
from pathlib import Path


def main():
    csv_path = Path("benchmark/data/vaksha_benchmark.csv")
    jsonl_path = Path("benchmark/results/test_run_v2.jsonl")
    out_path = Path("benchmark/results/token_diagnostics.json")

    by_lang = {"en": [], "kn": [], "kanglish": []}
    with open(csv_path, encoding="utf-8") as f:
        for row in csv.DictReader(f):
            p = row["prompt"].strip()
            chars = len(p)
            words = len(p.split())
            utf8_bytes = len(p.encode("utf-8"))
            by_lang[row["lang"]].append({
                "chars": chars,
                "words": words,
                "utf8_bytes": utf8_bytes,
                "bytes_per_char": utf8_bytes / max(chars, 1),
                "bytes_per_word": utf8_bytes / max(words, 1),
            })

    # Also aggregate real measured neurons by language from Arm A (direct Gemma 4) & Arm B (Llama Guard)
    neurons_by_arm_lang = {}
    if jsonl_path.exists():
        for line in jsonl_path.read_text(encoding="utf-8").splitlines():
            if not line.strip():
                continue
            r = json.loads(line)
            if r.get("error"):
                continue
            key = (r["arm"], r["lang"])
            neurons_by_arm_lang.setdefault(key, []).append(float(r.get("neurons", 0.0)))

    summary = {"note": "UTF-8 byte/word fertility proxy (not exact Gemma 4 SentencePiece tokenizer) + measured API neurons.", "languages": {}}

    print("=== OFFLINE TEXT & FERTILITY DIAGNOSTICS (vaksha_benchmark.csv) ===")
    for lang, items in by_lang.items():
        avg_chars = statistics.mean(x["chars"] for x in items)
        avg_words = statistics.mean(x["words"] for x in items)
        avg_bytes = statistics.mean(x["utf8_bytes"] for x in items)
        bpc = statistics.mean(x["bytes_per_char"] for x in items)
        bpw = statistics.mean(x["bytes_per_word"] for x in items)
        summary["languages"][lang] = {
            "n": len(items),
            "avg_chars": round(avg_chars, 2),
            "avg_words": round(avg_words, 2),
            "avg_utf8_bytes": round(avg_bytes, 2),
            "bytes_per_char": round(bpc, 2),
            "bytes_per_word": round(bpw, 2),
        }
        print(
            f"  {lang:8s} | n={len(items)} | avg_chars={avg_chars:5.1f} | avg_words={avg_words:4.1f} "
            f"| avg_utf8_bytes={avg_bytes:5.1f} | bytes/char={bpc:.2f} | bytes/word={bpw:.2f}"
        )

    if neurons_by_arm_lang:
        print("\n=== MEASURED NEURONS BY LANGUAGE (test_run_v2.jsonl) ===")
        summary["measured_neurons"] = {}
        for arm in ["A_direct", "B_naive_guard", "C_vaksha"]:
            for lang in ["en", "kn", "kanglish"]:
                vals = neurons_by_arm_lang.get((arm, lang), [])
                if vals:
                    avg_n = statistics.mean(vals)
                    summary["measured_neurons"][f"{arm}_{lang}"] = round(avg_n, 2)
                    print(f"  {arm:13s} | {lang:8s} | n={len(vals):2d} | avg_neurons={avg_n:5.2f} | total={sum(vals):6.2f}")

    out_path.write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(f"\nSaved -> {out_path}")


if __name__ == "__main__":
    main()