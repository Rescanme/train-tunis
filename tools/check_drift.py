#!/usr/bin/env python3
"""DEBO JumpOff System — Drift & Consistency Gatekeeper (tools/check_drift.py).

Zero external dependencies (Python 3 stdlib only).

Checks local repo guardrails always, and optionally verifies live Supabase
exports (`v_debo_context_brief`, `debo_agent_skills`) and a downloaded Dropbox
mirror of `AGENTS.md`:

  python3 tools/check_drift.py
  python3 tools/check_drift.py --brief /tmp/brief.json --skills /tmp/skills.json
  python3 tools/check_drift.py --brief /tmp/brief.json --dropbox-agents /tmp/dropbox_AGENTS.md
  python3 tools/check_drift.py --brief /tmp/brief.json --strict

Exit codes:
  0 = OK (no errors; warnings allowed unless --strict)
  1 = FAIL (errors found, or warnings found with --strict)
"""

from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import py_compile
import re
import sys
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parent.parent
EXPECTED_PROJECT_IDS = [f"DEBO-{i:04d}" for i in range(12)]
PROXY_PATH = REPO_ROOT / "supabase" / "functions" / "openrouter-proxy" / "index.ts"
AGENTS_PATH = REPO_ROOT / "AGENTS.md"


def sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def load_json_row(path: Path) -> Any:
    raw = json.loads(path.read_text(encoding="utf-8"))
    if isinstance(raw, dict) and "rows" in raw and isinstance(raw["rows"], list):
        return raw["rows"]
    return raw


def read_proxy_max_context_chars() -> int | None:
    if not PROXY_PATH.exists():
        return None
    txt = PROXY_PATH.read_text(encoding="utf-8")
    m = re.search(r"const\s+MAX_CONTEXT_CHARS\s*=\s*(\d+)\s*;", txt)
    return int(m.group(1)) if m else None


def format_context_brief_like_proxy(row: dict[str, Any]) -> str:
    """Replicates formatContextBrief() from supabase/functions/openrouter-proxy/index.ts."""
    projects = row.get("projects") if isinstance(row.get("projects"), list) else []
    decisions = row.get("active_decisions") if isinstance(row.get("active_decisions"), list) else []
    upcoming = row.get("upcoming_opportunities") if isinstance(row.get("upcoming_opportunities"), list) else []
    drifts = row.get("drift_alerts") if isinstance(row.get("drift_alerts"), list) else []
    buckets = row.get("opportunity_bucket_counts") if isinstance(row.get("opportunity_bucket_counts"), dict) else {}

    lines: list[str] = [
        "LIVE DEBO CONTEXT BRIEF (Supabase v_debo_context_brief — authoritative ground truth):",
        (
            f"Projects: {len(projects)} active | Opportunities: "
            f"A={buckets.get('A_QUALIFIEE', 0)}, B={buckets.get('B_A_VERIFIER', 0)}, "
            f"C={buckets.get('C_BOOKING_DIRECT', 0)}, D={buckets.get('D_EXCLUE', 0)}"
        ),
    ]

    if drifts:
        lines.append("DRIFT ALERTS:")
        for a in drifts[:3]:
            lines.append(f"- {a.get('nom', '?')} ({a.get('bucket', '?')}): {a.get('note', '')}")

    if projects:
        lines.append("ROSTER (always scan ALL 11 projects DEBO-0001..DEBO-0011 + DEBO-0000 when relevant):")
        for p in projects:
            stage = p.get("stage")
            travel = p.get("travel")
            size = f" [stage:{'?' if stage is None else stage}/travel:{'?' if travel is None else travel}]" if (stage is not None or travel is not None) else ""
            hc = p.get("hard_constraints") or []
            rules = f" | rules: {'; '.join(hc[:2])[:150]}" if hc else ""
            og = p.get("open_gaps") or []
            gap = f" | gap: {str(og[0])[:75]}" if og else ""
            lines.append(f"- {p.get('project_id')} {p.get('name')} ({p.get('discipline')}){size}{rules}{gap}")

    if decisions:
        lines.append("LATEST OWNER DECISIONS:")
        for d in decisions[:10]:
            tag = f"{d['rule_code']} " if d.get("rule_code") else ""
            lines.append(f"- [{d.get('date', '')} {tag}{d.get('scope', 'global')}] {str(d.get('summary', ''))[:130]}")

    if upcoming:
        lines.append("UPCOMING OPEN CALLS (non-submitted):")
        for o in upcoming[:8]:
            src = "primary-OK" if o.get("source_primaire_consultee") else "unverified"
            lines.append(f"- {o.get('echeance', '?')} | {o.get('nom', '?')} ({o.get('bucket', '?')}, {src})")

    return "\n".join(lines)


def parse_date(value: str | None) -> dt.date | None:
    if not value:
        return None
    try:
        return dt.date.fromisoformat(str(value)[:10])
    except ValueError:
        return None


def main() -> int:
    parser = argparse.ArgumentParser(description="Check drift across DEBO repo, Supabase, and Dropbox.")
    parser.add_argument("--brief", type=Path, help="JSON output of SELECT * FROM public.v_debo_context_brief")
    parser.add_argument("--skills", type=Path, help="JSON output of SELECT skill_id, instructions FROM public.debo_agent_skills")
    parser.add_argument("--dropbox-agents", type=Path, help="Downloaded copy of Dropbox /04 Equipe/AGENTS.md")
    parser.add_argument("--max-context-chars", type=int, default=None, help="Override MAX_CONTEXT_CHARS from openrouter-proxy")
    parser.add_argument("--urgent-days", type=int, default=21, help="Flag unverified upcoming calls within N days (default: 21)")
    parser.add_argument("--strict", action="store_true", help="Exit 1 on warnings as well as errors")
    args = parser.parse_args()

    errors: list[str] = []
    warnings: list[str] = []
    infos: list[str] = []

    # 1. Local repo guardrails
    for tool_name in ("check_email_draft.py", "audit_pdf.py", "check_drift.py"):
        p = REPO_ROOT / "tools" / tool_name
        if not p.exists():
            errors.append(f"Missing gatekeeper script: tools/{tool_name}")
        else:
            try:
                py_compile.compile(str(p), doraise=True)
            except py_compile.PyCompileError as exc:
                errors.append(f"Syntax error in tools/{tool_name}: {exc}")

    proxy_cap = read_proxy_max_context_chars()
    max_chars = args.max_context_chars or proxy_cap or 6000
    if proxy_cap is None:
        errors.append("Missing supabase/functions/openrouter-proxy/index.ts or MAX_CONTEXT_CHARS constant.")
    else:
        infos.append(f"openrouter-proxy MAX_CONTEXT_CHARS = {proxy_cap}")

    if not AGENTS_PATH.exists():
        errors.append("Missing AGENTS.md at repository root.")
    else:
        agents_txt = AGENTS_PATH.read_text(encoding="utf-8")
        for needle in ("v_debo_context_brief", "scan ALL 11 DEBO projects", "check_email_draft.py", "audit_pdf.py", "check_drift.py"):
            if needle not in agents_txt:
                warnings.append(f"AGENTS.md missing expected rule reference: {needle!r}")

    # 2. Optional Dropbox mirror hash check
    if args.dropbox_agents is not None:
        if not args.dropbox_agents.exists():
            errors.append(f"--dropbox-agents file not found: {args.dropbox_agents}")
        elif AGENTS_PATH.exists():
            local_hash = sha256_file(AGENTS_PATH)
            dbx_hash = sha256_file(args.dropbox_agents)
            if local_hash != dbx_hash:
                errors.append(f"AGENTS.md drift: repo sha256={local_hash[:12]} != Dropbox sha256={dbx_hash[:12]}")
            else:
                infos.append(f"AGENTS.md matches Dropbox mirror (sha256={local_hash[:12]})")

    # 3. Optional Supabase v_debo_context_brief checks
    if args.brief is not None:
        if not args.brief.exists():
            errors.append(f"--brief file not found: {args.brief}")
        else:
            data = load_json_row(args.brief)
            row = data[0] if isinstance(data, list) and data else data
            if not isinstance(row, dict):
                errors.append("--brief JSON must be an object or non-empty list of objects.")
            else:
                rendered = format_context_brief_like_proxy(row)
                rlen = len(rendered)
                pct = (rlen / max_chars) * 100 if max_chars > 0 else 0
                if rlen > max_chars:
                    errors.append(f"Live context brief OVERFLOW: {rlen} chars > MAX_CONTEXT_CHARS ({max_chars}) — openrouter-proxy will truncate!")
                elif pct >= 90:
                    warnings.append(f"Live context brief near cap: {rlen}/{max_chars} chars ({pct:.1f}%)")
                else:
                    infos.append(f"Live context brief size OK: {rlen}/{max_chars} chars ({pct:.1f}%)")

                projects = row.get("projects") if isinstance(row.get("projects"), list) else []
                found_ids = {p.get("project_id") for p in projects if isinstance(p, dict)}
                missing_ids = [pid for pid in EXPECTED_PROJECT_IDS if pid not in found_ids]
                if missing_ids:
                    errors.append(f"Missing active projects in debo_projects: {', '.join(missing_ids)}")
                else:
                    infos.append(f"Roster complete: {len(found_ids)}/{len(EXPECTED_PROJECT_IDS)} active projects")

                drifts = row.get("drift_alerts") if isinstance(row.get("drift_alerts"), list) else []
                for alert in drifts:
                    warnings.append(
                        f"Bucket drift alert: {alert.get('nom')} [{alert.get('bucket')}] — {alert.get('note')}"
                    )

                today = parse_date(row.get("generated_at")) or dt.date.today()
                upcoming = row.get("upcoming_opportunities") if isinstance(row.get("upcoming_opportunities"), list) else []
                for opp in upcoming:
                    deadline = parse_date(opp.get("echeance"))
                    if not opp.get("source_primaire_consultee") and deadline is not None:
                        days_left = (deadline - today).days
                        if 0 <= days_left <= args.urgent_days:
                            warnings.append(
                                f"Unverified primary source (DL {deadline}, J-{days_left}): {opp.get('nom')} [{opp.get('bucket')}]"
                            )

                gap_projects = [
                    f"{p.get('project_id')} ({len(p.get('open_gaps', []))})"
                    for p in projects
                    if isinstance(p, dict) and p.get("open_gaps")
                ]
                if gap_projects:
                    infos.append(f"Projects with open_gaps: {', '.join(gap_projects)}")

    # 4. Optional Supabase debo_agent_skills sync check
    if args.skills is not None:
        if not args.skills.exists():
            errors.append(f"--skills file not found: {args.skills}")
        else:
            raw_skills = load_json_row(args.skills)
            skill_map = {
                s.get("skill_id"): str(s.get("instructions", ""))
                for s in (raw_skills if isinstance(raw_skills, list) else [])
                if isinstance(s, dict)
            }
            expected_markers = {
                "booking-email-debo": ["R-061", "Schengen visa", "booking-email-debo"],
                "orchestrateur-debo": ["v_debo_context_brief", "Scan ALL 11", "Ala Kifi"],
                "deep-research": ["v_debo_context_brief", "SCAN ALL 11 PROJECTS FIRST", "Marwen Errouine"],
            }
            for skill_id, needles in expected_markers.items():
                if skill_id not in skill_map:
                    errors.append(f"Missing skill in --skills export: {skill_id}")
                    continue
                body = skill_map[skill_id]
                for needle in needles:
                    if needle not in body:
                        warnings.append(f"Skill {skill_id} missing expected marker: {needle!r}")
            infos.append(f"Checked {len(expected_markers)} core Supabase skills")

    # 5. Smart Match snapshot check
    smart_path = REPO_ROOT / "debo-dashboard" / "public" / "smart-matches.json"
    if smart_path.exists():
        try:
            sm = json.loads(smart_path.read_text(encoding="utf-8"))
            matches = sm.get("matches", [])
            roi = sm.get("asset_unlock_roi", [])
            summary = sm.get("summary", {})
            if not matches:
                errors.append("smart-matches.json has 0 matches")
            for m in matches:
                sc = m.get("total_score")
                if not isinstance(sc, (int, float)) or sc < 0 or sc > 100:
                    errors.append(f"Invalid score {sc!r} for {m.get('project_id')} × {m.get('opportunity_name')}")
                    break
            if summary.get("priority", 0) == 0:
                warnings.append("smart-matches.json reports 0 PRIORITY matches")
            infos.append(
                f"smart-matches.json OK ({len(matches)} snapshot rows, "
                f"PRIORITY={summary.get('priority', '?')}, UNLOCKABLE={summary.get('unlockable', '?')}, "
                f"READY={summary.get('ready', '?')}, ROI={len(roi)})"
            )
        except Exception as exc:
            errors.append(f"smart-matches.json invalid JSON: {exc}")
    else:
        warnings.append("debo-dashboard/public/smart-matches.json missing")

    # 6. Onboarding opportunity catalog check
    cat_path = REPO_ROOT / "tools" / "data" / "opportunities-catalog.json"
    if cat_path.exists():
        try:
            cat = json.loads(cat_path.read_text(encoding="utf-8"))
            c_opps = cat.get("opportunities", [])
            c_tags = cat.get("controlled_disciplines", [])
            if not c_opps or not c_tags:
                errors.append("opportunities-catalog.json is missing opportunities or controlled_disciplines")
            infos.append(f"opportunities-catalog.json OK ({len(c_opps)} open/permanent calls, {len(c_tags)} controlled tags)")
        except Exception as exc:
            errors.append(f"opportunities-catalog.json invalid JSON: {exc}")
    else:
        warnings.append("tools/data/opportunities-catalog.json missing")

    # Report
    print("=== DEBO Drift Check ===")
    for msg in infos:
        print(f"  [INFO] {msg}")
    for msg in warnings:
        print(f"  [WARN] {msg}")
    for msg in errors:
        print(f"  [FAIL] {msg}")

    if errors:
        print(f"RESULT: FAIL ({len(errors)} error(s), {len(warnings)} warning(s))")
        return 1
    if warnings and args.strict:
        print(f"RESULT: FAIL --strict (0 errors, {len(warnings)} warning(s))")
        return 1
    print(f"RESULT: OK (0 errors, {len(warnings)} warning(s))")
    return 0


if __name__ == "__main__":
    sys.exit(main())
