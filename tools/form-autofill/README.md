# DEBO Form Autofill (Playwright + HUD Copier 1-clic)

Outil local pour remplir les formulaires festivals 2027 en **quelques secondes par artiste** — **sans jamais cliquer « Envoyer » automatiquement** (`R-001`), pour que tu gardes la main sur le CAPTCHA et la vérification `0 €` (`R-060`).

## Lancer en 1 commande (Windows ou Mac/Linux)

- **Windows** : double-clique sur `run.bat` (ou `run.bat --urgent` pour les deadlines `31/12/2026`).
- **Mac / Linux** :
  ```bash
  chmod +x tools/form-autofill/run.sh
  ./tools/form-autofill/run.sh --urgent
  ```

La 1re exécution installe Playwright + Chromium automatiquement. Les sessions/logins restent sauvegardés dans `.debo-profile/`.

## Commandes utiles

```bash
node autofill.mjs --list                             # voir toute la file 2027
node autofill.mjs --urgent                           # uniquement DL <= 31/12/2026
node autofill.mjs --opp musikfest-2027               # un seul festival
node autofill.mjs --opp musikfest-2027 --artist GULTRAH
```

## Pendant le remplissage

1. Le script ouvre le formulaire dans Chrome, **pré-remplit automatiquement** les champs reconnus (en vert) et injecte un **panneau DEBO en haut à droite** avec un bouton **Copier 1-clic** pour chaque donnée vérifiée (bios, liens EPK/YouTube/Spotify/IG, line-up, cachet, contact).
2. Sur un formulaire multi-étapes (ou après connexion), tape **`f`** dans le terminal pour relancer l'autofill sur la nouvelle page.
3. Vérifie **`0 €` de frais (`R-060`)**, résous le CAPTCHA, clique **Envoyer** toi-même, puis tape **`s`** (enregistre la capture d'écran + le statut dans `state/submissions.json`).

## Déjà soumis (exclus automatiquement de la file)

- **Winnipeg Jazz 2027** : `ERKEZ` et `AMINE` déjà confirmés (`06/12/2026`).
- **Coastal Jazz 2027** : `ERKEZ`, `AMINE`, `GULTRAH` déjà confirmés (`06–09/12/2026`).
- **Liverpool Sound City 2027** : `ERKEZ` et `AMINE` déjà confirmés (`09/12/2026`).
- **On Bodies 2027** : `ITINERIS` déjà confirmé (`04/12/2026`).
- **SHARPE 2027** : `ERKEZ` et `GULTRAH` déjà confirmés.
