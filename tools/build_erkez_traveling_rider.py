#!/usr/bin/env python3
"""Generate clean, print-ready A4 technical riders (EN & FR) for ERKEZ HIP-HOP traveling team."""

import os
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

# Register Unicode fonts (full French/EN glyph support)
pdfmetrics.registerFont(TTFont("Sans", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"))
pdfmetrics.registerFont(TTFont("SansBold", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"))
pdfmetrics.registerFont(TTFont("Mono", "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"))
pdfmetrics.registerFont(TTFont("MonoBold", "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"))

W, H = A4  # 210 x 297 mm
MARGIN = 15 * mm
CONTENT_W = W - 2 * MARGIN

# Brand palette (DEBO red stencil + clean print-friendly ink/ivory)
C_INK = colors.HexColor("#111318")
C_SLATE = colors.HexColor("#3a404d")
C_MUTED = colors.HexColor("#666e7d")
C_RED = colors.HexColor("#c52025")
C_RED_SOFT = colors.HexColor("#fbefef")
C_RED_BORDER = colors.HexColor("#e8b9bb")
C_BG_SOFT = colors.HexColor("#f5f4f1")
C_BORDER = colors.HexColor("#dedbd4")
C_AMBER = colors.HexColor("#b45309")
C_AMBER_SOFT = colors.HexColor("#fef7e6")
C_WHITE = colors.white
C_STAGE = colors.HexColor("#1e222b")
C_STAGE_GRID = colors.HexColor("#2f3542")
C_RISER = colors.HexColor("#2c3240")

LOGO_PATH = "debo-dashboard/public/debo-logo.png"


TEXT = {
    "en": {
        "out": "ERKEZ_HIP_HOP_TRAVELING_TEAM_RIDER_EN_2026.pdf",
        "doc_tag": "TECHNICAL RIDER  ·  TRAVELING TEAM",
        "version": "Version 1.4  ·  December 2026",
        "title": "ERKEZ HIP-HOP",
        "subtitle": "Traveling Team — Sound, Stage, Backline, Lighting & Hospitality",
        "page_lbl": "Page {p} of 3",
        "footer_left": "ERKEZ HIP-HOP  ·  Rider v1.4 (Dec 2026)",
        "footer_right": "DEBO Production  ·  seddik.kekli@gmail.com",
        "kpis": [
            ("70 MIN", "Show duration"),
            ("6 ON STAGE", "Performers"),
            ("8 TRAVELLERS", "Total touring party"),
            ("8 × 6 M", "Preferred (6 × 4 m min)"),
        ],
        "p1_s1": "1. TOURING LINEUP & CREW (8 TRAVELLERS)",
        "lineup_headers": ["#", "Name", "Role / Instrument", "Position", "Key Technical Need"],
        "lineup_rows": [
            ("1", "Tiga Black’na", "Lead Rap", "Downstage", "Wireless SM58 + wireless IEM"),
            ("2", "Vipa", "Lead Rap", "Downstage", "Wireless SM58 + wireless IEM"),
            ("3", "El Massi", "Lead Rap", "Downstage", "Wireless SM58 + wireless IEM"),
            ("4", "Montassar Jebali", "Mezoued", "Downstage", "Wired SM58 + wireless IEM"),
            ("5", "Makrem Radhouani", "Nord Stage / Keys", "Riser (upstage)", "Nord + 2× DI + TB mic + wired IEM"),
            ("6", "Dawan", "Backtrack / Machines", "Riser (upstage)", "8× XLR/DI + wired IEM + wedge"),
            ("7", "Sofiene Ayari (Steph)", "FOH / Tech Engineer", "FOH / Stage", "Soundcheck, RF & line advance"),
            ("8", "Mohamed Seddik Kekli", "Booking / Production", "Off-stage", "Production & hospitality liaison"),
        ],
        "p1_s2": "2. STAGE DIMENSIONS, SCHEDULE & CREW",
        "stage_bullets": [
            ("Preferred clear stage:", "8 m wide × 6 m deep  (minimum playable: 6 m × 4 m). Dark floor preferred."),
            ("Riser (upstage center):", "4 m × 2 m × 40 cm high — holds Dawan (DJ table) & Makrem (keys/machines)."),
            ("Setup & soundcheck:", "45–60 min setup  +  60 min soundcheck (15–20 m linecheck, 20 m IEM/RF, 20 m ensemble)."),
            ("Local venue crew:", "Minimum 1 stage manager + 1 FOH/monitor tech + 1 lighting tech ready at load-in."),
        ],
        "p1_s3": "3. BOOKING & TECHNICAL CONTACTS",
        "c1_role": "Booking / Production  ·  Founder / Producer / Project Manager",
        "c1_phone": "FR: +33 6 75 87 17 96   ·   TN: +216 53 188 499",
        "c2_role": "Technical Coordination & FOH Sound Engineer",
        "c2_phone": "TN: +216 22 925 449",
        "notice_title": "IMPORTANT — TRAVELING TEAM CONFIGURATION",
        "notice_body": (
            "This rider covers the compact 6-performer / 8-traveller touring format only. "
            "It replaces all older full-band specifications (no drum kit, bass amp, guitar amp, "
            "percussion rig, or backing-vocal choir). "
            "This document does not confirm date availability — please confirm RF bands, power, "
            "and local supply details during technical advance."
        ),
        # Page 2
        "p2_s1": "4. PA SYSTEM & FOH CONSOLE",
        "pa_left_title": "PA / Sound Reinforcement",
        "pa_left": [
            "3-way stereo system + subwoofers adapted to venue size.",
            "Even coverage across audience (~105 dB SPL peak capability).",
            "FOH position centered in the stereo axis (never side-stage).",
            "Outdoor shows: windscreens required on every microphone.",
        ],
        "pa_right_title": "FOH Console & Control",
        "pa_right": [
            "Digital console: Behringer X32 or higher (≥24 input channels).",
            "5 GHz Wi-Fi access point dedicated to tablet FOH/IEM control.",
            "Adequate aux buses for 6 independent IEM mixes (4 wireless + 2 wired).",
            "All stage cabling, sub-snakes & DIs supplied by organizer.",
        ],
        "p2_s2": "5. INPUT PATCH LIST (17 CHANNELS)",
        "patch_headers": ["Ch", "Source", "Mic / DI", "Stand / Mount", "Notes"],
        "patch_rows": [
            ("1–8", "Dawan — Machines / Backtracks", "8× XLR / DI", "Interface → FOH", "Click/cue confirmed on advance"),
            ("9", "Makrem — Nord Stage L", "DI / XLR", "On riser", "Stereo pair (L)"),
            ("10", "Makrem — Nord Stage R", "DI / XLR", "On riser", "Stereo pair (R)"),
            ("11", "Montassar Jebali — Mezoued", "Shure SM58", "Tall boom stand", "Wired; windscreen if outdoor"),
            ("12", "Tiga Black’na — Lead Rap", "SM58 Wireless", "Tall straight/boom", "Shure or equivalent, fresh batteries"),
            ("13", "Vipa — Lead Rap", "SM58 Wireless", "Tall straight/boom", "Shure or equivalent, fresh batteries"),
            ("14", "El Massi — Lead Rap", "SM58 Wireless", "Tall straight/boom", "Shure or equivalent, fresh batteries"),
            ("15", "Makrem — Talkback (IEM ONLY)", "Mic w/ switch", "Boom stand (riser)", "ONLY to artists’ IEMs — NEVER to PA/FOH"),
            ("16", "Spare Vocal / Guest", "Shure SM58", "Tall boom stand", "Wired standby mic"),
            ("17", "Talkback (FOH ↔ Stage)", "Mic w/ switch", "FOH desk", "For soundcheck & cues"),
        ],
        "patch_note": (
            "IEM routing rule: Click track + Makrem’s talkback (Ch 15) go to ALL 6 on-stage IEMs ONLY — NEVER to PA or wedges. Exact pairing for Ch 1–8 "
            "(Dawan) and Ch 9–10 (Makrem) are confirmed directly with Sofiene Ayari before load-in."
        ),
        "p2_s3": "6. MONITORING — 4 WIRELESS + 2 WIRED IEM + WEDGES",
        "iem_callout_title": "ORGANIZER SUPPLIES 4 WIRELESS + 2 WIRED IEM SYSTEMS",
        "iem_callout": (
            "Individual in-ear monitoring for all 6 performers: 4× wireless IEM systems (transmitters, receivers & "
            "earphones) for the 3 rappers + mezoued, and 2× wired IEM packs (w/ earphones) on the riser for Dawan & "
            "Makrem (Shure / Sennheiser or equivalent). Exact models, local RF bands & stereo/mono confirmed on advance."
        ),
        "out_headers": ["Out", "Mix / Recipient", "Type", "Placement / Notes"],
        "out_rows": [
            ("1", "Tiga Black’na (Lead Rap)", "Wireless IEM", "Downstage — mix + click + Makrem TB"),
            ("2", "Vipa (Lead Rap)", "Wireless IEM", "Downstage — mix + click + Makrem TB"),
            ("3", "El Massi (Lead Rap)", "Wireless IEM", "Downstage — mix + click + Makrem TB"),
            ("4", "Montassar Jebali (Mezoued)", "Wireless IEM", "Downstage — mix + click + Makrem TB"),
            ("5", "Makrem Radhouani (Machines/Keys)", "Wired IEM", "Riser — mix + click + own TB"),
            ("6", "Dawan (Backtrack/Machines)", "Wired IEM", "Riser — mix + click + Makrem TB"),
            ("7–8", "Front Wedges (4× coaxial)", "Backup wedges", "Safety backup / stage energy (2 linked pairs)"),
            ("9–10", "Riser Wedges (2× coaxial)", "Backup wedges", "Upstage backup (Dawan + Makrem)"),
        ],
        # Page 3
        "p3_s1": "7. STAGE PLOT — PREFERRED 8 × 6 M (MIN 6 × 4 M)",
        "audience_lbl": "AUDIENCE  /  FOH CONSOLE ON AXIS",
        "back_lbl": "UPSTAGE  —  BLACK BACKDROP & SIDE LEGS",
        "riser_lbl": "RISER  4 m × 2 m  ·  H 40 cm",
        "dawan_lbl": "DAWAN",
        "dawan_sub": "DJ table (PC) · 8× XLR/DI\n230V · Wired IEM #6 · Wedge",
        "makrem_lbl": "MAKREM",
        "makrem_sub": "Nord + PC high table · 2× DI · TB\n230V · Wired IEM #5 · Wedge",
        "down_roles": [
            ("TIGA", "Lead Rap · WL IEM #1\nWL SM58"),
            ("VIPA", "Lead Rap · WL IEM #2\nWL SM58"),
            ("EL MASSI", "Lead Rap · WL IEM #3\nWL SM58"),
            ("MONTASSAR", "Mezoued · WL IEM #4\nWired SM58"),
        ],
        "wedge_lbl": "4× Front Backup Wedges",
        "legend": [
            ("●", C_RED, "Wireless IEM (×4)"),
            ("■", colors.HexColor("#10b981"), "Wired IEM (×2)"),
            ("▲", colors.HexColor("#f59e0b"), "Backup Wedge"),
            ("⚡", colors.HexColor("#60a5fa"), "230V Power Drop"),
        ],
        "p3_s2": "8. BACKLINE, POWER & EXPLICIT EXCLUSIONS",
        "back_req_title": "Required on Stage (Organizer Supplies)",
        "back_req": [
            "1× sturdy DJ table for Dawan’s PC (~120–150 × 60 cm).",
            "1× Nord Stage 2/3 + stand & 1× small high table (Makrem PC).",
            "6× boom mic stands (3 WL clips + 2 SM58 + 1 Makrem TB).",
            "2× grounded 230V power strips on the riser (clean audio line).",
            "10× DI/XLR lines + 1× TB mic w/ switch (Makrem) + spare batteries.",
        ],
        "back_exc_title": "NOT Required (Excluded from Touring Format)",
        "back_exc": [
            "NO drum kit or acoustic percussion.",
            "NO bass amplifier or guitar amplifier.",
            "NO acoustic piano or extra house keyboards.",
            "NO backing-vocal risers or choir microphones.",
            "Everything runs compact via Dawan + Makrem machines & DIs.",
        ],
        "p3_s3": "9. LIGHTING (SIMPLE FESTIVAL RIG)",
        "light_text": (
            "No GrandMA2 or custom touring floor package required. Please provide a clean venue festival rig: "
            "even warm/cool front wash + rear beams/washes for silhouette & energy + black backdrop and side legs "
            "+ 1× haze machine (if permitted by venue). Quick cue focus with the venue LD takes place during soundcheck."
        ),
        "p3_s4": "10. HOSPITALITY, BACKSTAGE & ADVANCE",
        "hosp_left": [
            "On stage: 12× small still water bottles (room temp) + 6× small black towels.",
            "Backstage: secure, lockable dressing room for 8 travellers.",
        ],
        "hosp_right": [
            "Hospitality: light snacks, fruit, coffee, tea, still water & Wi-Fi.",
            "230V outlets + mirror + hangers in dressing room.",
        ],
        "sig_title": "TECHNICAL ADVANCE & ORGANIZER ACKNOWLEDGEMENT",
        "sig_left": "Venue / Festival  ·  Date  ·  Signature",
        "sig_right": "Advance items: RF bands · Power · Load-in time · Parking",
    },
    "fr": {
        "out": "ERKEZ_HIP_HOP_TRAVELING_TEAM_RIDER_FR_2026.pdf",
        "doc_tag": "FICHE TECHNIQUE  ·  ÉQUIPE EN TOURNÉE",
        "version": "Version 1.4  ·  Décembre 2026",
        "title": "ERKEZ HIP-HOP",
        "subtitle": "Équipe en tournée — Son, Scène, Backline, Lumière & Accueil",
        "page_lbl": "Page {p} sur 3",
        "footer_left": "ERKEZ HIP-HOP  ·  Fiche v1.4 (déc. 2026)",
        "footer_right": "Production DEBO  ·  seddik.kekli@gmail.com",
        "kpis": [
            ("70 MIN", "Durée du concert"),
            ("6 SUR SCÈNE", "Artistes"),
            ("8 VOYAGEURS", "Équipe totale"),
            ("8 × 6 M", "Préféré (6 × 4 m min)"),
        ],
        "p1_s1": "1. ÉQUIPE EN TOURNÉE (8 VOYAGEURS)",
        "lineup_headers": ["#", "Nom", "Rôle / Instrument", "Position", "Besoin technique clé"],
        "lineup_rows": [
            ("1", "Tiga Black’na", "Lead Rap", "Avant-scène", "SM58 sans fil + IEM sans fil"),
            ("2", "Vipa", "Lead Rap", "Avant-scène", "SM58 sans fil + IEM sans fil"),
            ("3", "El Massi", "Lead Rap", "Avant-scène", "SM58 sans fil + IEM sans fil"),
            ("4", "Montassar Jebali", "Mezoued", "Avant-scène", "SM58 filaire + IEM sans fil"),
            ("5", "Makrem Radhouani", "Nord Stage / Claviers", "Estrade (fond)", "Nord + 2× DI + TB + IEM filaire"),
            ("6", "Dawan", "Backtrack / Machines", "Estrade (fond)", "8× XLR/DI + IEM filaire + wedge"),
            ("7", "Sofiene Ayari (Steph)", "Ingénieur son / Régie", "FOH / Scène", "Balances, RF & avance technique"),
            ("8", "Mohamed Seddik Kekli", "Booking / Production", "Hors scène", "Coordination prod & accueil"),
        ],
        "p1_s2": "2. DIMENSIONS SCÉNIQUES, PLANNING & ÉQUIPE LOCALE",
        "stage_bullets": [
            ("Plateau libre préféré :", "8 m large × 6 m profondeur  (minimum jouable : 6 m × 4 m). Sol sombre souhaité."),
            ("Estrade (fond centre) :", "4 m × 2 m × 40 cm de hauteur — pour Dawan (table DJ) et Makrem (machines/claviers)."),
            ("Installation & balances :", "45–60 min d’installation  +  60 min de balances (linecheck, RF/IEM, filage)."),
            ("Personnel local requis :", "Minimum 1 régisseur plateau + 1 tech son FOH/retours + 1 tech lumière prêts à l’arrivée."),
        ],
        "p1_s3": "3. CONTACTS BOOKING & TECHNIQUE",
        "c1_role": "Booking / Production  ·  Fondateur / Producteur / Chef de projet",
        "c1_phone": "FR : +33 6 75 87 17 96   ·   TN : +216 53 188 499",
        "c2_role": "Coordination technique & Ingénieur son FOH",
        "c2_phone": "TN : +216 22 925 449",
        "notice_title": "IMPORTANT — FORMAT ÉQUIPE EN TOURNÉE",
        "notice_body": (
            "Cette fiche couvre uniquement le format compact 6 artistes sur scène / 8 voyageurs. "
            "Elle remplace les anciennes fiches grand plateau (pas de batterie, ni ampli basse/guitare, "
            "ni percussions, ni chœurs). "
            "Ce document ne confirme pas de disponibilité de date — merci de valider bandes RF, alimentation "
            "et matériel local lors de l’avance technique."
        ),
        # Page 2
        "p2_s1": "4. DIFFUSION SON & CONSOLE FOH",
        "pa_left_title": "Système de diffusion (PA)",
        "pa_left": [
            "Système stéréo 3 voies + subs adapté à la jauge.",
            "Couverture homogène du public (~105 dB SPL max).",
            "Régie FOH placée dans l’axe stéréo (jamais en coulisse).",
            "Plein air : bonnettes obligatoires sur tous les micros.",
        ],
        "pa_right_title": "Console FOH & contrôle",
        "pa_right": [
            "Console numérique : Behringer X32 ou supérieur (≥24 entrées).",
            "Point d’accès Wi-Fi 5 GHz dédié au pilotage tablette.",
            "Bus auxiliaires pour 6 mix IEM (4 sans fil + 2 filaires).",
            "Câblage plateau, multipaires et DI fournis par l’organisateur.",
        ],
        "p2_s2": "5. PATCH LIST ENTRÉES (17 CANAUX)",
        "patch_headers": ["Ch", "Source", "Micro / DI", "Pied / Support", "Notes"],
        "patch_rows": [
            ("1–8", "Dawan — Machines / Backtracks", "8× XLR / DI", "Carte son → X32", "Click/cue validé à l’avance"),
            ("9", "Makrem — Nord Stage L", "DI / XLR", "Sur estrade", "Paire stéréo (G)"),
            ("10", "Makrem — Nord Stage R", "DI / XLR", "Sur estrade", "Paire stéréo (D)"),
            ("11", "Montassar Jebali — Mezoued", "Shure SM58", "Grand pied perche", "Filaire ; bonnette si extérieur"),
            ("12", "Tiga Black’na — Lead Rap", "SM58 sans fil", "Grand pied", "Shure ou équiv., piles neuves"),
            ("13", "Vipa — Lead Rap", "SM58 sans fil", "Grand pied", "Shure ou équiv., piles neuves"),
            ("14", "El Massi — Lead Rap", "SM58 sans fil", "Grand pied", "Shure ou équiv., piles neuves"),
            ("15", "Makrem — Talkback (IEM SEUL)", "Micro à switch", "Pied perche (estr.)", "IEM artistes SEUL — JAMAIS façade"),
            ("16", "Micro secours / Invité", "Shure SM58", "Grand pied perche", "Filaire en réserve"),
            ("17", "Talkback (FOH ↔ Scène)", "Micro à switch", "Régie FOH", "Balances & consignes"),
        ],
        "patch_note": (
            "Règle IEM : le click + le talkback de Makrem (Ch 15) vont dans LES 6 IEM uniquement — JAMAIS en façade ni wedges. Routage Ch 1–8 "
            "(Dawan) et 9–10 (Makrem) sont validés directement avec Sofiene Ayari avant le montage."
        ),
        "p2_s3": "6. MONITORING — 4 IEM SANS FIL + 2 FILAIRES + WEDGES",
        "iem_callout_title": "L’ORGANISATEUR FOURNIT 4 IEM SANS FIL + 2 IEM FILAIRES",
        "iem_callout": (
            "Monitoring intra-auriculaire individuel pour les 6 artistes : 4× IEM sans fil (émetteurs, récepteurs & "
            "écouteurs) pour les 3 rappeurs + mezoued, et 2× boîtiers IEM filaires (avec écouteurs) sur l’estrade "
            "pour Dawan & Makrem (Shure / Sennheiser ou équiv.). Bandes RF et stéréo/mono validés à l’avance."
        ),
        "out_headers": ["Out", "Mix / Destinataire", "Type", "Placement / Notes"],
        "out_rows": [
            ("1", "Tiga Black’na (Lead Rap)", "IEM sans fil", "Avant-scène — mix + click + TB Makrem"),
            ("2", "Vipa (Lead Rap)", "IEM sans fil", "Avant-scène — mix + click + TB Makrem"),
            ("3", "El Massi (Lead Rap)", "IEM sans fil", "Avant-scène — mix + click + TB Makrem"),
            ("4", "Montassar Jebali (Mezoued)", "IEM sans fil", "Avant-scène — mix + click + TB Makrem"),
            ("5", "Makrem Radhouani (Machines/Clav.)", "IEM filaire", "Estrade — mix + click + TB perso"),
            ("6", "Dawan (Backtrack/Machines)", "IEM filaire", "Estrade — mix + click + TB Makrem"),
            ("7–8", "Wedges avant-scène (4× coaxiaux)", "Retours secours", "Secours & énergie plateau (2 paires)"),
            ("9–10", "Wedges estrade (2× coaxiaux)", "Retours secours", "Fond scène (Dawan + Makrem)"),
        ],
        # Page 3
        "p3_s1": "7. PLAN DE SCÈNE — PRÉFÉRÉ 8 × 6 M (MIN 6 × 4 M)",
        "audience_lbl": "PUBLIC  /  CONSOLE FOH DANS L’AXE",
        "back_lbl": "FOND DE SCÈNE  —  PENDRILLONS & FOND NOIR",
        "riser_lbl": "ESTRADE  4 m × 2 m  ·  H 40 cm",
        "dawan_lbl": "DAWAN",
        "dawan_sub": "Table DJ (PC) · 8× XLR/DI\n230V · IEM fil. #6 · Wedge",
        "makrem_lbl": "MAKREM",
        "makrem_sub": "Nord + table haute PC · 2× DI · TB\n230V · IEM fil. #5 · Wedge",
        "down_roles": [
            ("TIGA", "Lead Rap · IEM HF #1\nSM58 sans fil"),
            ("VIPA", "Lead Rap · IEM HF #2\nSM58 sans fil"),
            ("EL MASSI", "Lead Rap · IEM HF #3\nSM58 sans fil"),
            ("MONTASSAR", "Mezoued · IEM HF #4\nSM58 filaire"),
        ],
        "wedge_lbl": "4× Retours wedges avant-scène (secours)",
        "legend": [
            ("●", C_RED, "IEM sans fil (×4)"),
            ("■", colors.HexColor("#10b981"), "IEM filaire (×2)"),
            ("▲", colors.HexColor("#f59e0b"), "Wedge secours"),
            ("⚡", colors.HexColor("#60a5fa"), "Prise 230V"),
        ],
        "p3_s2": "8. BACKLINE, ALIMENTATION & EXCLUSIONS",
        "back_req_title": "Matériel requis (fourni par l’organisateur)",
        "back_req": [
            "1× table DJ stable pour PC de Dawan (~120–150 × 60 cm).",
            "1× Nord Stage 2/3 + stand & 1× petite table haute (PC Makrem).",
            "6× pieds perche (3 pinces HF + 2 SM58 + 1 TB Makrem).",
            "2× multiprises 230V à la terre sur l’estrade (ligne son propre).",
            "10× DI/XLR + 1× micro TB à switch (Makrem) + piles neuves.",
        ],
        "back_exc_title": "NON requis (exclus du format tournée)",
        "back_exc": [
            "PAS de batterie ni percussions acoustiques.",
            "PAS d’ampli basse ni d’ampli guitare.",
            "PAS de piano acoustique ni claviers supplémentaires.",
            "PAS d’estrades chœurs ni micros choristes.",
            "Tout passe en compact via Dawan + Makrem & DI.",
        ],
        "p3_s3": "9. LUMIÈRE (KIT FESTIVAL SIMPLE)",
        "light_text": (
            "Aucune console GrandMA2 ni kit de tournée spécifique requis. Merci de prévoir un kit festival simple : "
            "face homogène chaud/froid + contres/beams arrière pour le relief + fond de scène et pendrillons noirs "
            "+ 1× machine à brouillard/haze (si autorisée). Réglage rapide avec le régisseur lumière pendant les balances."
        ),
        "p3_s4": "10. ACCUEIL, LOGES & VALIDATION",
        "hosp_left": [
            "Sur scène : 12× petites bouteilles d’eau (temp. ambiante) + 6× petites serviettes noires.",
            "Loges : salle fermée et sécurisée pour 8 voyageurs.",
        ],
        "hosp_right": [
            "Catering léger : fruits, encas, café, thé, eau plate & Wi-Fi.",
            "Prises 230V + miroir + portants en loge.",
        ],
        "sig_title": "AVANCE TECHNIQUE & VALIDATION ORGANISATEUR",
        "sig_left": "Lieu / Festival  ·  Date  ·  Signature",
        "sig_right": "À valider : bandes RF · Alimentation · Horaire montage · Parking",
    },
}


def wrap_lines(c, text, font, size, max_w):
    words = text.split()
    lines, cur = [], ""
    for w in words:
        test = f"{cur} {w}".strip()
        if c.stringWidth(test, font, size) <= max_w:
            cur = test
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def draw_header(c, t, is_first=False, page_num=1):
    # Top red accent stripe
    c.setFillColor(C_RED)
    c.rect(0, H - 3.2 * mm, W, 3.2 * mm, fill=1, stroke=0)

    if is_first:
        # Clean ivory header band with real DEBO logo
        band_h = 34 * mm
        c.setFillColor(C_BG_SOFT)
        c.rect(0, H - 3.2 * mm - band_h, W, band_h, fill=1, stroke=0)
        c.setStrokeColor(C_BORDER)
        c.setLineWidth(0.6)
        c.line(0, H - 3.2 * mm - band_h, W, H - 3.2 * mm - band_h)

        # Logo on right (1647x881 -> aspect 1.869)
        if os.path.exists(LOGO_PATH):
            lh = 18 * mm
            lw = lh * (1647 / 881)
            c.drawImage(LOGO_PATH, W - MARGIN - lw, H - 3.2 * mm - band_h / 2 - lh / 2,
                        width=lw, height=lh, mask="auto", preserveAspectRatio=True)

        # Red tag + Title
        y_top = H - 12 * mm
        c.setFillColor(C_RED)
        c.setFont("SansBold", 7.8)
        c.drawString(MARGIN, y_top, t["doc_tag"])
        c.setFillColor(C_MUTED)
        c.setFont("Sans", 7.5)
        c.drawString(MARGIN, y_top - 4.2 * mm, t["version"])

        c.setFillColor(C_INK)
        c.setFont("SansBold", 24)
        c.drawString(MARGIN, y_top - 14.5 * mm, t["title"])
        c.setFillColor(C_SLATE)
        c.setFont("Sans", 9.5)
        c.drawString(MARGIN, y_top - 20.5 * mm, t["subtitle"])
        return H - 3.2 * mm - band_h - 6 * mm
    else:
        bar_h = 13 * mm
        c.setFillColor(C_BG_SOFT)
        c.rect(0, H - 3.2 * mm - bar_h, W, bar_h, fill=1, stroke=0)
        c.setStrokeColor(C_BORDER)
        c.setLineWidth(0.5)
        c.line(0, H - 3.2 * mm - bar_h, W, H - 3.2 * mm - bar_h)

        c.setFillColor(C_INK)
        c.setFont("SansBold", 9.5)
        c.drawString(MARGIN, H - 11.5 * mm, f"{t['title']}  —  ")
        off = c.stringWidth(f"{t['title']}  —  ", "SansBold", 9.5)
        c.setFillColor(C_RED)
        c.setFont("SansBold", 8.2)
        c.drawString(MARGIN + off, H - 11.5 * mm, t["doc_tag"])

        c.setFillColor(C_MUTED)
        c.setFont("Sans", 7.8)
        c.drawRightString(W - MARGIN, H - 11.5 * mm, t["page_lbl"].format(p=page_num))
        return H - 3.2 * mm - bar_h - 7 * mm


def draw_footer(c, t, page_num):
    y = 10 * mm
    c.setStrokeColor(C_BORDER)
    c.setLineWidth(0.5)
    c.line(MARGIN, y + 4 * mm, W - MARGIN, y + 4 * mm)
    c.setFillColor(C_MUTED)
    c.setFont("Sans", 7.2)
    c.drawString(MARGIN, y, t["footer_left"])
    c.drawCentredString(W / 2, y, t["page_lbl"].format(p=page_num))
    c.drawRightString(W - MARGIN, y, t["footer_right"])


def draw_section_title(c, y, title):
    c.setFillColor(C_RED)
    c.rect(MARGIN, y - 0.8 * mm, 2.2 * mm, 4.2 * mm, fill=1, stroke=0)
    c.setFillColor(C_INK)
    c.setFont("SansBold", 9.5)
    c.drawString(MARGIN + 4.2 * mm, y, title)
    c.setStrokeColor(C_BORDER)
    c.setLineWidth(0.6)
    c.line(MARGIN, y - 2.6 * mm, W - MARGIN, y - 2.6 * mm)
    return y - 6.5 * mm


def draw_table(c, y, headers, rows, col_widths, row_h=6.6 * mm, font_size=7.7):
    x0 = MARGIN
    # Header
    hdr_h = 6.8 * mm
    c.setFillColor(C_INK)
    c.rect(x0, y - hdr_h, sum(col_widths), hdr_h, fill=1, stroke=0)
    c.setFillColor(C_WHITE)
    c.setFont("SansBold", 7.4)
    cx = x0
    for h_lbl, cw in zip(headers, col_widths):
        c.drawString(cx + 2.2 * mm, y - 4.7 * mm, h_lbl)
        cx += cw
    y -= hdr_h

    for idx, row in enumerate(rows):
        if idx % 2 == 1:
            c.setFillColor(C_BG_SOFT)
            c.rect(x0, y - row_h, sum(col_widths), row_h, fill=1, stroke=0)
        c.setStrokeColor(C_BORDER)
        c.setLineWidth(0.35)
        c.line(x0, y - row_h, x0 + sum(col_widths), y - row_h)

        cx = x0
        for ci, (val, cw) in enumerate(zip(row, col_widths)):
            c.setFillColor(C_RED if ci == 0 else (C_INK if ci == 1 else C_SLATE))
            c.setFont("SansBold" if ci in (0, 1) else "Sans", font_size)
            # Clip gently via wrap if needed
            max_tw = cw - 3.5 * mm
            if c.stringWidth(val, "SansBold" if ci in (0, 1) else "Sans", font_size) > max_tw:
                f = "Sans"
                c.setFont(f, font_size - 0.6)
            c.drawString(cx + 2.2 * mm, y - row_h + 2.2 * mm, val)
            cx += cw
        y -= row_h

    # Outer border
    c.setStrokeColor(C_BORDER)
    c.setLineWidth(0.5)
    c.rect(x0, y, sum(col_widths), hdr_h + len(rows) * row_h, fill=0, stroke=1)
    return y


def draw_stage_plot(c, y_top, t):
    plot_h = 80 * mm
    x = MARGIN
    y_bot = y_top - plot_h

    # Stage backdrop box
    c.setFillColor(C_STAGE)
    c.roundRect(x, y_bot, CONTENT_W, plot_h, 2.5 * mm, fill=1, stroke=0)

    # Subtle grid lines
    c.setStrokeColor(C_STAGE_GRID)
    c.setLineWidth(0.35)
    for gx in range(1, 8):
        px = x + gx * (CONTENT_W / 8.0)
        c.line(px, y_bot + 10 * mm, px, y_top - 8 * mm)
    for gy in range(1, 5):
        py = y_bot + 10 * mm + gy * ((plot_h - 18 * mm) / 5.0)
        c.line(x + 4 * mm, py, x + CONTENT_W - 4 * mm, py)

    # Upstage label
    c.setFillColor(colors.HexColor("#9aa3b2"))
    c.setFont("SansBold", 6.6)
    c.drawCentredString(x + CONTENT_W / 2, y_top - 5.2 * mm, t["back_lbl"])

    # Riser box (4m x 2m centered upstage)
    rw = CONTENT_W * 0.62
    rh = 27 * mm
    rx = x + (CONTENT_W - rw) / 2
    ry = y_top - 10 * mm - rh
    c.setFillColor(C_RISER)
    c.setStrokeColor(colors.HexColor("#525c70"))
    c.setLineWidth(1.0)
    c.roundRect(rx, ry, rw, rh, 1.8 * mm, fill=1, stroke=1)
    c.setFillColor(colors.HexColor("#cbd5e1"))
    c.setFont("SansBold", 6.5)
    c.drawCentredString(rx + rw / 2, ry + rh - 4.3 * mm, t["riser_lbl"])

    # Dawan & Makrem cards on riser
    card_w = rw * 0.43
    card_h = 17.5 * mm
    gap = rw * 0.06
    for idx, (lbl, sub) in enumerate([(t["dawan_lbl"], t["dawan_sub"]), (t["makrem_lbl"], t["makrem_sub"])]):
        bx = rx + (rw - 2 * card_w - gap) / 2 + idx * (card_w + gap)
        by = ry + 3 * mm
        c.setFillColor(C_WHITE)
        c.roundRect(bx, by, card_w, card_h, 1.4 * mm, fill=1, stroke=0)
        c.setFillColor(colors.HexColor("#10b981"))
        c.rect(bx, by + card_h - 1.4 * mm, card_w, 1.4 * mm, fill=1, stroke=0)
        c.setFillColor(C_INK)
        c.setFont("SansBold", 8.2)
        c.drawCentredString(bx + card_w / 2, by + card_h - 6.0 * mm, lbl)
        c.setFillColor(C_SLATE)
        c.setFont("Sans", 6.2)
        for li, ln in enumerate(sub.split("\n")):
            c.drawCentredString(bx + card_w / 2, by + card_h - 10.2 * mm - li * 3.4 * mm, ln)
        # Backup wedge dot
        c.setFillColor(colors.HexColor("#f59e0b"))
        c.polygon if False else None
        wx = bx + card_w / 2
        wy = by - 2.2 * mm
        p = c.beginPath()
        p.moveTo(wx - 2.1 * mm, wy)
        p.lineTo(wx + 2.1 * mm, wy)
        p.lineTo(wx, wy + 2.4 * mm)
        p.close()
        c.drawPath(p, fill=1, stroke=0)
        # 230V lightning badge
        c.setFillColor(colors.HexColor("#60a5fa"))
        c.circle(bx + card_w - 3.2 * mm, by + card_h - 4.4 * mm, 1.6 * mm, fill=1, stroke=0)
        c.setFillColor(C_INK)
        c.setFont("SansBold", 4.7)
        c.drawCentredString(bx + card_w - 3.2 * mm, by + card_h - 5.2 * mm, "V")

    # Downstage 4 performers
    dw = 35 * mm
    dh = 16 * mm
    total_dw = CONTENT_W - 18 * mm
    dgap = (total_dw - 4 * dw) / 3
    dy = y_bot + 21 * mm
    for i, (name, sub) in enumerate(t["down_roles"]):
        dx = x + 9 * mm + i * (dw + dgap)
        c.setFillColor(C_WHITE)
        c.roundRect(dx, dy, dw, dh, 1.4 * mm, fill=1, stroke=0)
        c.setFillColor(C_RED)
        c.circle(dx + 3.8 * mm, dy + dh - 4.2 * mm, 1.7 * mm, fill=1, stroke=0)
        c.setFillColor(C_INK)
        c.setFont("SansBold", 7.8)
        c.drawString(dx + 7.2 * mm, dy + dh - 5.3 * mm, name)
        c.setFillColor(C_SLATE)
        c.setFont("Sans", 6.1)
        for li, ln in enumerate(sub.split("\n")):
            c.drawCentredString(dx + dw / 2, dy + 6.4 * mm - li * 3.2 * mm, ln)

    # 4 Front backup wedges along lip
    for i in range(4):
        wx = x + 9 * mm + i * (dw + dgap) + dw / 2
        wy = y_bot + 11.5 * mm
        c.setFillColor(colors.HexColor("#f59e0b"))
        p = c.beginPath()
        p.moveTo(wx - 4.5 * mm, wy)
        p.lineTo(wx + 4.5 * mm, wy)
        p.lineTo(wx + 2.8 * mm, wy + 3.2 * mm)
        p.lineTo(wx - 2.8 * mm, wy + 3.2 * mm)
        p.close()
        c.drawPath(p, fill=1, stroke=0)
    c.setFillColor(colors.HexColor("#fbbf24"))
    c.setFont("Sans", 6.0)
    c.drawCentredString(x + CONTENT_W / 2, y_bot + 7.6 * mm, t["wedge_lbl"])

    # Audience bar at bottom
    c.setFillColor(C_RED)
    c.rect(x + 2 * mm, y_bot + 1.2 * mm, CONTENT_W - 4 * mm, 4.6 * mm, fill=1, stroke=0)
    c.setFillColor(C_WHITE)
    c.setFont("SansBold", 6.8)
    c.drawCentredString(x + CONTENT_W / 2, y_bot + 2.5 * mm, t["audience_lbl"])

    # Dimension arrows (sides + width)
    c.setFillColor(colors.HexColor("#9aa3b2"))
    c.setFont("MonoBold", 6.2)
    c.drawRightString(x + CONTENT_W - 3.5 * mm, y_top - 40 * mm, "6 m (4 m min)")
    c.drawString(x + 3.5 * mm, y_top - 40 * mm, "8 m (6 m min)")

    # Legend strip just underneath
    ly = y_bot - 5.5 * mm
    lx = x + 2 * mm
    for sym, col, lbl in t["legend"]:
        c.setFillColor(col)
        if sym == "●":
            c.circle(lx + 1.5 * mm, ly + 1.0 * mm, 1.5 * mm, fill=1, stroke=0)
        elif sym == "■":
            c.rect(lx, ly - 0.5 * mm, 3.0 * mm, 3.0 * mm, fill=1, stroke=0)
        elif sym == "▲":
            p = c.beginPath()
            p.moveTo(lx, ly - 0.4 * mm)
            p.lineTo(lx + 3.2 * mm, ly - 0.4 * mm)
            p.lineTo(lx + 1.6 * mm, ly + 2.5 * mm)
            p.close()
            c.drawPath(p, fill=1, stroke=0)
        else:
            c.circle(lx + 1.5 * mm, ly + 1.0 * mm, 1.6 * mm, fill=1, stroke=0)
            c.setFillColor(C_WHITE)
            c.setFont("SansBold", 4.6)
            c.drawCentredString(lx + 1.5 * mm, ly + 0.2 * mm, "V")
        c.setFillColor(C_SLATE)
        c.setFont("Sans", 7.2)
        c.drawString(lx + 5.0 * mm, ly - 0.2 * mm, lbl)
        lx += 36 * mm

    return y_bot - 11 * mm


def build_pdf(lang):
    t = TEXT[lang]
    c = canvas.Canvas(t["out"], pagesize=A4)
    c.setTitle(f"{t['title']} — {t['doc_tag']} (v1.0)")
    c.setAuthor("DEBO Production")

    # ================= PAGE 1 =================
    y = draw_header(c, t, is_first=True, page_num=1)

    # 4 KPI Cards
    gap = 4 * mm
    kw = (CONTENT_W - 3 * gap) / 4
    kh = 17.5 * mm
    for i, (val, lbl) in enumerate(t["kpis"]):
        kx = MARGIN + i * (kw + gap)
        c.setFillColor(C_WHITE)
        c.setStrokeColor(C_BORDER)
        c.setLineWidth(0.7)
        c.roundRect(kx, y - kh, kw, kh, 2 * mm, fill=1, stroke=1)
        c.setFillColor(C_RED)
        c.rect(kx, y - kh, 1.6 * mm, kh, fill=1, stroke=0)
        c.setFillColor(C_INK)
        c.setFont("SansBold", 12.2)
        c.drawString(kx + 4.5 * mm, y - 7.8 * mm, val)
        c.setFillColor(C_MUTED)
        c.setFont("Sans", 7.1)
        c.drawString(kx + 4.5 * mm, y - 13.0 * mm, lbl)
    y -= kh + 8 * mm

    # Section 1: Lineup
    y = draw_section_title(c, y, t["p1_s1"])
    col_w = [9 * mm, 41 * mm, 37 * mm, 30 * mm, CONTENT_W - 117 * mm]
    y = draw_table(c, y, t["lineup_headers"], t["lineup_rows"], col_w, row_h=7.2 * mm, font_size=7.4)
    y -= 8 * mm

    # Section 2: Stage & Schedule
    y = draw_section_title(c, y, t["p1_s2"])
    box_h = 33 * mm
    c.setFillColor(C_BG_SOFT)
    c.setStrokeColor(C_BORDER)
    c.setLineWidth(0.6)
    c.roundRect(MARGIN, y - box_h, CONTENT_W, box_h, 2 * mm, fill=1, stroke=1)
    by = y - 6.8 * mm
    for lead, body in t["stage_bullets"]:
        c.setFillColor(C_RED)
        c.circle(MARGIN + 5.2 * mm, by + 0.9 * mm, 1.0 * mm, fill=1, stroke=0)
        c.setFillColor(C_INK)
        c.setFont("SansBold", 8.0)
        c.drawString(MARGIN + 8.5 * mm, by, lead)
        lw = c.stringWidth(lead + "  ", "SansBold", 8.0)
        c.setFillColor(C_SLATE)
        c.setFont("Sans", 7.9)
        c.drawString(MARGIN + 8.5 * mm + lw, by, body)
        by -= 7.2 * mm
    y -= box_h + 8 * mm

    # Section 3: Contacts (2 crisp cards side by side)
    y = draw_section_title(c, y, t["p1_s3"])
    cw = (CONTENT_W - 5 * mm) / 2
    ch = 27 * mm
    contacts = [
        ("Mohamed Seddik KEKLI", t["c1_role"], t["c1_phone"], "seddik.kekli@gmail.com"),
        ("Sofiene Ayari (Steph)", t["c2_role"], t["c2_phone"], "sofienne.steph@gmail.com"),
    ]
    for i, (nm, role, ph, em) in enumerate(contacts):
        cx = MARGIN + i * (cw + 5 * mm)
        c.setFillColor(C_WHITE)
        c.setStrokeColor(C_BORDER)
        c.setLineWidth(0.7)
        c.roundRect(cx, y - ch, cw, ch, 2 * mm, fill=1, stroke=1)
        c.setFillColor(C_INK)
        c.setFont("SansBold", 10.2)
        c.drawString(cx + 4.5 * mm, y - 7.5 * mm, nm)
        c.setFillColor(C_RED)
        c.setFont("SansBold", 6.6)
        role_lines = wrap_lines(c, role, "SansBold", 6.6, cw - 9 * mm)
        ry_role = y - 12.0 * mm
        for rl in role_lines:
            c.drawString(cx + 4.5 * mm, ry_role, rl)
            ry_role -= 3.2 * mm
        c.setFillColor(C_SLATE)
        c.setFont("Sans", 7.6)
        c.drawString(cx + 4.5 * mm, y - 18.6 * mm, ph)
        c.setFont("Mono", 7.3)
        c.drawString(cx + 4.5 * mm, y - 23.0 * mm, em)
    y -= ch + 8 * mm

    # Important notice banner
    lines = wrap_lines(c, t["notice_body"], "Sans", 7.8, CONTENT_W - 12 * mm)
    nh = 11 * mm + len(lines) * 4.1 * mm
    c.setFillColor(C_RED_SOFT)
    c.setStrokeColor(C_RED_BORDER)
    c.setLineWidth(0.7)
    c.roundRect(MARGIN, y - nh, CONTENT_W, nh, 2 * mm, fill=1, stroke=1)
    c.setFillColor(C_RED)
    c.setFont("SansBold", 7.6)
    c.drawString(MARGIN + 5.5 * mm, y - 6.0 * mm, t["notice_title"])
    c.setFillColor(C_SLATE)
    c.setFont("Sans", 7.8)
    ny = y - 10.8 * mm
    for ln in lines:
        c.drawString(MARGIN + 5.5 * mm, ny, ln)
        ny -= 4.1 * mm

    draw_footer(c, t, 1)
    c.showPage()

    # ================= PAGE 2 =================
    y = draw_header(c, t, is_first=False, page_num=2)

    # Section 4: PA & Console (2 columns)
    y = draw_section_title(c, y, t["p2_s1"])
    cw = (CONTENT_W - 5 * mm) / 2
    bh = 40 * mm
    for i, (ttl, items) in enumerate([(t["pa_left_title"], t["pa_left"]), (t["pa_right_title"], t["pa_right"])]):
        bx = MARGIN + i * (cw + 5 * mm)
        c.setFillColor(C_BG_SOFT)
        c.setStrokeColor(C_BORDER)
        c.setLineWidth(0.6)
        c.roundRect(bx, y - bh, cw, bh, 2 * mm, fill=1, stroke=1)
        c.setFillColor(C_INK)
        c.setFont("SansBold", 8.2)
        c.drawString(bx + 4.5 * mm, y - 6.3 * mm, ttl)
        iy = y - 11.8 * mm
        for it in items:
            c.setFillColor(C_RED)
            c.circle(bx + 5.2 * mm, iy + 0.9 * mm, 0.9 * mm, fill=1, stroke=0)
            c.setFillColor(C_SLATE)
            c.setFont("Sans", 7.3)
            for ln in wrap_lines(c, it, "Sans", 7.3, cw - 11 * mm):
                c.drawString(bx + 8.0 * mm, iy, ln)
                iy -= 3.7 * mm
            iy -= 1.0 * mm
    y -= bh + 8 * mm

    # Section 5: Patch List IN
    y = draw_section_title(c, y, t["p2_s2"])
    pcols = [11 * mm, 53 * mm, 25 * mm, 30 * mm, CONTENT_W - 119 * mm]
    y = draw_table(c, y, t["patch_headers"], t["patch_rows"], pcols, row_h=6.3 * mm, font_size=6.8)
    y -= 4 * mm
    # Advance note
    nlines = wrap_lines(c, t["patch_note"], "Sans", 7.1, CONTENT_W - 8 * mm)
    nh = 3.5 * mm + len(nlines) * 3.7 * mm
    c.setFillColor(C_AMBER_SOFT)
    c.setStrokeColor(colors.HexColor("#ebd099"))
    c.setLineWidth(0.5)
    c.roundRect(MARGIN, y - nh, CONTENT_W, nh, 1.5 * mm, fill=1, stroke=1)
    c.setFillColor(C_AMBER)
    c.setFont("Sans", 7.1)
    ny = y - 4.4 * mm
    for ln in nlines:
        c.drawString(MARGIN + 4 * mm, ny, ln)
        ny -= 3.7 * mm
    y -= nh + 6.5 * mm

    # Section 6: Monitoring
    y = draw_section_title(c, y, t["p2_s3"])
    ilines = wrap_lines(c, t["iem_callout"], "Sans", 7.5, CONTENT_W - 10 * mm)
    ih = 9.5 * mm + len(ilines) * 3.9 * mm
    c.setFillColor(C_RED_SOFT)
    c.setStrokeColor(C_RED_BORDER)
    c.setLineWidth(0.6)
    c.roundRect(MARGIN, y - ih, CONTENT_W, ih, 1.8 * mm, fill=1, stroke=1)
    c.setFillColor(C_RED)
    c.setFont("SansBold", 7.5)
    c.drawString(MARGIN + 5 * mm, y - 5.4 * mm, t["iem_callout_title"])
    c.setFillColor(C_SLATE)
    c.setFont("Sans", 7.5)
    iy = y - 9.7 * mm
    for ln in ilines:
        c.drawString(MARGIN + 5 * mm, iy, ln)
        iy -= 3.9 * mm
    y -= ih + 5 * mm

    ocols = [13 * mm, 56 * mm, 32 * mm, CONTENT_W - 101 * mm]
    y = draw_table(c, y, t["out_headers"], t["out_rows"], ocols, row_h=6.8 * mm, font_size=7.2)

    draw_footer(c, t, 2)
    c.showPage()

    # ================= PAGE 3 =================
    y = draw_header(c, t, is_first=False, page_num=3)

    # Section 7: Stage plot
    y = draw_section_title(c, y, t["p3_s1"])
    y = draw_stage_plot(c, y, t)
    y -= 4 * mm

    # Section 8: Backline & Exclusions (2 columns)
    y = draw_section_title(c, y, t["p3_s2"])
    cw = (CONTENT_W - 5 * mm) / 2
    bh = 48 * mm
    # Required
    c.setFillColor(C_BG_SOFT)
    c.setStrokeColor(C_BORDER)
    c.setLineWidth(0.6)
    c.roundRect(MARGIN, y - bh, cw, bh, 2 * mm, fill=1, stroke=1)
    c.setFillColor(C_INK)
    c.setFont("SansBold", 8.0)
    c.drawString(MARGIN + 4.5 * mm, y - 6.0 * mm, t["back_req_title"])
    iy = y - 11.4 * mm
    for it in t["back_req"]:
        c.setFillColor(colors.HexColor("#10b981"))
        c.circle(MARGIN + 5.2 * mm, iy + 0.9 * mm, 0.95 * mm, fill=1, stroke=0)
        c.setFillColor(C_SLATE)
        c.setFont("Sans", 7.2)
        for ln in wrap_lines(c, it, "Sans", 7.2, cw - 11 * mm):
            c.drawString(MARGIN + 8.0 * mm, iy, ln)
            iy -= 3.7 * mm
        iy -= 1.0 * mm
    # Excluded
    ex = MARGIN + cw + 5 * mm
    c.setFillColor(C_RED_SOFT)
    c.setStrokeColor(C_RED_BORDER)
    c.setLineWidth(0.6)
    c.roundRect(ex, y - bh, cw, bh, 2 * mm, fill=1, stroke=1)
    c.setFillColor(C_RED)
    c.setFont("SansBold", 8.0)
    c.drawString(ex + 4.5 * mm, y - 6.0 * mm, t["back_exc_title"])
    iy = y - 11.4 * mm
    for it in t["back_exc"]:
        c.setFillColor(C_RED)
        c.setFont("SansBold", 7.5)
        c.drawString(ex + 4.3 * mm, iy, "×")
        c.setFillColor(C_SLATE)
        c.setFont("Sans", 7.2)
        for ln in wrap_lines(c, it, "Sans", 7.2, cw - 11 * mm):
            c.drawString(ex + 8.0 * mm, iy, ln)
            iy -= 3.7 * mm
        iy -= 1.0 * mm
    y -= bh + 7 * mm

    # Section 9: Lighting
    y = draw_section_title(c, y, t["p3_s3"])
    llines = wrap_lines(c, t["light_text"], "Sans", 7.6, CONTENT_W - 10 * mm)
    lh = 6 * mm + len(llines) * 4.0 * mm
    c.setFillColor(C_BG_SOFT)
    c.setStrokeColor(C_BORDER)
    c.setLineWidth(0.6)
    c.roundRect(MARGIN, y - lh, CONTENT_W, lh, 2 * mm, fill=1, stroke=1)
    c.setFillColor(C_SLATE)
    c.setFont("Sans", 7.6)
    ly = y - 5.8 * mm
    for ln in llines:
        c.drawString(MARGIN + 5 * mm, ly, ln)
        ly -= 4.0 * mm
    y -= lh + 7 * mm

    # Section 10: Hospitality
    y = draw_section_title(c, y, t["p3_s4"])
    hh = 21 * mm
    c.setFillColor(C_WHITE)
    c.setStrokeColor(C_BORDER)
    c.setLineWidth(0.6)
    c.roundRect(MARGIN, y - hh, CONTENT_W, hh, 2 * mm, fill=1, stroke=1)
    for ci, items in enumerate([t["hosp_left"], t["hosp_right"]]):
        hx = MARGIN + ci * (CONTENT_W / 2) + 4.5 * mm
        hy = y - 6.8 * mm
        for it in items:
            c.setFillColor(C_RED)
            c.circle(hx + 0.9 * mm, hy + 0.9 * mm, 0.9 * mm, fill=1, stroke=0)
            c.setFillColor(C_SLATE)
            c.setFont("Sans", 7.3)
            for ln in wrap_lines(c, it, "Sans", 7.3, CONTENT_W / 2 - 12 * mm):
                c.drawString(hx + 4.0 * mm, hy, ln)
                hy -= 3.8 * mm
            hy -= 1.2 * mm
    y -= hh + 8 * mm

    # Signature / Advance box
    sh = 20 * mm
    c.setFillColor(C_BG_SOFT)
    c.setStrokeColor(C_INK)
    c.setLineWidth(0.7)
    c.roundRect(MARGIN, y - sh, CONTENT_W, sh, 2 * mm, fill=1, stroke=1)
    c.setFillColor(C_INK)
    c.setFont("SansBold", 7.6)
    c.drawString(MARGIN + 5 * mm, y - 5.6 * mm, t["sig_title"])
    c.setStrokeColor(C_MUTED)
    c.setLineWidth(0.5)
    c.line(MARGIN + 5 * mm, y - 13.5 * mm, MARGIN + 88 * mm, y - 13.5 * mm)
    c.setFillColor(C_MUTED)
    c.setFont("Sans", 6.8)
    c.drawString(MARGIN + 5 * mm, y - 17.2 * mm, t["sig_left"])
    c.setFillColor(C_SLATE)
    c.setFont("Sans", 7.0)
    c.drawRightString(W - MARGIN - 5 * mm, y - 13.0 * mm, t["sig_right"])

    draw_footer(c, t, 3)
    c.save()
    print("Generated:", t["out"], f"({os.path.getsize(t['out']):,} bytes)")


if __name__ == "__main__":
    build_pdf("en")
    build_pdf("fr")
