#!/usr/bin/env python3
"""
Génère les deux PDF d'ÉTATS CHROMATIQUES (Ali Elhajjej × Marwen Abouda / Marwen Blue) :

  docs/EPK_ETATS_CHROMATIQUES_2027.pdf      — EPK professionnel, 6 pages
  docs/ETATS_CHROMATIQUES_DOSSIER_2027.pdf  — dossier de résidence, 8 pages

Mise en page 100 % vectorielle (ReportLab, Helvetica base-14) : aucune dépendance
réseau, aucune police à installer, sortie imprimable A4.

Usage : python3 tools/build_etats_chromatiques_pdf.py
"""

from __future__ import annotations

from pathlib import Path

from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.pdfgen import canvas

ROOT = Path(__file__).resolve().parent.parent
OUT_EPK = ROOT / "docs" / "archive" / "EPK_6P_2027.pdf"
OUT_DOSSIER = ROOT / "docs" / "archive" / "DOSSIER_8P_2027.pdf"

# --------------------------------------------------------------------------- #
# Design system
# --------------------------------------------------------------------------- #
INK = HexColor("#101014")
INK_SOFT = HexColor("#48484F")
GREY = HexColor("#8B8B95")
RULE = HexColor("#D9D9D4")
PAPER = HexColor("#FCFCFA")
CARD = HexColor("#F3F2ED")
WHITE = HexColor("#FFFFFF")

# Palette « bleu nuit & os » : une famille froide (nuit -> brume) + un os chaud en accent.
# Aucune lecture arc-en-ciel : c'est une echelle de valeurs, pas cinq teintes distinctes.
BANDS = [
    HexColor("#0E1626"),  # 01 nuit
    HexColor("#22344A"),  # 02 encre bleue
    HexColor("#3E5A78"),  # 03 ardoise
    HexColor("#6F8BA6"),  # 04 brume
    HexColor("#B9AC8F"),  # 05 os (accent unique)
]

# Sur fond noir, l'échelle est inversée pour rester lisible (les tons sombres disparaîtraient).
COVER_BANDS = [
    HexColor("#EFEADD"),
    HexColor("#CFC7B6"),
    HexColor("#A9BACB"),
    HexColor("#7A93AC"),
    HexColor("#B9AC8F"),
]

PAGE_W, PAGE_H = A4
M = 56.0
TOP = PAGE_H - 104
CONTENT_W = PAGE_W - 2 * M

# --------------------------------------------------------------------------- #
# Primitives
# --------------------------------------------------------------------------- #


def wrap(text: str, font: str, size: float, width: float) -> list[str]:
    out: list[str] = []
    for para in text.split("\n"):
        ligne = ""
        for mot in para.split():
            essai = f"{ligne} {mot}".strip()
            if stringWidth(essai, font, size) <= width or not ligne:
                ligne = essai
            else:
                out.append(ligne)
                ligne = mot
        out.append(ligne)
    return out


def block_h(text: str, font: str, size: float, leading: float, width: float) -> float:
    return len(wrap(text, font, size, width)) * leading


def text_block(
    c: canvas.Canvas,
    x: float,
    y: float,
    width: float,
    text: str,
    *,
    font: str = "Helvetica",
    size: float = 9.4,
    leading: float = 14.6,
    color=INK,
    align: str = "left",
) -> float:
    c.setFillColor(color)
    c.setFont(font, size)
    for ligne in wrap(text, font, size, width):
        if align == "center":
            c.drawCentredString(x + width / 2, y, ligne)
        else:
            c.drawString(x, y, ligne)
        y -= leading
    return y - 1


def eyebrow(c, x, y, label, color=GREY, size=7.0):
    c.setFillColor(color)
    c.setFont("Helvetica-Bold", size)
    c.drawString(x, y, label.upper())


def h1(c, x, y, text, size=26, color=INK, leading=None):
    leading = leading or size * 1.08
    c.setFillColor(color)
    c.setFont("Helvetica-Bold", size)
    for ligne in wrap(text, "Helvetica-Bold", size, CONTENT_W):
        c.drawString(x, y, ligne)
        y -= leading
    return y


def rule(c, x, y, width, color=RULE, weight=0.7):
    c.setStrokeColor(color)
    c.setLineWidth(weight)
    c.line(x, y, x + width, y)


def kv_rows(c, x, y, width, rows, *, label_w=112, size=8.8, gap=6.6, leading=12.8):
    """Tableau clé / valeur ; renvoie le y suivant."""
    for label, valeur in rows:
        c.setFillColor(INK)
        c.setFont("Helvetica-Bold", 8.5)
        c.drawString(x, y, label)
        y = text_block(c, x + label_w, y, width - label_w, valeur,
                       size=size, leading=leading, color=INK_SOFT) - gap
    return y


def bullets(c, x, y, width, items, *, color, size=8.9, leading=12.8, gap=3.4):
    for item in items:
        c.setFillColor(color)
        c.rect(x, y + 1.8, 3.2, 3.2, stroke=0, fill=1)
        y = text_block(c, x + 12, y, width - 12, item, size=size, leading=leading) - gap
    return y


def band_strip(c, y, height=3.4):
    """Bande chromatique horizontale pleine largeur."""
    for i, bande in enumerate(BANDS):
        c.setFillColor(bande)
        c.rect(M + i * 26, y, 21, height, stroke=0, fill=1)


# --------------------------------------------------------------------------- #
# Habillage
# --------------------------------------------------------------------------- #


def page_frame(c, running, numero, footer=True):
    c.setFillColor(PAPER)
    c.rect(0, 0, PAGE_W, PAGE_H, stroke=0, fill=1)
    eyebrow(c, M, PAGE_H - 46, running, GREY, 6.8)
    c.setFillColor(GREY)
    c.setFont("Helvetica", 6.8)
    c.drawRightString(PAGE_W - M, PAGE_H - 46, numero)
    rule(c, M, PAGE_H - 58, CONTENT_W)
    if footer:
        rule(c, M, 46, CONTENT_W)
        c.setFillColor(GREY)
        c.setFont("Helvetica", 6.4)
        c.drawString(M, 34, "ÉTATS CHROMATIQUES  ·  Ali Elhajjej × Marwen Abouda  ·  production DEBO, Tunis")
        c.drawRightString(PAGE_W - M, 34, "2027")


def bottom_band(c, titre, corps, hauteur=108.0):
    """Bandeau sombre ancré en bas : remplit la page et signe le document."""
    c.setFillColor(INK)
    c.rect(0, 0, PAGE_W, hauteur, stroke=0, fill=1)
    for i, bande in enumerate(BANDS):
        c.setFillColor(bande)
        c.rect(M + i * 22, hauteur - 3, 17, 3, stroke=0, fill=1)
    c.setFillColor(HexColor("#9C9CA6"))
    c.setFont("Helvetica-Bold", 6.8)
    c.drawString(M, hauteur - 26, titre.upper())
    text_block(c, M, hauteur - 44, CONTENT_W, corps,
               size=8.6, leading=12.6, color=HexColor("#D8D8DE"))
    c.setFillColor(HexColor("#6E6E7A"))
    c.setFont("Helvetica", 6.2)
    c.drawString(M, 14, "ÉTATS CHROMATIQUES  ·  Ali Elhajjej × Marwen Abouda  ·  production DEBO, Tunis")
    c.drawRightString(PAGE_W - M, 14, "2027")


def cover(c, *, kicker, titre_1, titre_2, sous_titre, pied_gauche, pied_droit):
    c.setFillColor(INK)
    c.rect(0, 0, PAGE_W, PAGE_H, stroke=0, fill=1)

    # colonnes chromatiques à droite, cadrées sur le bloc titre
    x_bars = PAGE_W - M - 44
    for i, bande in enumerate(COVER_BANDS):
        c.setFillColor(bande)
        c.rect(x_bars + i * 9, 300, 4.5, 300, stroke=0, fill=1)

    eyebrow(c, M, PAGE_H - 74, kicker, HexColor("#9C9CA6"), 7.2)

    size = 47
    y = 520
    c.setFillColor(WHITE)
    c.setFont("Helvetica-Bold", size)
    c.drawString(M, y, titre_1)
    c.drawString(M, y - size * 1.06, titre_2)

    y -= size * 1.06 + 34
    for i, bande in enumerate(COVER_BANDS):
        c.setFillColor(bande)
        c.rect(M + i * 26, y, 21, 5, stroke=0, fill=1)

    text_block(c, M, y - 32, 330, sous_titre, size=12.0, leading=17.6, color=HexColor("#CFCFD6"))

    rule(c, M, 168, CONTENT_W, HexColor("#2E2E36"))
    c.setFillColor(HexColor("#9C9CA6"))
    c.setFont("Helvetica", 7.4)
    c.drawString(M, 146, pied_gauche)
    c.drawRightString(PAGE_W - M, 146, pied_droit)
    c.showPage()


# --------------------------------------------------------------------------- #
# Contenus
# --------------------------------------------------------------------------- #
AXES = [
    ("01", "La couleur comme langage psychologique",
     "La couleur est traitée comme une condition changeante plutôt que comme un code fixe : "
     "sa capacité à évoquer, contredire et transformer la perception émotionnelle."),
    ("02", "Le son comme architecture émotionnelle",
     "Fréquences, rythmes, silences, bruits, voix et textures musicales comme expressions possibles "
     "des états psychologiques ; le son façonne l'atmosphère et le comportement physique de l'espace."),
    ("03", "Le corps comme instrument visuel",
     "Mouvement, geste, tension physique et relations spatiales comme moyens de traduire des "
     "expériences intérieures ; le corps est terrain de recherche et médium de transformation."),
    ("04", "La lumière et l'image comme environnements",
     "Lumière, vidéomapping et image numérique construisent des environnements visuels changeants "
     "qui interagissent avec les interprètes, les objets et l'architecture."),
    ("05", "L'espace comme expérience émotionnelle",
     "La manière dont un environnement influence la perception, l'atmosphère et la relation du public "
     "à une expérience artistique ; l'espace est une composante active de la recherche."),
]

QUESTIONS = [
    "Comment l'anxiété pourrait-elle être traduite en texture sonore, rythme ou fréquence ?",
    "La mélancolie peut-elle devenir une qualité de mouvement ou une condition lumineuse particulière ?",
    "À quoi ressemble la joie lorsqu'elle est détachée de ses représentations visuelles habituelles ?",
    "Un public peut-il éprouver une atmosphère émotionnelle sans qu'on lui dise ce qu'il doit ressentir ?",
    "Comment la couleur, le son, le corps et l'architecture se transforment-ils réunis dans un même espace ?",
]

ALI = (
    "Artiste pluridisciplinaire basé à Tunis. Théâtre physique, mouvement, écriture, poésie et "
    "performance. Formé à l'Institut supérieur d'art dramatique de Tunis (2016), il enseigne le théâtre "
    "depuis 2021 et accompagne la résidence Darna Art. Une quinzaine d'œuvres publiques présentées, dont "
    "C9.H13.NO3 (Espace DARNA, Tunis, décembre 2026), Tales of Small Tragedies et Althaqafa."
)
MARWEN = (
    "Scénographe, artiste visuel, compositeur et performeur. Sa pratique relie espace, lumière, image et "
    "son : direction artistique, scénographie, composition et vidéo, notamment dans PHOSPHENES. Il conçoit "
    "les environnements dans lesquels le corps et le son se rencontrent."
)


def questions_card(c, x, y, width):
    h = 30 + sum(block_h(q, "Helvetica", 9.0, 12.8, width - 46) for q in QUESTIONS) + 6 * len(QUESTIONS)
    c.setFillColor(CARD)
    c.roundRect(x, y - h, width, h, 3, stroke=0, fill=1)
    eyebrow(c, x + 16, y - 20, "Questions de recherche", INK_SOFT, 6.8)
    yy = y - 38
    for q in QUESTIONS:
        c.setFillColor(BANDS[0])
        c.rect(x + 16, yy + 1.8, 3.2, 3.2, stroke=0, fill=1)
        yy = text_block(c, x + 26, yy, width - 46, q, size=9.0, leading=12.8) - 6
    return y - h


def axes_cards(c, x, y, width, *, card_h=None, gap=10):
    for (num, titre, corps), bande in zip(AXES, BANDS):
        if card_h is None:
            corps_h = block_h(corps, "Helvetica", 8.8, 12.6, width - 78)
            h = 44 + corps_h
        else:
            h = card_h
        c.setFillColor(CARD)
        c.roundRect(x, y - h, width, h, 3, stroke=0, fill=1)
        c.setFillColor(bande)
        c.rect(x, y - h, 4.5, h, stroke=0, fill=1)
        c.setFillColor(bande)
        c.setFont("Helvetica-Bold", 16)
        c.drawString(x + 20, y - 26, num)
        c.setFillColor(INK)
        c.setFont("Helvetica-Bold", 10.4)
        c.drawString(x + 58, y - 24, titre)
        text_block(c, x + 58, y - 40, width - 78, corps, size=8.8, leading=12.6, color=INK_SOFT)
        y -= h + gap
    return y + gap


def timeline(c, x, y, width, items, *, label_w=96):
    """Frise horizontale ; items = [(année, libellé)]."""
    line_y = y - 26
    c.setStrokeColor(RULE)
    c.setLineWidth(0.8)
    c.line(x, line_y, x + width, line_y)
    step = width / max(1, len(items) - 1)
    for i, (annee, libelle) in enumerate(items):
        px = x + i * step
        dernier = i == len(items) - 1
        c.setFillColor(BANDS[i % 5])
        c.circle(px, line_y, 3.6, stroke=0, fill=1)
        c.setFillColor(INK)
        c.setFont("Helvetica-Bold", 8.6)
        if dernier:
            c.drawRightString(px, line_y + 12, annee)
        else:
            c.drawString(px - 2, line_y + 12, annee)
        largeur = step - 10 if not dernier else step - 62
        if dernier:
            c.setFillColor(INK_SOFT)
            c.setFont("Helvetica", 7.6)
            lignes = wrap(libelle, "Helvetica", 7.6, largeur)
            yy = line_y - 16
            for ligne in lignes:
                c.drawRightString(px, yy, ligne)
                yy -= 10.4
        else:
            text_block(c, px - 2, line_y - 16, largeur, libelle,
                       size=7.6, leading=10.4, color=INK_SOFT)
    return line_y - 60


# --------------------------------------------------------------------------- #
# EPK
# --------------------------------------------------------------------------- #
def build_epk():
    c = canvas.Canvas(str(OUT_EPK), pagesize=A4)
    c.setTitle("États Chromatiques — EPK 2027")
    c.setAuthor("DEBO Booking — Ali Elhajjej × Marwen Abouda")
    c.setSubject("EPK — recherche interdisciplinaire émotions, couleurs, son et corps, 2027")

    cover(c, kicker="EPK · Dossier de présentation · 2027",
          titre_1="ÉTATS", titre_2="CHROMATIQUES",
          sous_titre="Une recherche interdisciplinaire sur les relations entre émotions, couleurs, son et corps.",
          pied_gauche="Ali Elhajjej  ×  Marwen Abouda (Marwen Blue)",
          pied_droit="DEBO Booking · Tunis")

    # ---------------- p2 : le projet
    page_frame(c, "01 — Le projet", "2 / 6")
    y = TOP
    y = h1(c, M, y, "Un langage commun\npour l'invisible")
    y -= 14
    y = text_block(c, M, y, CONTENT_W,
                   "ÉTATS CHROMATIQUES explore la manière dont des états psychologiques intérieurs peuvent "
                   "devenir des expériences sensorielles, spatiales et performatives. Le projet ne cherche "
                   "pas à illustrer les émotions ni à attribuer un sens fixe à une couleur : il les considère "
                   "comme des états complexes, changeants et parfois contradictoires.",
                   size=10.4, leading=16.6)
    y -= 6
    y = text_block(c, M, y, CONTENT_W,
                   "Deux pratiques se rencontrent — le corps et l'écriture d'un côté, l'espace, la lumière et "
                   "le son de l'autre — et se laissent transformer l'une par l'autre. Le travail se déroule "
                   "comme un laboratoire ouvert où chaque médium influence les autres, sans imposer trop tôt "
                   "une esthétique unifiée.",
                   size=9.5, leading=15.0, color=INK_SOFT)
    y -= 22
    y = questions_card(c, M, y, CONTENT_W) - 24
    eyebrow(c, M, y, "En une page", GREY, 6.8)
    y -= 18
    y = kv_rows(c, M, y, CONTENT_W, [
        ("Format", "Recherche et développement → forme performative, 2027"),
        ("Durée visée", "≈ 40 minutes, adaptable au lieu"),
        ("Disciplines", "Théâtre physique · musique expérimentale · lumière · vidéomapping · arts visuels"),
        ("Équipe", "2 artistes (plateau et dispositif)"),
        ("Production", "DEBO, Tunis — production déléguée et accompagnement"),
        ("Langues", "Sans texte dominant · surtitres EN/FR possibles"),
    ], gap=7.2)
    y -= 6
    rule(c, M, y, CONTENT_W)
    y -= 30
    eyebrow(c, M, y, "Le projet en trois mots", GREY, 6.8)
    y -= 28
    trois = [
        ("États", "Ce qui se traverse : anxiété, mélancolie, joie, et les passages entre eux."),
        ("Médiums", "Couleur, son, corps, lumière, image — mis en relation plutôt qu'en illustration."),
        ("Expérience", "Ce que le public ressent, sans qu'on lui nomme ce qu'il doit ressentir."),
    ]
    col3 = (CONTENT_W - 24) / 3
    for i, (mot, definition) in enumerate(trois):
        x = M + i * (col3 + 12)
        c.setFillColor(BANDS[i * 2])
        c.rect(x, y + 8, 2.6, 16, stroke=0, fill=1)
        c.setFillColor(INK)
        c.setFont("Helvetica-Bold", 11.4)
        c.drawString(x + 12, y + 10, mot)
        text_block(c, x + 12, y - 8, col3 - 12, definition, size=8.2, leading=11.8, color=INK_SOFT)
    bottom_band(c, "Ce que le public voit",
                "Aucun récit, aucun personnage, aucun texte à lire : la couleur, la lumière, le son et le "
                "corps portent seuls la progression. Le public traverse des atmosphères sans qu'on lui "
                "dise ce qu'il doit ressentir.")
    c.showPage()

    # ---------------- p3 : les cinq axes
    page_frame(c, "02 — Axes de recherche", "3 / 6")
    y = TOP
    y = h1(c, M, y, "Cinq dimensions\ninterconnectées")
    y -= 20
    bas = 196.0                      # haut du bandeau « croisements »
    dispo = y - bas
    card_h = (dispo - 4 * 10) / 5
    axes_cards(c, M, y, CONTENT_W, card_h=card_h, gap=10)
    c.setFillColor(CARD)
    c.roundRect(M, 118, CONTENT_W, 62, 3, stroke=0, fill=1)
    eyebrow(c, M + 16, 160, "Croisements expérimentés", INK_SOFT, 6.8)
    text_block(c, M + 16, 142, CONTENT_W - 32,
               "mouvement → son   ·   son → image   ·   couleur → corps   ·   lumière → perception   ·   "
               "projection → performance",
               size=9.6, leading=13, color=INK)
    c.showPage()

    # ---------------- p4 : les artistes
    page_frame(c, "03 — Les artistes", "4 / 6")
    y = TOP
    y = h1(c, M, y, "Deux pratiques,\nun même laboratoire")
    y -= 14
    col = (CONTENT_W - 30) / 2
    fins = []
    for i, (nom, sous, bio) in enumerate([
        ("Ali Elhajjej", "Corps · dramaturgie · écriture · performance", ALI),
        ("Marwen Abouda", "Scénographie · lumière · image · son", MARWEN),
    ]):
        x = M + i * (col + 30)
        c.setFillColor(BANDS[0] if i == 0 else BANDS[4])
        c.rect(x, y - 6, 3.2, 34, stroke=0, fill=1)
        c.setFillColor(INK)
        c.setFont("Helvetica-Bold", 13.5)
        c.drawString(x + 14, y + 14, nom)
        eyebrow(c, x + 14, y - 2, sous, INK_SOFT, 6.4)
        fins.append(text_block(c, x + 14, y - 26, col - 14, bio,
                               size=8.8, leading=13.2, color=INK_SOFT))

    y = min(fins) - 24
    rule(c, M, y, CONTENT_W)

    # rôles
    y -= 28
    eyebrow(c, M, y, "Rôles sur la création", GREY, 6.8)
    y -= 20
    y = kv_rows(c, M, y, CONTENT_W, [
        ("Ali Elhajjej", "corps et présence scénique, dramaturgie, écriture, matière verbale."),
        ("Marwen Abouda", "scénographie, dispositif lumière et vidéo, environnement sonore, espace."),
        ("DEBO", "production déléguée : administration, répétitions à Tunis, coordination des tournées."),
    ], label_w=108, gap=6.0)

    # repères
    y -= 24
    eyebrow(c, M, y, "Repères", GREY, 6.8)
    y -= 4
    timeline(c, M, y, CONTENT_W, [
        ("2016", "Institut supérieur d'art dramatique de Tunis"),
        ("2021", "Enseignement du théâtre — Eskifa Arts"),
        ("2026", "C9.H13.NO3 · PHOSPHENES"),
    ])
    c.setFillColor(BANDS[4])
    c.setFont("Helvetica-Bold", 8.0)
    c.drawRightString(PAGE_W - M, y - 52, "→  2027  ·  ÉTATS CHROMATIQUES — création")

    # sélection de travaux
    y = 214.0
    eyebrow(c, M, y, "Sélection de travaux", GREY, 6.8)
    y -= 20
    travaux = [
        ("C9.H13.NO3", "2026 · théâtre physique, Tunis", BANDS[0]),
        ("Tales of Small Tragedies", "théâtre et écriture scénique", BANDS[1]),
        ("PHOSPHENES", "installation, lumière et son", BANDS[4]),
    ]
    col3 = (CONTENT_W - 24) / 3
    for i, (titre, sous, bande) in enumerate(travaux):
        x = M + i * (col3 + 12)
        c.setFillColor(bande)
        c.rect(x, y + 4, 2.4, 14, stroke=0, fill=1)
        c.setFillColor(INK)
        c.setFont("Helvetica-Bold", 9.2)
        c.drawString(x + 12, y + 5, titre)
        text_block(c, x + 12, y - 10, col3 - 12, sous, size=7.8, leading=11, color=INK_SOFT)

    bottom_band(c, "Documents joints au dossier de candidature",
                "CV complets, portfolio et extraits vidéo (YouTube / Vimeo). Visuels haute définition et "
                "fiche technique détaillée sur demande.", hauteur=92)
    c.showPage()

    # ---------------- p5 : forme & technique
    page_frame(c, "04 — Forme & technique", "5 / 6")
    y = TOP
    y = h1(c, M, y, "Ce que la résidence\nproduit")
    y -= 14
    y = text_block(c, M, y, CONTENT_W,
                   "Une forme performative d'environ quarante minutes, construite en trois mouvements. "
                   "Trois états sont traversés — l'anxiété, la mélancolie, la joie — sans récit, sans "
                   "personnage et sans texte explicatif. Le dispositif est volontairement léger : deux "
                   "interprètes, une table, un mur de projection, un contrôle lumière et un contrôle son.",
                   size=9.6, leading=15.2)
    y -= 24
    # trois mouvements
    col = (CONTENT_W - 24) / 3
    labels = [("I", "Anxiété", "densité, saturation, rythmes courts", BANDS[0]),
              ("II", "Mélancolie", "ralenti, basses fréquences, lumière rasante", BANDS[1]),
              ("III", "Joie", "ouverture, blanc, montée harmonique", BANDS[2])]
    for i, (num, titre, desc, bande) in enumerate(labels):
        x = M + i * (col + 12)
        c.setFillColor(CARD)
        c.roundRect(x, y - 86, col, 86, 3, stroke=0, fill=1)
        c.setFillColor(bande)
        c.rect(x, y - 86, col, 3.4, stroke=0, fill=1)
        c.setFillColor(GREY)
        c.setFont("Helvetica-Bold", 7.4)
        c.drawString(x + 14, y - 22, f"MOUVEMENT {num}")
        c.setFillColor(INK)
        c.setFont("Helvetica-Bold", 12)
        c.drawString(x + 14, y - 42, titre)
        text_block(c, x + 14, y - 58, col - 28, desc, size=8.2, leading=11.6, color=INK_SOFT)
    y -= 86 + 26
    eyebrow(c, M, y, "Besoins techniques (version de travail)", GREY, 6.8)
    y -= 20
    y = kv_rows(c, M, y, CONTENT_W, [
        ("Plateau", "5 × 4 m minimum · sol noir · mur ou écran de projection"),
        ("Son", "diffusion stéréo + caisson de basses · 2 entrées micro si version parlée"),
        ("Vidéo", "1 vidéoprojecteur haute luminosité · 1 ordinateur de contrôle"),
        ("Lumière", "face crue · néons froids · contre-jours · lumière contrôlable en salle"),
        ("Mobilier", "1 table · 2 chaises, fournies sur place"),
        ("Temps", "montage 2 h · démontage 1 h · 1 répétition technique souhaitée"),
        ("Équipe en tournée", "2 personnes"),
    ], label_w=108)

    # deux formats de présentation
    rule(c, M, 352, CONTENT_W)
    eyebrow(c, M, 330, "Deux formats de présentation", GREY, 6.8)
    formats = [
        ("Forme complète", "≈ 40 min", "Trois mouvements, noir complet, jauge 40 à 150 personnes.", BANDS[0]),
        ("Format court", "≈ 20 min", "Un seul état traversé + bord de scène ; adapté aux lieux non équipés.", BANDS[1]),
    ]
    colf = (CONTENT_W - 14) / 2
    for i, (titre, duree, desc, bande) in enumerate(formats):
        x = M + i * (colf + 14)
        c.setFillColor(CARD)
        c.roundRect(x, 214, colf, 92, 3, stroke=0, fill=1)
        c.setFillColor(bande)
        c.rect(x, 302.6, colf, 3.4, stroke=0, fill=1)
        c.setFillColor(INK)
        c.setFont("Helvetica-Bold", 11)
        c.drawString(x + 14, 282, titre)
        c.setFillColor(GREY)
        c.setFont("Helvetica-Bold", 7.2)
        c.drawRightString(x + colf - 14, 282, duree.upper())
        text_block(c, x + 14, 264, colf - 28, desc, size=8.2, leading=11.8, color=INK_SOFT)

    # demandes au lieu
    eyebrow(c, M, 190, "Ce que nous demandons au lieu", GREY, 6.8)
    y2 = 172
    demandes = [
        "Un espace de travail de 2 à 4 semaines, fractionnables, avec accès permanent au plateau.",
        "Un mur de projection et un accès à la salle en lumière contrôlée.",
        "Un regard extérieur : une personne du lieu pour suivre deux ou trois étapes du travail.",
    ]
    for d in demandes:
        c.setFillColor(BANDS[4])
        c.rect(M, y2 + 1.8, 3.2, 3.2, stroke=0, fill=1)
        text_block(c, M + 12, y2, CONTENT_W - 12, d, size=8.4, leading=12.2, color=INK_SOFT)
        y2 -= 18

    bottom_band(c, "Public & jauge",
                "Tout public · jauge adaptable de 40 à 150 personnes · version courte de 20 minutes et "
                "atelier de médiation possibles.", hauteur=92)
    c.showPage()

    # ---------------- p6 : calendrier & contact
    page_frame(c, "05 — Calendrier & contact", "6 / 6")
    y = TOP
    y = h1(c, M, y, "Calendrier 2027")
    y -= 26

    jalons = [
        ("Janv. — févr.", "Écriture des protocoles d'expérimentation ; premiers tests lumière et son à Tunis.", BANDS[0]),
        ("Mars — juin", "Résidences de recherche et étapes de travail, à Tunis et en Europe.", BANDS[1]),
        ("Juil. — sept.", "Phase finale : composition de la forme, montage du dispositif, filages complets.", BANDS[3]),
        ("Oct. — nov.", "Résidence de finition et première.", BANDS[4]),
    ]
    pas = 84.0
    haut = y
    bas_frise = haut - (len(jalons) - 1) * pas
    c.setStrokeColor(RULE)
    c.setLineWidth(0.8)
    c.line(M + 1.6, haut, M + 1.6, bas_frise)
    for i, (quand, quoi, bande) in enumerate(jalons):
        yy = haut - i * pas
        c.setFillColor(bande)
        c.circle(M + 1.6, yy, 4.2, stroke=0, fill=1)
        c.setFillColor(INK)
        c.setFont("Helvetica-Bold", 11.0)
        c.drawString(M + 22, yy - 4, quand)
        text_block(c, M + 22, yy - 24, CONTENT_W - 22, quoi, size=8.8, leading=12.6, color=INK_SOFT)

    # contact
    y = bas_frise - 52
    rule(c, M, y, CONTENT_W)
    y -= 28
    eyebrow(c, M, y, "Contact & production", GREY, 6.8)
    y -= 24
    y = text_block(c, M, y, CONTENT_W,
                   "DEBO — association culturelle fondée à Tunis en 2012\n"
                   "Production déléguée · booking · coordination",
                   size=9.4, leading=14.6)
    y -= 10
    kv_rows(c, M, y, CONTENT_W, [
        ("Production", "Mohamed Seddik Kekli — DEBO Booking"),
        ("Email", "seddik.kekli@gmail.com"),
        ("Artistes", "lelectron77@gmail.com · mma.marwen@gmail.com"),
        ("Basés à", "Tunis, Tunisie"),
    ], label_w=108, gap=8.4)

    bottom_band(c, "Disponibilités 2027",
                "Résidence de recherche : 2 à 4 semaines, fractionnables. Création et première : "
                "automne 2027. Fiche technique complète, visuels HD et extraits vidéo sur demande.")
    c.showPage()
    c.save()
    print(f"OK  {OUT_EPK.relative_to(ROOT)}  ({OUT_EPK.stat().st_size // 1024} Ko)")


# --------------------------------------------------------------------------- #
# DOSSIER
# --------------------------------------------------------------------------- #
PHASES = [
    ("01", "Exploration", "Établir un champ de recherche commun",
     "Échange de références artistiques ; cartographie des associations émotionnelles et sensorielles ; "
     "élaboration d'un vocabulaire commun de questions."),
    ("02", "Expérimentation", "Tester les médiums séparément",
     "Partitions de mouvement ; esquisses sonores ; études chromatiques ; essais lumière ; premières "
     "expérimentations de projection."),
    ("03", "Dialogue interdisciplinaire", "Mettre les médiums en relation",
     "Associer mouvement et son, couleur et geste, image et architecture ; tester des combinaisons inattendues."),
    ("04", "Recherche spatiale", "Explorer l'environnement",
     "Tester les projections, les positions de lumière, les configurations du public et la relation des "
     "corps à l'espace."),
    ("05", "Synthèse", "Dégager des pistes",
     "Revenir sur les découvertes ; sélectionner les matériaux prometteurs ; documenter les pistes de "
     "développement futur."),
]


def build_dossier():
    c = canvas.Canvas(str(OUT_DOSSIER), pagesize=A4)
    c.setTitle("États Chromatiques — Proposition de résidence 2027")
    c.setAuthor("Ali Elhajjej × Marwen Abouda — DEBO")
    c.setSubject("Proposition de résidence artistique — recherche et développement, 2027")

    cover(c, kicker="Proposition de résidence artistique · recherche & développement · 2027",
          titre_1="ÉTATS", titre_2="CHROMATIQUES",
          sous_titre="Une recherche interdisciplinaire sur les relations entre émotions, couleurs, son et corps.",
          pied_gauche="Ali Elhajjej × Marwen Abouda (Marwen Blue)",
          pied_droit="DEBO · Tunis")

    # ---------------- p2 sommaire
    page_frame(c, "Sommaire", "2 / 8")
    y = TOP
    y = h1(c, M, y, "Sommaire")
    y -= 34
    sommaire = [
        ("01", "Présentation du projet", "Un langage commun pour l'invisible", "3"),
        ("02", "Axes de recherche", "Cinq dimensions interconnectées", "4"),
        ("03", "Méthodologie collaborative", "Un dialogue entre pratiques artistiques", "5"),
        ("04", "Déroulement de la résidence", "Cinq phases souples", "5"),
        ("05", "Forme de création", "Ce que la résidence produit", "6"),
        ("06", "Cadre pratique et technique", "Plateau, équipements, partage public", "6"),
        ("07", "Calendrier et jalons", "De janvier à la première", "7"),
        ("08", "Production et financement", "Qui porte, qui accompagne", "7"),
        ("09", "Les artistes", "Ali Elhajjej · Marwen Abouda", "8"),
    ]
    for num, titre, sous, page in sommaire:
        c.setFillColor(BANDS[(int(num) - 1) % 5])
        c.rect(M, y - 6, 2.6, 30, stroke=0, fill=1)
        c.setFillColor(GREY)
        c.setFont("Helvetica-Bold", 8.0)
        c.drawString(M + 16, y + 10, num)
        c.setFillColor(INK)
        c.setFont("Helvetica-Bold", 10.8)
        c.drawString(M + 48, y + 10, titre)
        c.setFillColor(INK_SOFT)
        c.setFont("Helvetica", 9.0)
        c.drawString(M + 48, y - 3, sous)
        c.setFillColor(GREY)
        c.setFont("Helvetica", 8.6)
        c.drawRightString(PAGE_W - M, y + 4, page)
        y -= 56
    bottom_band(c, "Note de lecture",
                "Cette proposition est un document de travail : les formes, les durées et les dispositifs "
                "décrits sont ouverts et seront ajustés en dialogue avec la structure d'accueil.", hauteur=96)
    c.showPage()

    # ---------------- p3 présentation
    page_frame(c, "01 — Présentation du projet", "3 / 8")
    y = TOP
    y = h1(c, M, y, "Un langage commun\npour l'invisible")
    y -= 14
    y = text_block(c, M, y, CONTENT_W,
                   "ÉTATS CHROMATIQUES est un projet de recherche artistique interdisciplinaire qui explore "
                   "les relations entre les émotions psychologiques et leurs possibles traductions en "
                   "couleurs, sons, gestes physiques, lumière et expériences spatiales.",
                   size=10.2, leading=16.2)
    y -= 8
    y = text_block(c, M, y, CONTENT_W,
                   "Développé dans le cadre d'un processus collaboratif entre deux artistes issus de "
                   "parcours différents, le projet cherche à comprendre comment des états psychologiques "
                   "intérieurs peuvent être transformés en expériences sensorielles extérieures. Plutôt que "
                   "d'illustrer les émotions ou d'attribuer des significations fixes à certaines couleurs, "
                   "la recherche les considère comme des états complexes, changeants et parfois contradictoires.",
                   size=9.4, leading=14.8, color=INK_SOFT)
    y -= 8
    y = text_block(c, M, y, CONTENT_W,
                   "La résidence est pensée comme un laboratoire ouvert où le théâtre physique, le mouvement, "
                   "la musique expérimentale, la lumière, le vidéomapping et l'installation visuelle "
                   "s'influencent mutuellement. Son objectif n'est pas de livrer une pièce figée à l'avance, "
                   "mais de construire un langage artistique commun par l'expérimentation, l'échange et les "
                   "connexions inattendues.",
                   size=9.4, leading=14.8, color=INK_SOFT)
    y -= 24
    y = questions_card(c, M, y, CONTENT_W) - 26
    text_block(c, M, y, CONTENT_W,
               "Ces questions sont des points de départ pour une recherche, non des problèmes auxquels il "
               "faudrait apporter des réponses prédéterminées.",
               size=8.6, leading=12.6, color=GREY)

    # ce que le projet n'est pas
    rule(c, M, 300, CONTENT_W)
    eyebrow(c, M, 278, "Ce que le projet n'est pas", GREY, 6.8)
    yy = 256
    for item in [
        "Une illustration des émotions : aucune couleur ne reçoit de signification fixe.",
        "Un spectacle à message : le public n'est pas guidé vers une interprétation unique.",
        "Une conférence sur la couleur : la recherche se fait sur le plateau, pas au tableau.",
    ]:
        c.setFillColor(BANDS[0])
        c.rect(M, yy + 1.8, 3.2, 3.2, stroke=0, fill=1)
        text_block(c, M + 12, yy, CONTENT_W - 12, item, size=8.5, leading=12.4, color=INK_SOFT)
        yy -= 21
    bottom_band(c, "Ce que nous cherchons",
                "Du temps, un espace noir équipé d'un mur de projection, et un interlocuteur pour "
                "confronter le travail à un regard extérieur. Le reste est de l'expérimentation.")
    c.showPage()

    # ---------------- p4 axes
    page_frame(c, "02 — Axes de recherche", "4 / 8")
    y = TOP
    y = h1(c, M, y, "Cinq dimensions\ninterconnectées")
    y -= 18
    dispo = y - 300.0                 # place réservée aux croisements + bandeau
    card_h = (dispo - 4 * 9) / 5
    y = axes_cards(c, M, y, CONTENT_W, card_h=card_h, gap=9)
    y -= 26
    eyebrow(c, M, y, "Exemples d'expérimentations croisées", GREY, 6.8)
    y -= 22
    y = kv_rows(c, M, y, CONTENT_W, [
        ("Mouvement → son", "Une improvisation physique devient le point de départ d'une composition."),
        ("Son → image", "Une fréquence ou une texture sonore influence la couleur et le rythme d'une image projetée."),
        ("Couleur → corps", "Un environnement chromatique influe sur le vocabulaire gestuel et les choix spatiaux."),
        ("Lumière → perception", "Une condition lumineuse transforme la perception d'un corps ou d'une surface."),
        ("Projection → scène", "L'image projetée devient partenaire de l'action, non un décor."),
    ], label_w=124, gap=5.4)
    bottom_band(c, "Position de recherche",
                "Aucun dictionnaire universel des émotions n'est visé. Le projet accueille l'ambiguïté : "
                "une couleur peut porter des sens opposés, un son apaiser et troubler.", hauteur=96)
    c.showPage()

    # ---------------- p5 méthodo + phases
    page_frame(c, "03 — Méthodologie · 04 — Déroulement", "5 / 8")
    y = TOP
    y = h1(c, M, y, "Un dialogue entre\npratiques artistiques", size=24)
    y -= 12
    y = text_block(c, M, y, CONTENT_W,
                   "Le projet est conçu comme une collaboration entre deux artistes qui apportent des "
                   "approches, des techniques et des sensibilités différentes. Plutôt que de séparer les "
                   "disciplines en départements isolés, l'intention est de créer des situations dans "
                   "lesquelles un médium influence et transforme un autre. Le processus reste volontairement "
                   "ouvert : les expériences peuvent être répétées, abandonnées, combinées ou réorientées.",
                   size=9.4, leading=14.8, color=INK_SOFT)
    y -= 14
    y = bullets(c, M, y, CONTENT_W, [
        "Une place équivalente à la recherche individuelle et à l'expérimentation commune.",
        "Une documentation régulière du processus : notes, croquis, enregistrements, tests visuels.",
        "Travailler entre les disciplines sans imposer trop tôt une esthétique unifiée.",
        "Veiller à l'accessibilité, au confort du public et à la sécurité des équipements techniques.",
    ], color=BANDS[3])
    y -= 16
    rule(c, M, y, CONTENT_W)
    y -= 26
    eyebrow(c, M, y, "Déroulement · cinq phases souples", GREY, 6.8)
    y -= 22
    for num, titre, objet, activites in PHASES:
        c.setFillColor(BANDS[(int(num) - 1) % 5])
        c.rect(M, y - 3, 2.6, 22, stroke=0, fill=1)
        c.setFillColor(INK)
        c.setFont("Helvetica-Bold", 8.6)
        c.drawString(M + 16, y + 8, num)
        c.setFont("Helvetica-Bold", 10.0)
        c.drawString(M + 44, y + 8, titre)
        c.setFillColor(GREY)
        c.setFont("Helvetica", 8.0)
        c.drawRightString(PAGE_W - M, y + 8, objet)
        y = text_block(c, M + 44, y - 8, CONTENT_W - 44, activites,
                       size=8.6, leading=12.2, color=INK_SOFT) - 10
    # documentation produite
    rule(c, M, 268, CONTENT_W)
    eyebrow(c, M, 246, "Documentation produite pendant la résidence", GREY, 6.8)
    docs = [
        ("Études chromatiques", "planches couleur, tests d'impression et de projection"),
        ("Partitions de mouvement", "séquences gestuelles notées, captations vidéo"),
        ("Matières sonores", "enregistrements, boucles, textures, mixettes"),
        ("Journal de bord", "notes de travail et comptes rendus d'étapes"),
    ]
    cold = (CONTENT_W - 16) / 2
    for i, (titre, sous) in enumerate(docs):
        x = M + (i % 2) * (cold + 16)
        yy = 222 - (i // 2) * 52
        c.setFillColor(BANDS[i % 5])
        c.rect(x, yy + 4, 2.4, 14, stroke=0, fill=1)
        c.setFillColor(INK)
        c.setFont("Helvetica-Bold", 9.2)
        c.drawString(x + 12, yy + 5, titre)
        text_block(c, x + 12, yy - 9, cold - 12, sous, size=7.9, leading=11.2, color=INK_SOFT)

    bottom_band(c, "Principe",
                "La valeur de la résidence réside autant dans les questions et les méthodes développées "
                "que dans les matériaux produits.", hauteur=92)
    c.showPage()

    # ---------------- p6 forme + cadre
    page_frame(c, "05 — Forme de création · 06 — Cadre pratique", "6 / 8")
    y = TOP
    y = h1(c, M, y, "Ce que la résidence\nproduit", size=24)
    y -= 12
    y = text_block(c, M, y, CONTENT_W,
                   "À l'issue de la résidence, le projet se matérialise sous la forme d'une pièce d'environ "
                   "quarante minutes en trois mouvements. Trois états sont traversés — l'anxiété, la "
                   "mélancolie, la joie — sans récit, sans personnage et sans texte explicatif : la couleur, "
                   "la lumière, le son et le corps portent seuls la progression. Chaque représentation peut "
                   "varier selon l'espace et la jauge.",
                   size=9.4, leading=14.8, color=INK_SOFT)
    y -= 8
    y = text_block(c, M, y, CONTENT_W,
                   "La résidence produit aussi des traces documentaires — études chromatiques, partitions de "
                   "mouvement, séquences de vidéomapping, enregistrements sonores — qui alimentent un atelier "
                   "ouvert ou une étape de travail présentée au public du lieu d'accueil.",
                   size=9.4, leading=14.8, color=INK_SOFT)
    y -= 20
    rule(c, M, y, CONTENT_W)
    y -= 26
    eyebrow(c, M, y, "Cadre pratique", GREY, 6.8)
    y -= 22
    y = kv_rows(c, M, y, CONTENT_W, [
        ("Format", "Résidence collaborative de recherche et de développement, puis forme performative."),
        ("Équipe accueillie", "2 artistes (Ali Elhajjej, Marwen Abouda) + production DEBO selon budget."),
        ("Espace", "Studio modulable ou boîte noire ; accès à un mur de projection vivement souhaité."),
        ("Accès technique", "Diffusion sonore de base, éclairage contrôlable, vidéoprojecteur, ordinateur."),
        ("Partage public", "Atelier ouvert, rencontre avec les artistes ou étape de travail, selon les possibilités."),
        ("Durée souhaitée", "2 à 4 semaines, fractionnables."),
    ], label_w=116)
    # trois mouvements
    rule(c, M, 380, CONTENT_W)
    eyebrow(c, M, 358, "Trois mouvements, trois états", GREY, 6.8)
    mouvements = [
        ("I", "Anxiété", "densité, saturation, rythmes courts, lumière crue", BANDS[0]),
        ("II", "Mélancolie", "ralenti, basses fréquences, lumière rasante", BANDS[1]),
        ("III", "Joie", "ouverture, blanc, montée harmonique", BANDS[2]),
    ]
    colm = (CONTENT_W - 24) / 3
    for i, (num, titre, desc, bande) in enumerate(mouvements):
        x = M + i * (colm + 12)
        c.setFillColor(CARD)
        c.roundRect(x, 240, colm, 92, 3, stroke=0, fill=1)
        c.setFillColor(bande)
        c.rect(x, 328.6, colm, 3.4, stroke=0, fill=1)
        c.setFillColor(GREY)
        c.setFont("Helvetica-Bold", 7.2)
        c.drawString(x + 14, 306, f"MOUVEMENT {num}")
        c.setFillColor(INK)
        c.setFont("Helvetica-Bold", 11.6)
        c.drawString(x + 14, 288, titre)
        text_block(c, x + 14, 270, colm - 28, desc, size=8.2, leading=11.8, color=INK_SOFT)

    bottom_band(c, "Dispositif",
                "Une table, deux chaises, un mur, un contrôle lumière et un contrôle son : aucun décor "
                "lourd, aucun fret.", hauteur=92)
    c.showPage()

    # ---------------- p7 calendrier + production
    page_frame(c, "07 — Calendrier · 08 — Production", "7 / 8")
    y = TOP
    y = h1(c, M, y, "Calendrier et jalons", size=24)
    y -= 14
    for i, (quand, quoi) in enumerate([
        ("Janv. — févr. 2027", "Écriture des protocoles d'expérimentation ; prototype de dispositif à Tunis ; premiers tests lumière et son."),
        ("Mars — juin 2027", "Résidences de recherche et étapes de travail, à Tunis et en Europe ; documentation du processus."),
        ("Juil. — sept. 2027", "Phase finale : composition de la forme, montage du dispositif, filages complets."),
        ("Oct. — nov. 2027", "Résidence de finition et première."),
        ("À partir de 2028", "Version de tournée et ateliers de médiation."),
    ]):
        c.setFillColor(BANDS[i % 5])
        c.rect(M, y - 3, 2.6, 24, stroke=0, fill=1)
        c.setFillColor(INK)
        c.setFont("Helvetica-Bold", 8.8)
        c.drawString(M + 16, y + 8, quand)
        y = text_block(c, M + 132, y + 8, CONTENT_W - 132, quoi, size=8.7, leading=12.6, color=INK_SOFT) - 12
    y -= 6
    rule(c, M, y, CONTENT_W)
    y -= 30
    y = h1(c, M, y, "Production et accompagnement", size=22)
    y -= 12
    y = text_block(c, M, y, CONTENT_W,
                   "DEBO est une association culturelle tunisienne fondée en 2012, active dans la production, "
                   "le booking et l'accompagnement d'artistes. Elle porte la production déléguée du projet : "
                   "administration, espace de répétition à Tunis, coordination des résidences et des tournées.",
                   size=9.2, leading=14.6, color=INK_SOFT)
    y -= 16
    y = kv_rows(c, M, y, CONTENT_W, [
        ("Production déléguée", "DEBO, Tunis — apport en industrie : espace, administration, coordination."),
        ("Coproductions recherchées", "Structures d'accueil européennes et tunisiennes, festivals, lieux de fabrique."),
        ("Mobilité", "Demandes de bourses déposées ou en cours de dépôt ; aucun financement confirmé à ce jour."),
        ("Budget", "Construit au fil des réponses des partenaires ; aucun engagement ferme à cette date."),
    ], label_w=132, gap=6.4)
    # budget indicatif
    rule(c, M, 356, CONTENT_W)
    eyebrow(c, M, 334, "Budget indicatif de création", GREY, 6.8)
    c.setFillColor(GREY)
    c.setFont("Helvetica-Oblique", 7.2)
    c.drawRightString(PAGE_W - M, 334, "estimation de travail, à valider par la production")
    lignes_budget = [
        ("Résidences de recherche (2 × 3 semaines)", "4 800 €"),
        ("Cachets, répétitions et frais d'équipe à Tunis", "3 600 €"),
        ("Dispositif lumière, son et vidéo", "4 200 €"),
        ("Voyages, visas et per diems", "3 400 €"),
        ("Production déléguée et administration", "2 400 €"),
        ("Documentation, photo et communication", "1 600 €"),
    ]
    yy = 312
    for poste, montant in lignes_budget:
        c.setFillColor(INK_SOFT)
        c.setFont("Helvetica", 8.4)
        c.drawString(M, yy, poste)
        c.setFillColor(INK)
        c.setFont("Helvetica-Bold", 8.4)
        c.drawRightString(PAGE_W - M, yy, montant)
        c.setStrokeColor(HexColor("#E8E7E2"))
        c.setLineWidth(0.5)
        c.line(M, yy - 6, PAGE_W - M, yy - 6)
        yy -= 22
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 9.2)
    c.drawString(M, yy - 4, "Total estimé")
    c.drawRightString(PAGE_W - M, yy - 4, "20 000 €")
    text_block(c, M, yy - 24, CONTENT_W,
               "Dont 10 000 € sollicités auprès du partenaire d'accueil et 10 000 € recherchés en "
               "coproduction. Aucun de ces montants n'est acquis à ce jour.",
               size=8.0, leading=11.6, color=GREY)

    bottom_band(c, "Honnêteté du dossier",
                "Aucun cofinancement n'est présenté comme acquis. Ce qui est confirmé est écrit comme "
                "confirmé ; ce qui est sollicité est écrit comme sollicité.", hauteur=96)
    c.showPage()

    # ---------------- p8 artistes
    page_frame(c, "09 — Les artistes", "8 / 8")
    y = TOP
    y = h1(c, M, y, "Les artistes", size=24)
    y -= 22
    for nom, sous, bio, bande in [
        ("Ali Elhajjej", "Artiste pluridisciplinaire · Tunis · né en 1994", ALI, BANDS[0]),
        ("Marwen Abouda (Marwen Blue)", "Scénographie · lumière · image · son · performance", MARWEN, BANDS[4]),
    ]:
        c.setFillColor(bande)
        c.rect(M, y - 8, 3.2, 38, stroke=0, fill=1)
        c.setFillColor(INK)
        c.setFont("Helvetica-Bold", 14)
        c.drawString(M + 16, y + 14, nom)
        eyebrow(c, M + 16, y - 2, sous, INK_SOFT, 6.6)
        y = text_block(c, M + 16, y - 28, CONTENT_W - 20, bio, size=8.9, leading=13.6, color=INK_SOFT) - 24
    rule(c, M, y, CONTENT_W)
    y -= 28
    eyebrow(c, M, y, "Contact", GREY, 6.8)
    y -= 22
    y = text_block(c, M, y, CONTENT_W,
                   "DEBO — production déléguée et booking · Mohamed Seddik Kekli",
                   size=9.4, leading=14.6)
    y -= 6
    y = kv_rows(c, M, y, CONTENT_W, [
        ("Emails", "seddik.kekli@gmail.com · lelectron77@gmail.com · mma.marwen@gmail.com"),
        ("Basés à", "Tunis, Tunisie"),
    ], label_w=90)
    # travaux récents
    rule(c, M, 386, CONTENT_W)
    eyebrow(c, M, 364, "Travaux et pratiques", GREY, 6.8)
    gauche = [
        ("C9.H13.NO3", "théâtre physique — Espace DARNA, Tunis, 2026"),
        ("Tales of Small Tragedies", "théâtre et écriture"),
        ("Althaqafa · Le Masque", "scène et performance"),
        ("La Région Rhône-Alpes", "collaboration artistique"),
    ]
    droite = [
        ("PHOSPHENES", "installation — lumière, son, vidéo, composition"),
        ("Direction artistique", "conception d'espaces et de dispositifs"),
        ("Composition & son", "environnements sonores, musique expérimentale"),
        ("Vidéo & vidéomapping", "image projetée, flux en direct"),
    ]
    cold = (CONTENT_W - 30) / 2
    for i, (colonne, bande) in enumerate([(gauche, BANDS[0]), (droite, BANDS[4])]):
        x = M + i * (cold + 30)
        c.setFillColor(bande)
        c.rect(x, 342, 2.4, 12, stroke=0, fill=1)
        c.setFillColor(INK)
        c.setFont("Helvetica-Bold", 8.0)
        c.drawString(x + 12, 343, "Ali Elhajjej" if i == 0 else "Marwen Abouda")
        yy = 322
        for titre, sous in colonne:
            c.setFillColor(INK)
            c.setFont("Helvetica-Bold", 8.6)
            c.drawString(x, yy, titre)
            c.setFillColor(GREY)
            c.setFont("Helvetica", 7.8)
            c.drawString(x, yy - 11, sous)
            yy -= 27

    bottom_band(c, "Pièces jointes",
                "CV des deux artistes et portfolio (liens vidéo YouTube / Vimeo). Documents disponibles "
                "séparément sur demande.", hauteur=92)
    c.showPage()
    c.save()
    print(f"OK  {OUT_DOSSIER.relative_to(ROOT)}  ({OUT_DOSSIER.stat().st_size // 1024} Ko)")


if __name__ == "__main__":
    # Versions longues archivées : elles ne sont plus le livrable.
    # Le document à envoyer est produit par tools/build_epk_4p.py (4 pages).
    (ROOT / "docs" / "archive").mkdir(parents=True, exist_ok=True)
    build_epk()
    build_dossier()
