<?php
/**
 * Exosquelette — "Choix de la rédaction" (Editor's Choice)
 * Paste into the Code Snippets plugin (Snippets > Add New), "Run everywhere".
 *
 * DRAFT MODE (default): badge + pinning show ONLY to logged-in admins.
 * The public sees the normal site — nothing is published.
 * GO LIVE: change the line below to  define( 'EXO_EC_LIVE', true );
 *
 * Pick the product: edit any product > Product data > General >
 * tick "Choix de la rédaction" > Update.
 */

if ( ! defined( 'ABSPATH' ) ) { exit; }

// ---- 1. Master switch -----------------------------------------------------
if ( ! defined( 'EXO_EC_LIVE' ) ) {
	define( 'EXO_EC_LIVE', false ); // ponytail: false = admin-only screenshot mode; true = public live.
}
function exo_ec_visible() {
	return EXO_EC_LIVE || current_user_can( 'manage_options' );
}

// ---- 2. Mark a product as the editorial choice ----------------------------
add_action( 'woocommerce_product_options_general_product_data', function () {
	woocommerce_wp_checkbox( array(
		'id'          => '_exo_editorial_choice',
		'label'       => 'Choix de la rédaction',
		'description' => 'Épingle ce produit en 1ère position avec le bandeau.',
	) );
} );
add_action( 'woocommerce_admin_process_product_object', function ( $product ) {
	$product->update_meta_data(
		'_exo_editorial_choice',
		isset( $_POST['_exo_editorial_choice'] ) ? 'yes' : 'no'
	);
} );

// Chosen product IDs (optionally scoped to a category term). Cached per request.
function exo_ec_ids( $term_id = 0 ) {
	static $cache = array();
	$key = (int) $term_id;
	if ( isset( $cache[ $key ] ) ) { return $cache[ $key ]; }

	$args = array(
		'post_type'      => 'product',
		'post_status'    => 'publish',
		'posts_per_page' => -1,
		'fields'         => 'ids',
		'meta_query'     => array( array( 'key' => '_exo_editorial_choice', 'value' => 'yes' ) ),
	);
	if ( $term_id ) {
		$args['tax_query'] = array( array(
			'taxonomy' => 'product_cat',
			'field'    => 'term_id',
			'terms'    => $term_id,
		) );
	}
	return $cache[ $key ] = array_map( 'intval', get_posts( $args ) );
}

// ---- 3. The badge / bandeau ----------------------------------------------
function exo_ec_badge() {
	echo '<span class="exo-ec-badge">★ Partenaire Officiel</span>';
}
// Grid loops: shop, categories, related products, Elementor Products widget.
add_action( 'woocommerce_before_shop_loop_item_title', function () {
	global $product;
	if ( ! exo_ec_visible() || ! $product ) { return; }
	if ( 'yes' === $product->get_meta( '_exo_editorial_choice' ) ) { exo_ec_badge(); }
}, 5 );
// The product's own page.
add_action( 'woocommerce_single_product_summary', function () {
	global $product;
	if ( ! exo_ec_visible() || ! $product ) { return; }
	if ( 'yes' === $product->get_meta( '_exo_editorial_choice' ) ) { exo_ec_badge(); }
}, 4 );

// ---- 4. Pin chosen product(s) to 1st position in ANY product grid --------
// One hook covers them all (front-end, admin-only = draft):
//   • Comparatif  -> [woof_products ... orderby=menu_order] (WOOF shortcode)
//   • Home        -> Elementor "Products" widget
//   • Categories  -> /categorie-produit/.../  +  ?product_cat= filter
//   • Shop + related products grids
// All run a post_type=product query, so we just prepend "flagged first".
add_filter( 'posts_clauses', function ( $clauses, $query ) {
	if ( is_admin() || ! exo_ec_visible() ) { return $clauses; } // is_admin() also skips WOOF's ajax refresh; initial page load still pins (enough for screenshots).

	$pt = $query->get( 'post_type' );
	$is_product_query = ( 'product' === $pt )
		|| ( is_array( $pt ) && in_array( 'product', $pt, true ) )
		|| ( function_exists( 'is_shop' ) && $query->is_main_query() && ( is_shop() || is_product_category() ) );
	if ( ! $is_product_query ) { return $clauses; }

	// All flagged products. On a category-filtered view the tax filter drops the
	// irrelevant ones, so only that category's choice survives — and lands first.
	$picks = exo_ec_ids();
	if ( ! $picks ) { return $clauses; }

	global $wpdb;
	$ids  = implode( ',', $picks );
	$case = "CASE WHEN {$wpdb->posts}.ID IN ($ids) THEN 0 ELSE 1 END";
	$clauses['orderby'] = $case . ( $clauses['orderby'] ? ', ' . $clauses['orderby'] : '' );
	return $clauses;
}, 100, 2 );

// ---- 5. Force the choice first in "related products" ----------------------
add_filter( 'woocommerce_related_products', function ( $related, $product_id ) {
	if ( ! exo_ec_visible() ) { return $related; }
	$related = array_map( 'intval', (array) $related );
	foreach ( wc_get_product_term_ids( $product_id, 'product_cat' ) as $term_id ) {
		foreach ( exo_ec_ids( $term_id ) as $pid ) {
			if ( $pid === (int) $product_id ) { continue; } // never relate to self
			$related = array_values( array_unique( array_merge( array( $pid ), $related ) ) );
		}
	}
	return $related;
}, 10, 2 );

// ---- 6. Minimal badge styling (move to your theme CSS later if you want) ---
add_action( 'wp_head', function () {
	if ( ! exo_ec_visible() ) { return; }
	echo '<style>
	.exo-ec-badge{display:inline-block;background:#c8102e;color:#fff;font-weight:700;
	  font-size:12px;line-height:1;padding:6px 10px;border-radius:4px;margin:0 0 8px;
	  letter-spacing:.3px;text-transform:uppercase;z-index:5;position:relative;}
	li.product{position:relative;}
	</style>'; // ponytail: inline + crude; restyle in Elementor/site CSS once design is approved.
} );

// ---- 7. "Choix de la rédaction" banner on a brand (/fabricant/) ----------
// Put the chosen brand's page URL below. Empty = off. Admin-only like the rest.
if ( ! defined( 'EXO_EC_BRAND_URL' ) ) {
	define( 'EXO_EC_BRAND_URL', '' ); // e.g. '/fabricant/dnsys/' — fill in once you confirm the link.
}
add_action( 'wp_footer', function () {
	if ( ! exo_ec_visible() || ! EXO_EC_BRAND_URL ) { return; }
	?>
	<script>
	(function () {
		var sel = 'a[href*="<?php echo esc_js( EXO_EC_BRAND_URL ); ?>"]';
		document.querySelectorAll( sel ).forEach( function ( a ) {
			// Climb to the real grid CELL: first ancestor whose parent holds several
			// cards (>=3 children = the brand grid). Avoids grabbing the whole row.
			var card = a, hops = 0;
			while ( card.parentElement && card.parentElement.children.length < 3 && hops < 8 ) {
				card = card.parentElement; hops++;
			}
			if ( card.dataset.exoEc ) { return; } card.dataset.exoEc = 1;
			card.style.position = 'relative';
			var r = document.createElement( 'span' );
			r.textContent = '★ Partenaire Officiel';
			r.style.cssText = 'position:absolute;top:0;left:0;right:0;z-index:5;'
				+ 'background:linear-gradient(90deg,#e6a700,#b98500);color:#1a1304;'
				+ 'font:700 12px/1 sans-serif;letter-spacing:.4px;text-transform:uppercase;'
				+ 'padding:7px 10px;text-align:center;';
			card.prepend( r );
		} );
	})();
	</script>
	<?php // ponytail: JS ribbon on the matched brand card; swap for a proper Elementor template if you want it cleaner at go-live.
}, 99 );
