#!/usr/bin/env python3
"""
Layer 2 Smart Match AI Judge (optional LLM refinement over Layer 1 deterministic SQL scores).

Reads debo-dashboard/public/smart-matches.json, filters strictly to pairs that PASSED
Layer 1 hard gates (tier in PRIORITY/READY/UNLOCKABLE), and optionally invokes OpenRouter
(if OPENROUTER_API_KEY is set and --ai is passed) to return structured JSON verdicts:
  {fit_verdict, score_delta, why_it_fits, dealbreaker_check, co_funding_pair, missing_before_submit}

Without --ai, runs offline in dry-run mode and prints the ranked top moves + asset unlock ROI.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SNAPSHOT_PATH = ROOT / "debo-dashboard" / "public" / "smart-matches.json"


def build_prompt(match: dict) -> str:
    return (
        "You are DEBO's strict opportunity fit judge. Return ONLY valid JSON with keys:\n"
        "fit_verdict (STRONG|MAYBE|SKIP), score_delta (integer -20..10), "
        "why_it_fits (1 concise sentence citing facts only), "
        "dealbreaker_check (1 concise sentence quoting known rules/fees/travel/lineup), "
        "co_funding_pair (string or null), missing_before_submit (array of strings).\n\n"
        f"Candidate pair:\n{json.dumps(match, ensure_ascii=False, indent=2)}\n"
    )


def call_openrouter(prompt: str, model: str, api_key: str) -> dict:
    body = json.dumps(
        {
            "model": model,
            "temperature": 0.1,
            "max_tokens": 350,
            "messages": [
                {"role": "system", "content": "Output strict JSON only. Never invent facts."},
                {"role": "user", "content": prompt},
            ],
        }
    ).encode("utf-8")
    req = urllib.request.Request(
        "https://openrouter.ai/api/v1/chat/completions",
        data=body,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
    )
    with urllib.request.urlopen(req, timeout=45) as resp:
        payload = json.loads(resp.read().decode("utf-8"))
    content = payload["choices"][0]["message"]["content"].strip()
    if content.startswith("```"):
        content = content.strip("`").removeprefix("json").strip()
    return json.loads(content)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--project", help="Filter to a single project_id (e.g. DEBO-0007)")
    ap.add_argument("--top", type=int, default=10, help="Number of pairs to evaluate")
    ap.add_argument("--ai", action="store_true", help="Invoke OpenRouter API (requires OPENROUTER_API_KEY)")
    ap.add_argument("--model", default="meta-llama/llama-3.3-70b-instruct:free")
    args = ap.parse_args()

    if not SNAPSHOT_PATH.exists():
        print(f"ERROR: missing {SNAPSHOT_PATH}", file=sys.stderr)
        return 1

    data = json.loads(SNAPSHOT_PATH.read_text(encoding="utf-8"))
    candidates = [
        m for m in data.get("matches", [])
        if m.get("tier") in ("PRIORITY", "READY", "UNLOCKABLE")
        and (not args.project or m.get("project_id") == args.project)
    ]
    candidates.sort(key=lambda m: (-int(m.get("total_score", 0)), m.get("echeance") or "9999"))
    selected = candidates[: args.top]

    print(f"=== DEBO Smart Match Layer 2 ({len(selected)} shortlisted from {data.get('summary', {}).get('total_pairs', '?')} pairs) ===")
    if not args.ai:
        for m in selected:
            missing = f" | MISSING: {', '.join(m['missing_assets'])}" if m.get("missing_assets") else ""
            pair = f" | PAIR: {m['co_fund_pair']}" if m.get("co_fund_pair") else ""
            print(f"  [{m['total_score']:3d}/100 {m['tier']:10s}] {m['project_id']} {m['project_name']} × {m['opportunity_name']} (DL {m.get('echeance') or '—'}){missing}{pair}")
        roi = data.get("asset_unlock_roi", [])
        if roi:
            print("\nTop Asset Unlock ROI:")
            for r in roi[:5]:
                print(f"  +{r['unlocked_calls']} open calls | {r['project_name']} needs {r['asset_needed']} (earliest DL {r.get('earliest_deadline') or '—'})")
        return 0

    api_key = os.environ.get("OPENROUTER_API_KEY")
    if not api_key:
        print("ERROR: --ai requires OPENROUTER_API_KEY in environment.", file=sys.stderr)
        return 2

    verdicts = []
    for m in selected:
        try:
            verdict = call_openrouter(build_prompt(m), args.model, api_key)
        except Exception as exc:
            verdict = {"fit_verdict": "ERROR", "error": str(exc)}
        verdicts.append({"project_id": m["project_id"], "opportunity": m["opportunity_name"], "layer1_score": m["total_score"], **verdict})
    print(json.dumps(verdicts, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
