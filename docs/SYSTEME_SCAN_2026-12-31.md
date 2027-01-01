# Scan complet — DEBO JumpOff System (au 2026-12-31, session passation)

> Scan en lecture seule. Aucune suppression, aucune publication, aucun envoi externe.
> Couverture détaillée en fin de document (ce qui a été ouvert / pas ouvert).

## 1. En 8 lignes

- Le système est **opérationnel mais éclaté** : la documentation, les outils et l'arbre complet (docs/, tools/, supabase/) vivent sur la branche PR #2 (`arena/62de8cda-train-tunis`, `db1117f`), pas sur la branche de travail courante (`arena/17bf2fc0-train-tunis`, = `main`, arbre minimal de 41 fichiers).
- PR #1 fusionnée le 21/12 (dashboard, forms, autofill). **PR #2 ouverte** (DEBO-0012 + passation), mergeable.
- Supabase `debo-social` (eu-west-3) répond : 13 projets, 175 opportunités (26 A / 40 B / 90 C / 19 D), 193 candidatures, 537 assets, 86 personnes, 9 communications, 55 décisions.
- **0 candidature déposée pour les 16 appels du 1–12 janvier 2027.** Mophradat en PREPARATION depuis le 31/12.
- Gmail : 30 561 messages / 14 746 fils / ~201 brouillons (dont candidatures emploi personnelles + 3 brouillons internes créés cette session, **non envoyés**).
- Vercel : 2 projets, `debo-dashboard` en production READY (`debo-dashboard.vercel.app`).
- WordPress : connecteur **403 unauthorized** → impossible de lire/publier via l'API depuis cette session (site public présumé OK, non re-testé).
- Google Agenda : **0 événement sur le 1–12 janvier 2027** → aucune échéance DEBO n'y figure.

## 2. Dépôt & GitHub

| Élément | État |
|---|---|
| Branche de travail | `arena/17bf2fc0-train-tunis` (= `main`, 36098d7, merge PR #1) |
| Branche système | `arena/62de8cda-train-tunis` = PR #2 (`db1117f`, +40 064 / −297 lignes, 64 fichiers) |
| PR | #1 MERGED 21/12 ; **#2 OPEN, MERGEABLE** (titre « DEBO-0012 The Final Stage, EPK 2027 bilingue & docs de passation ») |
| Working tree | propre sauf `docs/` non suivi (nos 2 livrables : `APPELS_2027-01_PLAN.md`, ce scan) |
| Taille | 35 Mo, 41 fichiers suivis sur cette branche |
| Désalignement | sans bascule/merge, `tools/check_drift.py`, `docs/`, `supabase/` sont **absents** du working tree courant |
| Écart site | `Est. 2013` (site) vs « depuis 2012 » (docs) — toujours ouvert |

## 3. Supabase — base `mkgchdikgoqsignweogp` (projet `debo-social`)

| Table | Lignes | Note |
|---|---|---|
| debo_projects | 13 | DEBO-0000..0012, tous `app_blocked=false` |
| debo_opportunities | 175 | A 26 / B 40 / C 90 / D 19 |
| debo_applications | 193 | dont 56 « historique à vérifier », 20 « à vérifier non soumise » — dette de données |
| debo_people | 86 | 84 actives + 2 exclues (estimation passation) |
| debo_assets | 537 | aucun asset manquant bloquant hors dossiers listés |
| debo_contacts | 33 | |
| debo_participations | 90 | |
| debo_communications | 9 | |
| debo_decisions_log | 55 | dernières : R-077 (12e projet), R-076 (/find 8 opportunités), R-075 (Radar abandonné), R-073 (horloge /forms) |
| debo_agent_skills | 26 | |
| debo_publications / debo_match_feedback | 0 / 0 | **moteur de publication sociale inutilisé** |
| debo_social_accounts | 4 | comptes/jetons à compléter ; `META_LONG_USER_TOKEN` à renouveler avant 2027-02-09 |
| v_debo_candidate_matches | 151 | moteur vs 537 (vue smart_matches) — cohérent à surveiller |
| debo_meta_credentials | 15 | |

Vues : `v_debo_context_brief` (trop grosse pour l'outil), `v_debo_smart_matches` (537), `v_debo_asset_unlock_roi`.

## 4. Gmail (`seddik.kekli@gmail.com`)

- 30 561 messages, 14 746 fils.
- **~201 brouillons** — majoritairement des candidatures emploi personnelles (Meent, Fever) + brouillons historiques ; aucun brouillon lié aux 16 appels de janvier (vérifié un par un via la liste récente).
- **3 brouillons DEBO créés cette session, NON ENVOYÉS** (R-001) :
  1. Ali Elhajjej — « C9.H13.NO3 — fenêtres du 3 au 11 janvier » (`r4007191073068891312`)
  2. Marwen Abouda — « PHOSPHENES — fenêtres du 3 au 11 janvier » (`r-5944625725453373743`)
  3. Marwen Errouine — « ITINERIS — Arab Arts Focus (Le Caire)… » (`r-509568187004254507`)
- Derniers événements internes : envoi Kuopio/Arab Arts Focus déjà faits par KA le 21/12 (SENT).

## 5. Dropbox — `/DEBO JumpOff System/`

- Racine : `00 Depot a classer`, `01 Pilotage`, `02 Projets`, `03 Opportunites`, `04 Equipe`, `05 Communication` + `LIRE_EN_PREMIER.md` (21/12) + `START_HERE.md` (**mis à jour 2026-12-31 23:32**, 12 Ko).
- `01 Pilotage/` : SOURCE_HISTORIQUE_participants.json + ~40 fiches personnes (PERS-N*, DEBO-P*) — profondeur 2 seulement scannée.
- MOPHRADAT_2027 déposé le 31/12 (d'après le dossier docs).

## 6. Vercel — équipe Trappa (team_H03J15…)

| Projet | Framework | État |
|---|---|---|
| `debo-dashboard` | vite | Production **READY/PROMOTED** → `debo-dashboard.vercel.app` (alias aussi `debo-dashboard-trappa2.vercel.app`). Dernier déploiement `dpl_79hZ…` (31/12, branche PR #2, « EPK The Final Stage publié ») |
| `debo-roster-2027` | astro | production READY (alias `debo-roster-2027.vercel.app`) |

## 7. WordPress (thedebo.org)

- Connecteur : **403 unauthorized** (« requires authentication against the correct blog ») → aucune lecture/écriture possible depuis cette session. Le site public est supposé servi par cPanel (hors connecteur), **non re-testé**. Connecteur réputé lecture seule côté création (`rest_cannot_create`) d'après la doc (état non revérifié).

## 8. Google / Microsoft / autres

| Service | État |
|---|---|
| Drive | 10 fichiers « DEBO » récents listés ; feuille CRM `ERKEZ HIP-HOP — CRM mondial` modifiée **2026-12-31 23:53** |
| Sheets | feuille CRM identifiée (`1VG-aePJ…`), non ouverte |
| Agenda | connecté ; **fenêtre 1–12/01/2027 : 0 événement** |
| Notion | connecté ; recherche « DEBO » → 0 résultat (intégration sans objet partagé ?) |
| Linear | connecté ; 1 projet visible : « ERKEZ — Music Operations » (backlog, équipe SED) |
| OneDrive | perso, connecté, ~0 octet utilisé / 5 Go |
| Outlook | connecté, credentials OK (`seddik.kekli@gmail.com`) |
| WordPress | 403 (cf. §7) |

## 9. Fenêtre 1–12 janvier 2027 — état (0 soumise)

- Sources primaires ouvertes pour les 14 appels non verrouillés ; `debo_opportunities` complétées (`source_primaire_consultee=true`, `last_verified_at=2026-12-31`).
- 5 dossiers `PREPARATION` dans `debo_applications` : Mophradat (existant), Arab Arts Focus (ITINERIS), RCC ×2 (Ali, Marwen Blue), Fresque Nancy (StreetMan).
- **Aucun bucket modifié sans accord.** Recommandations d'exclusion : Nawat (250 MAD, R-060), Chapelmêle (180 €/sem, R-060), SACD Auteurs d'espaces (œuvre 2026+ requise), Latitude 50 (cirque/rue), Centro Canal (estreno absoluto + Madrid). 421 Residency : projet + cohorte + lien de dépôt non tranchés.
- Plan détaillé : `docs/APPELS_2027-01_PLAN.md`.

## 10. Alertes & dettes

1. **Branche** : le working tree courant ne reflète pas le système documenté (docs/tools absents) — risque de décisions erronées si on travaille depuis `arena/17bf2fc0-train-tunis`.
2. **WordPress 403** : publication manuelle ou reconnexion requise.
3. **Calendar vide** sur la fenêtre critique (3/01 AUDIOBLAST & 421, 4/01 Mophradat, 9/01 AAF, 10/01 RCC, 11/01 Seed Awards).
4. **~201 brouillons Gmail** en attente + mélange emploi perso / DEBO — risque d'envoi erroné ; tri nécessaire (non fait, non autorisé).
5. META_LONG_USER_TOKEN à renouveler avant 2027-02-09 ; openrouter-proxy v26 (8 000 car.) **non déployé**.
6. DEBO-0012 : rider/fiche technique via Trappa manquant ; EPK 6 p. à relire par Makrem ; aucune vidéo publique.
7. debo_applications : 56 + 20 lignes historiques « à vérifier » non réconciliées.
8. `debo_publications` = 0 → aucun post social automatisé n'a jamais été publié via le système.
9. Écart « Est. 2013 » (site) vs « depuis 2012 » (docs) non tranché ; thedebo.org/en/home-en/ HTTP 500 connu (débogage non fait).
10. Pilotage.xlsx Dropbox non ouvert (accès OK) ; PILOTAGE Supabase/export non régénéré cette session.

## 11. Couverture du scan (honnêteté)

- Ouvert : Supabase (schémas de tables clés + compteurs + 14 notes de sources primaires), dépôt (2 branches, PRs, diff), Vercel (projets + déploiements), Gmail (profil + liste brouillons/messages), Dropbox (2 niveaux), Google (Drive/Sheets/Agenda), Linear, Notion, OneDrive, Outlook.
- Non ouvert : contenu des ~201 brouillons, PILOTAGE.xlsx, site thedebo.org de bout en bout, toutes les pages Dropbox en profondeur > 2, moteur smart-match non exécuté, `check_drift.py` non exécuté (absent de cette branche ; à lancer depuis `arena/62de8cda-train-tunis`).
- Aucune modification externe autre que : mise à jour de notes Supabase (`source_primaire_consultee`, `last_verified_at`, notes horodatées 2026-12-31), 4 lignes `debo_applications` insérées (PREPARATION), 3 brouillons Gmail internes créés, 2 fichiers ajoutés dans le working tree (`docs/APPELS_2027-01_PLAN.md`, ce rapport).
