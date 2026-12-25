#!/usr/bin/env python3
"""
DEBO Project Intake Classifier & Dry-Run Onboarding Pipeline.

Classifies a new project arriving by email, JSON intake, or dropped folder against
Supabase's exact controlled discipline vocabulary (33 tags) and scores it against
all live open/permanent opportunities using the exact Layer 1 Smart Match formula.

Dry-run by default: NEVER writes to Supabase without explicit owner execution
of the generated SQL.

Usage examples:
  python3 tools/onboard_project.py --from-folder /path/to/dropped_dossier --id DEBO-0012 --name "My Project"
  python3 tools/onboard_project.py --from-json intake.json --write-sql /tmp/onboard_debo_0012.sql
  python3 tools/onboard_project.py --id DEBO-0012 --name "Orient Pulse" --text "electro oriental duo, live synth, touring Tunisia/EU, EPK attached" --epk --video
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
CATALOG_PATH = ROOT / "tools" / "data" / "opportunities-catalog.json"

# Synonym / keyword -> canonical Supabase controlled discipline tags
KEYWORD_TO_TAGS: list[tuple[str, list[str]]] = [
    (r"\b(hip[\s_-]?hop|rap|trap|mc|beatbox|breakdance|mezoued[\s_-]?rap)\b", ["hip_hop", "musique"]),
    (r"\b(reggae|dub|ska|dancehall|roots)\b", ["reggae", "musiques_du_monde", "musique"]),
    (r"\b(jazz|bebop|swing|improvis|saxophone|trumpet|oud[\s_-]?jazz)\b", ["jazz", "musique"]),
    (r"\b(fusion|crossover|groove|afro[\s_-]?jazz)\b", ["fusion", "musique"]),
    (r"\b(stambeli|gnawa|gmbri|chqacheq)\b", ["stambeli", "musiques_du_monde", "traditionnel", "musique"]),
    (r"\b(sufi|soufi|malouf|maâlouf|tarab|dhikr|mysti)\b", ["sufi", "musiques_du_monde", "traditionnel", "musique"]),
    (r"\b(world[\s_-]?music|musiques?[\s_-]?du[\s_-]?monde|oriental|maghreb|arab|tunis|mena|mediterran|folk|folklore)\b", ["musiques_du_monde", "musique"]),
    (r"\b(traditionnel|traditional|heritage|patrimoine|mezoued|oud|qanun|darbouka)\b", ["traditionnel", "musique"]),
    (r"\b(electro|electronique|electronic|techno|house|synth|modular|ambient|live[\s_-]?set|dj)\b", ["electronique", "musique"]),
    (r"\b(experimental|expérimental|avant[\s_-]?garde|noise|acousmat|electroacoust)\b", ["musique_experimentale", "art_sonore"]),
    (r"\b(sound[\s_-]?art|art[\s_-]?sonore|field[\s_-]?recording|sonic|spatial[\s_-]?audio)\b", ["art_sonore"]),
    (r"\b(installation|multimedia|multimédia|audiovisual|a/v|interactive|art[\s_-]?num[ée]rique|digital[\s_-]?art|video[\s_-]?art)\b", ["installation", "pluridisciplinaire"]),
    (r"\b(contemporary[\s_-]?dance|danse[\s_-]?contemporaine|choreograph|chorégraph|movement|danse)\b", ["danse_contemporaine", "performance"]),
    (r"\b(performance|performing[\s_-]?art|scénique|plateaux|theatre|théâtre|circus|cirque)\b", ["performance"]),
    (r"\b(street[\s_-]?art|arts?[\s_-]?de[\s_-]?rue|public[\s_-]?space|espace[\s_-]?public|in[\s_-]?situ|site[\s_-]?specific)\b", ["arts_de_rue", "art_urbain"]),
    (r"\b(graffiti|mural|muralism|muralisme|fresque|wall[\s_-]?paint|urban[\s_-]?art|art[\s_-]?urbain)\b", ["art_urbain", "graffiti", "muralisme", "arts_visuels"]),
    (r"\b(visual[\s_-]?art|arts?[\s_-]?visuels|painting|sculpture|photo|exhibition|exposition)\b", ["arts_visuels"]),
    (r"\b(pluridisciplin|multidisciplin|interdisciplin|cross[\s_-]?disciplin|hybrid)\b", ["pluridisciplinaire"]),
    (r"\b(vocal|chant|singer|chanteur|chanteuse|choir|chorale)\b", ["chant", "musique"]),
    (r"\b(piano|pianist)\b", ["piano", "musique"]),
    (r"\b(soul|r&b|funk|afrobeats?)\b", ["soul", "musique"]),
]

PUBLIC_VIDEO_RE = re.compile(r"https?://(?:www\.)?(?:youtube\.com|youtu\.be|vimeo\.com)/\S+", re.I)
SPOTIFY_RE = re.compile(r"open\.spotify\.com/artist/\S+", re.I)
STAGE_COUNT_RE = re.compile(r"\b(\d+)\s*(?:musiciens?|performers?|danseurs?|artists?|artistes?|members?|membres?|on[\s_-]?stage|sur[\s_-]?scène|pax)\b", re.I)


def sql_lit(val: Any) -> str:
    if val is None:
        return "NULL"
    if isinstance(val, bool):
        return "true" if val else "false"
    if isinstance(val, (int, float)):
        return str(val)
    if isinstance(val, list):
        if not val:
            return "ARRAY[]::text[]"
        inner = ",".join("'" + str(x).replace("'", "''") + "'" for x in val)
        return f"ARRAY[{inner}]::text[]"
    return "'" + str(val).replace("'", "''") + "'"


def load_catalog() -> tuple[list[dict[str, Any]], set[str]]:
    if not CATALOG_PATH.exists():
        raise FileNotFoundError(f"Missing catalog: {CATALOG_PATH}")
    data = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    controlled = set(data.get("controlled_disciplines", []))
    return data.get("opportunities", []), controlled


def normalize_disciplines(raw_tags: list[str], free_text: str, controlled: set[str]) -> tuple[list[str], list[str]]:
    kept: list[str] = []
    ignored: list[str] = []

    alias_map = {
        "electro": "electronique",
        "electronic": "electronique",
        "world": "musiques_du_monde",
        "world_music": "musiques_du_monde",
        "musique_du_monde": "musiques_du_monde",
        "soufi": "sufi",
        "rap": "hip_hop",
        "dub": "reggae",
        "dance": "danse_contemporaine",
        "danse": "danse_contemporaine",
        "contemporary_dance": "danse_contemporaine",
        "street_art": "art_urbain",
        "sound_art": "art_sonore",
        "experimental": "musique_experimentale",
        "folklore": "traditionnel",
    }

    for tag in raw_tags:
        clean = re.sub(r"[\s-]+", "_", tag.strip().lower())
        if clean in controlled and clean not in kept:
            kept.append(clean)
        elif clean in alias_map and alias_map[clean] in controlled:
            mapped = alias_map[clean]
            if mapped not in kept:
                kept.append(mapped)
        else:
            ignored.append(tag)

    lower_text = free_text.lower()
    for pattern, mapped_tags in KEYWORD_TO_TAGS:
        if re.search(pattern, lower_text, re.I):
            for mt in mapped_tags:
                if mt in controlled and mt not in kept:
                    kept.append(mt)

    return kept, ignored


def scan_folder(folder: Path) -> dict[str, Any]:
    """Fact-only asset scan of a folder dropped in Dropbox 00 Depot a classer/."""
    found = {
        "has_epk": False,
        "has_rider_en": False,
        "has_mp3": False,
        "has_public_video": False,
        "has_hd_photos": False,
        "files": [],
        "text_blob": "",
    }
    if not folder.exists() or not folder.is_dir():
        raise FileNotFoundError(f"Folder not found: {folder}")

    texts: list[str] = []
    for p in sorted(folder.rglob("*")):
        if not p.is_file():
            continue
        rel = str(p.relative_to(folder))
        low = rel.lower()
        size = p.stat().st_size
        found["files"].append(rel)

        if low.endswith(".pdf"):
            if any(k in low for k in ("epk", "press", "dossier", "kit", "bio")):
                found["has_epk"] = True
            if any(k in low for k in ("rider", "tech", "stageplot", "stage_plot", "fiche_technique")) and any(e in low for e in ("_en", "-en", " en", "english", "rider")):
                found["has_rider_en"] = True
        elif low.endswith((".mp3", ".wav", ".flac", ".m4a")):
            found["has_mp3"] = True
        elif low.endswith((".jpg", ".jpeg", ".png")) and size >= 1_000_000:
            found["has_hd_photos"] = True
        elif low.endswith((".txt", ".md", ".eml")) and size <= 200_000:
            try:
                texts.append(p.read_text(encoding="utf-8", errors="ignore"))
            except Exception:
                pass

    blob = "\n".join(texts)
    found["text_blob"] = blob
    if PUBLIC_VIDEO_RE.search(blob):
        found["has_public_video"] = True
    return found


def score_project_against_opp(proj: dict[str, Any], opp: dict[str, Any], today: dt.date) -> dict[str, Any]:
    opp_disc = opp.get("disciplines") or []
    proj_disc = proj.get("primary_disciplines") or []
    shared = sorted(set(opp_disc) & set(proj_disc))
    is_pluri = "pluridisciplinaire" in opp_disc
    if not shared and not is_pluri:
        return {"relevant": False}

    # Hard gates (exact parity with v_debo_smart_matches)
    blocked: list[str] = []
    if opp.get("application_fee_status") == "PAID":
        blocked.append("R-060: Frais de candidature payants")
    if opp.get("cachet_travel_status") == "NONE":
        blocked.append("R-022: Aucun cachet / voyage")
    if proj.get("app_blocked"):
        blocked.append(proj.get("app_blocked_reason") or "Projet bloqué")
    if opp.get("women_only") and proj.get("gender_note") == "male_lead":
        blocked.append("Éligibilité: réservé femmes / non-binaires")
    if opp.get("solo_only") and not proj.get("solo_allowed"):
        blocked.append("Format: SOLO uniquement")
    if opp.get("max_stage_count") is not None and proj.get("min_stage_count") is not None:
        if proj["min_stage_count"] > opp["max_stage_count"]:
            blocked.append(f"Lineup trop grand ({proj['min_stage_count']} min > {opp['max_stage_count']} max)")

    missing: list[str] = []
    if opp.get("requires_mp3") and not proj.get("has_mp3"):
        missing.append("MP3 audio")
    if opp.get("requires_public_video") and not proj.get("has_public_video"):
        missing.append("Vidéo live / teaser public HD")
    if opp.get("requires_epk") and not proj.get("has_epk"):
        missing.append("EPK PDF")
    if opp.get("requires_rider") and not proj.get("has_rider_en"):
        missing.append("Rider technique EN")
    if opp.get("requires_hd_photo") and not proj.get("has_hd_photos"):
        missing.append("Photo presse HD (>1 MB)")

    # 5 pillars
    if opp.get("forms_slug") == "wijhat-2027":
        sd = 32
    elif len(shared) >= 3:
        sd = 35
    elif len(shared) == 2:
        sd = 29
    elif len(shared) == 1:
        sd = 22
    elif is_pluri:
        sd = 18
    else:
        sd = 8

    fee_st = opp.get("application_fee_status")
    trv_st = opp.get("cachet_travel_status")
    if trv_st == "CONFIRMED" and fee_st == "FREE":
        se = 25
    elif trv_st == "PARTIAL" and opp.get("co_fund_pair") and fee_st == "FREE":
        se = 17
    elif trv_st == "PARTIAL" and fee_st == "FREE":
        se = 14
    elif trv_st == "UNKNOWN" and fee_st == "FREE":
        se = 10
    elif fee_st == "UNKNOWN":
        se = 6
    else:
        se = 0

    sr = min(
        20,
        (5 if proj.get("has_epk") else 0)
        + (5 if proj.get("has_public_video") else 0)
        + (3 if proj.get("has_rider_en") else 0)
        + (2 if proj.get("has_mp3") else 0)
        + (2 if proj.get("has_hd_photos") else 0)
        + (3 if proj.get("has_major_award") else 0)
        + (2 if proj.get("played_last_12m") is True else 0)
        + (2 if (proj.get("spotify_monthly_listeners") or 0) >= 1000 else 0),
    )

    zone = opp.get("zone")
    if zone in ("FRANCE", "BELGIQUE", "EUROPE"):
        sg = 10
    elif zone in ("MONDE_ARABE", "AFRIQUE"):
        sg = 9
    elif zone == "AMERIQUE_DU_SUD":
        sg = 7
    else:
        sg = 6

    etat = opp.get("etat_appel")
    echeance = opp.get("echeance")
    su = 2
    if etat == "OUVERT" and echeance:
        dl = dt.date.fromisoformat(echeance)
        delta = (dl - today).days
        if 0 <= delta <= 14:
            su = 10
        elif delta <= 45:
            su = 8
        else:
            su = 6
    elif etat == "PERMANENT":
        su = 5

    raw = sd + se + sr + sg + su
    penalty = (40 if blocked else 0) + (5 * len(missing)) + (8 if fee_st == "UNKNOWN" else 0)
    total = max(0, min(100, raw - penalty))

    if blocked:
        tier = "BLOCKED"
    elif missing:
        tier = "UNLOCKABLE"
    elif etat == "OUVERT" and (raw - (8 if fee_st == "UNKNOWN" else 0)) >= 75:
        tier = "PRIORITY"
    else:
        tier = "READY"

    return {
        "relevant": True,
        "opportunity_id": opp["id"],
        "forms_slug": opp.get("forms_slug"),
        "opportunity_name": opp["opportunity_name"],
        "pays": opp.get("pays"),
        "echeance": echeance,
        "etat_appel": etat,
        "co_fund_pair": opp.get("co_fund_pair"),
        "url_apply": opp.get("url_apply"),
        "shared_disciplines": shared,
        "missing_assets": missing,
        "blocked_reasons": blocked,
        "sd": sd,
        "se": se,
        "sr": sr,
        "sg": sg,
        "su": su,
        "total_score": total,
        "tier": tier,
    }


def build_sql(proj: dict[str, Any], matches: list[dict[str, Any]]) -> str:
    promote_ids = [
        m["opportunity_id"]
        for m in matches
        if m["tier"] in ("PRIORITY", "UNLOCKABLE")
        or (m["tier"] == "READY" and m["total_score"] >= 65)
    ]
    lines = [
        f"-- DRY-RUN Onboarding SQL for {proj['project_id']} ({proj['name']})",
        "-- Review carefully before executing in Supabase mkgchdikgoqsignweogp!",
        "",
        "INSERT INTO public.debo_projects (",
        "  project_id, name, discipline, summary, active,",
        "  min_stage_count, max_stage_count, primary_disciplines,",
        "  has_epk, has_rider_en, has_mp3, has_public_video, has_hd_photos,",
        "  played_last_12m, has_major_award, spotify_monthly_listeners,",
        "  solo_allowed, gender_note, app_blocked, app_blocked_reason, open_gaps, last_verified_at",
        ") VALUES (",
        f"  {sql_lit(proj['project_id'])}, {sql_lit(proj['name'])}, {sql_lit(proj['discipline_label'])}, {sql_lit(proj['summary'])}, true,",
        f"  {sql_lit(proj['min_stage_count'])}, {sql_lit(proj['max_stage_count'])}, {sql_lit(proj['primary_disciplines'])},",
        f"  {sql_lit(proj['has_epk'])}, {sql_lit(proj['has_rider_en'])}, {sql_lit(proj['has_mp3'])}, {sql_lit(proj['has_public_video'])}, {sql_lit(proj['has_hd_photos'])},",
        f"  {sql_lit(proj['played_last_12m'])}, {sql_lit(proj['has_major_award'])}, {sql_lit(proj['spotify_monthly_listeners'])},",
        f"  {sql_lit(proj['solo_allowed'])}, {sql_lit(proj['gender_note'])}, {sql_lit(proj['app_blocked'])}, {sql_lit(proj['app_blocked_reason'])}, {sql_lit(proj['open_gaps'])}, CURRENT_DATE",
        ")",
        "ON CONFLICT (project_id) DO UPDATE SET",
        "  primary_disciplines = EXCLUDED.primary_disciplines,",
        "  min_stage_count = EXCLUDED.min_stage_count,",
        "  max_stage_count = EXCLUDED.max_stage_count,",
        "  has_epk = EXCLUDED.has_epk,",
        "  has_rider_en = EXCLUDED.has_rider_en,",
        "  has_mp3 = EXCLUDED.has_mp3,",
        "  has_public_video = EXCLUDED.has_public_video,",
        "  has_hd_photos = EXCLUDED.has_hd_photos,",
        "  open_gaps = EXCLUDED.open_gaps,",
        "  updated_at = now();",
        "",
    ]
    if promote_ids:
        lines.append(f"-- Attach {proj['project_id']} to {len(promote_ids)} high-fit open/permanent calls:")
        for oid in promote_ids:
            lines.append(
                f"UPDATE public.debo_opportunities SET compatible_projects = array_append(compatible_projects, {sql_lit(proj['project_id'])}) "
                f"WHERE id = {sql_lit(oid)}::uuid AND NOT ({sql_lit(proj['project_id'])} = ANY(COALESCE(compatible_projects, ARRAY[]::text[])));"
            )
    else:
        lines.append("-- No automatic opportunity links generated (all blocked or score < 65).")
    return "\n".join(lines) + "\n"


def main() -> int:
    ap = argparse.ArgumentParser(description="Classify a new DEBO project and preview Smart Match results (dry-run).")
    ap.add_argument("--from-json", type=Path, help="Structured intake JSON file")
    ap.add_argument("--from-folder", type=Path, help="Folder of dropped files (PDF/MP3/JPG/TXT)")
    ap.add_argument("--id", dest="project_id", help="Project ID (e.g. DEBO-0012)")
    ap.add_argument("--name", help="Project name")
    ap.add_argument("--summary", help="1-sentence factual summary")
    ap.add_argument("--text", default="", help="Raw email body / bio text for keyword tag detection")
    ap.add_argument("--tags", default="", help="Comma-separated discipline tags")
    ap.add_argument("--min-stage", type=int, default=None)
    ap.add_argument("--max-stage", type=int, default=None)
    ap.add_argument("--solo", action="store_true")
    ap.add_argument("--gender", default="unknown", choices=["mixed", "male_lead", "female_lead", "unknown"])
    ap.add_argument("--epk", action="store_true")
    ap.add_argument("--rider-en", action="store_true")
    ap.add_argument("--mp3", action="store_true")
    ap.add_argument("--video", action="store_true")
    ap.add_argument("--hd-photos", action="store_true")
    ap.add_argument("--played-12m", action="store_true")
    ap.add_argument("--award", action="store_true")
    ap.add_argument("--spotify", type=int, default=None)
    ap.add_argument("--blocked", default=None, help="Set app_blocked_reason if held pending owner review")
    ap.add_argument("--write-sql", type=Path, help="Save dry-run SQL to file")
    ap.add_argument("--json-out", action="store_true", help="Emit JSON summary instead of text")
    args = ap.parse_args()

    opps, controlled = load_catalog()
    intake: dict[str, Any] = {}
    if args.from_json:
        intake = json.loads(args.from_json.read_text(encoding="utf-8"))

    scan = scan_folder(args.from_folder) if args.from_folder else {
        "has_epk": False, "has_rider_en": False, "has_mp3": False,
        "has_public_video": False, "has_hd_photos": False, "files": [], "text_blob": "",
    }

    combined_text = "\n".join(filter(None, [
        intake.get("summary", ""),
        intake.get("email_body", ""),
        args.summary or "",
        args.text,
        scan["text_blob"],
    ]))

    raw_tags = list(intake.get("disciplines", []))
    if args.tags:
        raw_tags.extend(t.strip() for t in args.tags.split(",") if t.strip())
    canonical_tags, ignored_tags = normalize_disciplines(raw_tags, combined_text, controlled)

    # Infer stage count ONLY if explicitly stated in text or args
    min_stage = args.min_stage if args.min_stage is not None else intake.get("min_stage_count")
    max_stage = args.max_stage if args.max_stage is not None else intake.get("max_stage_count")
    if min_stage is None:
        m = STAGE_COUNT_RE.search(combined_text)
        if m:
            min_stage = int(m.group(1))
            max_stage = max_stage or min_stage
        elif re.search(r"\bsolo\b", combined_text, re.I):
            min_stage = 1
            max_stage = max_stage or 1
        elif re.search(r"\bduo\b", combined_text, re.I):
            min_stage = 2
            max_stage = max_stage or 2

    has_epk = bool(args.epk or intake.get("has_epk") or scan["has_epk"])
    has_rider_en = bool(args.rider_en or intake.get("has_rider_en") or scan["has_rider_en"])
    has_mp3 = bool(args.mp3 or intake.get("has_mp3") or scan["has_mp3"])
    has_public_video = bool(args.video or intake.get("has_public_video") or scan["has_public_video"])
    has_hd_photos = bool(args.hd_photos or intake.get("has_hd_photos") or scan["has_hd_photos"])

    open_gaps: list[str] = []
    if not has_epk:
        open_gaps.append("EPK PDF")
    if not has_rider_en:
        open_gaps.append("Rider technique EN")
    if not has_public_video:
        open_gaps.append("Vidéo live / teaser public HD")
    if not has_mp3:
        open_gaps.append("MP3 audio")
    if not has_hd_photos:
        open_gaps.append("Photo presse HD (>1 MB)")
    if min_stage is None:
        open_gaps.append("Effectif scène (min/max)")
    if not canonical_tags:
        open_gaps.append("Tags de discipline (aucun détecté)")

    project_id = args.project_id or intake.get("project_id") or "DEBO-NEW"
    name = args.name or intake.get("name") or (args.from_folder.name if args.from_folder else "UNNAMED_PROJECT")
    solo_allowed = bool(args.solo or intake.get("solo_allowed") or (min_stage == 1))
    gender_note = args.gender if args.gender != "unknown" else intake.get("gender_note", "unknown")
    blocked_reason = args.blocked or intake.get("app_blocked_reason")

    proj = {
        "project_id": project_id,
        "name": name,
        "discipline_label": ", ".join(canonical_tags[:3]) if canonical_tags else "a_classifier",
        "summary": (args.summary or intake.get("summary") or f"Projet entrant {name} (à valider par propriétaire)").strip(),
        "primary_disciplines": canonical_tags,
        "min_stage_count": min_stage,
        "max_stage_count": max_stage,
        "has_epk": has_epk,
        "has_rider_en": has_rider_en,
        "has_mp3": has_mp3,
        "has_public_video": has_public_video,
        "has_hd_photos": has_hd_photos,
        "played_last_12m": True if (args.played_12m or intake.get("played_last_12m") is True) else None,
        "has_major_award": bool(args.award or intake.get("has_major_award")),
        "spotify_monthly_listeners": args.spotify if args.spotify is not None else intake.get("spotify_monthly_listeners"),
        "solo_allowed": solo_allowed,
        "gender_note": gender_note,
        "app_blocked": bool(blocked_reason),
        "app_blocked_reason": blocked_reason,
        "open_gaps": open_gaps,
    }

    today = dt.date.today()
    matches = [score_project_against_opp(proj, o, today) for o in opps]
    matches = [m for m in matches if m.get("relevant")]
    matches.sort(key=lambda m: (
        {"PRIORITY": 0, "UNLOCKABLE": 1, "READY": 2, "BLOCKED": 3}.get(m["tier"], 4),
        -m["total_score"],
        m["echeance"] or "9999-12-31",
    ))

    # Asset unlock ROI for this new project
    roi_counter: Counter[str] = Counter()
    roi_earliest: dict[str, str] = {}
    for m in matches:
        if m["tier"] == "UNLOCKABLE":
            for asset in m["missing_assets"]:
                roi_counter[asset] += 1
                if m["echeance"] and (asset not in roi_earliest or m["echeance"] < roi_earliest[asset]):
                    roi_earliest[asset] = m["echeance"]
    asset_roi = [
        {"asset": a, "unlocks": c, "earliest_deadline": roi_earliest.get(a)}
        for a, c in roi_counter.most_common()
    ]

    sql_text = build_sql(proj, matches)
    if args.write_sql:
        args.write_sql.parent.mkdir(parents=True, exist_ok=True)
        args.write_sql.write_text(sql_text, encoding="utf-8")

    if args.json_out:
        print(json.dumps({
            "project": proj,
            "ignored_tags": ignored_tags,
            "scanned_files": scan["files"],
            "spotify_detected": bool(SPOTIFY_RE.search(combined_text)),
            "counts": dict(Counter(m["tier"] for m in matches)),
            "asset_unlock_roi": asset_roi,
            "matches": matches,
            "sql": sql_text,
        }, ensure_ascii=False, indent=2))
        return 0

    counts = Counter(m["tier"] for m in matches)
    print(f"=== DEBO Intake Classification (DRY-RUN) — {project_id} · {name} ===")
    print(f"Canonical tags ({len(canonical_tags)}): {', '.join(canonical_tags) if canonical_tags else 'NONE — manual review required'}")
    if ignored_tags:
        print(f"Ignored non-canonical tags: {', '.join(ignored_tags)}")
    print(f"Lineup: min={min_stage} max={max_stage} | solo_allowed={solo_allowed} | gender_note={gender_note}")
    print(
        f"Verified assets: EPK={has_epk} | RiderEN={has_rider_en} | MP3={has_mp3} | "
        f"PublicVideo={has_public_video} | HDPhoto={has_hd_photos}"
    )
    if scan["files"]:
        print(f"Scanned files ({len(scan['files'])}): {', '.join(scan['files'][:10])}")
    if open_gaps:
        print(f"Open gaps to request from artist: {', '.join(open_gaps)}")

    print(
        f"\nMatches ({len(matches)}/{len(opps)} live calls): "
        f"PRIORITY={counts.get('PRIORITY',0)} | UNLOCKABLE={counts.get('UNLOCKABLE',0)} | "
        f"READY={counts.get('READY',0)} | BLOCKED={counts.get('BLOCKED',0)}"
    )
    for m in matches[:15]:
        extra = ""
        if m["missing_assets"]:
            extra += f" | NEEDS: {', '.join(m['missing_assets'])}"
        if m["co_fund_pair"]:
            extra += f" | PAIR: {m['co_fund_pair']}"
        if m["blocked_reasons"]:
            extra += f" | BLOCKED: {'; '.join(m['blocked_reasons'])}"
        print(f"  [{m['total_score']:3d}/100 {m['tier']:10s}] {m['opportunity_name']} (DL {m['echeance'] or '—'}){extra}")

    if asset_roi:
        print("\nArtist follow-up checklist (highest-leverage missing assets):")
        for r in asset_roi:
            print(f"  +{r['unlocks']} call(s) unlocked | {r['asset']} (earliest DL {r['earliest_deadline'] or '—'})")

    if args.write_sql:
        print(f"\nDry-run SQL written to: {args.write_sql}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
