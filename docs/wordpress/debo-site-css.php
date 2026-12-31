<?php
/**
 * Plugin Name: DEBO — CSS global du site
 * Description: Sous-titre calé sous le logo, dans sa largeur, et suppression du titre de page en double quand le contenu porte déjà son hero.
 * Version: 2.0
 * Author: DEBO
 *
 * Déployé dans /wp-content/mu-plugins/ : WordPress charge automatiquement tout fichier .php de ce
 * dossier et une mise à jour du thème ne l'écrase pas. Pour revenir en arrière : supprimer le
 * fichier (action `delete` de la fonction Edge `wp-files`).
 *
 * 1. Sous-titre (`p.site-description`) :
 *    - largeur bornée à la largeur du logo (150 px, 120 px sous 720 px) ;
 *    - collé au logo : `line-height:0` sur le conteneur du logo (l'image est inline, donc la
 *      boîte de ligne ajoutait ~4 px sous l'image), `display:block` sur l'image, marge 1 px.
 * 2. Titre en double : Hello Elementor imprime `div.page-header > h1.entry-title` avec le titre
 *    de la page, juste au-dessus du contenu. Sur les pages de contenu, notre hero porte déjà le
 *    titre (« THE MUSIC », « THE PROJECTS »…), d'où deux titres. On masque celui du thème dès que
 *    la page contient un `.dpr-hero`, plus une règle explicite pour /music/ (page 5828) au cas où
 *    `:has()` ne serait pas supporté.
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
		$css .= 'body:has(.dpr-hero) .page-header,body:has(.dpr-hero) .entry-header,body:has(.dpr-hero) .entry-title{display:none}' . "\n";
		$css .= '.page-id-5828 .page-header,.page-id-5828 .entry-header,.page-id-5828 .entry-title{display:none}' . "\n";
		echo '<style id="debo-site-css">' . "\n" . $css . '</style>' . "\n";
	},
	99
);
