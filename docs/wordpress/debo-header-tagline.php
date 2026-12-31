<?php
/**
 * Plugin Name: DEBO — sous-titre sous le logo
 * Description: Cale le sous-titre du site (Spreading knowledge thru hiphop) juste sous le logo, dans sa largeur, sur toutes les pages FR et EN.
 * Version: 1.2
 * Author: DEBO
 *
 * Déployé dans /wp-content/mu-plugins/ : WordPress charge automatiquement tout fichier .php de ce
 * dossier et une mise à jour du thème ne l'écrase pas. Pour revenir en arrière : supprimer le
 * fichier (action `delete` de la fonction Edge `wp-files`).
 *
 * Deux problèmes réglés :
 * 1. Largeur — le thème Hello Elementor imprime p.site-description sans limite ; le slogan
 *    (31 caractères) débordait du logo (150 × 85 px). Borné à 150 px, repli sur deux lignes.
 * 2. Écart — le logo est une image inline dans son lien, donc la boîte de ligne ajoutait
 *    ~4 px sous l'image, plus la marge du paragraphe. line-height:0 sur le conteneur +
 *    display:block sur l'image + margin 1 px : le sous-titre touche presque le logo.
 *
 * Le fichier déployé sur le site contient les mêmes règles en une seule ligne (gain de place) ;
 * c'est la fonction Edge `debo-tagline-fix` qui l'écrit et qui purge LiteSpeed derrière.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

add_action(
	'wp_head',
	static function () {
		$css  = '#site-header .site-branding .site-logo{margin:0;padding:0;line-height:0}' . "\n";
		$css .= '#site-header .site-logo img.custom-logo{display:block;margin:0}' . "\n";
		$css .= '#site-header .site-description{margin:1px 0 0;padding:0;max-width:150px;font-size:9px;line-height:1.3;letter-spacing:.12em;text-transform:uppercase;white-space:normal;overflow-wrap:break-word;text-align:left;color:rgba(242,233,216,.62)}' . "\n";
		$css .= '@media(max-width:719px){#site-header .site-description{max-width:120px;font-size:8.5px}}' . "\n";
		echo '<style id="debo-header-tagline">' . "\n" . $css . '</style>' . "\n";
	},
	99
);
