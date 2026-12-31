# Page booking DEBO — mode d'emploi

> Mise en service : **31 décembre 2026**. Hébergement : edge function Supabase `booking`
> (projet `debo-social`, `verify_jwt = false`), car le connecteur WordPress est en lecture seule.

## Adresses

**En production, sur le domaine du collectif** — https://thedebo.org/booking.html
**Secours (fonction brute)** — https://mkgchdikgoqsignweogp.supabase.co/functions/v1/booking
**Données** — `…/functions/v1/booking?format=json` renvoie la liste brute.

La version `thedebo.org` est un fichier statique déposé dans `/public_html` par l'API cPanel
(`CPANEL_HOST` / `CPANEL_USER` / `CPANEL_TOKEN`) ; son JavaScript appelle la fonction en absolu,
donc les ajouts et archivages passent toujours par la base.

La page lit la table `debo_projects` : **toute modification en base apparaît sur la page**, et
inversement. Elle affiche pour chaque projet : identifiant, nom, discipline, résumé, et les liens
publics présents dans `verified_links` (EPK en ligne, site, vidéo, YouTube, Instagram).

## Fonctions

| Action | Où | Effet en base |
|---|---|---|
| Chercher | champ de recherche | filtrage côté navigateur (nom, discipline, résumé) |
| Voir les archivés | bouton | affiche aussi les projets `active = false` |
| **Ajouter un projet** | Mode admin → formulaire | `INSERT` dans `debo_projects` avec l'identifiant suivant (`DEBO-00xx`) |
| **Archiver** | Mode admin → carte du projet | `active = false` — le projet sort de la liste publique |
| **Restaurer** | Mode admin → carte archivée | `active = true` |

L'archivage **n'efface rien** : aucune suppression n'est exposée, ce qui évite les erreurs
irréversibles. Une suppression réelle reste possible en base, à la main.

## Clé d'administration

Stockée dans les secrets Supabase du projet sous `BOOKING_ADMIN_KEY` — la valeur n'est pas
recopiée ici. Pour la changer : secrets du projet `debo-social`, puis recharger la page.
Elle se saisit une seule fois par navigateur (conservée en `localStorage`) : « Mode admin » →
coller la clé → « Enregistrer la clé ».

Sans clé valide, le serveur répond `401` à toute écriture : la page reste consultable par tous,
mais seule une personne qui possède la clé peut ajouter ou archiver.

## Limites connues

1. **Le domaine est fait** : `thedebo.org/booking.html` et `thedebo.org/epk.html` sont en ligne depuis
   le 31/12/2026 (dépôt cPanel, vérifié). Reste à faire un jour : des URLs propres
   (`thedebo.org/booking` sans `.html`) via une règle de réécriture dans `.htaccess`.
2. **Vérification des écritures** : l'ajout et l'archivage ont été validés au niveau base
   (insertion, `active = false`, suppression de la ligne de test) ; le trajet HTTP n'a pas pu être
   rejoué puisque le sandbox n'a pas d'accès sortant vers Supabase. Premier test à faire depuis le
   navigateur avec la clé.
3. Les liens affichés dépendent de la propreté de `verified_links` : une valeur en texte libre
   (ex. « MANQUANT au 31/12/2026 — … ») ne produit pas de bouton.

## Organisation par famille de pratique

La page présente **cinq sections** : Musique, Théâtre & performance, Danse, Arts visuels,
Art sonore & scénographie.
Tous les projets musicaux — rap & fusion, reggae & dub, jazz, soufi & monde, stambeli & fusion —
sont réunis dans **une seule section « Musique »**. **C9.H13.NO3 (DEBO-0005)** est un projet de
théâtre-performance, pas de musique : sa discipline est `theatre_performance` et il figure dans la
section « Théâtre & performance », triée par genre
puis par identifiant, le genre restant lisible sur chaque carte
(`DEBO-0002 · musique reggae dub`).

Le classement vient d'une fonction `famille()` dans le script de la page : tout `discipline` commençant
par `musique` va dans Musique, `theatre*` ou `performance*` dans Théâtre & performance, `danse*` dans
Danse, `art_visuel*` dans Arts visuels, `art_sonore*` dans Art sonore. Une valeur inconnue tombe dans « Autres disciplines ».
Un sommaire cliquable et un compteur par section restent en tête de page.

## Entités exclues de la liste publique

`DEBO-0000` (le collectif lui-même) est filtré dans la fonction (`EXCLUS = ["DEBO-0000"]`) : la
structure n'est pas un spectacle, elle ne doit pas apparaître à côté des projets dans l'EPK ou le
booking. Le filtre est côté API, donc `?format=json` et la page restent cohérents ; rien n'est
supprimé en base.

## Photos des projets

Onze projets sur douze ont une photo servie depuis le domaine : `https://thedebo.org/debo-000N.jpg`
(DEBO-0000 est le collectif lui-même, il garde le logo).

Chaîne de publication, reproductible :

1. la source est choisie dans les `debo_assets` Dropbox du projet (dossier `Photos_et_visuels` ou `materials`) ;
2. une table de file d'attente `debo_web_images` (`project_id`, `filename`, `source_url`, `bytes`, `done`, `http`, `note`) porte le travail ;
3. `cpanel-deploy?action=publish-images` télécharge chaque source, refuse au-delà de 5 Mo, dépose par
   `Fileman::upload_files` dans `/public_html`, puis écrit `verified_links.photo` dans `debo_projects` ;
4. la page booking lit ce champ et affiche la vignette ; à défaut, la carte reste typographique.

État au 31/12/2026 : 11 images publiées, de 30 Ko à 1,2 Mo. **CONTRAST** a été changé le 31/12 :
la première source (`Leo Mercier.jpg`, 101 Ko) était une photo créditée au nom d'un photographe, pas
un visuel de scène identifiable ; elle est remplacée par `debo-0006-live.jpg` (77 Ko, Slim Abida en
concert, crédit Ala Ben Fguira). L'ancien fichier reste sur le serveur, sans référence : supprimable. Les liens Dropbox de la file expirent au
bout de 4 h : pour remplacer une photo, réinjecter un `source_url` frais puis relancer `publish-images`.

## Charte graphique (alignée sur thedebo.org)

Les deux pages reprennent les jetons du site, relevés sur ses pages existantes :

| Jeton | Valeur | Usage |
|---|---|---|
| fond | `#0B0B0C` | fond général |
| panneau | `#151517` | cartes, encadrés, champs |
| filet | `#303035` | bordures, séparateurs |
| encre | `#F2E9D8` (sable) | texte principal, boutons pleins |
| discret | `#AAA69F` | texte secondaire, légendes |
| accent | `#FF0033` | filet sous le titre, puces, jalons — jamais en aplat |

Structure identique aux pages du site : bandeau collant avec le logo DEBO, nom du collectif en
capitales espacées, navigation Retour au site / Booking ou Dossier ; pied de page « DEBO — collectif
hip-hop tunisien · Tunis · depuis 2012 » ; titres en capitales espacées au-dessus des grandes lignes.

Règles professionnelles ajoutées : balises Open Graph et `theme-color`, hiérarchie de titres propre
(h1 unique, h2 par section, h3 pour les artistes), feuille d'impression pour le dossier (fond blanc,
chrome masqué) afin qu'un programmateur puisse en faire un PDF propre.

## Fichiers liés

- `docs/wordpress/etats-chromatiques-page.html` — page EPK prête à coller (WordPress en lecture seule).
- `docs/DOSSIER_MOPHRADAT_ETATS_CHROMATIQUES_2027.md` — dossier de travail du dépôt Mophradat.

## Liens publics par projet (31/12/2026)

La carte affiche désormais **tous** les liens de `verified_links` qui commencent par `http`, avec un
libellé lisible (Spotify, Deezer, Apple Music, YouTube, Instagram, Facebook, TikTok, Bandcamp, Dossier,
Site, Vidéo). Conséquence : **ajouter un lien en base suffit**, plus besoin de redéployer la page.

Vérifiés à ce jour :

| Projet | Instagram | Spotify |
|---|---|---|
| DEBO-0001 ERKEZ HIP-HOP | `@erkez.hiphop` (page Meta connectée) | — non trouvé |
| DEBO-0002 GULTRAH | — | Prelude / Revival (albums) |
| DEBO-0003 ITINERIS | — | — |
| DEBO-0004 CROSSINGS | `@amen_music_` | — |
| DEBO-0005 C9.H13.NO3 | — | — |
| DEBO-0006 CONTRAST | — | `Slim Abida` (artist 5VGx7T3WkMIB5stG6jBi6h) |
| DEBO-0007 DENYA | `@dali.chebil` | `Dali Chebil` |
| DEBO-0008 STREETMAN | `@spiral.found` | — |
| DEBO-0009 TRANG STYLE | — | — |
| DEBO-0010 DENDRI STAMBELI | `@dendri_stambeli_movement` | `Dendri Stambeli Movement` |
| DEBO-0011 PHOSPHENES | — | — |

Aucune URL n'a été inventée : ce qui manque doit venir de l'artiste ou d'une page officielle.

### Mise à jour du 31/12 (2e passe)

- **CONTRAST** : le visuel doit montrer **Slim Abida, le bassiste** — le dossier `DEBO-0006/photos` est nommé d'après les photographes, pas d'après le contenu, ce qui rend le choix à l'aveugle. Retenu : `debo-0006-v4.jpg` (« Slim Abida Photo .jpeg », 340 Ko). Écartés : `slimAbida.jpg` (14,5 Mo, hors limites), `Julie Varlet .jpg` et `Ala Ben Fguira .jpg` (crédits photo, contenu non garanti), `Slim Abida Photo Live 3 .jpeg` (27 Ko, trop basse résolution pour un visuel de carte).
- **GULTRAH** : Instagram `@gultrah` et Facebook `GultrahSoundSystemReggaedub` ajoutés (bande sonore YouTube officielle + page Instagram).
- Fiches réécrites en français sur sources : CONTRAST (albums 2020/2022/2026, création à la Cité U le 18/10/2026), TRANG STYLE (Ilyes Souihi, graffiti depuis 2018, TRANGIS, Nawaat), ITINÉRIS (crédits de création : Myriam Soufy, Selim Ben Safia, Mohamed Seddik Kekli, Mohamed Zidane Mehrez ; La Rotonde, Teskerti).
- Restent sans lien social vérifié : ITINERIS, C9.H13.NO3, TRANG STYLE, PHOSPHENES ; Spotify ERKEZ introuvable.

**Règle photo** : pour un projet musical, le visuel de carte retient l'artiste identifiable, pas une vue de salle. Vérifier le poids avant publication (< 1,5 Mo idéalement) : la fonction `publish-images` ne redimensionne pas.

## Barre d'outils retirée (31/12, `booking` v14)

À la demande : plus de champ de recherche, plus de boutons « Voir les archivés » / « Mode admin »,
plus de compteur « 11 projets · 5 sections » au-dessus des familles. La page commence désormais
directement par le sommaire cliquable et les sections.

Conséquence technique — la recherche, le filtre archivés et le compteur disparaissent du même coup
(le rendu filtre sur `active` côté client). L'administration reste disponible, mais **cachée** :
ouvrir `https://thedebo.org/booking.html#admin` (ou `?admin=1`) fait apparaître le panneau
(clé d'administration, ajout, archivage/restauration). Dès qu'une clé est enregistrée, la page
affiche aussi les projets archivés, marqués « Archivé ».

`booking` v14 · `booking.html` 13 315 o.

## Introduction éditoriale (31/12, `booking` v15)

- Lien « États Chromatiques » retiré de l'en-tête (jugé inutile sur la page booking) : la navigation ne garde que « Accueil ».
- La phrase technique (« La liste vient de la base… ») est remplacée par **deux paragraphes d'introduction** :
  1. le collectif, depuis 2012 à Tunis, à la charnière du hip-hop et des autres scènes ; les cinq familles de pratique de la saison 2027 ;
  2. ce que dit chaque fiche, les formats d'accueil (solo, groupe, atelier, création in situ), et le renvoi à l'équipe pour cession / technique / calendrier.
- `<meta name="description">` et `og:description` réécrits dans le même esprit.

`booking` v15 · `booking.html` 13 887 o.

## Panne du 31/12 : plus aucun projet affiché (`booking` v16 → v17)

**Symptôme** : la page affichait « Liste momentanément indisponible. » et zéro projet.
**Cause** : la page chargeait les fiches par `fetch()` depuis le navigateur vers
`…functions/v1/booking?format=json`. Cette requête cross-origin échoue depuis `thedebo.org`
(l'endpoint répond bien en direct : vérifié). Le HTML livré ne contenait donc aucune donnée.
**Correctif (v16)** : la fonction **sérialise les fiches directement dans la page**
(`var rows=[…]`), le rendu se fait sans requête réseau ; un rafraîchissement live est
tenté ensuite, sans conséquence s'il échoue. `booking.html` passe de 13,9 Ko à ~28 Ko.
Conséquence à retenir : **un changement en base ne se voit sur la page publique qu'après
un nouveau `?action=deploy`.**

**Correctif (v17)** : seuls les liens dont la clé figure dans `NOMS` s'affichent. Avant, une clé
inconnue retombait sur son nom technique — la fiche DENYA montrait 15 badges dont
« arabnews », « wmc 2021 », « kapitalis micro dor ». Ajouts : `la_rotonde_bio`→Biographie,
`paris_2027`→« Concert · Paris 2027 », `maison_tunisie_2026`→« Création · Paris 2026 »,
`spotify_prelude`/`spotify_revival`→« Spotify · Prelude » / « Spotify · Revival ».

**Résumés repassés en français** (ils étaient en anglais, jargon technique inclus) :
ERKEZ HIP-HOP, CROSSINGS, DENYA.

## Uniformité des fiches (31/12)

Les douze résumés suivent désormais **le même gabarit, en quatre temps** :
1. genre et qui porte le projet (lieu, date de naissance du projet) ;
2. ce qu'on entend ou ce qu'on voit — la matière artistique ;
3. un repère vérifiable (album, prix, scène, création) ;
4. les formats d'accueil.

Longueurs resserrées : **306 à 574 caractères** (avant : 146 à 1 032, et trois fiches en anglais).
La clausule de format commence toujours par « Formats : ». Aucun fait nouveau n'a été introduit :
seules les formulations changent.

## EPK de C9.H13.NO3 (DEBO-0005)

Le dossier existait déjà dans Dropbox, il n'avait simplement jamais été relié à la fiche :
`/DEBO JumpOff System/02 Projets/DEBO-0005/C9.H13.NO3_EPK_FINAL.pdf` (F-093, 1,97 Mo).
Lien public durable créé et inscrit dans `verified_links.epk_site` → badge « Dossier » sur la carte.
Le PDF n'a pas de couche texte (extraction vide) : c'est un document mis en page, non indexable.
Autres pièces du même dossier : `C9.H13.NO3_Technical_Dossier (1).pdf`, `press-kit-assets/`
(scene-emerge, artist-closeup, scene-vessel, scene-platform, cover, scene-bowl, artist-fullbody),
`photos-ali-20261212/` (9 photos).

## Visuel de couverture aligné sur l'EPK (31/12)

La carte C9.H13.NO3 utilise désormais **l'image de couverture de son EPK** :
`press-kit-assets/cover.jpg` → publiée en `https://thedebo.org/debo-0005-cover.jpg` (864 Ko).
L'ancien `debo-0005.jpg` reste en place (c'est le visuel d'ouverture de `epk.html`, qui porte la
légende « Ali Elhajjej — C9.H13.NO3 ») : **ne pas l'écraser**, les deux pages ont des rôles distincts.

## Couverture du EPK : découverte importante (31/12)

Le script de fabrication `press-kit/build_press_kit_v3.py` révèle que **la couverture du PDF n'est
pas un fichier du dossier** : c'est `COVER='/tmp/cover_v2.jpg'`, une image préparée hors Dropbox au
moment du build. Le `press-kit-assets/cover.jpg` publié précédemment n'est donc pas le portrait
au voile réclamé. Remplacé par `press-kit-assets/artist-closeup.jpg`
→ `https://thedebo.org/debo-0005-veil.jpg` (163 Ko).

Autres éléments lus dans le script, à traiter :
- le PDF porte en pied de page « C9.H13.NO3 · INTERNAL DRAFT — DECEMBER 2026 » et, page 4,
  « Bio supplied 11/12/2026, edited for clarity. Artist validation pending » : **ce n'est pas un
  document validé par l'artiste**, malgré le nom de fichier `_FINAL` ;
- son contenu décrit une **pièce de théâtre physique solo de 55 minutes**, « A performance on the
  nature of fear », en arabe avec surtitrage anglais, présentée pour la première fois en décembre 2026
  en Tunisie — alors que la fiche booking parle encore de projet « électronique / expérimental ».
  Tant que l'artiste n'a pas validé, la fiche DB n'est pas alignée sur le PDF.

Dossier photos de Ali (9 fichiers) partagé pour arbitrage :
https://www.dropbox.com/scl/fo/jv27lprln737irmjffu1f/AJWqRuGLbW23XlXskGYMWjA?rlkey=7t6ebatpp6j4g6db8xexif62z&dl=0

## ERKEZ HIP-HOP : Spotify, Deezer et vidéos retrouvés (31/12, `booking` v18)

Rien n'existait en base pour ce projet (ni Spotify, ni vidéo, et **aucun fichier vidéo dans le dossier
Dropbox** : vérifié, `DEBO-0001_ERKEZ_HIP_HOP` ne contient que photos, riders, EPK et documents de
pilotage). Les liens ont donc été retrouvés en ligne et vérifiés :

- **Spotify** — `https://open.spotify.com/artist/3mAyiiMsTekg4AH3OdVaVx` (page lue : « Erkez Hiphop »,
  12 980 auditeurs mensuels ; bio officielle « projet musical innovant créé et produit par DEBO qui
  allie Rap et Mezoued »). « Laariba » : 1 150 967 écoutes.
- **Deezer** — `https://www.deezer.com/en/artist/91581772` (discographie DEBO 2020-2021).
- **Clip « Laariba »** — `https://www.youtube.com/watch?v=hPP2CGE1RkM` (℗ Debo, 1er nov. 2020).
- **Live « 5 Li La7jou Bel Jorra »** — `https://www.youtube.com/watch?v=j_F5KQRpNBQ`
  (session Wedhnek Mizenek, Art Ensemble, mixage Sophien Ayari).

Nouvelles clés rendues par la page : `youtube_laariba` → « Clip · Laariba », `youtube_live` →
« Live · 5 Li La7jou ». Résumé enrichi des chiffres Spotify (12 980 auditeurs, Laariba > 1 M).

## Récolte sur la page officielle ERKEZ (31/12)

Source : `https://thedebo.org/2021/02/05/erkez-hiphop/` — page de référence du projet, rédigée par DEBO.

Faits retenus en base :
- **Origine** : 21 juin 2017, avenue Habib-Bourguiba, Fête de la musique, DEBO + Institut français de
  Tunisie — première rencontre volontaire rap × mezoued en Tunisie.
- **Trois MC** : Vipa (Kais Kekli), Massi (Mehdi Chammam), Tiga Black'na (Anis Mehwechi) + groupe live.
- **Instrumentation** : mezoued, bendir, derbouka, tabla, batterie, basse, guitare, claviers — mezoued
  **joué en direct, jamais samplé**.
- **Production** : producteur/manager Mohamed Seddik Kekli ; compositeurs Makrem Radhouani et Jihed
  Khemiri ; arrangements Jihed Khemiri et Makrem Radhouani.
- **Portée** : « La3riba » 13 M+ de vues ; 20+ villes, 4 pays ; Carthage 2023 et Hammamet 2021 complets.
- **Tournées** : No Fancy Fence 2024 (Montréal 19/04, Québec 20/04, Munich 17/05, Berlin 18/05, Paris
  La Bellevilloise 25/05) ; Khalli Trace, huit villes avec l'IFT (Sousse, Sfax, Gafsa, Kasserine,
  Bizerte, Kairouan, Le Kef, Tabarka).
- **Dates** : Carthage 12/08/2023 (avec Jihed Khemiri et Makrem Radhouani), El Jem 28/08/2023 (avec
  Jloud), L'Olympia Paris 10/2023, Dream City 05/10/2023 (Yüka), Hammamet 2021, Sahriyet Hammamet
  19/08/2020, Dougga 2020, avenue Bourguiba 16/10/2019.
- **Liens** : Facebook `facebook.com/erkezhiphop`, Instagram `@erkez.hiphop`, YouTube `@DEBOTUNIS`.

**Correction** : le résumé précédent attribuait le micro à Trappa — la page officielle ne cite que
Vipa, Massi et Tiga Black'na. Trappa reste un artiste DEBO (DEBO-P0007) mais n'est pas un MC d'ERKEZ.

## « Debo Booking » + page animée (31/12, `booking` v19)

**Nom** : la page s'appelle désormais **Debo Booking** — `<title>`, `og:site_name`, marque dans
l'en-tête, pied de page, et nom de la fonction Supabase.

**Dynamisme** (sobre, charte respectée, aucune dépendance) :
- apparition des fiches au défilement, décalée de 70 ms par colonne (`IntersectionObserver`) ;
- survol : la carte se soulève de 5 px, ombre portée, image zoomée à 1,06 en 0,7 s ;
- sommaire collant sous l'en-tête, **section active surlignée** pendant le défilement (scroll-spy) ;
- l'en-tête se compacte après 40 px de défilement (logo 34 → 26 px) ;
- le filet rouge sous l'introduction se déploie au chargement ;
- défilement fluide entre sections (`scroll-behavior:smooth` + `scroll-margin-top`) ;
- les pastilles de liens se soulèvent légèrement au survol.

**Accessibilité** : `@media (prefers-reduced-motion: reduce)` désactive animations et transformations ;
sans JavaScript de mouvement, la page reste entièrement lisible. Aucune animation n'est indispensable
à l'information.

`booking.html` 31 765 o.

## Alignement sur le langage visuel du site (31/12, `booking` v20)

Relevé de https://thedebo.org/ et https://thedebo.org/projects/ : titres **en capitales**, gros
graisse, interlettrage serré ; sur-titres en petites capitales ; chiffres clés en gros bloc
(« 18 Artistes · 26 Projets · 118 Événements · 2013 Fondation ») ; images carrées ; liens flèche
(« Découvrir le projet → ») ; bandeau d'appel final (« AMENEZ ERKEZ HIP-HOP SUR VOTRE SCÈNE » +
« RÉSERVER LE SHOW ») ; pied de page en méta (Production / Contact / Basé à / Archive).

La page reprend désormais ces codes :
- en-tête : logo cliquable + « DEBO BOOKING » + nav **Projets · Artistes** + bouton **Réserver** ;
- H1 sur deux lignes en capitales, sur-titre « Debo Booking · saison 2027 » ;
- **bloc de chiffres** (Projets / Familles / Depuis / Base) — Projets et Familles calculés depuis la base ;
- fiches : vignette **carrée**, genre en pastille rouge, titre en capitales ;
- **bandeau final** « Amenez ces projets sur votre scène » + bouton « Écrire à l'équipe » ;
- pied de page en quatre méta + ligne de bas de page.

Écart assumé : le pied de page du site affiche « Est. 2013 », la page booking garde **« depuis 2012 »**
(c'est la consigne de communication). À trancher un jour.

`booking.html` 34 898 o.

## Pourquoi le menu diffère du site — et ce qu'il faut pour l'y mettre (31/12)

`booking.html` n'est **pas une page WordPress** : c'est un fichier HTML autonome, généré par la
fonction `booking` puis déposé dans `/home/thedelfk/public_html` par `cpanel-deploy`. Il ne passe
jamais par le thème : il n'hérite donc ni du header, ni du menu, ni du footer du site. Le menu qu'on
y voit est celui que j'ai écrit dans le gabarit.

Pour le faire entrer dans le menu du site, il faut une action côté WordPress (Apparence → Menus).
**Le connecteur WordPress est actuellement refusé en écriture — et même en lecture authentifiée** :
`validate_credential` renvoie `403 unauthorized - That API call requires authentication against the
correct blog`. Il manque donc un utilisateur + mot de passe d'application WordPress.

Deux voies, dans l'ordre de simplicité :
1. **Manuel, 30 secondes** : WP Admin → Apparence → Menus → ajouter un lien personnalisé
   « Booking » vers `https://thedebo.org/booking.html`.
2. **Par API** : fournir un mot de passe d'application WordPress (Utilisateurs → Profil → Mots de
   passe d'application) ; on crée alors une page WordPress « Debo Booking » et on l'ajoute au menu.

Une fois le mot de passe fourni, je peux aussi **copier le vrai menu du thème** (mêmes entrées, même
ordre) dans l'en-tête de `booking.html`, pour que la page soit indiscernable du reste du site.

## En-tête calqué sur le menu du site (31/12, `booking` v21)

Menu réel du site retrouvé via `wp-json/wp/v2/navigation/10140` (bloc de navigation unique) et
l'inventaire `wp-json/wp/v2/pages` : **Projects · Artists · Music · Events · Voices · DEBO Festival**
(plus *No Fancy Fence World Tour* et *Press Kit* dans le pied de page). L'en-tête de `booking.html`
reprend exactement ces entrées, avec **Booking** marqué comme page courante (soulignement rouge) et
le bouton **Réserver**.

Reste bloqué : **l'ajout de « Booking » au menu WordPress lui-même**. Le connecteur WordPress
répond `403 unauthorized` sur `validate_credential` — aucune écriture n'est possible sans
identifiant. Deux voies documentées : lien personnalisé manuel, ou mot de passe d'application
WordPress pour créer la page et modifier le bloc de navigation (`wp_navigation` 10140).

## La page est entrée dans le menu du site (31/12)

Le blocage WordPress est levé : le mot de passe d'application est stocké dans **Supabase**
(secret projet `Wordpress_application_passworda`, à côté de `CPANEL_TOKEN`, `BOOKING_ADMIN_KEY`…).
Une fonction Edge `wp-bridge` (`/functions/v1/wp-bridge?key=…`) sert de passerelle : elle lit le
secret dans `Deno.env`, s'authentifie en Basic sur l'API REST et exécute les écritures.

- **Utilisateur WordPress** : `arena-assistant` (id 3, `debo.studio@gmail.com`). `trappa` et `ameni`
  refusent ce mot de passe d'application (`401 incorrect_password`) — c'est bien le compte
  `arena-assistant` qui est autorisé.
- **Menus réels** (plugin WP REST API Menus) : `menu-1` = « Header » = menu **42** (FR),
  et menu **127** (« Menu EN »). Le bloc `wp_navigation` 10140 n'est pas la source du rendu.
- **Entrée ajoutée** : « Booking » → `https://thedebo.org/booking.html`, `menu_order 4`,
  donc juste après *Projets* / *Projects*, dans les **deux** menus.
  IDs : **12172** (FR), **12173** (EN).
- **Ordre EN recalé** pour garder la même place : Music 5, Events 6, DEBO FESTIVAL 7,
  No Fancy Fence 8, DEBO VOICES 9, Get the app 10, The Wall 11, Languages 12.
- **Vérifié en HTML rendu** (avec cache-buster `?v=…`) : FR « Accueil · Artistes · Projets ·
  **Booking** · Musique · Événements… », EN « Home · Artists · Projects · **Booking** · Music · Events… ».

### Commandes utiles (wp-bridge)

| But | Appel |
|---|---|
| Vérifier l'auth | `?action=probe` |
| Lire des endpoints | `?action=multi&paths=/wp-json/wp/v2/menus::…` |
| Écrire | `?action=general&method=POST&path=/wp-json/wp/v2/menu-items&body=<json url-encodé>` |
| Lire le HTML servi | `?action=raw&path=/&mode=grep&q=menu-item-12172` |
| Remettre l'entrée Booking | `?action=menu-booking` (idempotent) |

Pièges rencontrés : un `menu-item` créé par REST **n'est pas rattaché au menu** — il faut
renvoyer `{"menus":42,"menu_order":4}` (entier, pas tableau) sinon l'entrée reste invisible ;
et le site sert du HTML **en cache** : toujours vérifier avec `?v=<timestamp>` avant de conclure.

### Le menu de la page est devenu celui du site, à la lettre (31/12, v22)

`cpanel-deploy` (v10) réécrit désormais l'en-tête de `booking.html` **au moment du déploiement** :
la balise `<nav>` de la page est remplacée par le menu WordPress réel (menu 42, emplacement
« Header »), mêmes libellés et même ordre :

> Accueil · Artistes · Projets · **Booking** (page courante) · Musique · Événements ·
> DEBO FESTIVAL · DEBO VOICES · Le Mur · **Réserver**

Le remplacement est fait par `/<nav>[\s\S]*?<\/nav>/` sur le HTML produit par la fonction
`booking` : la source de la fonction n'est pas modifiée, et un futur `?action=deploy` réapplique
automatiquement le bon menu. La réponse de deploy renvoie `nav_du_site: true` pour l'attester.

## Debo Booking est désormais une vraie page WordPress (31/12)

Fini le fichier autonome posé à côté du site : la page existe maintenant **dans WordPress**,
à l'adresse **https://thedebo.org/booking/** (page id **12174**, slug `booking`, statut publié).
Le thème fournit lui-même l'en-tête, le menu, le fil d'ariane et le pied de page : la page est
structurellement identique aux autres.

Fonction Edge **`wp-booking-page`** (`?key=<BOOKING_ADMIN_KEY>`) :

1. récupère le HTML de la fonction `booking` (source de vérité du contenu) ;
2. en extrait `<style>`, `<main class="wrap">`, la section `.cta` et `<script>` ;
3. **enferme le CSS sous `#debo-booking`** — un petit analyseur de CSS préfixe chaque sélecteur,
   y compris dans `@media`, sans toucher aux `@keyframes` ; `body`/`html`/`:root` deviennent
   `#debo-booking` ;
4. ajoute deux règles propres à la page : `.page-id-12174 .entry-title{display:none}`
   (le titre du thème ferait doublon avec le H1 de la page) et `.page-content{padding:0}` ;
5. publie le tout en **bloc HTML Gutenberg** (`<!-- wp:html -->`) ;
6. fait pointer les entrées de menu **12172** (FR) et **12173** (EN) vers `/booking/`.

Le script garde son rafraîchissement en direct : `fetch(API+'…/functions/v1/booking?format=json')`.
Le fichier `/booking.html` reste en place comme secours, mais n'est plus dans le menu.

Vérifié dans le HTML servi : menu du thème complet (Accueil … Booking … Le Mur), `<div id="debo-booking">`,
le `<style>` porté, `var rows=[…]` (seed), la fin du script (`load();`) intacte, le CTA et le pied de page du thème.

Pour republier après une modification de la fonction `booking` :
`…/functions/v1/wp-booking-page?key=<BOOKING_ADMIN_KEY>`  (`&dry=1` pour un rapport sans écrire).

## Couleurs et typographie remises à la charte du site (31/12)

Le thème impose sa charte via `wp-custom-css` **avec `!important`**. La page, elle, utilisait ses
propres valeurs — d'où le décalage visible :

| Élément | Page (avant) | Site (charte) |
|---|---|---|
| Rouge d'accent | `#FF0033` | **`#e0263c`** |
| Titres | système, graisse 800 | **Anton**, graisse 400, capitales |
| Couleur des titres | `#fff` | **`#f2e9d8`** (sable) |
| Texte courant | `#AAA69F` / `#B7B3AC` | **`#c3c3cb`** (texte) / `#9a9aa2` (secondaire) |
| Fonds | `#151517` / `#303035` | **`#141416`** / **`#2a2a2e`** |

`wp-booking-page` ajoute maintenant un bloc **`CHARTE`** à la fin du CSS de la page (donc gagnant
la cascade) qui : remappe les variables (`--accent`, `--ink`, `--panel`, `--line`, `--muted`),
force `font-family:"Anton"` + `font-weight:400` sur h1/h2/h3 **avec `!important`** (seul moyen de
battre le `!important` du thème), repasse les titres en sable, le texte courant en `#c3c3cb`,
et garde les petites capitales (kicker, badges, sommaire, compteurs) dans la police système.

Le CSS personnalisé du site confirme aussi que **LiteSpeed Cache** est en place : une mise à jour
de page via REST purge automatiquement son cache (vérifié : le nouveau CSS sort sur `/booking/`
sans paramètre).

## Échelle typographique relevée sur les pages du site (31/12)

Scan de `/`, `/projects/`, `/artists/`, `/music/`, `/mur/` : les pages de contenu du site ne sont
pas des pages Elementor, ce sont des blocs HTML avec un **système de style maison au préfixe `dpr`**
(6 059 octets de CSS, dans un `<style>` sans attribut dans le contenu). Règles relevées :

| Élément | Valeur de la maison |
|---|---|
| Police des titres | `"Archivo Black","Arial Black",Impact` — **mais le thème impose `Anton` en `!important`**, donc le rendu réel est Anton |
| h1 de tête | `clamp(40px, 8vw, 92px)`, `letter-spacing:-.02em`, `line-height:1` |
| h2 de section | `clamp(26px, 4.4vw, 44px)`, `letter-spacing:-.01em`, `line-height:1.05`, marge basse 18 px |
| h3 de carte | `18px`, `line-height:1.2`, marge 0 |
| Surtitre (`.dpr-eyebrow`) | 11,5 px, `letter-spacing:.24em`, capitales, **rouge `#e0263c`**, graisse 700 |
| Chapô | `17px`, `#bdbdc6`, largeur max 70 caractères |
| Texte de carte | `14,5px`, `#bdbdc6` |
| Pastilles / chips | 10,5 px, `.16em`, capitales, rouge, bordure `#2a2a2e`, `border-radius:999px` |
| Bouton | `border-radius:4px`, rouge, 13,5 px, `.06em`, capitales, hover `#f0334a` + `translateY(-2px)` |
| Conteneur | 1120 px, sections `padding:56px 0 8px` |
| Halo du hero | `radial-gradient` rouge 20 % en haut à gauche + sable 7 % à droite |

`wp-booking-page` (v5) reprend ces valeurs à l'identique : h1 `clamp(40,8vw,92)`, h2
`clamp(26,4.4vw,44)`, h3 de carte 18 px, surtitre 11,5 px `.24em` rouge, chapô 17 px `#bdbdc6`,
chips en pastilles arrondies, bouton du CTA en rouge `#e0263c` avec hover `#f0334a`, et le halo
rouge du hero sur le haut de page. La police est déclarée `"Anton"` en premier, avec
`!important`, pour que le rendu soit exactement celui des autres pages.

## Version anglaise (31/12)

Le site est bilingue (Polylang) : « Booking » existe donc aussi en anglais, comme page servie par
le thème, à l'adresse **https://thedebo.org/en/booking-en/** (`page` id **12179**, slug
`booking-en`). L'entrée de menu anglaise (**12173**, menu 127) pointe dessus ; les deux entrées
(FR 12172 / EN 12173) restent en position 4 dans leurs menus respectifs.

### Les résumés anglais vivent en base

Colonne **`summary_en`** ajoutée à `debo_projects` ; les douze projets publiés (DEBO-0001 → 0012)
ont leur résumé anglais (301 à 580 caractères). `DEBO-0000` reste à `null` : le projet est de
toute façon exclu de la liste publique.

### Une seconde porte d'entrée JSON

`booking-json-en` (GET, `verify_jwt:false`, CORS) renvoie **exactement la même forme** que
`booking?format=json`, avec `summary = summary_en || summary`. La page anglaise tape cet endpoint
(`var API='…/functions/v1/booking-json-en'`), la page française continue sur
`…/functions/v1/booking`. Aucune divergence de structure, donc un seul jeu de gabarits.

### `wp-booking-page` publie les deux langues

`wp-booking-page` (v9) construit la page à partir du HTML de `booking`, le scope sous
`#debo-booking`, puis :

1. **FR** : publie 12174 tel quel (chemin historique, inchangé) ;
2. **EN** : remplace l'appel `API`, réinjecte la graine `rows` depuis `booking-json-en`, puis
   passe le HTML et le JS dans une table de traduction (`ORDRE`, `NOMS`, titres et chapô, bloc
   d'administration, message d'archivage) ;
3. republie et rebranche l'item de menu anglais sur l'URL renvoyée.

Table de correspondance utilisée (extrait) :

| FR | EN |
|---|---|
| Musique / Théâtre & performance / Danse / Arts visuels / Art sonore & scénographie / Autres disciplines | Music / Theatre & performance / Dance / Visual arts / Sound art & scenography / Other disciplines |
| Projets à la programmation | Projects ready for your stage |
| Ajouter un projet / Aucun projet disponible. | Add a project / No project available. |
| Dossier, Site, Vidéo, Biographie, Création | Press kit, Website, Video, Biography, Premiere |
| Amenez ces projets sur votre scène / Écrire à l'équipe | Bring these projects to your stage / Write to the team |

### Le lien de langue est posé à la main

Polylang n'expose pas la mise en relation des traductions à l'API REST de ce site (les champs
`lang` et `translations` ne sont pas dans le schéma, et un `POST` avec `translations` est ignoré) :
le sélecteur de langue du thème envoie donc encore vers l'accueil de l'autre langue depuis ces
deux pages. En attendant de les relier dans l'admin (Polylang → Pages → « Lier »), chaque page
porte un lien explicite sous le surtitre : « Read this page in English → » / « Lire cette page en
français → ».

### Republier

```
…/functions/v1/wp-booking-page?key=<BOOKING_PAGE_KEY>          # FR + EN + menu EN
…/functions/v1/wp-booking-page?key=<BOOKING_PAGE_KEY>&dry=1    # aperçu, n'écrit rien
```

Vérification : `/en/booking-en/` doit renvoyer le menu anglais complet (Home … The Wall, puis
Français / English), le surtitre « Debo Booking · 2027 season », le h1 « Projects ready for your
stage », douze cartes et un JSON en anglais (`Rap and mezoued`, pas `Rap et mezoued`).

## Comparaison avec les autres pages, puis alignement du gabarit (31/12)

Comparaison menée sur les feuilles réellement servies : le CSS maison des pages de contenu
(`<style>` sans `id`, 6 059 o, préfixe `.dpr`) et le CSS additionnel du thème (7 647 o), relevés
sur `/projects/` puis confrontés au CSS de la page publiée.

**Ce qui était déjà identique** : Anton (imposé par le thème), h1 `clamp(40px,8vw,92px)`/`-.02em`,
h2 `clamp(26px,4.4vw,44px)`, h3 de carte 18 px/1.2, palette complète (`#0b0b0c`, `#141416`,
`#2a2a2e`, `#e0263c`, `#f2e9d8`, `#c3c3cb`, `#9a9aa2`), chapô 17 px `#bdbdc6` sur 70 caractères,
grille `minmax(300px,1fr)` gap 18, carte `#141416` + bord `#2a2a2e` radius 6, pastille de
discipline, bouton rouge radius 4 `.06em` avec hover `#f0334a`, header/menu/footer et bascule
FR ✦ EN du thème.

**Ce qui différait, et ce qui a été corrigé :**

| Écart | Avant | Maintenant |
|---|---|---|
| Conteneur | 1180 px | **1120 px**, `padding:0 20px` (comme `.dpr-wrap`) |
| Tête de page | halo posé sur toute la page, pas de séparation | **bandeau** `.hero` : `64px 0 48px`, halo rouge 20 % + sable 7 %, `border-bottom:1px solid #2a2a2e` |
| Surtitre | texte rouge nu 11,5 px | **pastille bordée** 12 px `.22em`, radius 999, marge basse 22 px |
| Sections | `margin-bottom:56px` | **`padding:56px 0 8px`** (rythme du site) |
| En-tête de section | bordure + compteur + point rouge | **h2 nu** en `clamp(26px,4.4vw,44px)` ; point et compteur masqués |
| Bloc CTA | encadré dans la colonne | **bandeau pleine largeur** `#141416` + halo rouge en bas à gauche, `border-top`, deux colonnes 1.1fr/.9fr, `padding:52px 0`, bouton rouge + bouton fantôme, liste de contacts |
| Boutons | sable pleins | **rouge = primaire, bordé = secondaire** (vocabulaire du site) |
| Pied de contenu | absent | ligne centrée `.tag` 11,5 px `.28em` : « Collectif DEBO · Tunis · depuis 2012 » |
| Hover de carte | `-5px` + ombre | **`-4px`** + bord `#3a3a40`, sans ombre |
| Liens | sable → blanc | sable → **rouge** |

**Deux partis pris assumés :**

1. **Les photos de cartes restent carrées (1/1)** alors que celles de `/projects/` sont en 16/10 :
   les visuels de la base sont carrés et un recadrage 16/10 couperait les visages. C'est le seul
   écart de proportion qui subsiste.
2. **Le sommaire collant par familles est conservé** (il n'existe pas sur les pages du site) : il
   sert la lecture d'une liste de douze fiches groupées en cinq familles. Il est restylé avec le
   vocabulaire du site (pastilles 10,5 px `.16em`, radius 999, bord `#2a2a2e`, actif rouge).

`wp-booking-page` (v10) applique tout cela aux **deux** langues en un appel ; les pages pèsent
44 414 o (FR) et 44 035 o (EN).

## DEBO-0012 — The Final Stage (31/12)

Douzième projet exposé sur la page booking, ajouté à la demande : **The Final Stage (ستاج الوحش)**,
spectacle live continu de 90 minutes de **Makrem Radhouani**, présenté par les deux articles du
site (FR `/2025/09/19/the-final-stage-staj-el-wahch/`, EN `…-en/`).

| Champ | Valeur |
|---|---|
| `project_id` | `DEBO-0012` |
| `name` / `alt_names` | `THE FINAL STAGE` / `Staj El Wahch`, `ستاج الوحش` |
| `discipline` | `musique_live_fusion` → famille **Musique** |
| Effectif | 6 sur scène, 8 en tournée (groupe + FOH + tour manager/VJ) |
| Formats | du set club à la production complète (scénographie + visuels live) |
| Liens | site FR et EN, Instagram `@the__final_stage`, photo |
| Photo de carte | `stage_wa7ch_featured.jpg` — **1200 × 1200**, donc déjà au carré, aucun recadrage |
| Drapeaux | EPK PDF interne (`docs/EPK_THE_FINAL_STAGE_2027.pdf`, non public), pas de rider public, pas de vidéo publique, photos HD sur demande |

Le résumé FR et le résumé EN (colonne `summary_en`) reprennent l'argument des articles : le « dernier
niveau » comme métaphore du quotidien tunisien, un set sans setlist (jazz → R&B → afrobeat → hip-hop
→ textures électroniques) et le mur d'écrans verticaux 9:16 qui déverse mèmes et Reels sur la scène.

### EPK — `docs/EPK_THE_FINAL_STAGE_2027.pdf`

Dossier de présentation bilingue de 6 pages A4, généré par `tools/build_final_stage_epk.py`
(ReportLab, 100 % vectoriel, aucun asset réseau) pour les dépôts de festivals :

| Page | Contenu |
|---|---|
| 1 | Couverture noire : logo DEBO, titre, « Staj El Wahch », fiche (durée, effectif, forme, création, production, booking) |
| 2 | FR — le projet : le dernier niveau, le son (jazz, R&B, afrobeat, hip-hop, électronique), ce que dit le dispositif, chiffres clés, bandeau « le principe » |
| 3 | FR — la scène et le groupe : smartphone géant 9:16, 8 noms (6 musiciens + FOH + tour manager/VJ), formats club / festival, chiffres clés |
| 4–5 | EN — mêmes pages, textes anglais (`summary_en`) |
| 6 | Booking & contact : Trappa, production, Instagram, articles FR/EN, sur demande (rider, press kit, HD), citation signature |

Lien public (stable, servi par Vercel depuis `debo-dashboard/public/epk/`) :

```
https://debo-dashboard.vercel.app/epk/the-final-stage-epk.pdf
```

Copie Dropbox (archive binaire du système, `R-063`) :
`/DEBO JumpOff System/02 Projets/DEBO-0012_THE_FINAL_STAGE/Documents/EPK_THE_FINAL_STAGE_2027.pdf`
→ https://www.dropbox.com/scl/fi/p3l7vkru5ip417blge3st/EPK_THE_FINAL_STAGE_2027.pdf?rlkey=c1k0ok43zoftw7m3gb5jj3b3c&dl=0

Écart assumé : l'arabe « ستاج الوحش » n'apparaît pas dans le PDF (pas de police arabe ni de
`arabic_reshaper`/`bidi` disponibles) ; l'alias est écrit « Staj El Wahch ». Le PDF vit dans le dépôt,
il n'est pas publié sur thedebo.org — l'envoi se fait en pièce jointe.

Les deux pages ont été republiées (`wp-booking-page`) : la graine et les compteurs passent à
**12 projets**, dans les deux langues. `booking-json-en` renvoie le résumé anglais sans autre
modification, et les clés de `verified_links` inconnues de `NOMS` (`site_en`) sont ignorées par le
script, donc aucun badge parasite.
