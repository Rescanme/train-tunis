# Pages WordPress prêtes à coller (thedebo.org)

Le connecteur WordPress donne un accès **en lecture seule** sur ce site : la création de pages
échoue avec `rest_cannot_create` (« you are not allowed to create posts as this user »), et
`users/me` répond 403. Il faut donc publier à la main, ou reconnecter WordPress avec un compte
qui possède la capacité `edit_pages`.

| Fichier | Page cible | Sujet |
|---|---|---|
| `etats-chromatiques-page.html` | « États Chromatiques — dossier de présentation 2027 » | EPK public du duo Ali Elhajjej × Marwen Abouda |

## Mode opératoire

1. WordPress → **Pages → Ajouter une page**.
2. Titre : voir le tableau ci-dessus.
3. Bloc **« HTML personnalisé »** (ou onglet **Code source** de l'éditeur) → coller tout le contenu du fichier.
4. **Publier**, puis relever le permalien : c'est ce lien qu'on envoie dans les formulaires à la place d'un PDF.

Le CSS est encapsulé sous `.ec`, il ne touche pas le reste du thème. Rien n'est chargé de l'extérieur
(pas de police distante, pas d'image) : la page ne dépend d'aucun service tiers.
