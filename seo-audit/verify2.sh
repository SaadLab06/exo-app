#!/usr/bin/env bash
OUT="/e/saad/exo/seo-audit"; H="$OUT/html"
UA="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36"

# ---- Redirect tests ----
{
echo "=== REDIRECTS (code + final) ==="
for u in "http://exosquelette.fr/" "http://www.exosquelette.fr/" "https://www.exosquelette.fr/" "https://exosquelette.fr/blog" "https://exosquelette.fr/Combien-Coute-Un-Exosquelette-En-2025/"; do
  printf '%s\n' "$u"
  curl -s -o /dev/null -A "$UA" -w '  -> http:%{http_code}  redirects:%{num_redirects}  final:%{url_effective}\n' -L "$u"
done
} > "$OUT/redirects.txt" 2>&1

# ---- Security headers (home) ----
{
echo "=== HOME RESPONSE HEADERS ==="
curl -sI -A "$UA" https://exosquelette.fr/
} > "$OUT/headers.txt" 2>&1

# ---- Timing + size (representative pages) ----
{
echo "=== TIMING / SIZE ==="
printf '%-70s %8s %8s %10s\n' "URL" "TTFB" "TOTAL" "BYTES"
for u in / blog/ categorie-produit/militaire/ produit/hilti-exo-01/ combien-coute-un-exosquelette-en-2025/ fabricant/avis-hilti/ shop/; do
  curl -s -o /dev/null -A "$UA" -w "%{time_starttransfer} %{time_total} %{size_download} https://exosquelette.fr/$u\n" "https://exosquelette.fr/$u"
done
} > "$OUT/timing.txt" 2>&1

# ---- Extract JSON-LD from saved pages ----
extract_jsonld () {
  local f="$1"; local label="$2"
  perl -0777 -ne 'while(/<script[^>]*type\s*=\s*["'"'"']application\/ld\+json["'"'"'][^>]*>(.*?)<\/script>/igs){ print "----- LD BLOCK -----\n"; print $1; print "\n"; }' "$H/$f" > "$OUT/schema_$label.txt" 2>&1
  echo "schema_$label.txt: $(wc -c < "$OUT/schema_$label.txt") bytes"
}
extract_jsonld "__home.html" home
extract_jsonld "categorie-produit_militaire.html" category
extract_jsonld "produit_hilti-exo-01.html" product
extract_jsonld "combien-coute-un-exosquelette-en-2025.html" article
extract_jsonld "fabricant_avis-hilti.html" fabricant

# ---- Product: any Product schema / microdata? ----
{
echo "=== PRODUCT MICRODATA/SCHEMA CHECK (hilti-exo-01) ==="
echo "-- itemtype occurrences --"; grep -o 'itemtype="[^"]*"' "$H/produit_hilti-exo-01.html" | sort | uniq -c
echo "-- 'Product' in ld+json? --"; grep -c '"@type":"Product"\|"@type": "Product"' "$H/produit_hilti-exo-01.html"
echo "-- price / offer mentions in ld+json --"; grep -oc '"offers"\|"price"\|"availability"' "$H/produit_hilti-exo-01.html"
echo "-- WooCommerce add-to-cart present? --"; grep -oc 'add_to_cart\|single_add_to_cart\|woocommerce' "$H/produit_hilti-exo-01.html"
} > "$OUT/product_check.txt" 2>&1

# ---- Forum H1 leak ----
{
echo "=== COMMUNITY H1s ==="; grep -oiE '<h1[^>]*>.*?</h1>' "$H/community.html" | sed 's/<[^>]*>//g'
} > "$OUT/community_h1.txt" 2>&1

# ---- Internal vs external links on home + one article (affiliate check) ----
{
echo "=== OUTBOUND EXTERNAL LINKS (article: ou-acheter) ==="
grep -oiE 'href="https?://[^"]+"' "$H/ou-acheter-un-exosquelette-en-france.html" | sed 's/href="//; s/"$//' | grep -viE 'exosquelette\.fr|gravatar|gstatic|google|facebook|nitrocdn|w\.org|schema\.org|gmpg' | sort | uniq -c | sort -rn | head -30
echo ""
echo "=== rel attributes on external links (sample article) ==="
grep -oiE '<a [^>]*href="https?://(?!.*exosquelette\.fr)[^"]+"[^>]*>' "$H/ou-acheter-un-exosquelette-en-france.html" 2>/dev/null | grep -oiE 'rel="[^"]*"' | sort | uniq -c
} > "$OUT/links.txt" 2>&1

echo "ALL DONE"
