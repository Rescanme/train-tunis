#!/usr/bin/env python3
"""
PDF text-layer audit tool for DEBO EPKs and dossiers.

Catches stale, internal, or supposedly-removed text STILL present inside the PDF
text layer (for example, old text accidentally covered with `draw_rect` instead
of physically deleted via PyMuPDF `add_redact_annot` + `apply_redactions`).

Usage:
  /tmp/debo_venv/bin/python tools/audit_pdf.py DEBO_GENERAL_EPK_FINAL_FR_EN.pdf
  /tmp/debo_venv/bin/python tools/audit_pdf.py my_epk.pdf --forbid "old name" --forbid "old venue"
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

try:
    import pymupdf  # PyMuPDF >= 1.24
except ImportError:
    try:
        import fitz as pymupdf  # legacy alias
    except ImportError:
        print("ERROR: PyMuPDF is not installed. Run with /tmp/debo_venv/bin/python.", file=sys.stderr)
        sys.exit(2)


DEFAULT_PATTERNS = [
    (r"\bowner\b", "internal term 'owner'"),
    (r"\bpropri[eé]taire\b", "internal term 'propriétaire'"),
    (r"\bdroits\b", "internal term 'droits'"),
    (r"\bmandat(?:e|ed)?\b", "internal term 'mandat(e)'"),
    (r"\bas the EPK\b", "draft note 'as the EPK'"),
    (r"\bbrouillon\b", "draft marker 'brouillon'"),
    (r"\bdraft\b", "draft marker 'draft'"),
    (r"\bR-0\d{2}\b", "internal rule code 'R-0xx'"),
    (r"\bDEBO-\d{4}\b", "internal project code 'DEBO-00xx'"),
    (r"\bOPP-\d{4}\b", "internal opportunity code 'OPP-0xxx'"),
    (r"\bTODO\b", "placeholder 'TODO'"),
    (r"\bTBD\b", "placeholder 'TBD'"),
]


def snippet_around(text: str, start: int, end: int, pad: int = 40) -> str:
    lo = max(0, start - pad)
    hi = min(len(text), end + pad)
    return " ".join(text[lo:hi].split())


def audit_pdf(pdf_path: Path, extra_forbid: list[str], ignore_patterns: list[str]) -> tuple[int, list[str]]:
    doc = pymupdf.open(str(pdf_path))
    findings: list[str] = []

    patterns = [(p, label) for p, label in DEFAULT_PATTERNS if label not in ignore_patterns and p not in ignore_patterns]
    for term in extra_forbid:
        if term:
            patterns.append((re.escape(term), f"custom forbidden '{term}'"))

    for page_idx in range(len(doc)):
        page_num = page_idx + 1
        text = doc[page_idx].get_text("text") or ""
        for pat, label in patterns:
            for m in re.finditer(pat, text, re.I):
                snip = snippet_around(text, m.start(), m.end())
                findings.append(f"P{page_num} [{label}]: ...{snip}...")

    return len(doc), findings


def main() -> int:
    parser = argparse.ArgumentParser(description="Audit a PDF text layer for hidden/stale/internal strings.")
    parser.add_argument("pdf_file", type=Path, help="Path to the PDF file to audit.")
    parser.add_argument(
        "--forbid",
        action="append",
        default=[],
        help="Additional string that must NOT exist anywhere in the text layer (repeatable).",
    )
    parser.add_argument(
        "--ignore",
        action="append",
        default=[],
        help="Ignore a default pattern label or regex (repeatable).",
    )
    args = parser.parse_args()

    if not args.pdf_file.exists():
        print(f"ERROR: File not found: {args.pdf_file}", file=sys.stderr)
        return 2

    page_count, findings = audit_pdf(args.pdf_file, args.forbid, args.ignore)

    if findings:
        print(f"AUDIT FAILED: {args.pdf_file} ({page_count} pages, {len(findings)} hit(s)):")
        for f in findings:
            print(f"  FAIL: {f}")
        print(
            "\nReminder: never paint over text with draw_rect. "
            "Use PyMuPDF add_redact_annot() + apply_redactions()."
        )
        return 1

    print(f"AUDIT OK: {args.pdf_file} ({page_count} pages, 0 suspicious hits)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
