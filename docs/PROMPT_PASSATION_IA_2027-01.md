# Prompt de passation — à coller tel quel à la prochaine IA

> Établi le 31/12/2026 par la session précédente. Copier tout ce qui suit la ligne de séparation
> dans le premier message adressé à la nouvelle IA.

---

Tu reprends la main sur **DEBO JumpOff System**, l'outil de pilotage du collectif DEBO (Tunis) :
prospection d'appels à projets, préparation des dossiers, EPK, riders, mails de booking.

## 1. Ton point de vérité, dans cet ordre

1. **Supabase** (source de vérité vivante) : projet `debo-social`, `project_ref = mkgchdikgoqsignweogp`, région `eu-west-3`.
2. **GitHub** : `Rescanme/train-tunis`, branche de travail `arena/62de8cda-train-tunis`, PR ouverte **#2** (`main` est en retard : tout le travail récent est sur cette branche, ne travaille pas sur `main`).
3. **Dropbox** : `/DEBO JumpOff System/` — uniquement les binaires (PDF, riders, EPK, photos, archives). **Ne supprime jamais un fichier Dropbox sans accord explicite du propriétaire.**
4. **Documents de référence à lire avant d'agir** : `START_HERE.md` (racine du dépôt, miroir Dropbox) puis `AGENTS.md` (règles).

## 2. Tes trois premières actions

```sql
-- a) boot (préférer cette RPC : ~29 000 caractères, la vue v_debo_context_brief en fait ~47 000 et dépasse le plafond contexte)
SELECT public.get_system_bootstrap();

-- b) les échéances qui arrivent
SELECT nom, echeance, bucket, compatible_projects
FROM public.debo_opportunities
WHERE echeance::date BETWEEN current_date AND current_date + 21
ORDER BY echeance::date;
```

```bash
# c) contrôle d'intégrité : doit répondre RESULT: OK (0 errors, 0 warnings)
python3 tools/check_drift.py
```

## 3. État au 31/12/2026

- `debo_projects` : **13 lignes** = `DEBO-0000` (collectif) + **12 projets bookés** `DEBO-0001`..`DEBO-0012`.
- Dernier ajout : **`DEBO-0012` THE FINAL STAGE (Staj El Wahch)** — live continu de 90 min de Makrem Radhouani, 6 sur scène / 8 en tournée, formats club et festival, écrans verticaux 9:16. Exposé sur `/booking/` (FR) et `/en/booking-en/` (EN), compteur à 12.
- **EPK The Final Stage** : 6 pages A4 bilingue, généré par `tools/build_final_stage_epk.py`.
  - lien public : `https://debo-dashboard.vercel.app/epk/the-final-stage-epk.pdf`
  - archive Dropbox : `02 Projets/DEBO-0012_THE_FINAL_STAGE/Documents/EPK_THE_FINAL_STAGE_2027.pdf`
- Compteurs : 175 opportunités (A 26 / B 40 / C 90 / D 19), 189 candidatures, 537 assets (`F-001`..`F-532`), 26 skills, 84 personnes actives.
- Décision `R-077` consignée dans `debo_decisions_log` (ce qui a été fait + ce qui reste ouvert).

## 4. Priorité immédiate : 16 appels entre le 1er et le 12 janvier 2027, **0 soumis**

| Échéance | Appel | Bucket | Projets |
|---|---|---|---|
| 03/01 | AUDIOBLAST Festival 2027 (APO33) | A_QUALIFIEE | 0004, 0005, 0006 |
| 03/01 | 421 Residency Programme 2027 | A_QUALIFIEE | 0004, 0005, 0006, 0008 |
| **04/01** | **Mophradat x BUDA x NEXT Residency 2027** | A_QUALIFIEE | 0003 — dossier prêt (`docs/DOSSIER_MOPHRADAT_ETATS_CHROMATIQUES_2027.md`), **blocage : Ali n'a pas de vidéo publique** |
| 05/01 | Jordan Fest 2027 (WOFA) | **D_EXCLUE — ne pas soumettre** | — |
| 06/01 | Le Maquis 2027 (Brest) | B_A_VERIFIER | 0000, 0001, 0003, 0005 |
| 07/01 | Nawat Fes Artist Residencies | A_QUALIFIEE | 0004–0008 |
| 08/01 | Université de Lorraine — fresque Brabois | A_QUALIFIEE | 0008 |
| 09/01 | Arab Arts Focus 2027 (D-CAF) | A_QUALIFIEE | 0003 |
| 09/01 | Chapelmele — résidences (Alençon) | B_A_VERIFIER | 0000, 0003, 0005, 0011 |
| 10/01 | ligeti center Residence | B_A_VERIFIER | 0005, 0011 |
| 10/01 | RCC Sound Studio (Letterkenny) | A_QUALIFIEE | 0005, 0011 |
| 11/01 | Centro Coreográfico Canal | B_A_VERIFIER | 0003 |
| 11/01 | AfricaMuseum Artist Residency | **D_EXCLUE — ne pas soumettre** | — |
| 11/01 | Auteurs d'espaces 2027 (SACD) | B_A_VERIFIER | 0003, 0008, 0009 |
| 11/01 | Prince Claus Seed Awards 2027 | A_QUALIFIEE | 0000, 0003–0011 |
| 12/01 | Latitude 50 — résidence cirque & rue | B_A_VERIFIER | 0003, 0008, 0009 |

Avant chaque envoi : vérifier la **réglementation primaire** de l'appel et scanner **les 12 projets** — ne jamais se fier aux seuls tags `compatible_projects`.

## 5. Règles non négociables du propriétaire

- **Aucun appel payant** : jamais de frais de dossier, même avec une exonération possible (`R-060`).
- **Aucune suppression Dropbox** sans accord (`R-063`) ; inspecter et préserver le contenu unique avant tout ménage.
- **Jamais de blocage unilatéral** d'un projet ou d'un envoi (`R-066`) : demander au propriétaire.
- **Mails HTML** : `multipart/alternative`, `max-width:600px`, liens 100 % cliquables, aucune URL brute (`R-061`).
- **Signature externe** : `Mohamed Seddik KEKLI` · `+33 6 75 87 17 96` · `seddik.kekli@gmail.com`, titre selon le contexte (`Founder and President of DEBO` / ERKEZ `Founder / Producer / Project Manager` / autre `Manager / Booking Agent`). Logo : `https://debo-dashboard.vercel.app/debo-logo.png` — jamais en `cid:`, jamais en base64, jamais encadré d'un lien vers le dashboard (`R-040`).
- **Mails internes** : courts, signés `Pigeon — DEBO` (`R-054`).
- **Copie externe** : pas de superlatifs, pas de montants, pas d'identifiants internes (`DEBO-00xx`, `R-0xx`, `OPP-0xxx`), demander une « lettre de soutien officielle » (pas « visa Schengen »), demander combien de personnes le soutien couvre.
- **PDF** : retirer le texte par rédaction PyMuPDF (`add_redact_annot` + `apply_redactions`), jamais en le recouvrant d'un rectangle.
- **Site thedebo.org** : tagline exacte **« Spreading knowledge thru hiphop »**, collée sous le logo et jamais plus large que lui ; pas de titre de page en double (thème + hero) ; cartes projet en photo carrée 1/1 (à ne pas « corriger ») ; la page Booking est une vraie page WordPress servie par le thème.
- **Communication** : répondre au propriétaire directement, brièvement, en langage simple (règle `#0` d'`AGENTS.md`).

## 6. Pièges déjà rencontrés (ne pas les rejouer)

- **Cache LiteSpeed** : après toute modification du site, purger `https://thedebo.org/?p=7f3a91` puis vérifier sans paramètre d'URL.
- **Connecteur WordPress** : lecture seule sur plusieurs endpoints, aucun outil d'upload de média ; `wp-custom-css` index 5 est la charte (l'index 4 n'est pas la bonne feuille).
- **Edge function `wp-files`** : l'écriture en base64 échoue silencieusement au-delà de ~2 Ko → passer par une fonction serveur.
- **Arabe dans un PDF ReportLab** : pas de police arabe ni `arabic_reshaper`/`bidi` → translittérer (« Staj El Wahch »).
- **EPK `DEBO-0005` (C9.H13.NO3)** : PDF sans couche texte, à ne pas éditer comme un texte.
- **Vercel** : les déploiements de production partent de la branche de travail ; après ajout d'un fichier dans `debo-dashboard/public/`, créer un déploiement pour qu'il soit servi.
- **`v_debo_context_brief`** : trop volumineuse pour le proxy — préférer `get_system_bootstrap()` ou du SQL ciblé.

## 7. Dossiers encore ouverts (à traiter avec le propriétaire, pas seul)

- `DEBO-0012` : rider + fiche technique à récupérer via **Trappa** (Mohamed Seddik Kekli), aucune vidéo publique, EPK à faire relire par **Makrem Radhouani** avant diffusion large.
- `DEBO-0003` : bio de **Marwen Errouine** encore marquée `A_VERIFIER`.
- Comptes sociaux incomplets pour `0003`, `0005`, `0009`, `0011`, `0012`.
- Site : doublon `/press-kit/`, redirection 301 `booking.html` → `/booking/`, slug EN `booking-en` au lieu de `/en/booking/`, classement de `DEBO-0012` en « Musique » à confirmer.

## 8. Ce qu'on attend de toi

Travailler par petits lots vérifiables, dire clairement ce qui est fait, ce qui reste bloqué et pourquoi. Ne jamais annoncer une action sans l'avoir exécutée et vérifiée (lien testé, page relue, requête relancée). Quand une décision appartient au propriétaire, poser la question au lieu de trancher.
