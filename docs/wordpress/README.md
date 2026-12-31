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

## Réglages globaux du site

Le connecteur WordPress est en lecture seule, mais l'API REST du site est accessible avec le mot
de passe d'application (`/wp-json/wp/v2/settings`). C'est par là que passent les réglages qui
s'affichent sur **toutes** les pages, en français comme en anglais.

| Réglage | Valeur | Où ça se voit |
|---|---|---|
| Titre du site (`title`) | `DEBO` | balise `<title>`, `og:site_name` |
| Sous-titre (`description`) | `Spreading knowledge thru hiphop` | **sous le logo, en tête de page, et dans le pied de page** |

Le sous-titre était `Tunis · Hip-Hop` jusqu'au 31/12 ; il a été remplacé par le slogan du site
(« Spreading knowledge thru hiphop »), à la demande. Le thème l'imprime deux fois — en-tête et
pied — et il est global : une seule valeur pour les sept pages FR et leurs équivalents EN.
Pour le changer : `POST /wp-json/wp/v2/settings` avec `{"description":"…"}`.
