<?php
/**
 * Exosquelette — Bannière Partenaire (side banner)
 *
 * NON-DEV USAGE:
 *   1. Apparence → Personnaliser → « Bannière Partenaire »
 *   2. Choisir l'image, écrire les textes, coller le lien (produit, marque OU catégorie)
 *      → aperçu en direct, aucun code.
 *   3. Placer la bannière : dans Elementor, widget « Code court » → taper [partenaire_banner]
 *
 * Install: paste into functions.php (or a Code Snippets entry). One file, no plugin.
 */

if ( ! defined( 'ABSPATH' ) ) exit;

/* Fields: key => [label, default, type]. type: 'image' | 'url' | '' (text) */
function exo_pb_fields() {
	return array(
		'active'   => array( 'Afficher la bannière (décocher = masquée)', 1, 'toggle' ),
		'image'    => array( 'Image (haut de la bannière)', '', 'image' ),
		'eyebrow'  => array( 'Marque (petit texte en majuscules)', 'HYPERSHELL', '' ),
		'title'    => array( 'Titre', 'Plus de puissance à chaque pas', '' ),
		'subtitle' => array( 'Sous-titre', "Jusqu'à 800 € de remise", '' ),
		'cta'      => array( 'Texte du bouton', "Voir l'offre →", '' ),
		'link'     => array( 'Lien (produit, marque ou catégorie)', '#', 'url' ),
	);
}

/* Register Customizer section + one control per field */
add_action( 'customize_register', function ( $wp_customize ) {
	$wp_customize->add_section( 'exo_partenaire_banner', array(
		'title'    => 'Bannière Partenaire',
		'priority' => 30,
	) );

	foreach ( exo_pb_fields() as $key => $f ) {
		list( $label, $default, $type ) = $f;
		$id = "exo_pb_$key";

		$wp_customize->add_setting( $id, array(
			'default'           => $default,
			'sanitize_callback' => $type === 'toggle' ? function ( $v ) { return $v ? 1 : 0; } : ( $type === 'text' || $type === '' ? 'sanitize_text_field' : 'esc_url_raw' ),
			'transport'         => 'refresh',
		) );

		if ( $type === 'image' ) {
			$wp_customize->add_control( new WP_Customize_Image_Control( $wp_customize, $id, array(
				'label' => $label, 'section' => 'exo_partenaire_banner',
			) ) );
		} elseif ( $type === 'toggle' ) {
			$wp_customize->add_control( $id, array(
				'label' => $label, 'section' => 'exo_partenaire_banner', 'type' => 'checkbox',
			) );
		} else {
			$wp_customize->add_control( $id, array(
				'label' => $label, 'section' => 'exo_partenaire_banner',
				'type'  => $type === 'url' ? 'url' : 'text',
			) );
		}
	}
} );

/* [partenaire_banner] — renders the configured banner, site-native font */
add_shortcode( 'partenaire_banner', function () {
	$v = array();
	foreach ( array_keys( exo_pb_fields() ) as $k ) {
		$v[ $k ] = get_theme_mod( "exo_pb_$k", exo_pb_fields()[ $k ][1] );
	}

	if ( ! $v['active'] ) return ''; // masquée

	// ponytail: image is a plain <div> background; swap to <img> only if you need alt-text SEO on it
	$img = $v['image']
		? "background:url('" . esc_url( $v['image'] ) . "') center/cover;"
		: 'background:linear-gradient(160deg,#1f6fdb,#0c2f74);';

	ob_start(); ?>
	<div style="font-family:inherit;max-width:300px;margin:0 auto;border:1px solid #e6eaf0;border-radius:16px;overflow:hidden;background:#fff;box-shadow:0 10px 30px rgba(20,40,80,.08);">
	  <div style="padding:8px 12px;font-size:10px;font-weight:700;letter-spacing:.8px;text-transform:uppercase;color:#9aa7b8;">Publicité</div>
	  <div style="height:190px;<?php echo $img; ?>"></div>
	  <div style="padding:18px 16px 22px;text-align:center;">
	    <?php if ( $v['eyebrow'] ) : ?><div style="font-size:11px;font-weight:800;letter-spacing:2px;color:#1f6fdb;"><?php echo esc_html( $v['eyebrow'] ); ?></div><?php endif; ?>
	    <?php if ( $v['title'] ) : ?><div style="font-size:20px;font-weight:800;color:#0e1b2e;line-height:1.15;margin:8px 0;"><?php echo esc_html( $v['title'] ); ?></div><?php endif; ?>
	    <?php if ( $v['subtitle'] ) : ?><div style="font-size:14px;color:#5b6b80;"><?php echo esc_html( $v['subtitle'] ); ?></div><?php endif; ?>
	    <?php if ( $v['cta'] ) : ?><a href="<?php echo esc_url( $v['link'] ); ?>" style="display:inline-block;margin-top:16px;background:#1f6fdb;color:#fff;font-weight:700;padding:11px 26px;border-radius:999px;font-size:14px;text-decoration:none;"><?php echo esc_html( $v['cta'] ); ?></a><?php endif; ?>
	  </div>
	</div>
	<?php
	return ob_get_clean();
} );
