# Radar — réparation du 2026-12-31 (R-074)

Script concerné : **Radar** (`https://script.google.com/d/1pcvWRYrfJ4DnBmmcoPzOYYoUiAhEuFFoHz9BJ4EvNu7XFFi67U_3Zjlz/edit`), fonction `checkFlightPrices`, trigger horaire toutes les 30 min.

## Ce qui était cassé

| # | Symptôme | Cause réelle |
|---|---|---|
| 1 | 49 e-mails d'échec/jour — `Authorization is required to perform that action.` | L'autorisation OAuth du script a été révoquée/expirée. Un trigger ne peut pas afficher d'écran de consentement → il échoue à chaque passage, indéfiniment. |
| 2 | Même sans erreur, le bot aurait répondu « aucun vol trouvé » | `data.data[airline]` ne contient pas un tableau mais un objet `{ "0": {...}, "1": {...} }`. `flights.length` valait `undefined` → la boucle ne s'exécutait jamais. |
| 3 | Aucune offre utile même en cas de succès | Route et mois figés dans le code : `TUN → PAR`, `departureMonth = "2026-09"` — un mois déjà passé au 31/12/2026. |

Deux défauts secondaires : les jetons (Travelpayouts + Telegram) étaient écrits **en clair dans le code**, et `setup()` remplissait les Script Properties… que le reste du code n'a jamais lues.

## Réparation — 5 minutes, dans cet ordre

### 1. Re-autoriser (c'est ça qui débloque le trigger)
1. Ouvre le projet Apps Script (lien ci-dessus).
2. Remplace tout `Code.gs` par le contenu de [`Code.gs`](./Code.gs).
3. Paramètres du projet (⚙️) → cocher **Afficher le fichier manifeste `appsscript.json`** → remplacer par [`appsscript.json`](./appsscript.json).
4. Dans **Paramètres du projet → Propriétés du script**, ajouter :
   - `TRAVELPAYOUTS_TOKEN` — *nouveau* jeton (voir étape 4)
   - `TELEGRAM_BOT_TOKEN` — *nouveau* jeton (voir étape 4)
   - `TELEGRAM_CHAT_ID` = `6392018984`
   - *(optionnel)* `RADAR_ROUTES` = `TUN-PAR,TUN-LYS,TUN-MRS,TUN-CDG`
   - *(optionnel)* `RADAR_MAX_PRICE_EUR` = `250`, `RADAR_LEAD_MONTHS` = `3`
5. Sélectionne la fonction **`setup`** → **Exécuter** → accepte l'écran de consentement. C'est cette action qui rend l'autorisation aux triggers.

### 2. Vérifier
Exécute **`selfTest`** : la ligne `UrlFetchApp (scope external_request) : OK` doit apparaître dans le journal d'exécution.

### 3. Remplacer le trigger toutes les 30 min
Exécute **`installTriggers_`** → crée un passage **quotidien à 08:00 (Africa/Tunis)**.
Puis, dans le panneau **Déclencheurs** (⏰), supprime l'ancien trigger `time-based / 30 minutes`.
(En cas d'urgence : `removeTriggers()` coupe tout.)

### 4. Faire tourner les secrets — obligatoire
Les deux jetons ont circulé dans un fichier lisible :
- **Telegram** : `@BotFather` → `/revoke` → nouveau jeton (l'ancien : `8649082748:AAG1…`).
- **Travelpayouts** : régénérer le token dans le profil → remplacer `8ae27517…`.

### 5. Test réel
Exécute **`checkFlightPrices`** une fois. Tu dois recevoir sur Telegram le meilleur prix du jour, ou rien du tout (silence = aucune offre sous le seuil, c'est le comportement attendu).

## Comportement de la v2

- Interroge **4 routes × 3 mois glissants** (calculés à chaque exécution, plus de date codée en dur).
- Alerte seulement si le prix passe **sous 250 €** ou **baisse de ≥ 5 %** par rapport au dernier meilleur prix connu → pas de spam.
- **Une seule alerte d'autorisation par jour** au lieu de 49 e-mails d'échec.
- Les erreurs HTTP/API sont visibles (plus de `muteHttpExceptions` silencieux).

## Notes

- Le script n'utilise **que** `UrlFetchApp` + `ScriptApp` : aucun scope Gmail/Sheets n'est nécessaire, d'où le manifeste minimal ci-dessus.
- Si tu publies une version (« Déployer »), pense à mettre à jour le déploiement existant pour que les triggers pointent sur le nouveau code.
- Un script Apps Script non réutilisé pendant longtemps peut voir son autorisation révoquée : si l'erreur revient, c'est `setup()` en manuel, pas une réécriture.
