#!/usr/bin/env python3
"""DEBO /find — Discipline-Split Broad-to-Specific Search Engine (R-068 / R-069).

Runs 7 discipline tracks sequentially, each executing a 3-stage funnel:
  Stage 1 (WIDE)     -> broad discipline open calls, festivals, residencies
  Stage 2 (FOCUSED)  -> core sub-discipline + mobility / showcase / hubs
  Stage 3 (SPECIFIC) -> niche format, signature scenes, AR/FR/ES/DE/PT/IT native queries

Zero blocking fee/travel words are injected into search queries (MAX RECALL rule).
Deduplicates results against tools/data/opportunities-catalog.json (and live DB when run).
Never sends emails, applies, or sets app_blocked=true (R-001, R-066).
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass, field
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_CATALOG = REPO_ROOT / "tools" / "data" / "opportunities-dedupe.json"
DEFAULT_FALLBACK_CATALOG = REPO_ROOT / "tools" / "data" / "opportunities-catalog.json"
DEFAULT_OUT_DIR = REPO_ROOT / "tools" / "out"
DEFAULT_SEARCH_URL = "https://mkgchdikgoqsignweogp.supabase.co/functions/v1/web-search"
DEFAULT_LLM_URL = "https://mkgchdikgoqsignweogp.supabase.co/functions/v1/openrouter-proxy"

# #1 Country targeting (Serper Google gl/hl) per language — prioritizes FR/BE, EU, MENA, LATAM
LANG_LOCALES: dict[str, list[tuple[str, str]]] = {
    "en": [("gb", "en"), ("be", "en")],
    "fr": [("fr", "fr"), ("be", "fr")],
    "es": [("es", "es"), ("co", "es")],
    "de": [("de", "de")],
    "pt": [("br", "pt"), ("pt", "pt")],
    "it": [("it", "it")],
    "ar": [("ma", "ar"), ("lb", "ar"), ("eg", "ar")],
}

HUB_DOMAINS: dict[str, list[str]] = {
    "global": [
        "on-the-move.org",
        "resartis.org",
        "transartists.org",
        "e-flux.com",
        "touring-artists.info",
        "artistcommunities.org",
        "callforcurators.com",
    ],
    "street_dance": [
        "circostrada.org",
        "on-the-move.org",
        "resartis.org",
        "danceurope.org",
    ],
    "mena_africa": [
        "musicinafrica.net",
        "afac.org.lb",
        "mawred.org",
        "mophradat.org",
        "ettijahat.org",
        "annalindhfoundation.org",
    ],
    "music": [
        "musicinafrica.net",
        "on-the-move.org",
        "womex.com",
        "europeanmusic.org",
        "europeanjazz.net",
    ],
}

# Language suffixes (NO fee/travel blockers — MAX RECALL)
LANG_INTENTS: dict[str, list[str]] = {
    "en": ["open call 2027", "artist residency 2027", "festival submission 2027"],
    "fr": ["appel à candidatures 2027", "résidence artistique 2027", "programmation festival 2027"],
    "es": ["convocatoria abierta 2027", "residencia artística 2027"],
    "de": ["Open Call Ausschreibung 2027", "Residenz 2027"],
    "pt": ["edital convocatória 2027", "residência artística 2027"],
    "it": ["bando chiamata aperta 2027", "residenza artistica 2027"],
    "ar": ["دعوة مفتوحة 2027", "إقامة فنية 2027", "مهرجان 2027"],
}

ZONES = [
    ("FR_BE", "France OR Belgium OR Belgique"),
    ("EUROPE", "Europe OR EU"),
    ("MENA", "Arab OR MENA OR Mediterranean"),
    ("AFRICA", "Africa OR Afrique"),
    ("LATAM", "Latin America OR Brazil OR Colombia OR Mexico"),
]


@dataclass(frozen=True)
class DisciplineTrack:
    slug: str
    order: int
    label: str
    projects: list[str]
    hub_group: str
    stage1_wide: dict[str, list[str]]
    stage2_focused: dict[str, list[str]]
    stage3_specific: dict[str, list[str]]
    exclude_hints: list[str] = field(default_factory=list)


TRACKS: list[DisciplineTrack] = [
    DisciplineTrack(
        slug="urban_art",
        order=1,
        label="Urban Art / Graffiti / Murals",
        projects=["DEBO-0008 (STREETMAN)", "DEBO-0009 (TRANG STYLE)"],
        hub_group="street_dance",
        stage1_wide={
            "en": ["visual art", "public art"],
            "fr": ["arts visuels", "art espace public"],
            "es": ["arte público"],
            "de": ["Kunst im öffentlichen Raum"],
            "pt": ["arte pública"],
            "it": ["arte pubblica"],
            "ar": ["فن بصري", "فن في الفضاء العام"],
        },
        stage2_focused={
            "en": ["urban art", "street art festival"],
            "fr": ["art urbain", "festival art de rue"],
            "es": ["arte urbano festival"],
            "de": ["Urban Art Festival"],
            "pt": ["arte urbana festival"],
            "it": ["street art festival"],
            "ar": ["فن الشارع", "مهرجان فن حضري"],
        },
        stage3_specific={
            "en": ["mural festival", "graffiti jam", "street art residency"],
            "fr": ["fresque murale", "graffiti muralisme", "résidence street art"],
            "es": ["festival muralismo", "graffiti"],
            "de": ["Mural Festival", "Graffiti"],
            "pt": ["festival muralismo"],
            "it": ["murales festival"],
            "ar": ["جداريات", "غرافيتي"],
        },
    ),
    DisciplineTrack(
        slug="dance",
        order=2,
        label="Dance / Contemporary Dance / Street Performance",
        projects=["DEBO-0003 (ITINERIS)"],
        hub_group="street_dance",
        stage1_wide={
            "en": ["dance", "performing arts"],
            "fr": ["danse", "spectacle vivant"],
            "es": ["danza"],
            "de": ["Tanz"],
            "pt": ["dança"],
            "it": ["danza"],
            "ar": ["رقص", "فنون الأداء"],
        },
        stage2_focused={
            "en": ["contemporary dance", "choreography residency"],
            "fr": ["danse contemporaine", "résidence chorégraphique"],
            "es": ["danza contemporánea"],
            "de": ["zeitgenössischer Tanz"],
            "pt": ["dança contemporânea"],
            "it": ["danza contemporanea"],
            "ar": ["رقص معاصر"],
        },
        stage3_specific={
            "en": ["street performance", "site-specific dance", "public space choreography"],
            "fr": ["arts de la rue danse", "performance espace public", "danse urbaine scène"],
            "es": ["danza espacio público"],
            "de": ["Tanz im öffentlichen Raum"],
            "pt": ["performance espaço público"],
            "it": ["danza urbana spazio pubblico"],
            "ar": ["أداء في الفضاء العام"],
        },
    ),
    DisciplineTrack(
        slug="sound_experimental",
        order=3,
        label="Sound Art / Experimental / Installation",
        projects=["DEBO-0005 (C9.H13.NO3)", "DEBO-0011 (PHOSPHENES)"],
        hub_group="global",
        stage1_wide={
            "en": ["sound art", "media art"],
            "fr": ["art sonore", "arts numériques"],
            "es": ["arte sonoro"],
            "de": ["Klangkunst", "Medienkunst"],
            "pt": ["arte sonora"],
            "it": ["arte sonora"],
            "ar": ["فن الصوت", "فن رقمي"],
        },
        stage2_focused={
            "en": ["experimental music", "electronic art festival"],
            "fr": ["musique expérimentale", "musiques électroniques art"],
            "es": ["música experimental festival"],
            "de": ["experimentelle Musik Festival"],
            "pt": ["música experimental festival"],
            "it": ["musica sperimentale festival"],
            "ar": ["موسيقى تجريبية"],
        },
        stage3_specific={
            "en": ["sound installation", "audiovisual performance", "electroacoustic residency"],
            "fr": ["installation sonore", "performance audiovisuelle", "résidence électroacoustique"],
            "es": ["instalación sonora"],
            "de": ["Klanginstallation", "audiovisuelle Performance"],
            "pt": ["instalação sonora"],
            "it": ["installazione sonora"],
            "ar": ["تجهيز صوتي"],
        },
    ),
    DisciplineTrack(
        slug="jazz",
        order=4,
        label="Jazz / Fusion",
        projects=["DEBO-0004 (CROSSINGS)", "DEBO-0006 (CONTRAST)"],
        hub_group="music",
        stage1_wide={
            "en": ["music festival", "music showcase"],
            "fr": ["festival musique", "vitrine musicale"],
            "es": ["festival música"],
            "de": ["Musikfestival"],
            "pt": ["festival música"],
            "it": ["festival musica"],
            "ar": ["مهرجان موسيقى"],
        },
        stage2_focused={
            "en": ["jazz festival", "jazz showcase"],
            "fr": ["festival jazz", "tremplin jazz"],
            "es": ["festival jazz"],
            "de": ["Jazzfestival"],
            "pt": ["festival jazz"],
            "it": ["festival jazz"],
            "ar": ["مهرجان جاز"],
        },
        stage3_specific={
            "en": ["jazz fusion", "Mediterranean jazz", "contemporary jazz quartet"],
            "fr": ["jazz fusion", "jazz méditerranéen", "jazz contemporain"],
            "es": ["jazz fusión mediterráneo"],
            "de": ["Jazz Fusion"],
            "pt": ["jazz fusão"],
            "it": ["jazz mediterraneo"],
            "ar": ["جاز فيوجن"],
        },
    ),
    DisciplineTrack(
        slug="world_traditional",
        order=5,
        label="World / Traditional / Stambeli / Sufi",
        projects=["DEBO-0007 (DENYA)", "DEBO-0010 (DENDRI STAMBELI MOVEMENT)"],
        hub_group="music",
        stage1_wide={
            "en": ["music festival", "music showcase"],
            "fr": ["festival musique", "musiques actuelles"],
            "es": ["mercado musical"],
            "de": ["Musikmesse Showcase"],
            "pt": ["feira de música"],
            "it": ["vetrina musicale"],
            "ar": ["مهرجان موسيقي"],
        },
        stage2_focused={
            "en": ["world music festival", "global music showcase"],
            "fr": ["musiques du monde", "festival musiques du monde"],
            "es": ["músicas del mundo"],
            "de": ["Weltmusik Festival"],
            "pt": ["músicas do mundo"],
            "it": ["world music festival"],
            "ar": ["موسيقى العالم", "تراث موسيقي"],
        },
        stage3_specific={
            "en": ["sufi music", "North African trance", "stambeli malouf", "sacred music festival"],
            "fr": ["musique soufie", "stambeli malouf", "musiques sacrées festival"],
            "es": ["música sufí mediterránea"],
            "de": ["Sufi Musik", "Weltmusik Nordafrika"],
            "pt": ["música do mundo África"],
            "it": ["musica sufi"],
            "ar": ["موسيقى صوفية", "سطمبالي", "مالوف"],
        },
    ),
    DisciplineTrack(
        slug="hiphop_reggae",
        order=6,
        label="Hip-Hop / Reggae / Electronic Live",
        projects=["DEBO-0001 (ERKEZ HIP-HOP)", "DEBO-0002 (GULTRAH SOUND SYSTEM)"],
        hub_group="music",
        stage1_wide={
            "en": ["live music festival", "music showcase"],
            "fr": ["festival musiques actuelles", "showcase musique"],
            "es": ["festival música en vivo"],
            "de": ["Live Musik Festival"],
            "pt": ["festival música"],
            "it": ["festival musica live"],
            "ar": ["مهرجان موسيقى حية"],
        },
        stage2_focused={
            "en": ["hip hop festival", "reggae festival", "dub sound system"],
            "fr": ["festival hip-hop", "festival reggae dub", "sound system"],
            "es": ["festival hip hop reggae"],
            "de": ["Hip-Hop Festival", "Reggae Festival"],
            "pt": ["festival reggae hip hop"],
            "it": ["festival reggae hip hop"],
            "ar": ["هيب هوب", "ريغي"],
        },
        stage3_specific={
            "en": ["electronic hip hop fusion", "MENA hip hop", "mezoued fusion", "global bass live"],
            "fr": ["rap fusion live", "hip-hop électronique", "musiques urbaines MENA"],
            "es": ["fusión urbana reggae"],
            "de": ["Global Bass Festival"],
            "pt": ["dub reggae festival"],
            "it": ["dub fusion festival"],
            "ar": ["راب إلكتروني", "موسيقى حضرية"],
        },
    ),
    DisciplineTrack(
        slug="collective_institutional",
        order=7,
        label="Collective / Institutional / Mobility Grants",
        projects=["DEBO-0000 (DEBO Association / Collectif)"],
        hub_group="mena_africa",
        stage1_wide={
            "en": ["cultural mobility grant", "international touring fund"],
            "fr": ["bourse mobilité culturelle", "aide à la tournée"],
            "es": ["beca movilidad cultural"],
            "de": ["Förderung internationale Kooperation"],
            "pt": ["apoio mobilidade cultural"],
            "it": ["bando mobilità culturale"],
            "ar": ["منحة سفر ثقافي", "تمويل ثقافي"],
        },
        stage2_focused={
            "en": ["MENA Europe cultural cooperation", "Mediterranean arts grant"],
            "fr": ["coopération culturelle Méditerranée", "fonds MENA Europe"],
            "es": ["cooperación cultural Mediterráneo"],
            "de": ["Kulturförderung MENA Europa"],
            "pt": ["cooperação cultural África Europa"],
            "it": ["cooperazione culturale Mediterraneo"],
            "ar": ["تعاون ثقافي أورو متوسطي"],
        },
        stage3_specific={
            "en": ["Tunisia artist mobility grant", "Arab arts production grant", "collective residency"],
            "fr": ["aide artistes tunisiens", "résidence collectif MENA", "saison culturelle Afrique"],
            "es": ["convocatoria artistas África Norte"],
            "de": ["Residenz Kollektiv MENA"],
            "pt": ["residência coletivo artístico"],
            "it": ["residenza collettivo Mediterraneo"],
            "ar": ["منح الفنانين التونسيين", "دعم إنتاج فني عربي"],
        },
    ),
]


def normalize_url(raw: str) -> str:
    if not raw:
        return ""
    s = raw.strip()
    try:
        u = urllib.parse.urlparse(s)
        host = u.netloc.lower().removeprefix("www.")
        path = u.path.rstrip("/") or "/"
        qs = urllib.parse.parse_qsl(u.query, keep_blank_values=False)
        drop = {"utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "fbclid", "gclid"}
        qs = [(k, v) for k, v in qs if k.lower() not in drop]
        return urllib.parse.urlunparse(("https", host, path, "", urllib.parse.urlencode(qs), ""))
    except Exception:
        return s.lower().rstrip("/")


def normalize_name(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", (name or "").lower()).strip()


def load_dedupe_index(catalog_path: Path) -> tuple[set[str], set[str], dict[str, str]]:
    """Loads full DB dedupe index (157+ rows incl. closed & D_EXCLUE)."""
    urls: set[str] = set()
    names: set[str] = set()
    meta: dict[str, str] = {}
    paths = [catalog_path]
    if catalog_path == DEFAULT_CATALOG and DEFAULT_FALLBACK_CATALOG.exists():
        paths.append(DEFAULT_FALLBACK_CATALOG)
    for p in paths:
        if not p.exists():
            continue
        data = json.loads(p.read_text(encoding="utf-8"))
        for opp in data.get("opportunities", []):
            bucket = opp.get("bucket") or "UNKNOWN"
            if opp.get("url_apply"):
                nu = normalize_url(opp["url_apply"])
                urls.add(nu)
                meta[nu] = bucket
            opp_name = opp.get("opportunity_name") or opp.get("nom")
            if opp_name:
                nn = normalize_name(opp_name)
                names.add(nn)
                meta[nn] = bucket
            dk = opp.get("dedupe_key", "")
            if dk:
                slug = normalize_name(dk.split("|")[0])
                if len(slug) >= 6:
                    names.add(slug)
                    meta[slug] = bucket
    return urls, names, meta


STOP_WORDS = {"the", "and", "for", "les", "des", "del", "de", "la", "le", "du", "et", "of", "in", "on", "open", "call", "festival", "fest", "residency", "residence", "residences", "residencias", "international", "intl", "art", "arts", "music", "musique", "2025", "2026", "2027", "2028"}


def _sig_tokens(norm_str: str) -> set[str]:
    return {w for w in norm_str.split() if len(w) >= 4 and w not in STOP_WORDS}


def is_known_dupe(title: str, url: str, known_urls: set[str], known_names: set[str]) -> bool:
    nu = normalize_url(url)
    if nu and nu in known_urls:
        return True
    nn = normalize_name(title)
    if not nn:
        return False
    if nn in known_names:
        return True
    for kn in known_names:
        if len(kn) >= 10 and kn in nn:
            return True
    tt = _sig_tokens(nn)
    if len(tt) >= 2:
        for kn in known_names:
            kt = _sig_tokens(kn)
            if len(kt) >= 2 and len(tt & kt) / min(len(tt), len(kt)) >= 0.65 and len(tt & kt) >= 2:
                return True
    return False


def build_queries(
    track: DisciplineTrack,
    stages: list[int],
    langs: list[str],
    include_hubs: bool = True,
) -> list[dict[str, Any]]:
    stage_map = {1: ("WIDE", track.stage1_wide), 2: ("FOCUSED", track.stage2_focused), 3: ("SPECIFIC", track.stage3_specific)}
    out: list[dict[str, Any]] = []
    hubs = list(dict.fromkeys(HUB_DOMAINS[track.hub_group] + HUB_DOMAINS["global"]))[:8]

    for stage_num in stages:
        stage_label, lang_terms = stage_map[stage_num]
        for lang in langs:
            terms = lang_terms.get(lang, [])
            intents = LANG_INTENTS.get(lang, LANG_INTENTS["en"])
            for term in terms:
                low = term.lower()
                # Avoid doubling words like "residency ... residency" or "festival ... festival"
                if any(w in low for w in ("residency", "résidence", "residencia", "residenz", "residência", "residenza", "إقامة")):
                    intent = intents[0]
                elif any(w in low for w in ("grant", "fund", "bourse", "aide", "beca", "förderung", "apoio", "bando", "منحة", "تمويل")):
                    intent = "2027"
                else:
                    intent = intents[0] if stage_num == 1 else (intents[1] if len(intents) > 1 else intents[0])
                q = f"{term} {intent}".strip()
                locales = LANG_LOCALES.get(lang, [("us", "en")])
                gl, hl = locales[0]
                out.append({
                    "track": track.slug,
                    "stage": stage_num,
                    "stage_label": stage_label,
                    "lang": lang,
                    "gl": gl,
                    "hl": hl,
                    "query": q,
                    "include_domains": [],
                })
        if include_hubs and stage_num in (2, 3):
            seed = lang_terms.get("en", [""])[0]
            if seed:
                out.append({
                    "track": track.slug,
                    "stage": stage_num,
                    "stage_label": stage_label,
                    "lang": "en-hubs",
                    "gl": "fr",
                    "hl": "en",
                    "query": f"{seed} open call residency 2027",
                    "include_domains": hubs,
                })
    return out


# Hard-gate signal extractor (fee / travel / deadline / Tunisia eligibility)
DATE_RE = re.compile(r"\b(202[6-8]-\d{2}-\d{2}|\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+202[6-8])\b", re.I)
FREE_RE = re.compile(r"\b(free to apply|no application fee|no submission fee|gratuit|sans frais|sin costo)\b", re.I)
PAID_RE = re.compile(r"\b(application fee|submission fee|entry fee|frais de dossier|€\s*\d+|EUR\s*\d+|\$\s*\d+)\b", re.I)
TRAVEL_OK_RE = re.compile(r"\b(travel (?:costs? )?(?:covered|included|reimbursed)|accommodation and travel|artist fee|honorarium|stipend|cachet|pris en charge|défraiement|frais de voyage)\b", re.I)
TUNISIA_OK_RE = re.compile(r"\b(tunisia|tunisie|mena|arab|africa|north africa|mediterranean|international|worldwide|all nationalities|non-eu|third countries)\b", re.I)
EU_ONLY_RE = re.compile(r"\b(eu citizens only|eu residents only|uk residents only|us citizens only|french residents only|résidents en france uniquement)\b", re.I)


def extract_gates(text: str) -> dict[str, Any]:
    dates = DATE_RE.findall(text or "")
    fee = "UNKNOWN"
    if FREE_RE.search(text or ""):
        fee = "FREE"
    elif PAID_RE.search(text or ""):
        fee = "PAID_CHECK"
    travel = "CONFIRMED_OR_MENTIONED" if TRAVEL_OK_RE.search(text or "") else "UNKNOWN"
    if EU_ONLY_RE.search(text or ""):
        elig = "RESTRICTED_CHECK"
    elif TUNISIA_OK_RE.search(text or ""):
        elig = "LIKELY_ELIGIBLE"
    else:
        elig = "UNKNOWN"
    return {
        "deadline_hints": list(dict.fromkeys(dates))[:5],
        "fee_hint": fee,
        "travel_cachet_hint": travel,
        "eligibility_hint": elig,
    }


def call_web_search(endpoint: str, token: str, payload: dict[str, Any]) -> dict[str, Any]:
    req = urllib.request.Request(
        endpoint,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=45) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        return {"error": f"HTTP {e.code}", "detail": e.read().decode("utf-8", "replace")[:300]}
    except Exception as e:
        return {"error": str(e)}


def ai_extract_call(llm_url: str, token: str, lead: dict[str, Any], markdown: str) -> dict[str, Any] | None:
    """#3 Structured JSON extractor via Supabase openrouter-proxy."""
    prompt = (
        "Extract factual open-call metadata from the scraped page below. Return ONLY valid JSON with keys:\n"
        '{"opportunity_name":"","organisateur":"","zone":"FR_BE|EUROPE|MONDE_ARABE|AFRIQUE|AMERIQUE_DU_SUD|AMERIQUE_DU_NORD|ASIE_OCEANIE|UNKNOWN",'
        '"pays":"","ville":"","echeance":"YYYY-MM-DD|null","application_fee_status":"FREE|PAID|UNKNOWN",'
        '"cachet_travel_status":"CONFIRMED|PARTIAL|NONE|UNKNOWN","tunisia_eligible":"YES|NO|UNKNOWN",'
        '"disciplines":[],"confidence":"HIGH|MED|LOW","summary":""}\n\n'
        f"TITLE: {lead.get('title','')}\nURL: {lead.get('url','')}\nPAGE:\n{markdown[:7000]}"
    )
    res = call_web_search(
        llm_url,
        token,
        {
            "role": "recherche",
            "max_tokens": 500,
            "temperature": 0,
            "messages": [{"role": "user", "content": prompt}],
        },
    )
    if res.get("error"):
        return None
    raw = ""
    if isinstance(res.get("choices"), list) and res["choices"]:
        raw = str(res["choices"][0].get("message", {}).get("content", ""))
    elif res.get("content"):
        raw = str(res["content"])
    m = re.search(r"\{.*\}", raw, re.S)
    if not m:
        return None
    try:
        return json.loads(m.group(0))
    except Exception:
        return None


def run_track(
    track: DisciplineTrack,
    stages: list[int],
    langs: list[str],
    endpoint: str,
    token: str,
    known_urls: set[str],
    known_names: set[str],
    max_results: int,
    scrape_top: int,
    mode: str,
    ai_extract: bool = False,
    llm_url: str = DEFAULT_LLM_URL,
) -> dict[str, Any]:
    queries = build_queries(track, stages, langs)
    seen_urls: set[str] = set()
    leads: list[dict[str, Any]] = []
    errors: list[dict[str, Any]] = []
    skipped_dupes = 0

    for q in queries:
        body: dict[str, Any] = {
            "action": "search",
            "mode": mode,
            "query": q["query"],
            "max_results": max_results,
            "days": 365,
            "gl": q["gl"],
            "hl": q["hl"],
        }
        if q["include_domains"]:
            body["include_domains"] = q["include_domains"]
        res = call_web_search(endpoint, token, body)
        if res.get("error"):
            errors.append({"query": q["query"], "error": res["error"], "detail": res.get("detail", "")})
            continue
        for item in res.get("results", []):
            nu = normalize_url(item.get("url", ""))
            if not nu or nu in seen_urls:
                continue
            seen_urls.add(nu)
            if is_known_dupe(item.get("title", ""), item.get("url", ""), known_urls, known_names):
                skipped_dupes += 1
                continue
            leads.append({
                "track": track.slug,
                "stage": q["stage"],
                "stage_label": q["stage_label"],
                "lang": q["lang"],
                "gl": q["gl"],
                "hl": q["hl"],
                "query": q["query"],
                "title": item.get("title", ""),
                "url": item.get("url", ""),
                "snippet": item.get("snippet", ""),
                "published_date": item.get("published_date"),
                "sources": item.get("sources", []),
                "gates": extract_gates(f"{item.get('title', '')} {item.get('snippet', '')}"),
            })

    # Optional hard-gate scrape (+ AI structured extraction) on top new leads
    for lead in leads[:scrape_top]:
        sc = call_web_search(endpoint, token, {"action": "scrape", "url": lead["url"]})
        if not sc.get("error") and sc.get("markdown"):
            md = sc["markdown"][:12000]
            lead["gates"] = extract_gates(md)
            lead["scraped"] = True
            if ai_extract:
                extracted = ai_extract_call(llm_url, token, lead, md)
                if extracted:
                    lead["ai_extracted"] = extracted
        else:
            lead["scraped"] = False

    return {
        "track": track.slug,
        "order": track.order,
        "label": track.label,
        "projects": track.projects,
        "queries_executed": len(queries),
        "skipped_existing_dupes": skipped_dupes,
        "new_leads_count": len(leads),
        "errors_count": len(errors),
        "errors": errors,
        "leads": leads,
    }


def self_test() -> int:
    assert len(TRACKS) == 7, f"Expected 7 tracks, got {len(TRACKS)}"
    # Verify broad -> specific funnel generates queries in strict stage order
    q_dance = build_queries(TRACKS[1], [1, 2, 3], ["en", "fr", "ar"])
    stages_seen = [q["stage"] for q in q_dance]
    assert stages_seen == sorted(stages_seen), "Stages must be strictly broad->specific!"
    assert any("dance" in q["query"].lower() for q in q_dance if q["stage"] == 1)
    assert any("contemporary dance" in q["query"].lower() for q in q_dance if q["stage"] == 2)
    assert any("street performance" in q["query"].lower() for q in q_dance if q["stage"] == 3)
    # Verify zero blocking fee/travel words in queries
    forbidden = ("no fee", "free to apply", "travel covered", "artist fee")
    for t in TRACKS:
        for q in build_queries(t, [1, 2, 3], list(LANG_INTENTS.keys())):
            low = q["query"].lower()
            for f in forbidden:
                assert f not in low, f"Blocking filter '{f}' leaked into query: {q['query']}"
    # Verify gate extractor
    g = extract_gates("Deadline 2027-02-15. Free to apply. Travel covered & artist fee. Open to Tunisia & MENA.")
    assert g["fee_hint"] == "FREE"
    assert g["travel_cachet_hint"] == "CONFIRMED_OR_MENTIONED"
    assert g["eligibility_hint"] == "LIKELY_ELIGIBLE"
    assert "2027-02-15" in g["deadline_hints"]
    # Verify full-DB dedupe loader (incl. closed & D_EXCLUE)
    urls, names, meta = load_dedupe_index(DEFAULT_CATALOG)
    assert len(names) >= 150, f"Expected >=150 dedupe names, got {len(names)}"
    assert is_known_dupe("Africa Rising Music Conference (ARMC) 2027", "https://example.org", urls, names)
    assert is_known_dupe("PRISMA Festival Intl Danza Contemporánea", "https://example.org", urls, names)
    assert not is_known_dupe("Brand New Fictional Sound Fest 2028", "https://brandnewfest.example", urls, names)
    assert all(q.get("gl") and q.get("hl") for q in q_dance), "Every query must carry gl/hl locale hints"
    assert normalize_url("https://www.Example.org/apply/?utm_source=x#top") == "https://example.org/apply"
    d_excl = sum(1 for v in meta.values() if v == "D_EXCLUE")
    print(f"SELF-TEST OK: 7 tracks, {len(q_dance)} dance queries (EN/FR/AR w/ gl/hl), full-DB dedupe=({len(urls)} urls, {len(names)} names/slugs, {d_excl} D_EXCLUE)")
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(description="DEBO /find — discipline-split broad-to-specific search engine")
    ap.add_argument("--track", default="all", help="Track slug or 'all' (runs sequentially 1..7)")
    ap.add_argument("--stage", default="all", help="1 (wide), 2 (focused), 3 (specific), or 'all'")
    ap.add_argument("--langs", default="en,fr,es,de,pt,it,ar", help="Comma-separated languages")
    ap.add_argument("--mode", default="deep", choices=["auto", "deep"], help="web-search mode")
    ap.add_argument("--max-results", type=int, default=12)
    ap.add_argument("--scrape-top", type=int, default=5, help="Top new leads per track to scrape for hard gates")
    ap.add_argument("--ai-extract", action="store_true", help="Run AI structured JSON extractor via openrouter-proxy on scraped leads")
    ap.add_argument("--catalog", type=Path, default=DEFAULT_CATALOG)
    ap.add_argument("--out", type=Path, default=None)
    ap.add_argument("--plan", action="store_true", help="Print the full broad->specific query plan (offline)")
    ap.add_argument("--run", action="store_true", help="Execute against Supabase web-search Edge Function")
    ap.add_argument("--self-test", action="store_true")
    args = ap.parse_args()

    if args.self_test:
        return self_test()

    langs = [x.strip().lower() for x in args.langs.split(",") if x.strip()]
    stages = [1, 2, 3] if args.stage == "all" else [int(args.stage)]
    selected = TRACKS if args.track == "all" else [t for t in TRACKS if t.slug == args.track]
    if not selected:
        print(f"Unknown track '{args.track}'. Valid: {[t.slug for t in TRACKS]}", file=sys.stderr)
        return 2

    if args.plan or not args.run:
        total = 0
        for t in selected:
            qs = build_queries(t, stages, langs)
            total += len(qs)
            print(f"\n=== T{t.order}: {t.label} ({', '.join(t.projects)}) — {len(qs)} queries ===")
            for s in stages:
                sqs = [q for q in qs if q["stage"] == s]
                label = sqs[0]["stage_label"] if sqs else f"S{s}"
                print(f"  [Stage {s} · {label}] ({len(sqs)})")
                for q in sqs[:4]:
                    dom = f"  hubs={len(q['include_domains'])}" if q["include_domains"] else ""
                    print(f"    - [{q['lang']}] {q['query']}{dom}")
                if len(sqs) > 4:
                    print(f"    ... +{len(sqs) - 4} more")
        print(f"\nTOTAL: {len(selected)} track(s), {total} queries (langs={','.join(langs)}, stages={stages})")
        return 0

    token = os.environ.get("DEBO_SEARCH_JWT", "").strip()
    if not token:
        print("Set DEBO_SEARCH_JWT (authenticated Supabase user JWT) to execute --run.", file=sys.stderr)
        return 2
    endpoint = os.environ.get("DEBO_SEARCH_URL", DEFAULT_SEARCH_URL).strip()
    llm_url = os.environ.get("DEBO_LLM_URL", DEFAULT_LLM_URL).strip()
    known_urls, known_names, _ = load_dedupe_index(args.catalog)

    report: dict[str, Any] = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "command": "/find",
        "mode": args.mode,
        "ai_extract": args.ai_extract,
        "langs": langs,
        "stages": stages,
        "tracks": [],
    }
    for t in selected:
        print(f"Running T{t.order} ({t.slug}) sequentially...", flush=True)
        res = run_track(
            t, stages, langs, endpoint, token,
            known_urls, known_names, args.max_results, args.scrape_top, args.mode,
            ai_extract=args.ai_extract, llm_url=llm_url,
        )
        report["tracks"].append(res)
        print(f"  -> {res['new_leads_count']} new leads, {res['skipped_existing_dupes']} dupes skipped, {res['errors_count']} errors")

    DEFAULT_OUT_DIR.mkdir(parents=True, exist_ok=True)
    out_path = args.out or (DEFAULT_OUT_DIR / f"find_report_{date.today().isoformat()}.json")
    out_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Saved report -> {out_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
