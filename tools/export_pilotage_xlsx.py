#!/usr/bin/env python3
"""DEBO JumpOff System — One-command Supabase -> XLSX Snapshot Exporter (Phase 4).

Replaces error-prone manual syncing of PILOTAGE.xlsx: generates a clean,
read-only, timestamped Excel snapshot directly from Supabase exports.

Usage:
  /tmp/debo_venv/bin/python tools/export_pilotage_xlsx.py \
    --projects /tmp/projects.json \
    --opportunities /tmp/opportunities.json \
    --decisions /tmp/decisions.json \
    --out /tmp/DEBO_PILOTAGE_EXPORT.xlsx
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
from pathlib import Path
from typing import Any

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter


def load_rows(path: Path) -> list[dict[str, Any]]:
    raw = json.loads(path.read_text(encoding="utf-8"))
    if isinstance(raw, dict) and isinstance(raw.get("rows"), list):
        return [r for r in raw["rows"] if isinstance(r, dict)]
    if isinstance(raw, list):
        return [r for r in raw if isinstance(r, dict)]
    raise ValueError(f"Unsupported JSON shape in {path}")


def fmt_cell(val: Any) -> str:
    if val is None:
        return ""
    if isinstance(val, bool):
        return "OUI" if val else "NON"
    if isinstance(val, list):
        parts = []
        for item in val:
            if isinstance(item, dict):
                name = item.get("name") or item.get("project_id") or ""
                role = item.get("role") or ""
                parts.append(f"{name} ({role})" if role else str(name))
            else:
                parts.append(str(item))
        return "; ".join(p for p in parts if p)
    if isinstance(val, dict):
        return json.dumps(val, ensure_ascii=False)
    return str(val)


def style_sheet(ws: Any, headers: list[str], rows: list[list[Any]], widths: list[int] | None = None) -> None:
    header_fill = PatternFill(start_color="1E1B18", end_color="1E1B18", fill_type="solid")
    header_font = Font(color="FFFFFF", bold=True, size=10)
    wrap_top = Alignment(vertical="top", wrap_text=True)

    ws.append(headers)
    for col_idx in range(1, len(headers) + 1):
        cell = ws.cell(row=1, column=col_idx)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(vertical="center", wrap_text=True)

    for row_vals in rows:
        ws.append([fmt_cell(v) for v in row_vals])

    for r in range(2, ws.max_row + 1):
        for c in range(1, len(headers) + 1):
            ws.cell(row=r, column=c).alignment = wrap_top

    ws.freeze_panes = "A2"
    ws.auto_filter.ref = f"A1:{get_column_letter(len(headers))}{ws.max_row}"

    for i in range(1, len(headers) + 1):
        col_letter = get_column_letter(i)
        if widths and i - 1 < len(widths):
            ws.column_dimensions[col_letter].width = widths[i - 1]
        else:
            ws.column_dimensions[col_letter].width = 24


def main() -> int:
    parser = argparse.ArgumentParser(description="Export Supabase DEBO truth into an XLSX snapshot.")
    parser.add_argument("--projects", type=Path, required=True, help="JSON export of public.debo_projects")
    parser.add_argument("--opportunities", type=Path, required=True, help="JSON export of public.debo_opportunities")
    parser.add_argument("--decisions", type=Path, required=True, help="JSON export of public.debo_decisions_log")
    parser.add_argument("--out", type=Path, required=True, help="Output .xlsx path")
    args = parser.parse_args()

    projects = load_rows(args.projects)
    opps = load_rows(args.opportunities)
    decisions = load_rows(args.decisions)

    wb = Workbook()

    # Sheet 1: Résumé
    ws_sum = wb.active
    ws_sum.title = "Resume"
    now_iso = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    bucket_counts: dict[str, int] = {}
    etat_counts: dict[str, int] = {}
    for o in opps:
        b = str(o.get("bucket") or "INCONNU")
        e = str(o.get("etat_appel") or "INCONNU")
        bucket_counts[b] = bucket_counts.get(b, 0) + 1
        etat_counts[e] = etat_counts.get(e, 0) + 1

    sum_rows: list[list[Any]] = [
        ["Snapshot généré le", now_iso],
        ["Source de vérité", "Supabase (mkgchdikgoqsignweogp) — snapshot lecture seule"],
        ["Projets actifs", len([p for p in projects if p.get("active", True)])],
        ["Opportunités totales", len(opps)],
        ["Décisions actives", len([d for d in decisions if d.get("active", True)])],
        ["", ""],
    ]
    for b in sorted(bucket_counts):
        sum_rows.append([f"Panier {b}", bucket_counts[b]])
    sum_rows.append(["", ""])
    for e in sorted(etat_counts):
        sum_rows.append([f"État {e}", etat_counts[e]])
    style_sheet(ws_sum, ["Indicateur", "Valeur"], sum_rows, widths=[38, 48])

    # Sheet 2: Projets
    ws_proj = wb.create_sheet("Projets")
    proj_headers = [
        "ID", "Nom", "Discipline", "Scène", "Voyage",
        "Personnes clés", "Résumé", "Règles / contraintes", "Lacunes ouvertes",
        "Liens vérifiés", "Source dossier", "Vérifié le",
    ]
    proj_rows = [
        [
            p.get("project_id"), p.get("name"), p.get("discipline"),
            p.get("headcount_stage"), p.get("headcount_travel"),
            p.get("lead_people"), p.get("summary"), p.get("hard_constraints"),
            p.get("open_gaps"), p.get("verified_links"),
            p.get("source_dossier_path"), p.get("last_verified_at"),
        ]
        for p in sorted(projects, key=lambda x: str(x.get("project_id", "")))
    ]
    style_sheet(ws_proj, proj_headers, proj_rows, widths=[12, 24, 24, 8, 8, 36, 44, 44, 34, 40, 38, 13])

    # Sheet 3: Opportunités
    ws_opp = wb.create_sheet("Opportunites")
    opp_headers = [
        "Échéance", "Panier", "État", "Nom", "Organisateur", "Pays", "Ville",
        "Projets compatibles", "Soumise", "Source primaire OK", "Frais", "Cachet / Voyage",
        "URL source", "URL candidature", "Notes", "ID Supabase",
    ]
    opp_rows = [
        [
            o.get("echeance"), o.get("bucket"), o.get("etat_appel"),
            o.get("nom"), o.get("organisateur"), o.get("pays"), o.get("ville"),
            o.get("compatible_projects"), o.get("soumise"), o.get("source_primaire_consultee"),
            o.get("application_fee_detail"), o.get("cachet_travel_detail"),
            o.get("url_source"), o.get("url_apply"), o.get("notes"), o.get("id"),
        ]
        for o in sorted(opps, key=lambda x: (str(x.get("echeance") or "9999-12-31"), str(x.get("bucket") or "")))
    ]
    style_sheet(ws_opp, opp_headers, opp_rows, widths=[12, 16, 11, 34, 24, 14, 16, 22, 9, 14, 24, 38, 36, 36, 48, 38])

    # Sheet 4: Décisions
    ws_dec = wb.create_sheet("Decisions")
    dec_headers = ["Date", "Catégorie", "Règle", "Portée", "Résumé", "Source", "Actif"]
    dec_rows = [
        [
            d.get("decision_date"), d.get("category"), d.get("rule_code"),
            d.get("scope"), d.get("summary"), d.get("source"), d.get("active", True),
        ]
        for d in sorted(decisions, key=lambda x: (str(x.get("decision_date") or ""), int(x.get("id") or 0)), reverse=True)
    ]
    style_sheet(ws_dec, dec_headers, dec_rows, widths=[12, 14, 12, 24, 64, 36, 8])

    args.out.parent.mkdir(parents=True, exist_ok=True)
    wb.save(args.out)
    print(f"Exported {args.out}: {len(projects)} projects, {len(opps)} opportunities, {len(decisions)} decisions.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
