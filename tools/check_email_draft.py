#!/usr/bin/env python3
"""
Gatekeeper validator for DEBO email drafts (HTML + optional plain text).

Checks non-negotiable rules from AGENTS.md / Supabase `booking-email-debo`:
- R-040: official DEBO logo URL, exact name, phone, and context-matched title
- R-054: internal email signature (Pigeon) and mandate/fee guardrails
- R-056: no leaked internal IDs (DEBO-00xx, R-0xx, OPP-0xxx)
- R-061: proper HTML structure, clickable labeled links (no raw URLs in body)
- 2026-12-24 owner rules: humble tone, natural wording, no Schengen visa mention,
  no monetary amounts unless --allow-amounts is explicitly passed.

Usage:
  python3 tools/check_email_draft.py draft.html --mode gmail --kind debo
  python3 tools/check_email_draft.py preview.html --mode preview --kind debo
  python3 tools/check_email_draft.py draft.html --mode gmail --kind internal
"""

from __future__ import annotations

import argparse
import html as html_lib
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

LOGO_URL = "https://debo-dashboard.vercel.app/debo-logo.png"
DASHBOARD_HOST = "debo-dashboard.vercel.app"
OWNER_NAME = "Mohamed Seddik KEKLI"
OWNER_PHONE_DIGITS = "33675871796"

ROLE_TITLES = {
    "debo": "Founder and President of DEBO",
    "erkez": "Founder / Producer / Project Manager",
    "booking": "Manager / Booking Agent",
}

EXTERNAL_FORBIDDEN_PATTERNS = [
    (r"\bschengen\b", "Do not mention 'Schengen' — ask about an official support letter instead."),
    (r"\bthe\s+largest\b", "Boastful superlative ('the largest') — stay humble externally."),
    (r"\bthe\s+oldest\b", "Boastful superlative ('the oldest') — stay humble externally."),
    (r"\bbiggest\s+collective\b", "Boastful superlative ('biggest collective') — stay humble externally."),
    (r"\bupdated\s+general\s+portfolio\b", "Robotic wording ('updated general portfolio') — phrase naturally."),
    (r"\bup-to-date\s+general\s+portfolio\b", "Robotic wording ('up-to-date general portfolio') — phrase naturally."),
    (r"\bDEBO-\d{4}\b", "Internal project ID leaked (DEBO-00xx)."),
    (r"\bOPP-\d{4}\b", "Internal opportunity ID leaked (OPP-0xxx)."),
    (r"\bR-0\d{2}\b", "Internal rule ID leaked (R-0xx)."),
]

INTERNAL_FORBIDDEN_PATTERNS = [
    (r"\bwritten\s+confirmation\b.{0,40}\bmandat", "Never ask artists for written confirmation of the DEBO booking mandate."),
    (r"\bconfirmer\s+par\s+[eé]crit\b.{0,40}\bmandat", "Never ask artists for written confirmation of the DEBO booking mandate."),
    (r"\bet\s+droits\s+confirm[eé]s\b", "Remove 'et droits confirmés' from internal artist emails."),
    (r"\bR-0\d{2}\b", "Internal rule ID leaked (R-0xx)."),
]

AMOUNT_PATTERNS = [
    (r"[€$£]\s*\d", "Monetary amount detected — omit amounts unless owner explicitly requested (--allow-amounts)."),
    (r"\d\s*(?:€|EUR|USD|CAD|GBP|DT|TND|MAD)\b", "Monetary amount detected — omit amounts unless owner explicitly requested (--allow-amounts)."),
    (r"\b(?:euros?|dollars?|dinars?)\b", "Currency mention detected — omit amounts unless owner explicitly requested (--allow-amounts)."),
]


class EmailHTMLInspector(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.imgs: list[dict[str, str]] = []
        self.links: list[dict[str, str]] = []
        self.tag_stack: list[str] = []
        self.in_anchor_href: str | None = None
        self.anchor_text_parts: list[str] = []
        self.anchor_has_img = False
        self.visible_text_parts: list[str] = []
        self.raw_text_outside_tags: list[str] = []
        self.skip_text_tags = {"style", "script", "title", "head"}

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        attr_map = {k.lower(): (v or "") for k, v in attrs}
        t = tag.lower()
        self.tag_stack.append(t)

        if t == "img":
            self.imgs.append(attr_map)
            if self.in_anchor_href is not None:
                self.anchor_has_img = True
                if DASHBOARD_HOST in self.in_anchor_href:
                    # Handled in check logic via links
                    pass

        if t == "a":
            self.in_anchor_href = attr_map.get("href", "")
            self.anchor_text_parts = []
            self.anchor_has_img = False

    def handle_endtag(self, tag: str) -> None:
        t = tag.lower()
        if t == "a" and self.in_anchor_href is not None:
            self.links.append(
                {
                    "href": self.in_anchor_href,
                    "text": " ".join("".join(self.anchor_text_parts).split()),
                    "has_img": "1" if self.anchor_has_img else "0",
                }
            )
            self.in_anchor_href = None
            self.anchor_text_parts = []
            self.anchor_has_img = False

        if self.tag_stack:
            for idx in range(len(self.tag_stack) - 1, -1, -1):
                if self.tag_stack[idx] == t:
                    del self.tag_stack[idx:]
                    break

    def handle_data(self, data: str) -> None:
        if any(t in self.skip_text_tags for t in self.tag_stack):
            return
        self.visible_text_parts.append(data)
        if self.in_anchor_href is not None:
            self.anchor_text_parts.append(data)
        else:
            self.raw_text_outside_tags.append(data)

    @property
    def visible_text(self) -> str:
        return re.sub(r"\s+", " ", " ".join(self.visible_text_parts)).strip()

    @property
    def text_outside_anchors(self) -> str:
        return re.sub(r"\s+", " ", " ".join(self.raw_text_outside_tags)).strip()


def validate_html(
    content: str,
    *,
    mode: str,
    kind: str,
    allow_amounts: bool,
    extra_forbid: list[str],
) -> tuple[list[str], list[str]]:
    errors: list[str] = []
    warnings: list[str] = []

    if not re.search(r"<(html|table|p|div)\b", content, re.I):
        errors.append("R-061: Draft does not appear to contain HTML markup (never send plain-text only).")

    inspector = EmailHTMLInspector()
    inspector.feed(content)
    visible = inspector.visible_text
    outside_a = inspector.text_outside_anchors

    # 1. Raw unclickable URLs outside <a>
    raw_urls = re.findall(r"https?://[^\s<>'\"]+", outside_a, re.I)
    if raw_urls:
        errors.append(f"R-061: Raw unclickable URL(s) outside <a> tags: {', '.join(raw_urls[:5])}")

    # 2. Anchors showing raw http(s) URL as label
    for link in inspector.links:
        href = link["href"]
        label = link["text"]
        if re.match(r"^https?://", label, re.I):
            errors.append(f"R-061: Link label is a raw URL instead of clean clickable text: '{label[:60]}'")
        if link["has_img"] == "1" and DASHBOARD_HOST in href:
            errors.append(
                f"R-040: Logo must NOT be wrapped in a link to the internal dashboard ({href})."
            )

    # 3. Logo checks (required for external emails; recommended/allowed for internal)
    imgs = inspector.imgs
    if kind in ROLE_TITLES:
        if not imgs:
            errors.append("R-040/R-061: Missing official DEBO logo <img> in signature.")
        else:
            valid_logo = False
            for img in imgs:
                src = img.get("src", "")
                if src.startswith("cid:"):
                    errors.append(f"R-040: Broken 'cid:' image reference detected ({src}). Use {LOGO_URL}.")
                elif src.startswith("data:image/"):
                    if mode == "gmail":
                        errors.append(
                            "R-040: Base64 data URI detected in Gmail draft (Gmail strips data URIs). "
                            f"Use {LOGO_URL}."
                        )
                    else:
                        valid_logo = True
                elif "dropbox.com" in src:
                    errors.append(f"R-040: Dropbox share URL used for logo ({src}). Use {LOGO_URL}.")
                elif src.rstrip("/") == LOGO_URL:
                    valid_logo = True
            if not valid_logo:
                errors.append(f"R-040: No valid official DEBO logo <img> found (expected {LOGO_URL}).")

        # Exact name & phone
        if OWNER_NAME.lower() not in visible.lower():
            errors.append(f"R-040: Missing owner name '{OWNER_NAME}' in signature.")

        digits_only = re.sub(r"\D", "", visible)
        if OWNER_PHONE_DIGITS not in digits_only:
            errors.append("R-040: Missing required phone number '+33 6 75 87 17 96' in signature.")

        expected_title = ROLE_TITLES[kind]
        if expected_title.lower() not in visible.lower():
            errors.append(f"R-040: Missing exact role title '{expected_title}' for --kind {kind}.")

    elif kind == "internal":
        if "pigeon" not in visible.lower():
            errors.append("R-054: Internal project-team email must be signed 'Pigeon'.")
        if not imgs:
            warnings.append("R-054: Internal email has no DEBO logo <img> (recommended).")

    # 4. Layout sanity
    if "max-width" not in content.lower():
        warnings.append("R-061: No 'max-width' found — consider constraining container to ~600px.")
    if "line-height" not in content.lower():
        warnings.append("R-061: No 'line-height' found — recommended 1.6–1.7 for airy readability.")

    # 5. Forbidden content checks
    patterns = EXTERNAL_FORBIDDEN_PATTERNS if kind in ROLE_TITLES else INTERNAL_FORBIDDEN_PATTERNS
    for pat, msg in patterns:
        match = re.search(pat, visible, re.I)
        if match:
            errors.append(f"Content rule: {msg} (matched: '{match.group(0)}')")

    if not allow_amounts:
        for pat, msg in AMOUNT_PATTERNS:
            match = re.search(pat, visible, re.I)
            if match:
                errors.append(f"No-amounts rule: {msg} (matched: '{match.group(0)}')")

    for term in extra_forbid:
        if term and re.search(re.escape(term), visible, re.I):
            errors.append(f"Custom forbidden term found: '{term}'")

    # 6. Check raw HTML entities accidentally double-escaped (e.g. &amp;lt;)
    if re.search(r"&amp;(?:lt|gt|amp|quot);", content):
        warnings.append("Double-escaped HTML entity detected (&amp;lt;, etc.).")

    # 7. Check for leftover placeholder tokens
    for ph in ("ROLE_TITLE", "[INSERT", "TODO:", "TBD"):
        if ph in html_lib.unescape(visible):
            errors.append(f"Placeholder token left in draft: '{ph}'")

    return errors, warnings


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate a DEBO HTML email draft against R-040/R-054/R-061.")
    parser.add_argument("html_file", type=Path, help="Path to the HTML email file to validate.")
    parser.add_argument(
        "--mode",
        choices=("gmail", "preview"),
        default="gmail",
        help="'gmail' requires https://debo-dashboard.vercel.app/debo-logo.png; 'preview' also allows base64 PNG.",
    )
    parser.add_argument(
        "--kind",
        choices=("debo", "erkez", "booking", "internal"),
        default="debo",
        help="Email type controlling R-040 role title / R-054 internal rules.",
    )
    parser.add_argument(
        "--allow-amounts",
        action="store_true",
        help="Allow currency/monetary amounts (only when owner explicitly instructed).",
    )
    parser.add_argument(
        "--forbid",
        action="append",
        default=[],
        help="Additional substring that must NOT appear in visible text (repeatable).",
    )
    args = parser.parse_args()

    if not args.html_file.exists():
        print(f"ERROR: File not found: {args.html_file}", file=sys.stderr)
        return 2

    content = args.html_file.read_text(encoding="utf-8")
    errors, warnings = validate_html(
        content,
        mode=args.mode,
        kind=args.kind,
        allow_amounts=args.allow_amounts,
        extra_forbid=args.forbid,
    )

    for w in warnings:
        print(f"WARN:  {w}")
    for e in errors:
        print(f"FAIL:  {e}")

    if errors:
        print(f"\nRESULT: FAILED ({len(errors)} error(s), {len(warnings)} warning(s)) for {args.html_file}")
        return 1

    print(f"RESULT: OK (0 errors, {len(warnings)} warning(s)) for {args.html_file} [mode={args.mode}, kind={args.kind}]")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
