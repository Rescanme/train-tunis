# Page booking DEBO — mode d'emploi

> Mise en service : **31 décembre 2026**. Hébergement : edge function Supabase `booking`
> (projet `debo-social`, `verify_jwt = false`), car le connecteur WordPress est en lecture seule.

## Adresse

**Public** — https://mkgchdikgoqsignweogp.supabase.co/functions/v1/booking
**Données** — la même URL avec `?format=json` renvoie la liste brute.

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

1. **Pas encore sur thedebo.org** : l'URL Supabase fonctionne mais n'est pas le domaine du collectif.
   Dès que le connecteur WordPress obtient les droits d'écriture (capacité `edit_pages`), on crée une
   page `thedebo.org/booking` contenant un `iframe` vers cette adresse, ou on recopie la page.
2. **Vérification des écritures** : l'ajout et l'archivage ont été validés au niveau base
   (insertion, `active = false`, suppression de la ligne de test) ; le trajet HTTP n'a pas pu être
   rejoué puisque le sandbox n'a pas d'accès sortant vers Supabase. Premier test à faire depuis le
   navigateur avec la clé.
3. Les liens affichés dépendent de la propreté de `verified_links` : une valeur en texte libre
   (ex. « MANQUANT au 31/12/2026 — … ») ne produit pas de bouton.

## Fichiers liés

- `docs/wordpress/etats-chromatiques-page.html` — page EPK prête à coller (WordPress en lecture seule).
- `docs/DOSSIER_MOPHRADAT_ETATS_CHROMATIQUES_2027.md` — dossier de travail du dépôt Mophradat.
