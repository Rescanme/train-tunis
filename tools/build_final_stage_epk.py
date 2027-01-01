#!/usr/bin/env python3
"""EPK THE FINAL STAGE (Staj El Wahch) 2027 — dossier de présentation bilingue, 6 pages.

Mise en page 100 % vectorielle (ReportLab, Helvetica base-14, aucune dépendance réseau),
sortie A4 imprimable. Charte DEBO : noir #0B0B0C, rouge #E0263C, sable #F2E9D8.

Usage : python3 tools/build_final_stage_epk.py
Sortie : docs/EPK_THE_FINAL_STAGE_2027.pdf
"""

from __future__ import annotations

from pathlib import Path

from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.pdfgen import canvas

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "EPK_THE_FINAL_STAGE_2027.pdf"
LOGO = ROOT / "debo-dashboard" / "public" / "debo-logo.png"

INK = HexColor("#0B0B0C")
INK2 = HexColor("#16161A")
RED = HexColor("#E0263C")
SAND = HexColor("#F2E9D8")
BODY = HexColor("#4C4C54")
GREY = HexColor("#8B8B93")
RULE = HexColor("#DEDBD3")
PAPER = HexColor("#FCFBF8")
CARD = HexColor("#F4F1EA")
WHITE = HexColor("#FFFFFF")
NIGHT_GREY = HexColor("#9C9CA6")
NIGHT_BODY = HexColor("#D5D5DB")

PAGE_W, PAGE_H = A4
M = 52.0
CONTENT_W = PAGE_W - 2 * M

TITRE = "THE FINAL STAGE"
SOUS_TITRE = "Staj El Wahch — expérience live continue de 90 minutes"
SIGNATURE = "THE FINAL STAGE  ·  Makrem Radhouani  ·  production DEBO, Tunis"

# --------------------------------------------------------------------------- #
# Primitives
# --------------------------------------------------------------------------- #


def wrap(text: str, font: str, size: float, width: float) -> list[str]:
    out: list[str] = []
    for para_txt in text.split("\n"):
        ligne = ""
        for mot in para_txt.split():
            essai = f"{ligne} {mot}".strip()
            if stringWidth(essai, font, size) <= width or not ligne:
                ligne = essai
            else:
                out.append(ligne)
                ligne = mot
        out.append(ligne)
    return out


def text_block(c, x, y, width, text, *, font="Helvetica", size=9.3, leading=14.2,
               color=BODY, align="left") -> float:
    c.setFillColor(color)
    c.setFont(font, size)
    for ligne in wrap(text, font, size, width):
        if align == "center":
            c.drawCentredString(x + width / 2, y, ligne)
        else:
            c.drawString(x, y, ligne)
        y -= leading
    return y - 1


def eyebrow(c, x, y, label, color=RED, size=7.0):
    c.setFillColor(color)
    c.setFont("Helvetica-Bold", size)
    c.drawString(x, y, label.upper())


def h(c, x, y, text, size=21, color=INK, leading=None) -> float:
    leading = leading or size * 1.1
    c.setFillColor(color)
    c.setFont("Helvetica-Bold", size)
    for ligne in wrap(text, "Helvetica-Bold", size, CONTENT_W):
        c.drawString(x, y, ligne)
        y -= leading
    return y


def rule(c, x, y, width, color=RULE, weight=0.8):
    c.setStrokeColor(color)
    c.setLineWidth(weight)
    c.line(x, y, x + width, y)


def kv(c, x, y, width, rows, *, label_w=146, size=8.9, leading=13.0, gap=5.6) -> float:
    for label, valeur in rows:
        c.setFillColor(INK)
        c.setFont("Helvetica-Bold", 8.4)
        c.drawString(x, y, label)
        y = text_block(c, x + label_w, y, width - label_w, valeur,
                       size=size, leading=leading) - gap
    return y


def bullets(c, x, y, width, items, *, color=RED, size=8.9, leading=13.0, gap=3.2) -> float:
    for item in items:
        c.setFillColor(color)
        c.rect(x, y + 2.0, 3.0, 3.0, stroke=0, fill=1)
        y = text_block(c, x + 11, y, width - 11, item, size=size, leading=leading) - gap
    return y


def strip(c, x, y, height=4.0, colors=None, step=26, w=21):
    for i, col in enumerate(colors or (RED, SAND, GREY)):
        c.setFillColor(col)
        c.rect(x + i * step, y, w, height, stroke=0, fill=1)


def frame(c, running, numero, *, footer=True):
    c.setFillColor(PAPER)
    c.rect(0, 0, PAGE_W, PAGE_H, stroke=0, fill=1)
    eyebrow(c, M, PAGE_H - 44, running, GREY, 6.6)
    c.setFillColor(GREY)
    c.setFont("Helvetica", 6.6)
    c.drawRightString(PAGE_W - M, PAGE_H - 44, numero)
    rule(c, M, PAGE_H - 56, CONTENT_W)
    if footer:
        rule(c, M, 44, CONTENT_W)
        c.setFillColor(GREY)
        c.setFont("Helvetica", 6.2)
        c.drawString(M, 32, SIGNATURE)
        c.drawRightString(PAGE_W - M, 32, "2027")


def facts(c, y, items, *, number_size=25.0, label_size=6.5, top_rule=True) -> float:
    """Bandeau de chiffres clés : grand nombre + libellé, colonnes égales."""
    if top_rule:
        rule(c, M, y + 12, CONTENT_W)
    col_w = CONTENT_W / len(items)
    base = y - number_size
    for i, (nombre, label) in enumerate(items):
        x = M + i * col_w
        c.setFillColor(INK)
        c.setFont("Helvetica-Bold", number_size)
        c.drawString(x, base, nombre)
        c.setFillColor(GREY)
        c.setFont("Helvetica-Bold", label_size)
        c.drawString(x, base - 14, label.upper())
        if i:
            c.setStrokeColor(RULE)
            c.setLineWidth(0.6)
            c.line(x - col_w * 0.14, y + 2, x - col_w * 0.14, base - 12)
    return base - 24


def dark_band(c, titre, corps, hauteur=132.0, size=10.0, leading=15.0):
    c.setFillColor(INK)
    c.rect(0, 0, PAGE_W, hauteur, stroke=0, fill=1)
    strip(c, M, hauteur - 3, 3, (RED, SAND, HexColor("#6E6E76")), step=22, w=17)
    c.setFillColor(NIGHT_GREY)
    c.setFont("Helvetica-Bold", 6.9)
    c.drawString(M, hauteur - 30, titre.upper())
    text_block(c, M, hauteur - 52, CONTENT_W - 30, corps, size=size, leading=leading,
               color=NIGHT_BODY)
    c.setFillColor(HexColor("#6E6E76"))
    c.setFont("Helvetica", 6.2)
    c.drawString(M, 16, SIGNATURE)
    c.drawRightString(PAGE_W - M, 16, "2027")


def contact_band(c, hauteur=138.0):
    """Bandeau de contact pleine largeur, en bas de la dernière page."""
    c.setFillColor(INK)
    c.rect(0, 0, PAGE_W, hauteur, stroke=0, fill=1)
    strip(c, M, hauteur - 3, 3, (RED, SAND, HexColor("#6E6E76")), step=22, w=17)
    c.setFillColor(NIGHT_GREY)
    c.setFont("Helvetica-Bold", 6.9)
    c.drawString(M, hauteur - 32, "BOOKING & MANAGEMENT")
    c.setFillColor(WHITE)
    c.setFont("Helvetica-Bold", 17.0)
    c.drawString(M, hauteur - 58, "Mohamed Seddik Kekli (Trappa)")
    c.setFillColor(SAND)
    c.setFont("Helvetica-Bold", 13.0)
    c.drawString(M, hauteur - 80, "seddik.kekli@gmail.com")
    c.setFillColor(NIGHT_GREY)
    c.setFont("Helvetica", 8.2)
    c.drawString(M, hauteur - 100, "Production : Collectif DEBO, Tunis — Debo.studio@gmail.com")
    c.setFillColor(HexColor("#6E6E76"))
    c.setFont("Helvetica", 6.2)
    c.drawRightString(PAGE_W - M, 16, "thedebo.org · 2027")


# --------------------------------------------------------------------------- #
# Textes
# --------------------------------------------------------------------------- #

FR_CONCEPT = [
    "« The Final Stage » (Staj El Wahch), c’est le dernier niveau : celui où l’on affronte le boss "
    "final. Makrem Radhouani en a fait une image du quotidien tunisien — une survie permanente, "
    "des ressources rares, des enjeux élevés, aucune vie supplémentaire.",
    "Pour tenir cette intensité, la musique n’est pas une suite de morceaux mais une performance "
    "continue de 90 minutes : pas d’entracte, pas de pause pour les applaudissements, comme un "
    "niveau qu’il faut terminer d’une traite.",
]

FR_SON = [
    "Jazz — improvisation et transitions jouées plutôt que programmées.",
    "R&B — ballades profondes, voix au premier plan.",
    "Afrobeat — rythmes entraînants, la pression monte d’un cran.",
    "Hip-hop — séquences lourdes, l’héritage du collectif.",
    "Électronique — textures et lignes de synthé, cuivres préenregistrés.",
    "Pas de setlist : le set se transforme en continu, sans point d’arrêt.",
]

FR_SCENE = (
    "Le dispositif rompt avec le grand écran panoramique : des écrans verticaux au format 9:16 "
    "sont dressés sur scène, comme un smartphone géant au-dessus du groupe et du public. Ils "
    "diffusent en boucle mèmes tunisiens, Reels et bruit numérique. Le spectacle met en scène "
    "l’apathie contemporaine : s’anesthésier devant un écran pendant que l’épreuve continue "
    "autour de nous."
)

FR_GROUPE = [
    ("Makrem Radhouani", "synthétiseur, direction musicale, déclenchement des visuels"),
    ("Anis Mahouachi (Tiga Black’na)", "chant, MC"),
    ("Amine Saadouni", "basse"),
    ("Bechir Jlassi", "batterie"),
    ("Mehdi Jalel", "guitare électrique"),
    ("Chiheb Baazaoui", "saxophone"),
    ("Sofiane Ayari", "direction technique, façade (FOH)"),
    ("Emna Barouni", "tour manager, VJ, graphisme"),
]

FR_FORMATS = [
    "Club — set resserré, groupe seul.",
    "Festival — production complète : groupe, scénographie d’écrans, visuels live.",
    "Adaptation technique et jauge : à convenir avec l’équipe.",
]

EN_CONCEPT = [
    "“The Final Stage” (Staj El Wahch) is the last level: the one where you face the final boss. "
    "Makrem Radhouani turns it into an image of daily life in Tunisia — permanent survival, scarce "
    "resources, high stakes, no extra lives.",
    "To hold that intensity, the music is not a run of songs but one continuous 90-minute "
    "performance: no interval, no pause for applause, like a level you have to finish in one go.",
]

EN_SOUND = [
    "Jazz — improvisation, transitions played rather than programmed.",
    "R&B — deep ballads, the voice up front.",
    "Afrobeat — driving rhythms, the pressure rises.",
    "Hip-hop — heavy pockets, the collective’s heritage.",
    "Electronic — textures and synth lines, pre-recorded brass.",
    "No setlist: the set morphs continuously, with no stopping point.",
]

EN_STAGE = (
    "The staging breaks with the traditional panoramic screen: vertical 9:16 monitors are raised "
    "across the stage like a giant smartphone looming over the band and the crowd, looping "
    "Tunisian memes, Instagram Reels and digital noise. The show stages contemporary apathy — "
    "numbing yourself in front of a screen while the real test keeps unfolding around you."
)

EN_BAND = [
    ("Makrem Radhouani", "synthesizer, musical direction, live visuals trigger"),
    ("Anis Mahouachi (Tiga Black’na)", "vocals, MC"),
    ("Amine Saadouni", "bass"),
    ("Bechir Jlassi", "drums"),
    ("Mehdi Jalel", "electric guitar"),
    ("Chiheb Baazaoui", "saxophone"),
    ("Sofiane Ayari", "technical direction, front of house"),
    ("Emna Barouni", "tour manager, VJ, graphic design"),
]

EN_FORMATS = [
    "Club — tighter set, band only.",
    "Festival — full production: band, screen scenography, live visuals.",
    "Technical adaptation and capacity: to be agreed with the team.",
]

CONTACT = [
    ("Booking & management", "Mohamed Seddik Kekli (Trappa) — seddik.kekli@gmail.com"),
    ("Production", "Collectif DEBO, Tunis — Debo.studio@gmail.com"),
    ("Instagram", "@the__final_stage"),
    ("Dossier FR", "thedebo.org/2025/09/19/the-final-stage-staj-el-wahch/"),
    ("Dossier EN", "thedebo.org/en/2025/09/19/the-final-stage-staj-el-wahch-en/"),
    ("Collectif", "thedebo.org"),
]

SUR_DEMANDE = [
    "Fiche technique et rider / Technical rider on request.",
    "Dossier de presse et photos haute définition / Press kit and HD photos on request.",
    "Tarifs, disponibilités et conditions de cession / Fees, availability and terms on request.",
]


# --------------------------------------------------------------------------- #
# Pages
# --------------------------------------------------------------------------- #


def page_cover(c):
    c.setFillColor(INK)
    c.rect(0, 0, PAGE_W, PAGE_H, stroke=0, fill=1)

    # colonne chromatique à droite, cadrée sur le bloc titre
    for i, col in enumerate((SAND, HexColor("#C9B18C"), RED, HexColor("#7E1B24"), HexColor("#3A3A40"))):
        c.setFillColor(col)
        c.rect(PAGE_W - M - 46 + i * 9, 300, 4.5, 296, stroke=0, fill=1)

    if LOGO.exists():
        img = ImageReader(str(LOGO))
        w, hh = img.getSize()
        larg = 74.0
        c.drawImage(str(LOGO), M, PAGE_H - 96, width=larg, height=larg * hh / w, mask="auto")

    eyebrow(c, M, PAGE_H - 132, "EPK · dossier de présentation · 2027", NIGHT_GREY, 7.2)

    size = 44
    y = 560
    c.setFillColor(WHITE)
    c.setFont("Helvetica-Bold", size)
    for ligne in ("THE", "FINAL", "STAGE"):
        c.drawString(M, y, ligne)
        y -= size * 1.04

    y += size * 1.04 - 26
    strip(c, M, y, 5, (RED, SAND, HexColor("#6E6E76")))

    y -= 28
    c.setFillColor(SAND)
    c.setFont("Helvetica-Bold", 15.5)
    c.drawString(M, y, "Staj El Wahch")
    text_block(c, M, y - 22, 330, SOUS_TITRE.split("— ")[-1],
               size=11.8, leading=17.0, color=HexColor("#CFCFD6"))

    # fiche : deux colonnes de trois lignes
    faits = [
        ("Durée", "90 minutes, en continu"),
        ("Effectif", "6 sur scène · 8 en tournée"),
        ("Forme", "concert scénarisé + vidéo live"),
        ("Création", "2026"),
        ("Production", "Collectif DEBO, Tunis"),
        ("Booking", "Mohamed Seddik Kekli (Trappa)"),
    ]
    col_w = (CONTENT_W - 40) / 2
    for i, (label, valeur) in enumerate(faits):
        col, row = i % 2, i // 2
        x = M + col * (col_w + 40)
        yy = 236 - row * 50
        c.setFillColor(HexColor("#6E6E76"))
        c.setFont("Helvetica-Bold", 6.6)
        c.drawString(x, yy, label.upper())
        c.setFillColor(HexColor("#E6E6EA"))
        c.setFont("Helvetica", 9.0)
        c.drawString(x, yy - 14, valeur)

    rule(c, M, 96, CONTENT_W, HexColor("#2E2E36"))
    c.setFillColor(NIGHT_GREY)
    c.setFont("Helvetica", 7.4)
    c.drawString(M, 76, "Direction musicale : Makrem Radhouani")
    c.drawRightString(PAGE_W - M, 76, "thedebo.org · depuis 2012")
    c.showPage()


def page_projet_fr(c):
    frame(c, "The Final Stage · le projet", "01 / 06")
    y = PAGE_H - 96
    eyebrow(c, M, y, "Le projet")
    y -= 24
    y = h(c, M, y, "Le dernier niveau")
    y -= 26
    for para_txt in FR_CONCEPT:
        y = text_block(c, M, y, CONTENT_W - 60, para_txt, size=10.0, leading=15.9) - 13

    y -= 16
    eyebrow(c, M, y, "Le son")
    y -= 18
    y = bullets(c, M, y, CONTENT_W - 60, FR_SON, size=9.4, leading=14.0, gap=6.0)

    y -= 22
    eyebrow(c, M, y, "Ce que dit le dispositif")
    y -= 16
    text_block(c, M, y, CONTENT_W - 60,
               "La musique réclame l’attention, l’image la détourne. Les deux se contredisent en "
               "permanence : c’est le sujet du spectacle, pas un décor.",
               size=10.0, leading=15.9)

    facts(c, 258, [("90 min", "un seul set, en continu"),
                   ("0", "pause, entracte, rappel"),
                   ("6", "musiciens sur scène"),
                   ("9:16", "écrans verticaux")])
    dark_band(c, "Le principe",
              "Un seul set de 90 minutes, sans pause ni rappel. Pas de setlist : on entre au "
              "premier morceau et on ressort au dernier, comme un niveau qu’on ne peut pas "
              "sauvegarder.")
    c.showPage()


def page_scene_fr(c):
    frame(c, "The Final Stage · la scène et le groupe", "02 / 06")
    y = PAGE_H - 96
    eyebrow(c, M, y, "La scène")
    y -= 24
    y = h(c, M, y, "Un smartphone géant au-dessus du public")
    y -= 24
    y = text_block(c, M, y, CONTENT_W - 60, FR_SCENE, size=10.0, leading=15.9)

    y -= 26
    eyebrow(c, M, y, "Le groupe")
    y -= 20
    y = kv(c, M, y, CONTENT_W, FR_GROUPE, label_w=184, size=9.4, leading=13.6, gap=7.2)

    y -= 20
    eyebrow(c, M, y, "Formats")
    y -= 18
    bullets(c, M, y, CONTENT_W - 60, FR_FORMATS, size=9.4, leading=14.2, gap=4.6)

    facts(c, 240, [("6", "sur scène"), ("8", "en tournée"),
                   ("2", "formats : club, festival"),
                   ("3", "Tunisie · MENA · Europe")])
    dark_band(c, "Le dispositif",
              "Le groupe joue au pied d’un mur d’écrans verticaux qui diffuse en boucle mèmes "
              "et Reels : le smartphone devient la scénographie, et le public regarde l’écran "
              "comme les personnages du spectacle.", hauteur=132, size=9.6, leading=14.6)
    c.showPage()


def page_projet_en(c):
    frame(c, "The Final Stage · the project", "03 / 06")
    y = PAGE_H - 96
    eyebrow(c, M, y, "The project")
    y -= 24
    y = h(c, M, y, "The final level")
    y -= 26
    for para_txt in EN_CONCEPT:
        y = text_block(c, M, y, CONTENT_W - 60, para_txt, size=10.0, leading=15.9) - 13

    y -= 16
    eyebrow(c, M, y, "The sound")
    y -= 18
    y = bullets(c, M, y, CONTENT_W - 60, EN_SOUND, size=9.4, leading=14.0, gap=6.0)

    y -= 22
    eyebrow(c, M, y, "What the staging says")
    y -= 16
    text_block(c, M, y, CONTENT_W - 60,
               "The music demands attention, the images steal it. The two contradict each other "
               "the whole time: that is the subject of the show, not its decor.",
               size=10.0, leading=15.9)

    facts(c, 258, [("90 min", "one continuous set"),
                   ("0", "break, interval, encore"),
                   ("6", "musicians on stage"),
                   ("9:16", "vertical screens")])
    dark_band(c, "The principle",
              "One continuous 90-minute set, no break, no encore. No setlist: you walk in on the "
              "first track and out on the last, like a level you cannot save.")
    c.showPage()


def page_scene_en(c):
    frame(c, "The Final Stage · the stage and the band", "04 / 06")
    y = PAGE_H - 96
    eyebrow(c, M, y, "The stage")
    y -= 24
    y = h(c, M, y, "A giant smartphone over the crowd")
    y -= 24
    y = text_block(c, M, y, CONTENT_W - 60, EN_STAGE, size=10.0, leading=15.9)

    y -= 26
    eyebrow(c, M, y, "The band")
    y -= 20
    y = kv(c, M, y, CONTENT_W, EN_BAND, label_w=184, size=9.4, leading=13.6, gap=7.2)

    y -= 20
    eyebrow(c, M, y, "Formats")
    y -= 18
    bullets(c, M, y, CONTENT_W - 60, EN_FORMATS, size=9.4, leading=14.2, gap=4.6)

    facts(c, 240, [("6", "on stage"), ("8", "on tour"),
                   ("2", "formats: club, festival"),
                   ("3", "Tunisia · MENA · Europe")])
    dark_band(c, "The staging",
              "The band plays at the foot of a wall of vertical screens looping memes and Reels: "
              "the smartphone becomes the scenography, and the audience stares at the screen "
              "just like the show’s characters.", hauteur=132, size=9.6, leading=14.6)
    c.showPage()


def page_contact(c):
    frame(c, "Booking & contact", "05 / 06")
    y = PAGE_H - 96
    eyebrow(c, M, y, "Booking & management")
    y -= 24
    y = h(c, M, y, "Amenez le dernier niveau chez vous")
    y -= 8
    text_block(c, M, y, CONTENT_W - 60,
               "Festivals, salles et clubs en Tunisie, dans la région MENA et en Europe. "
               "Le spectacle s’adapte du format club à une production complète.",
               size=9.3, leading=14.4, color=BODY)

    y -= 40
    y = kv(c, M, y, CONTENT_W, CONTACT, label_w=150, size=9.2, leading=13.6, gap=7.0)

    y -= 18
    rule(c, M, y, CONTENT_W)
    y -= 24
    eyebrow(c, M, y, "Sur demande / on request")
    y -= 16
    bullets(c, M, y, CONTENT_W - 60, SUR_DEMANDE)

    # citation-signature : le principe du spectacle en une phrase
    rule(c, M, 392, CONTENT_W)
    eyebrow(c, M, 368, "Le principe, en une phrase")
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 19.0)
    c.drawString(M, 336, "« Un niveau qu’on ne peut pas sauvegarder. »")
    c.setFillColor(BODY)
    c.setFont("Helvetica-Oblique", 11.5)
    c.drawString(M, 316, "“A level you cannot save.”")
    c.setFillColor(GREY)
    c.setFont("Helvetica", 8.2)
    c.drawString(M, 294, "Makrem Radhouani, direction musicale — Collectif DEBO, Tunis")

    c.setFillColor(GREY)
    c.setFont("Helvetica", 6.6)
    c.drawString(M, 232, "D’après les articles de présentation du projet sur thedebo.org (FR et EN).")
    c.drawString(M, 220, "EPK établi le 31 décembre 2026 — Collectif DEBO, Tunis.")

    contact_band(c)
    c.showPage()


def build():
    c = canvas.Canvas(str(OUT), pagesize=A4)
    c.setTitle("The Final Stage — EPK 2027 · Collectif DEBO")
    c.setAuthor("Collectif DEBO")
    c.setSubject("Dossier de présentation / Electronic press kit — The Final Stage (Staj El Wahch)")
    c.setKeywords("DEBO, The Final Stage, Staj El Wahch, Makrem Radhouani, Tunisie, live, booking, EPK")

    page_cover(c)
    page_projet_fr(c)
    page_scene_fr(c)
    page_projet_en(c)
    page_scene_en(c)
    page_contact(c)

    c.save()
    return OUT


if __name__ == "__main__":
    chemin = build()
    print(f"écrit : {chemin} ({chemin.stat().st_size / 1024:.0f} Ko)")
