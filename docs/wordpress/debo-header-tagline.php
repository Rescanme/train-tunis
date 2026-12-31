<?php
/**
 * Plugin Name: DEBO — sous-titre sous le logo
 * Description: Garde le sous-titre du site (Spreading knowledge thru hiphop) dans la largeur du logo (150 × 85 px) en tête de page, sur toutes les pages FR et EN.
 * Version: 1.0
 * Author: DEBO
 *
 * Déployé dans /wp-content/mu-plugins/ : WordPress charge automatiquement tout fichier .php de
 * ce dossier, et une mise à jour du thème ne l'écrase pas. Pour revenir en arrière : supprimer
 * le fichier (ou passer par l'action `delete` de la fonction `wp-files`).
 *
 * Pourquoi : le thème Hello Elementor imprime `.site-description` sous le logo sans limite de
 * largeur ; le nouveau sous-titre (31 caractères) débordait donc du logo de 150 px. On le borne
 * à la largeur du logo, avec repli sur deux lignes. Le footer, lui, n'est pas concerné.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

add_action(
	'wp_head',
	static function () {
		$css  = '#site-header .site-description{margin:6px 0 0;max-width:150px;font-size:9px;line-height:1.35;letter-spacing:.12em;text-transform:uppercase;white-space:normal;overflow-wrap:break-word;text-align:left;color:rgba(242,233,216,.62)}' . "\n";
		$css .= '@media(max-width:719px){#site-header .site-description{max-width:120px;font-size:8.5px}}' . "\n";
		echo '<style id="debo-header-tagline">' . "\n" . $css . '</style>' . "\n";
	},
	99
);
