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

## Sous-titre de l'en-tête : borné à la largeur du logo (31/12)

Le thème Hello Elementor imprime le sous-titre du site dans `p.site-description`, sous le logo,
**sans limite de largeur** (`template-parts/dynamic-header.php`). Avec l'ancien texte
(« Tunis · Hip-Hop », 14 caractères) ça tenait ; le nouveau slogan (31 caractères) débordait à
droite du logo, qui ne mesure que **150 × 85 px** (`media 12170`).

Correctif : un mu-plugin, `mu-plugins/debo-site-css.php` (source dans ce dossier), qui ajoute
dans `wp_head` :

```css
#site-header .site-branding .site-logo{margin:0;padding:0;line-height:0}
#site-header .site-logo img.custom-logo{display:block;margin:0}
#site-header .site-description{margin:1px 0 0;padding:0;max-width:150px;font-size:9px;
  line-height:1.3;letter-spacing:.12em;text-transform:uppercase;white-space:normal;
  overflow-wrap:break-word;text-align:left;color:rgba(242,233,216,.62)}
@media(max-width:719px){#site-header .site-description{max-width:120px;font-size:8.5px}}
```

L'écart entre le logo et le texte venait de deux choses : l'image du logo est *inline* dans son
lien (la boîte de ligne ajoute ~4 px sous l'image) et le paragraphe avait sa marge. D'où
`line-height:0` sur le conteneur, `display:block` sur l'image et `margin:1px` sur le texte : le
sous-titre touche quasiment le logo. Il reste dans la colonne du logo, sur deux lignes en petites capitales ; sous
720 px, il se cale sur les 120 px du logo mobile. Le pied de page, qui affiche le même texte,
n'est pas touché.

Un mu-plugin plutôt qu'un fichier de thème : il survit aux mises à jour de Hello Elementor et
se retire en supprimant un fichier. Déploiement et lecture par la fonction Edge `wp-files`
(API cPanel, actions `list` / `read` / `write` / `delete` sur `public_html`).

### Le piège du cache LiteSpeed (même journée)

Le correctif n'est apparu que sur *certaines* pages : `/projects/` et `/artists/` l'affichaient,
`/music/` non. Cause : **LiteSpeed sert des copies HTML mises en cache**, et notre fichier n'y est
pas — la page `/music/` avait été mise en cache avant. Toute page déjà en cache garde donc
l'ancien en-tête jusqu'à sa purge.

Deuxième mu-plugin, `mu-plugins/debo-purge.php`, avec un déclencheur unique :

```
https://thedebo.org/?p=7f3a91   →  « purge ok »  (litespeed_purge_all)
```

Il ne sert qu'à purger le cache ; à supprimer quand il n'est plus utile. Après la purge, `/`,
`/en/`, `/music/` et `/artists/` servent toutes la règle (vérifié sans paramètre d'URL).

**Règle à retenir** : toute modification de l'en-tête, du pied ou du CSS global exige une purge,
sinon les pages en cache gardent l'ancien rendu — le symptôme typique étant « c'est appliqué sur
une page et pas sur l'autre ».

## Titre de page en double (31/12)

Hello Elementor imprime, via `template-parts/single.php`, un `div.page-header` contenant
`h1.entry-title` avec le titre de la page — juste au-dessus du contenu. Sur les pages de contenu,
le hero porte déjà ce titre : `/music/` affichait donc « MUSIC » (thème) puis « THE MUSIC » (hero).

Masqué dans le même mu-plugin :

```css
body:has(.dpr-hero) .page-header,body:has(.dpr-hero) .entry-header,body:has(.dpr-hero) .entry-title{display:none}
.page-id-5828 .page-header,.page-id-5828 .entry-header,.page-id-5828 .entry-title{display:none}
```

La première règle vaut pour toutes les pages de contenu (Projets, Artistes, Musique, Le Mur…) et
la seconde est un filet de sécurité pour `/music/` (page **5828**) si `:has()` n'est pas supporté.
La page Booking garde son propre masquage (`.page-id-12174`), son hero n'utilisant pas `.dpr-hero`.

Écriture du fichier et purge LiteSpeed : fonction Edge `debo-site-css`
(`?key=…[&clean=1]`), qui remplace aussi l'ancien `debo-header-tagline.php`.
