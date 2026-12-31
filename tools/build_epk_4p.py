#!/usr/bin/env python3
"""EPK ÉTATS CHROMATIQUES 2027 — version courte, 4 pages.

Un seul document, quatre pages : couverture + fiche, projet et questions,
cinq axes et cadre, artistes et contact. Réutilise le système graphique de
build_etats_chromatiques_pdf.py (palette « bleu nuit & os »).
"""

import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))

from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor, white as WHITE

import build_etats_chromatiques_pdf as ds

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "EPK_ETATS_CHROMATIQUES_2027.pdf"

INK, INK_SOFT, GREY, RULE, CARD = ds.INK, ds.INK_SOFT, ds.GREY, ds.RULE, ds.CARD
M, CONTENT_W, PAGE_W, PAGE_H, TOP = ds.M, ds.CONTENT_W, ds.PAGE_W, ds.PAGE_H, ds.TOP
BANDS, COVER_BANDS = ds.BANDS, ds.COVER_BANDS

FAITS = [
    ("Durée", "≈ 40 min, trois mouvements"),
    ("Interprètes", "2 — Ali Elhajjej, Marwen Abouda"),
    ("Forme", "théâtre physique, son, lumière, image"),
    ("Langue", "sans texte dominant · surtitres EN/FR"),
    ("Jauge", "40 à 150 spectateurs"),
    ("Production", "DEBO, Tunis"),
]

CROISEMENTS = "mouvement → son · son → image · couleur → corps · lumière → perception · projection → scène"

MOUVEMENTS = [
    ("I", "Anxiété", "densité, saturation, rythmes courts, espace resserré"),
    ("II", "Mélancolie", "ralenti, basses fréquences, lumière rasante, vide"),
    ("III", "Joie", "ouverture, blanc, montée harmonique, respiration"),
]

CONTACT = [
    ("Production", "DEBO — collectif culturel et studio, Tunis (depuis 2012)"),
    ("Direction", "Mohamed Seddik Kekli"),
    ("Artistes", "lelectron77@gmail.com · mma.marwen@gmail.com"),
    ("Booking", "seddik.kekli@gmail.com"),
]


# --------------------------------------------------------------------------- #
# Page 1 — couverture + fiche
# --------------------------------------------------------------------------- #
def page_cover(c):
    c.setFillColor(INK)
    c.rect(0, 0, PAGE_W, PAGE_H, stroke=0, fill=1)

    x_bars = PAGE_W - M - 44
    for i, bande in enumerate(COVER_BANDS):
        c.setFillColor(bande)
        c.rect(x_bars + i * 9, 352, 4.5, 320, stroke=0, fill=1)

    ds.eyebrow(c, M, PAGE_H - 74, "EPK · DOSSIER DE PRÉSENTATION · 2027", HexColor("#9C9CA6"), 7.2)

    size = 46
    y = 618
    c.setFillColor(WHITE)
    c.setFont("Helvetica-Bold", size)
    c.drawString(M, y, "ÉTATS")
    c.drawString(M, y - size * 1.06, "CHROMATIQUES")

    y -= size * 1.06 + 30
    for i, bande in enumerate(COVER_BANDS):
        c.setFillColor(bande)
        c.rect(M + i * 26, y, 21, 5, stroke=0, fill=1)

    ds.text_block(c, M, y - 30, 320,
                  "Une recherche interdisciplinaire sur les relations entre émotions, "
                  "couleurs, son et corps.",
                  size=11.6, leading=16.8, color=HexColor("#CFCFD6"))

    # fiche : deux colonnes de trois lignes
    col_w = (CONTENT_W - 40) / 2
    for i, (label, valeur) in enumerate(FAITS):
        col, row = i % 2, i // 2
        x = M + col * (col_w + 40)
        yy = 392 - row * 56
        c.setFillColor(HexColor("#6E6E7A"))
        c.setFont("Helvetica-Bold", 6.6)
        c.drawString(x, yy, label.upper())
        c.setFillColor(HexColor("#E4E4E9"))
        c.setFont("Helvetica", 9.0)
        for ligne in ds.wrap(valeur, "Helvetica", 9.0, col_w)[:2]:
            c.drawString(x, yy - 14, ligne)
            yy -= 12

    ds.rule(c, M, 186, CONTENT_W, HexColor("#2E2E36"))
    c.setFillColor(HexColor("#9C9CA6"))
    c.setFont("Helvetica", 7.4)
    c.drawString(M, 164, "Ali Elhajjej × Marwen Abouda (Marwen Blue)")
    c.drawRightString(PAGE_W - M, 164, "DEBO Booking · Tunis")
    c.showPage()


def frise(c, x, y, width, items):
    """Frise horizontale sobre : année au-dessus, libellé dessous, sans chevauchement."""
    line_y = y - 20
    c.setStrokeColor(RULE)
    c.setLineWidth(0.8)
    c.line(x, line_y, x + width, line_y)
    step = width / max(1, len(items) - 1)
    for i, (annee, libelle) in enumerate(items):
        px = x + i * step
        dernier = i == len(items) - 1
        c.setFillColor(BANDS[i % 5])
        c.circle(px, line_y, 3.4, stroke=0, fill=1)
        c.setFillColor(INK)
        c.setFont("Helvetica-Bold", 8.4)
        if dernier:
            c.drawRightString(px, line_y + 11, annee)
        else:
            c.drawString(px, line_y + 11, annee)
        c.setFillColor(INK_SOFT)
        c.setFont("Helvetica", 7.6)
        largeur = step - 16
        lignes = ds.wrap(libelle, "Helvetica", 7.6, largeur)
        yy = line_y - 14
        for ligne in lignes[:2]:
            if dernier:
                c.drawRightString(px, yy, ligne)
            else:
                c.drawString(px, yy, ligne)
            yy -= 10.2
    return line_y - 34


# --------------------------------------------------------------------------- #
# Page 2 — le projet, les questions, le cadre
# --------------------------------------------------------------------------- #
def page_projet(c):
    ds.page_frame(c, "01 — LE PROJET", "2 / 4")
    y = TOP

    y = ds.h1(c, M, y - 6, "Un langage commun pour l'invisible", size=25) - 8

    y = ds.text_block(
        c, M, y, CONTENT_W,
        "ÉTATS CHROMATIQUES explore la manière dont des états psychologiques intérieurs — anxiété, "
        "mélancolie, joie — peuvent devenir des expériences sensorielles, spatiales et performatives. "
        "Le projet ne cherche pas à illustrer les émotions et n'assigne aucun sens fixe à une couleur : "
        "il les traite comme des états complexes, changeants, parfois contradictoires.",
        size=9.6, leading=14.8, color=INK) - 9

    y = ds.text_block(
        c, M, y, CONTENT_W,
        "Deux pratiques se rencontrent : le corps et l'écriture d'un côté, l'espace, la lumière et le son "
        "de l'autre. Le public ne reçoit pas d'explication — il traverse une succession d'atmosphères "
        "où la couleur, le son, le corps et l'architecture sont mis en relation plutôt qu'en illustration.",
        size=9.6, leading=14.8, color=INK_SOFT) - 20

    y = ds.questions_card(c, M, y, CONTENT_W) - 24

    # tableau technique
    ds.eyebrow(c, M, y, "Cadre de présentation", INK_SOFT, 6.8)
    y -= 16
    y = ds.kv_rows(c, M, y, CONTENT_W, [
        ("Plateau", "5 × 4 m minimum, sol noir, un mur de projection"),
        ("Son", "stéréo + caisson, ordinateur dédié"),
        ("Lumière / image", "face crue, néons froids, contre-jours · 1 vidéoprojecteur"),
        ("Montage", "2 h · démontage 1 h · 2 personnes en tournée"),
        ("Contexte", "théâtre, festival, lieu non dédié, espace en friche"),
    ], label_w=96, size=8.6, gap=6.2, leading=12.4) - 22

    ds.eyebrow(c, M, y, "Ce que le projet n'est pas", INK_SOFT, 6.8)
    ds.bullets(c, M, y - 18, CONTENT_W, [
        "Une illustration des émotions : aucun code couleur, aucune symbolique imposée.",
        "Un spectacle à message : rien n'est expliqué, rien n'est résolu pour le public.",
        "Une conférence sur la couleur : la recherche passe par le corps et l'espace, pas par le discours.",
    ], color=INK_SOFT, size=8.8, leading=12.6, gap=3.6)

    ds.bottom_band(
        c, "Ce que le public voit",
        "Aucun récit, aucun personnage, aucun texte à lire. Des corps, des lumières, des sons et des "
        "couleurs qui se répondent ; un espace qui se transforme ; le spectateur libre d'associer.",
        hauteur=96)
    c.showPage()


# --------------------------------------------------------------------------- #
# Page 3 — cinq axes, croisements, mouvements
# --------------------------------------------------------------------------- #
def axis_item(c, x, y, w, num, titre, corps):
    th = len(ds.wrap(titre, "Helvetica-Bold", 9.4, w - 26)) * 12.0
    ch = ds.block_h(corps, "Helvetica", 8.2, 11.6, w)
    h = 22 + th + ch + 6

    c.setFillColor(CARD)
    c.roundRect(x, y - h, w, h, 3, stroke=0, fill=1)
    c.setFillColor(BANDS[(int(num) - 1) % 5])
    c.rect(x, y - h, 3.4, h, stroke=0, fill=1)

    c.setFillColor(BANDS[(int(num) - 1) % 5])
    c.setFont("Helvetica-Bold", 8.6)
    c.drawString(x + 14, y - 16, num)

    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 9.4)
    yy = y - 15
    for ligne in ds.wrap(titre, "Helvetica-Bold", 9.4, w - 26):
        c.drawString(x + 30, yy, ligne)
        yy -= 12.0

    ds.text_block(c, x + 14, yy - 4, w - 26, corps, size=8.2, leading=11.6, color=INK_SOFT)
    return y - h - 9


def page_axes(c):
    ds.page_frame(c, "02 — AXES ET FORME", "3 / 4")
    y = TOP

    y = ds.h1(c, M, y - 6, "Cinq dimensions interconnectées", size=25) - 6

    col_w = (CONTENT_W - 26) / 2
    yg, yd = y, y
    for i, (num, titre, corps) in enumerate(ds.AXES):
        if i < 3:
            yg = axis_item(c, M, yg, col_w, num, titre, corps)
        else:
            yd = axis_item(c, M + col_w + 26, yd, col_w, num, titre, corps)
    y = min(yg, yd) - 6

    ds.rule(c, M, y, CONTENT_W)
    y -= 18
    ds.eyebrow(c, M, y, "Croisements expérimentés", INK_SOFT, 6.8)
    y = ds.text_block(c, M, y - 15, CONTENT_W, CROISEMENTS, size=8.8, leading=12.6, color=INK) - 18

    ds.eyebrow(c, M, y, "Trois mouvements, trois états", INK_SOFT, 6.8)
    y -= 14
    cw = (CONTENT_W - 24) / 3
    for i, (chiffre, nom, texte) in enumerate(MOUVEMENTS):
        x = M + i * (cw + 12)
        h = 74
        c.setFillColor(PAPER if False else HexColor("#F7F6F2"))
        c.roundRect(x, y - h, cw, h, 3, stroke=0, fill=1)
        c.setFillColor(BANDS[i])
        c.rect(x, y - h, 3.4, h, stroke=0, fill=1)
        c.setFillColor(BANDS[i])
        c.setFont("Helvetica-Bold", 13)
        c.drawString(x + 14, y - 24, chiffre)
        c.setFillColor(INK)
        c.setFont("Helvetica-Bold", 10.2)
        c.drawString(x + 14, y - 42, nom)
        ds.text_block(c, x + 14, y - 56, cw - 26, texte, size=7.8, leading=10.8, color=INK_SOFT)
    y -= 74 + 22

    ds.eyebrow(c, M, y, "Ce que nous demandons au lieu", INK_SOFT, 6.8)
    ds.bullets(c, M, y - 18, CONTENT_W, [
        "Deux à quatre semaines d'accès plateau, fractionnables, entre mars et novembre 2027.",
        "Un mur de projection et un contrôle lumière ; son stéréo et un caisson.",
        "Un regard extérieur : une personne du lieu pour assister à une étape de travail.",
    ], color=INK_SOFT, size=8.8, leading=12.6, gap=3.6)

    ds.bottom_band(
        c, "Format",
        "Forme complète ≈ 40 min · format court 20 min + bord de scène · 2 interprètes en tournée · "
        "création 2027, première en Tunisie puis circulation en Europe.",
        hauteur=88)
    c.showPage()


# --------------------------------------------------------------------------- #
# Page 4 — artistes, calendrier, contact
# --------------------------------------------------------------------------- #
def page_artistes(c):
    ds.page_frame(c, "03 — ARTISTES ET CONTACT", "4 / 4")
    y = TOP

    y = ds.h1(c, M, y - 6, "Deux artistes, une même recherche", size=25) - 10

    col_w = (CONTENT_W - 30) / 2
    bases = []
    for i, (nom, sous, corps) in enumerate([
        ("Ali Elhajjej", "corps, dramaturgie, écriture", ds.ALI),
        ("Marwen Abouda", "scénographie, lumière, son, image", ds.MARWEN),
    ]):
        x = M + i * (col_w + 30)
        c.setFillColor(BANDS[i])
        c.rect(x, y - 3, col_w, 2.6, stroke=0, fill=1)
        c.setFillColor(INK)
        c.setFont("Helvetica-Bold", 13)
        c.drawString(x, y - 24, nom)
        c.setFillColor(GREY)
        c.setFont("Helvetica", 7.6)
        c.drawString(x, y - 36, sous)
        yy = ds.text_block(c, x, y - 54, col_w, corps, size=8.4, leading=12.2, color=INK_SOFT)
        bases.append(yy)
    y = min(bases) - 10

    y = ds.kv_rows(c, M, y, CONTENT_W, [
        ("Répartition", "Ali — corps, dramaturgie, écriture · Marwen — espace, lumière, image, son · "
                  "DEBO — production déléguée et diffusion"),
    ], label_w=68, size=8.6, gap=6.2, leading=12.4) - 14

    ds.eyebrow(c, M, y, "Repères", INK_SOFT, 6.8)
    y = frise(c, M, y - 12, CONTENT_W, [
        ("2016", "ISAD Tunis"),
        ("2021", "Eskifa Arts"),
        ("2026", "C9.H13.NO3"),
        ("2027", "création ÉTATS"),
    ]) - 10

    ds.rule(c, M, y, CONTENT_W)
    y -= 20
    ds.eyebrow(c, M, y, "Contact", INK_SOFT, 6.8)
    y -= 15
    y = ds.kv_rows(c, M, y, CONTENT_W, CONTACT, label_w=76, size=8.6, gap=6.4, leading=12.4) - 22

    ds.eyebrow(c, M, y, "Documents et visuels", INK_SOFT, 6.8)
    y -= 14
    col_w = (CONTENT_W - 30) / 2
    docs = [
        ("CV", "Ali Elhajjej — parcours, œuvres présentées"),
        ("CV", "Marwen Abouda — scénographies, compositions"),
        ("Vidéo", "extraits C9.H13.NO3 et PHOSPHENES, lien sur demande"),
        ("Photos", "sélection HD pour presse et programmes"),
    ]
    for i, (label, texte) in enumerate(docs):
        col, row = i % 2, i // 2
        x = M + col * (col_w + 30)
        yy = y - row * 34
        c.setFillColor(GREY)
        c.setFont("Helvetica-Bold", 6.4)
        c.drawString(x, yy, label.upper())
        for ligne in ds.wrap(texte, "Helvetica", 8.2, col_w - 4)[:2]:
            c.setFillColor(INK_SOFT)
            c.setFont("Helvetica", 8.2)
            c.drawString(x, yy - 11, ligne)
            yy -= 11

    y -= 78
    ds.rule(c, M, y, CONTENT_W)
    y -= 20
    ds.eyebrow(c, M, y, "La structure porteuse — DEBO", INK_SOFT, 6.8)
    ds.bullets(c, M, y - 18, CONTENT_W, [
        "Production, booking, ingénierie financière et mobilité internationale depuis 2012.",
        "Erkez Hip Hop : album et spectacle orchestral, Festival International de Carthage à guichets "
        "fermés, catalogue distribué à l'international.",
        "Studio DEBO : production audio, mixage et mastering pour la musique et le cinéma.",
    ], color=INK_SOFT, size=8.4, leading=12.0, gap=3.2)

    ds.bottom_band(
        c, "Calendrier",
        "Janv.–févr. 2027 protocoles et prototype à Tunis · mars–juin résidences de recherche · "
        "juil.–sept. phase finale et filages · oct.–nov. finition et première · 2028 version de tournée.",
        hauteur=88)
    c.showPage()


def build():
    c = canvas.Canvas(str(OUT), pagesize=ds.A4)
    c.setTitle("ÉTATS CHROMATIQUES — EPK 2027")
    c.setAuthor("DEBO Booking · Tunis")
    c.setSubject("Ali Elhajjej × Marwen Abouda (Marwen Blue)")
    page_cover(c)
    page_projet(c)
    page_axes(c)
    page_artistes(c)
    c.save()
    print(f"OK  {OUT.relative_to(ROOT)}  ({OUT.stat().st_size // 1024} Ko, 4 pages)")


if __name__ == "__main__":
    build()
