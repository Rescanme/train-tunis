# Dossier de travail — Mophradat × BUDA × NEXT 2027

## *États Chromatiques* — Ali Elhajjej + Marwen Abouda (Marwen Blue)

> **Statut : préparation de dépôt, pas une confirmation.**
> Appel : **Mophradat × Kunstencentrum BUDA × NEXT Festival**, résidence de 3 semaines à Kortrijk (oct.–nov. 2027) + première au NEXT Festival.
> **Date limite : 4 janvier 2027, 22:00 UTC** — soit **J-4**.
> Formulaire en ligne **non sauvegardable** (une seule session, pas de retour arrière, aucun envoi par email accepté).
> **Règle bloquante : les réponses doivent être écrites par Ali et Marwen.** Le formulaire indique explicitement que les réponses générées par IA ne seront pas lues. Ce document est un **plan de travail**, pas un texte à copier.
> Pièce jointe de référence : [`PROPOSITION_ETATS_CHROMATIQUES_ALI_MARWEN_BLUE_2027.pdf`](PROPOSITION_ETATS_CHROMATIQUES_ALI_MARWEN_BLUE_2027.pdf) (6 pages, texte des artistes).

---

## 0. Documents produits — état au 31 déc. 2026

| Document | Fichier | Usage |
|---|---|---|
| **Document unique, 4 pages** | [`EPK_ETATS_CHROMATIQUES_2027.pdf`](EPK_ETATS_CHROMATIQUES_2027.pdf) | **le livrable à envoyer** : p.1 couverture + fiche technique · p.2 projet, questions, cadre · p.3 cinq axes, croisements, mouvements · p.4 artistes, repères, contact, structure porteuse |
| **Version web publique** | **https://thedebo.org/epk.html** (domaine du collectif) · secours : https://mkgchdikgoqsignweogp.supabase.co/functions/v1/etats-chromatiques | page autonome (edge function `etats-chromatiques`, hors WordPress) — **le lien à coller dans les formulaires** à la place d'un PDF ; imprimable en PDF depuis le navigateur |
| Fiche de référence Trappa / DEBO | [`FICHE_MOHAMED_SEDDIK_KEKLI_2026.md`](FICHE_MOHAMED_SEDDIK_KEKLI_2026.md) · source [`CV_MOHAMED_SEDDIK_KEKLI_2026.pdf`](CV_MOHAMED_SEDDIK_KEKLI_2026.pdf) | crédibilité de la structure porteuse ; alimente le **champ 8** (producteurs / plan de financement) |
| Versions longues (archivées) | `docs/archive/EPK_6P_2027.pdf` · `docs/archive/DOSSIER_8P_2027.pdf` | retirées du livrable — 14 pages jugées trop longues ; toujours récupérables au commit `9702ecd` |
| Page WordPress (à coller) | `docs/wordpress/etats-chromatiques-page.html` | le connecteur WordPress est en **lecture seule** (`rest_cannot_create`) : publication manuelle ou reconnexion avec un compte `edit_pages` |
| Générateur du livrable | `tools/build_epk_4p.py` | `python3 tools/build_epk_4p.py` → régénère le PDF 4 pages |
| Générateur des versions longues | `tools/build_etats_chromatiques_pdf.py` | écrit désormais dans `docs/archive/`, n'écrase plus le livrable |
| Archive Dropbox | `/DEBO JumpOff System/03 Opportunites/MOPHRADAT_2027/Documents/` | `EPK_ETATS_CHROMATIQUES_2027.pdf` + `PROPOSITION_ETATS_CHROMATIQUES_ALI_MARWEN_BLUE_2027.pdf` (déposés le 31/12/2026) |

**Identité graphique** : A4, Helvetica, palette **« bleu nuit & os »** — une échelle de valeurs (nuit `#0E1626` → graphite → brume → os `#B9AC8F`) avec un seul accent chaud, inversée sur la couverture noire. *Décision du 31/12/2026 : l'ancienne série de cinq bandes rouge-orange-jaune-vert-bleu a été abandonnée (lecture arc-en-ciel non voulue).* Bandeau sombre de bas de page ; les cinq tons marquent une progression, pas cinq catégories.

**À valider avant envoi** :
1. **Bio de Marwen** — rédigée d'après les éléments de sa fiche (`A_VERIFIER`), à confirmer par lui, mot pour mot.
2. **Visuels** — aucun photo n'est intégrée ; l'EPK renvoie à « sélection HD sur demande ». 3–4 images de *C9.H13.NO3* et *PHOSPHENES* suffiraient.
3. **Budget** — l'estimation de 20 000 € a été **retirée du document 4 pages** (un EPK de diffusion n'en porte pas). Elle reste disponible pour les appels qui l'exigent, sous forme de pièce séparée.

---

## 1. Décision de cadrage (31 déc. 2026)

| Point | Décision |
|---|---|
| Projet déposé | **États Chromatiques** (document des artistes) |
| Duo | **Ali Elhajjej** (porteur, corps / théâtre physique / écriture) + **Marwen Abouda « Marwen Blue »** (scénographie, lumière, vidéo, son) |
| Trio *FRÉQUENCE 216* | **Écarté** — la trame reste dans `PROPOSITION_TRIO_BLUE_ALI_TMK_2027.md` pour historique et pour les autres appels |
| Sortie performative | **Exigée** : le PDF décrit une recherche sans spectacle ; l'appel demande une production neuve **créée au NEXT Festival**. Une forme jouable est désormais décrite dans l'EPK (p.3 : trois mouvements, ≈ 40 min) |

Clés DB : Ali `DEBO-0005` / `PERS-N0001` — Marwen Abouda `DEBO-0011` / `PERS-N0055` — DEBO / Trappa `DEBO-P0007`. Emails : `lelectron77@gmail.com` et `mma.marwen@gmail.com`.

---

## 2. Contraintes officielles (page Mophradat, vérifiée le 31 déc. 2026)

- **Un seul artiste candidat** (« a performing artist from the Arab world »), avec **au maximum 3 collaborateurs — 4 personnes en tout**.
- Avoir **déjà créé et présenté des œuvres**.
- Projet **nouveau et original**, en **forme contemporaine de performance**.
- **Théâtre classique, théâtre communautaire, ballet** exclus. **Les propositions de concert sont exclues.**
- Formes expérimentales et discours progressistes encouragés.
- **Phase finale atteinte en septembre 2027** + **coproducteurs confirmés et/ou plan de financement** (la résidence ne couvre qu'une partie de la production).
- Dotation : **10 000 € tout compris** (vols, visas, per diem, contribution production, cachet NEXT). Aide au visa ; projet compensé si visa refusé.
- Réponses à tous les candidats **au plus tard le 1er mars 2027** ; entretiens en février.
- Rapport écrit à Mophradat dans les 2 semaines après la résidence.

**Lecture pour notre dossier** : le duo est conforme (2 personnes), la forme n'est pas un concert, les deux artistes ont déjà présenté des œuvres. Les deux vrais points faibles restent la **phase finale de septembre 2027** et les **coproducteurs**.

---

## 3. Acquis et manques — état au 31 déc. 2026

**Acquis (à réutiliser dans les champs 3, 4, 6, 7)** : les cinq axes de recherche (couleur / son / corps / lumière-image / espace), la méthodologie collaborative, les cinq phases de résidence, les croisements expérimentaux (mouvement→son, son→image, couleur→corps, lumière→perception, projection→scène), le cadre pratique (boîte noire modulable, projection, atelier ouvert), les trois mouvements et la durée (≈ 40 min, format court 20 min).

**Manquant — bloquant pour le dépôt :**

| # | Manque | Qui | État |
|---|---|---|---|
| 1 | Nom du collaborateur « à confirmer » p.1 et p.6 du PDF des artistes → Marwen Abouda + rôle | Marwen | **couvert par l'EPK** ; reste son accord explicite |
| 2 | Sortie performative (titre, durée, ce qu'on voit, ce qui est créé au NEXT) | Ali + Marwen | **décrite** (EPK p.3) ; à valider par eux |
| 3 | Phase finale sept. 2027 + coproducteurs / plan de financement | DEBO + artistes | **ouvert** |
| 4 | CV PDF regroupé (≤ 5 Mo) | Ali + Marwen | **CV d'Ali reçu** le 29 déc. (`gmail 1a2c182e8649ba14`) · **CV de Marwen manquant** |
| 5 | Portfolio PDF (≤ 20 Mo) avec **liens YouTube ou Vimeo uniquement** | Ali + Marwen | **manquant** |
| 6 | Lien vidéo public d'Ali (le `.mov` Google Drive est refusé) | Ali | **manquant** |
| 7 | Dispos oct.–nov. 2027 (3 semaines à Kortrijk) | Ali + Marwen | **à confirmer** |

---

## 4. Le point dur : quelle forme performative ?

Le PDF des artistes s'arrête à la recherche. Or NEXT attend **une pièce à première**. Trois cadres possibles — **c'est aux artistes de trancher** ; je ne rédige pas leur prose :

- **A. Forme plateau ~40 min, trois états.** Un corps, un dispositif lumière/son/projection ; trois tableaux traités comme trois états (anxiété / mélancolie / joie), sans texte explicatif ; le public traverse des atmosphères sans qu'on lui nomme ce qu'il doit ressentir. *Le plus compatible avec une case horaire de festival et une boîte noire.*
- **B. Installation performative en boucle (2–3 h), entrée et sortie libres.** Plus proche de l'idée d'« espace comme expérience émotionnelle », mais difficile à caser dans une programmation de festival et à documenter en portfolio.
- **C. Conférence-performance / laboratoire ouvert.** Une étape de travail présentée et démontée en direct. Risque : lu comme de la R&D, donc faible face au critère « production finalisée ».

**Recommandation de travail : A**, avec des traces de B (un espace d'entrée chromatique) si le lieu le permet.
**État** : A a servi de base à l'EPK (p.3 et p.5) — « I Anxiété / II Mélancolie / III Joie », forme complète ≈ 40 min, format court 20 min + bord de scène. Si les artistes choisissent B ou C, ce sont les pages 3 et 5 de l'EPK qui changent.

---

## 5. Les 10 champs du formulaire (limites vérifiées)

| # | Champ | Limite | Rédigé par | Source de l'info |
|---|---|---|---|---|
| 1 | Working title | court | Ali + Marwen | *États Chromatiques* (à confirmer comme titre définitif) |
| 2 | Practice & interests | 2 000 car. | Ali (porteur) | parcours Ali + comment il croise la pratique de Marwen |
| 3 | Main idea / concern | 2 000 car. | Ali + Marwen | « pourquoi ces questions, maintenant » — les 5 questions de l'EPK p.2 |
| 4 | Project description | 2 500 car. | Ali + Marwen | forme retenue §4 + les 5 axes (EPK p.3) |
| 5 | Collaborators & roles | 1 000 car. | Ali | Ali / Marwen, 2 personnes (4 max.) |
| 6 | Completed steps + work plan until 2027 | 1 500 car. | Ali + Marwen | *C9.H13.NO3* (5 déc. 2026, DARNA), *PHOSPHENES*, puis jalons fév.–sept. 2027 (EPK p.4) |
| 7 | Goals to finalise at BUDA + tech needs | 1 500 car. | Marwen | réglage capteur/lumière/son, spatialisation, filage plateau — le cadre technique de l'EPK p.2 |
| 8 | Producers / co-producers / financing plan | 1 500 car. | DEBO (Trappa) | DEBO producteur délégué (depuis 2012) + Culture Moves Europe / Wijhat **en cours de dépôt** (à qualifier honnêtement : rien n'est acquis) |
| 9 | CVs PDF | ≤ 5 Mo | Ali + Marwen | un seul PDF regroupé — **CV Ali reçu, CV Marwen manquant** |
| 10 | Portfolio PDF | ≤ 20 Mo | Ali + Marwen | images + liens **YouTube / Vimeo** uniquement — **manquant** |

---

## 6. Calendrier des 4 jours

- **31 déc.** — document envoyé aux deux artistes ; validation du duo et du cadre performatif. **Fait** : EPK 4 pages construit, palette arrêtée, structure porteuse documentée, dossier et fiche à jour.
- **1er janv.** — Ali + Marwen : titre définitif, forme (§4), dispo oct.–nov. 2027, **CV Marwen**, **liens vidéo YouTube/Vimeo**.
- **2 janv.** — DEBO : champs 5, 6, 8 (rôles, jalons, financement honnête) + PDF CV regroupé.
- **3 janv.** — relecture croisée par les artistes, **réécriture dans leurs mots**, portfolio final.
- **4 janv. (avant 22:00 UTC)** — remplissage en **une seule session** et envoi. Rien par email.

---

## 7. Ce qui reste à confirmer par les artistes

1. Titre définitif.
2. Forme performative retenue (A / B / C) et durée — A est pour l'instant la base de l'EPK.
3. Qui parle au nom du duo dans le champ 2 (Ali pressenti, il est le porteur du document).
4. **Liens YouTube/Vimeo** de chacun + **CV de Marwen**.
5. Disponibilité pour 3 semaines entre octobre et novembre 2027.
6. Accord explicite de Marwen pour figurer comme collaborateur nommé **et** validation de sa bio.

---

## 8. La structure porteuse — DEBO (matière pour le champ 8)

Source : [`FICHE_MOHAMED_SEDDIK_KEKLI_2026.md`](FICHE_MOHAMED_SEDDIK_KEKLI_2026.md), établie sur le CV fourni par le propriétaire.

- **Fondation** : DEBO ouvre en **2012** (location du lieu, début des travaux) et se structure juridiquement en **2013**. Formulation publique retenue : « depuis 2012 » ; 2013 seulement si la forme juridique est demandée.
- **Périmètre** : production et booking, ingénierie financière (montage de budgets, subventions de fonds européens et d'ambassades, reddition de comptes et audits), tournées internationales, visas et fret technique, résidences axées sur l'égalité des genres.
- **Références citées** : *Erkez Hip Hop* — album et spectacle orchestral, **Festival International de Carthage à guichets fermés**, catalogue distribué à l'international, **plus de 11 000 auditeurs mensuels Spotify** (chiffres du dossier Adami, non vérifiables en ligne : à ne citer qu'avec la mention « selon le dossier Adami ») ; titre *Laariba* (+1 M streams).
- **Studio DEBO** : production audio, mixage et mastering pour la musique et le cinéma (documentaire international *WizDom*), protocoles MTC/MMC.
- **Direction** : Mohamed Seddik Kekli (Trappa), directeur artistique et producteur phonographique, fondateur de DEBO.

---

## 9. Journal des décisions

| Date | Décision | Effet |
|---|---|---|
| 31 déc. 2026 | Livrable ramené de 14 pages (6 + 8) à **un document de 4 pages** | le dossier de résidence de 8 pages est archivé ; l'EPK absorbe le projet, les axes, la forme et les artistes |
| 31 déc. 2026 | Palette arc-en-ciel abandonnée → **bleu nuit & os** | échelle de valeurs, un seul accent, plus aucune lecture de drapeau |
| 31 déc. 2026 | **CV Trappa ingéré** dans `debo_people` (`DEBO-P0007`, `historical_json.cv_2026`) | la structure porteuse devient citable dans le champ 8 et sur l'EPK p.4 |
| 31 déc. 2026 | **Fondation de DEBO tranchée** : ouverture 2012, structuration juridique 2013 | 2012 retenu dans les documents publics |
| 31 déc. 2026 | Budget 20 000 € **retiré de l'EPK** | reste disponible en pièce séparée pour les appels qui l'exigent |
