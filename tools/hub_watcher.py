#!/usr/bin/env python3
"""DEBO Hub RSS / Changelog Watcher (#4).

Monitors priority open-call & mobility hubs for newly published calls:
  on-the-move.org, circostrada.org, resartis.org, transartists.org,
  e-flux.com/announcements, musicinafrica.net, afac.org.lb,
  mawred.org, mophradat.org, ettijahat.org

Compares discovered URLs against:
  1) tools/data/hub_state.json (previous snapshot)
  2) tools/data/opportunities-dedupe.json (all 157 DB rows incl. closed & D_EXCLUE)

Zero external dependencies (stdlib only).
Modes:
  --plan       Print watched hubs & feed/scrape targets (offline)
  --check      Fetch RSS feeds / scrape hub pages (via Supabase web-search when DEBO_SEARCH_JWT set)
  --self-test  Validate RSS parser, dedupe, and diff logic offline
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parent.parent
DEDUPE_PATH = REPO_ROOT / "tools" / "data" / "opportunities-dedupe.json"
STATE_PATH = REPO_ROOT / "tools" / "data" / "hub_state.json"
SEARCH_URL = "https://mkgchdikgoqsignweogp.supabase.co/functions/v1/web-search"

HUBS: list[dict[str, str]] = [
    {"id": "on-the-move", "url": "https://on-the-move.org/news", "rss": "https://on-the-move.org/rss.xml", "focus": "mobility_grants"},
    {"id": "circostrada", "url": "https://www.circostrada.org/en/open-calls", "rss": "", "focus": "street_circus_dance"},
    {"id": "resartis", "url": "https://resartis.org/open-calls/", "rss": "https://resartis.org/feed/", "focus": "residencies"},
    {"id": "transartists", "url": "https://www.transartists.org/en/map", "rss": "", "focus": "residencies"},
    {"id": "e-flux", "url": "https://www.e-flux.com/announcements/", "rss": "https://www.e-flux.com/rss/announcements/", "focus": "visual_sound_performance"},
    {"id": "musicinafrica", "url": "https://www.musicinafrica.net/opportunities", "rss": "https://www.musicinafrica.net/rss.xml", "focus": "africa_music"},
    {"id": "afac", "url": "https://www.arabculturefund.org/Programs", "rss": "", "focus": "mena_grants"},
    {"id": "mawred", "url": "https://mawred.org/programs-and-grants/", "rss": "", "focus": "mena_mobility"},
    {"id": "mophradat", "url": "https://mophradat.org/en/opportunities/", "rss": "", "focus": "mena_contemporary"},
    {"id": "ettijahat", "url": "https://ettijahat.org/page/home/en", "rss": "", "focus": "mena_arts"},
]

LINK_RE = re.compile(r"\[([^\]]{6,160})\]\((https?://[^\s)]+)\)")
CALL_KW_RE = re.compile(r"(open call|appel|residency|résidence|grant|bourse|fellowship|convocatoria|edital|bando|دعوة|إقامة|منحة|2027|2028)", re.I)


def norm_url(raw: str) -> str:
    try:
        u = urllib.parse.urlparse(raw.strip())
        host = u.netloc.lower().removeprefix("www.")
        path = u.path.rstrip("/") or "/"
        return urllib.parse.urlunparse(("https", host, path, "", "", ""))
    except Exception:
        return raw.strip().lower().rstrip("/")


def parse_rss_items(xml_text: str) -> list[dict[str, str]]:
    items: list[dict[str, str]] = []
    try:
        root = ET.fromstring(xml_text)
    except ET.ParseError:
        return items
    for node in root.findall(".//item") + root.findall(".//{http://www.w3.org/2005/Atom}entry"):
        title = (node.findtext("title") or node.findtext("{http://www.w3.org/2005/Atom}title") or "").strip()
        link = (node.findtext("link") or "").strip()
        if not link:
            atom_link = node.find("{http://www.w3.org/2005/Atom}link")
            if atom_link is not None:
                link = (atom_link.attrib.get("href") or "").strip()
        if title and link and CALL_KW_RE.search(f"{title} {link}"):
            items.append({"title": title, "url": norm_url(link)})
    return items


def parse_markdown_links(md: str) -> list[dict[str, str]]:
    seen: set[str] = set()
    out: list[dict[str, str]] = []
    for title, url in LINK_RE.findall(md or ""):
        if not CALL_KW_RE.search(f"{title} {url}"):
            continue
        nu = norm_url(url)
        if nu in seen:
            continue
        seen.add(nu)
        out.append({"title": title.strip(), "url": nu})
    return out


def load_known_urls() -> set[str]:
    urls: set[str] = set()
    if DEDUPE_PATH.exists():
        data = json.loads(DEDUPE_PATH.read_text(encoding="utf-8"))
        for o in data.get("opportunities", []):
            if o.get("url_apply"):
                urls.add(norm_url(o["url_apply"]))
    return urls


def load_state() -> dict[str, Any]:
    if STATE_PATH.exists():
        return json.loads(STATE_PATH.read_text(encoding="utf-8"))
    return {"updated_at": None, "seen_hashes": [], "hub_digests": {}}


def scrape_via_edge(url: str, token: str) -> str:
    req = urllib.request.Request(
        SEARCH_URL,
        data=json.dumps({"action": "scrape", "url": url, "no_cache": True}).encode("utf-8"),
        headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=45) as resp:
        data = json.loads(resp.read().decode("utf-8"))
        return str(data.get("markdown") or "")


def self_test() -> int:
    sample_rss = """<rss><channel>
      <item><title>Open Call 2027 — Sound Residency</title><link>https://www.resartis.org/call-2027/?utm_source=x</link></item>
      <item><title>Unrelated Staff Notice</title><link>https://resartis.org/team</link></item>
    </channel></rss>"""
    items = parse_rss_items(sample_rss)
    assert len(items) == 1 and items[0]["url"] == "https://resartis.org/call-2027", items
    md_items = parse_markdown_links("Check [New Dance Grant 2027](https://on-the-move.org/grant-2027) and [About](/about).")
    assert len(md_items) == 1 and "grant-2027" in md_items[0]["url"]
    known = load_known_urls()
    assert len(HUBS) == 10
    print(f"HUB WATCHER SELF-TEST OK: {len(HUBS)} hubs configured, RSS/MD parsers OK, dedupe_urls={len(known)}")
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(description="DEBO Hub RSS / Changelog Watcher")
    ap.add_argument("--plan", action="store_true")
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--self-test", action="store_true")
    ap.add_argument("--out", type=Path, default=None)
    args = ap.parse_args()

    if args.self_test:
        return self_test()

    if args.plan or not args.check:
        print(f"=== DEBO Hub Watcher ({len(HUBS)} priority hubs) ===")
        for h in HUBS:
            mode = "RSS+scrape" if h["rss"] else "scrape"
            print(f"  - {h['id']:14s} [{mode:10s}] {h['focus']:24s} {h['url']}")
        print("\nRun live: DEBO_SEARCH_JWT='<jwt>' python3 tools/hub_watcher.py --check")
        return 0

    token = os.environ.get("DEBO_SEARCH_JWT", "").strip()
    if not token:
        print("Set DEBO_SEARCH_JWT to execute --check via Supabase web-search scraper.", file=sys.stderr)
        return 2

    state = load_state()
    seen_hashes = set(state.get("seen_hashes", []))
    known_urls = load_known_urls()
    new_items: list[dict[str, str]] = []
    errors: list[dict[str, str]] = []

    for h in HUBS:
        try:
            target = h["rss"] or h["url"]
            body = scrape_via_edge(target, token)
            digest = hashlib.sha256(body.encode("utf-8")).hexdigest()[:16]
            state["hub_digests"][h["id"]] = digest
            parsed = parse_rss_items(body) if h["rss"] and "<rss" in body[:500].lower() else parse_markdown_links(body)
            for it in parsed:
                if it["url"] in known_urls:
                    continue
                uh = hashlib.sha256(it["url"].encode("utf-8")).hexdigest()[:16]
                if uh in seen_hashes:
                    continue
                seen_hashes.add(uh)
                new_items.append({"hub": h["id"], "focus": h["focus"], **it})
        except Exception as e:
            errors.append({"hub": h["id"], "error": str(e)[:200]})

    state["updated_at"] = datetime.now(timezone.utc).isoformat()
    state["seen_hashes"] = sorted(seen_hashes)
    STATE_PATH.write_text(json.dumps(state, indent=2) + "\n", encoding="utf-8")

    result = {"checked_at": state["updated_at"], "new_count": len(new_items), "new_items": new_items, "errors": errors}
    if args.out:
        args.out.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
