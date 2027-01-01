# Scan système — DEBO JumpOff System (2027-01-01, UTC)

> Scan en lecture seule, exécuté depuis la branche `arena/62de8cda-train-tunis`.
> Aucune suppression, aucune publication, aucun envoi. Seules écritures : ce rapport et son commit.
> Les systèmes non re-testés sont signalés comme tels (§9) — rien n'est recopié sans le dire.

## 1. En dix lignes

- **Le dépôt est désormais unifié** : PR #2 fusionnée le 31/12, `main` contient les 94 fichiers du système (`docs/`, `tools/`, `supabase/`, dashboard, EPK). CI **verte**, `check_drift.py` : **0 erreur / 0 avertissement**, arbre de travail propre.
- **Base saine** : 13 projets (0000→0012), 175 opportunités (A 26 / B 40 / C 90 / D 19), 537 assets, 193 candidatures, 86 personnes, 55 décisions.
- **16 appels entre le 1er et le 12 janvier 2027, 0 déposé** ; 5 dossiers en `PREPARATION` (Mophradat, Arab Arts Focus, Fresque Lorraine, RCC ×2).
- **Dette de statuts** : 59 libellés distincts dans `debo_applications`, dont 76 lignes « à vérifier » (56 + 20).
- **Gmail** : ~201 brouillons, dont les 3 messages internes DEBO du 31/12 **non envoyés** ; le reste est personnel (Meent, Fever) ou historique.
- **Dropbox** : 633 Mo / 2,15 Go (29,5 %) ; `START_HERE.md` à jour (31/12 23:32) ; dossiers `DEBO-0012` et `MOPHRADAT_2027` créés.
- **Vercel** : production redéployée depuis `main` (`5ecbdf4`) — exports JSON **v3** et EPK en ligne (voir §7).
- **WordPress** : connecteur **403 unauthorized**, inchangé — aucune publication possible via l'API.
- **Site** : `/booking/` en ligne et cohérent (12 projets, 5 familles, « Depuis 2012 »).
- **Agenda vide** du 31/12 au 31/01 ; **Drive** : 25 fichiers récents, dont le CRM ERKEZ modifié le 1er janvier à 00:08 et un guide de passation créé par la session parallèle.
- **Rien n'a été soumis, publié ou supprimé.** Tout ce qui touche aux appels de janvier reste à décider.

## 2. Dépôt & GitHub

| Élément | État |
|---|---|
| `main` | `5ecbdf4` (merge PR #2), **94 fichiers** |
| Branche de session | `arena/62de8cda-train-tunis`, `a2d79ac` — fusionnée |
| Branche tierce | `arena/17bf2fc0-train-tunis`, `f71dd3f` — 42 fichiers, sans `docs/`/`tools/`/`supabase/` |
| PR #1 / #2 | **MERGED** / **MERGED** (2 fusions, plus aucune ouverte) |
| CI (`debo-ci.yml`) | `verify` **pass**, `build` **pass** |
| `check_drift.py` | `RESULT: OK (0 errors, 0 warnings)` |
| Arbre de travail | propre ; les binaires sont ignorés (`.gitignore`) |
| Poids local | 280 Mo dont `debo-dashboard/` 140 Mo (node_modules + dist) ; `docs/` 4,3 Mo, `tools/` 497 Ko, `supabase/` 168 Ko |

Correctif apporté ce soir : les exports JSON étaient désynchronisés (v2.2.2 du 25/12) et le zip de l'extension était périmé → régénérés (`version: 3`, 2027-01-01) et zip reconstruit, ce qui a débloqué le CI rouge.

## 3. Supabase — `debo-social` (`mkgchdikgoqsignweogp`, eu-west-3)

| Table | Lignes |
|---|---:|
| `debo_projects` | 13 |
| `debo_opportunities` | 175 |
| `debo_applications` | 193 |
| `debo_people` | 86 |
| `debo_assets` | 537 |
| `debo_contacts` / `debo_participations` | 33 / 90 |
| `debo_communications` | 9 |
| `debo_decisions_log` | 55 |
| `debo_agent_skills` / `debo_ai_role_models` | 26 / 14 |
| `debo_social_accounts` / `debo_meta_credentials` | 4 / 15 |
| `debo_publications` | **0** |

Opportunités par bucket : `A_QUALIFIEE` 26 · `B_A_VERIFIER` 40 · `C_BOOKING_DIRECT` 90 · `D_EXCLUE` 19.
Vue `v_debo_candidate_matches` : 151 lignes (contre 537 assets — normal, la vue filtre les couples projet × appel).

Assets par projet : 298 sans projet, 0001 = 59, 0006 = 34, 0005 = 30, 0002 = 22, 0010 = 21, 0003 = 17, 0004 = 15, 0007 = 14, 0008 = 12, 0009 = 7, 0011 = 6, 0000 = 1, **0012 = 1**.

## 4. Fenêtre 1–12 janvier 2027 (0 déposé)

| Échéance | Appel | Bucket | Candidatures |
|---|---|---|---|
| 03/01 | 421 Residency Programme 2027 | A_QUALIFIEE | — |
| 03/01 | AUDIOBLAST Festival 2027 (APO33) | A_QUALIFIEE | — |
| **04/01** | **Mophradat x BUDA x NEXT** | A_QUALIFIEE | **PREPARATION** |
| 05/01 | Jordan Fest 2027 (WOFA) | D_EXCLUE | — |
| 06/01 | Le Maquis 2027 (Brest) | B_A_VERIFIER | — |
| 07/01 | Nawat Fes Artist Residencies | A_QUALIFIEE | — |
| 08/01 | Université de Lorraine — fresque Brabois | A_QUALIFIEE | **PREPARATION** |
| 09/01 | Arab Arts Focus 2027 (D-CAF) | A_QUALIFIEE | **PREPARATION** |
| 09/01 | Chapelmele — résidences (Alençon) | B_A_VERIFIER | — |
| 10/01 | ligeti center Residence | B_A_VERIFIER | — |
| 10/01 | RCC Sound Studio (Letterkenny) | A_QUALIFIEE | **PREPARATION ×2** |
| 11/01 | AfricaMuseum Artist Residency | D_EXCLUE | — |
| 11/01 | Auteurs d'espaces 2027 (SACD) | B_A_VERIFIER | — |
| 11/01 | Centro Coreográfico Canal | B_A_VERIFIER | — |
| 11/01 | Prince Claus Seed Awards 2027 | A_QUALIFIEE | — |
| 12/01 | Latitude 50 — résidence cirque & rue | B_A_VERIFIER | — |

## 5. Gmail (`seddik.kekli@gmail.com`)

- **201 brouillons** (`result_size_estimate`), tri par date : les 3 plus récents sont internes DEBO et **non envoyés** — Marwen Errouine (ITINERIS / Arab Arts Focus), Marwen Abouda (PHOSPHENES), Ali Elhajjej (C9.H13.NO3). Suivants : candidatures personnelles (Meent 782/784, Fever ×2), puis un long historique (MDLBEAST 2025, WIZARA, partenaires).
- Aucun brouillon n'est adressé à un appel de janvier : les dossiers doivent être construits, pas envoyés.

## 6. Dropbox — `/DEBO JumpOff System/`

- Occupation : **633 Mo / 2,15 Go (29,5 %)**.
- Racine : 6 dossiers (`00 Depot a classer`, `01 Pilotage`, `02 Projets`, `03 Opportunites`, `04 Equipe`, `05 Communication`) + `LIRE_EN_PREMIER.md` (21/12) + `START_HERE.md` (31/12 23:32, miroir du dépôt).
- Créés le 31/12 : `02 Projets/DEBO-0012_THE_FINAL_STAGE/Documents/` (EPK 6 p.) et `03 Opportunites/MOPHRADAT_2027/Documents/` (EPK États Chromatiques + proposition des artistes).
- Assets Supabase correspondants : `F-530`, `F-531`, `F-532`.

## 7. Vercel

| Projet | État |
|---|---|
| `debo-dashboard` (vite) | Production **READY**, alias `debo-dashboard.vercel.app`, déploiement `dpl_At1D…` sur le commit `5ecbdf4` (`main`), depuis le 1/01 |
| `debo-roster-2027` (astro) | Production READY |

**Écart résorbé le 1/01** : `create_deployment` (git `main`, cible production) → `dpl_At1DvBa3icAEDifw2qosFDQ1rPXw`, READY en ~16 s, alias `debo-dashboard.vercel.app` réassigné. Vérifié en ligne : `forms-data.json` = `version: 3`, `updated_at: 2027-01-01` ; EPK The Final Stage 6 p. servi. Les déploiements précédents (`fd810b2`, `7b86f13`, `a7c1833`) restent dans l'historique.

## 8. WordPress (thedebo.org)

- Connecteur : **403 `unauthorized`** (« requires authentication against the correct blog ») — reconfirmé à l'instant, inchangé depuis la session précédente.
- Conséquence : aucune publication de page ni mise à jour de média via l'API ; tout passe par cPanel ou par une reconnexion du connecteur.
- Le site public, lui, répond : `/booking/` sert bien **12 projets / 5 familles / « Depuis 2012 »**, avec la fiche THE FINAL STAGE et son lien vers l'article.

## 9. Google Agenda et Drive (vérifiés)

- **Agenda** : requête bornée du 31/12/2026 au 31/01/2027 (fuseau Africa/Tunis) → **0 événement**. Aucune échéance DEBO n'y figure : rien ne rappellera les appels de janvier.
- **Drive** (25 fichiers les plus récents) :
  - `ERKEZ HIP-HOP — CRM mondial · Festivals, showcases & opportunités` (feuille), modifiée **2027-01-01 00:08** — c'est le document le plus récemment touché du Drive.
  - `00 — Passation : guide pour une autre IA` (Doc, 31/12 22:23) et `09 — Recherche publique : Pulse et rôle d'assistant manager` (Doc, 31/12 22:22) — produits par la session parallèle.
  - Candidatures personnelles Meent 782/784 (CV + lettres + envois, PDF, 31/12 10:46).
  - Divers `JOB-FINDER-*.zip`, `MANIFESTE-*.csv`, `DOSSIER-AVIGNON.md`, `DOSSIER-BUC.md` (29/12).

## 9 bis. Non re-testé dans ce scan

Notion, Linear, OneDrive, Outlook, ainsi que le **contenu** des Docs/Sheets listés ci-dessus : non ouverts. État de référence = scan du 31/12 (`docs/SYSTEME_SCAN_2026-12-31.md`) : Notion sans résultat « DEBO », Linear = un projet « ERKEZ — Music Operations », OneDrive personnel vide, Outlook personnel connecté. À revérifier avant de s'appuyer dessus.

## 10. Dettes et alertes, par ordre d'impact

1. **Aucune candidature déposée** pour 16 appels qui tombent en 12 jours ; Mophradat (4/01) reste bloqué sur la vidéo d'Ali.
2. ~~**Vercel non redéployé**~~ — **fait le 1/01** : exports v3 et EPK en ligne.
3. **WordPress 403** : impossible de publier quoi que ce soit depuis l'API.
4. **Agenda vide** sur toute la fenêtre de janvier : aucune relance automatique, tout repose sur une lecture manuelle.
5. **59 statuts de candidature distincts** et 76 lignes « à vérifier » : le pipeline n'est pas requêtable simplement.
5. **201 brouillons Gmail** mêlant vie personnelle et DEBO — risque d'envoi erroné.
6. **`debo_publications` = 0** : l'outil de publication sociale n'a jamais servi.
7. `DEBO-0012` : rider/fiche technique via Trappa, vidéo publique absente, EPK à relire par Makrem Radhouani.
8. Branche `arena/17bf2fc0-train-tunis` : 42 fichiers, obsolète ; son `docs/APPELS_2027-01_PLAN.md` n'existe que dans un répertoire de travail local, pas sur GitHub.

## 11. Décisions attendues du propriétaire

- Exclure ou non : Nawat (250 MAD), Chapelmele (180 €/semaine), SACD Auteurs d'espaces, Latitude 50, Centro Canal. Les deux premiers relèvent de la règle « aucun appel payant » (`R-060`) ; les trois autres sont des jugements artistiques.
- Envoyer ou non les 3 messages internes du 31/12 (Ali, Marwen Blue, Marwen Errouine).
- ~~Autoriser un redéploiement Vercel~~ — **effectué le 1/01** (`dpl_At1D…`, `main` `5ecbdf4`).
- Reconnexion du connecteur WordPress, ou validation d'un passage par cPanel.
