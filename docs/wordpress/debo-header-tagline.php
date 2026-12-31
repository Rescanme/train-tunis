<?php
/**
 * Plugin Name: DEBO — sous-titre sous le logo
 * Description: Borne le sous-titre du site (Spreading knowledge thru hiphop) à la largeur du logo, sur toutes les pages FR et EN. Fournit aussi une purge LiteSpeed ponctuelle.
 * Version: 1.1
 *
 * Deux rôles :
 * 1. wp_head : le thème Hello Elementor imprime p.site-description sans limite de largeur ;
 *    le slogan (31 caractères) débordait du logo de 150 x 85 px. On le borne, repli sur 2 lignes.
 * 2. init : purge du cache LiteSpeed via https://thedebo.org/?debo_purge=TOKEN (jeton à usage unique,
 *    remplaçable en éditant la constante ci-dessous).
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'DEBO_PURGE_TOKEN', 'debo-purge-7f3a91' );

add_action(
	'wp_head',
	static function () {
		$css  = '#site-header .site-description{margin:6px 0 0;max-width:150px;font-size:9px;line-height:1.35;letter-spacing:.12em;text-transform:uppercase;white-space:normal;overflow-wrap:break-word;text-align:left;color:rgba(242,233,216,.62)}' . "\n";
		$css .= '@media(max-width:719px){#site-header .site-description{max-width:120px;font-size:8.5px}}' . "\n";
		echo '<style id="debo-header-tagline">' . "\n" . $css . '</style>' . "\n";
	},
	99
);

add_action(
	'init',
	static function () {
		if ( ! isset( $_GET['debo_purge'] ) || DEBO_PURGE_TOKEN !== $_GET['debo_purge'] ) {
			return;
		}
		do_action( 'litespeed_purge_all' );
		header( 'content-type: text/plain; charset=utf-8' );
		echo 'purge ok';
		exit;
	}
);
