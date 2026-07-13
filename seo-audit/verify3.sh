#!/usr/bin/env bash
OUT="/e/saad/exo/seo-audit"; H="$OUT/html"
UA="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36"

# A. robots.txt fresh
curl -sL -A "$UA" https://exosquelette.fr/robots.txt -o "$OUT/robots_full.txt"

# B. External outbound links across 3 representative pages
{
for f in ou-acheter-un-exosquelette-en-france meilleures-marques-dexosquelettes-2025-notre-liste fabricant_avis-hilti combien-coute-un-exosquelette-en-2025; do
  echo "### $f"
  grep -oiE 'href="https?://[^"]+"' "$H/$f.html" | sed 's/href="//; s/"$//' \
   | grep -viE 'exosquelette\.fr|gravatar|w\.org|schema\.org|gmpg\.org|googleapis|gstatic|nitrocdn|cloudflare|wp\.com|youtube\.com/embed' \
   | sort | uniq -c | sort -rn | head -25
  echo ""
done
} > "$OUT/extlinks.txt" 2>&1

# C. rel attributes on external anchors (affiliate check)
perl -0777 -ne 'while(/<a\b([^>]*)>/igs){ my $t=$1; if($t=~/href\s*=\s*"https?:\/\/(?!exosquelette\.fr)([^\/"]+)/i){ my $host=$1; my ($rel)=($t=~/rel\s*=\s*"([^"]*)"/i); $rel//="(no rel)"; print "$host\t$rel\n"; } }' "$H/ou-acheter-un-exosquelette-en-france.html" "$H/meilleures-marques-dexosquelettes-2025-notre-liste.html" 2>/dev/null | sort | uniq -c | sort -rn | head -30 > "$OUT/extrel.txt"

# D. Uppercase URL real status (is it 200 real page or 404?)
{
echo "=== UPPERCASE URL CHECK ==="
curl -s -A "$UA" -o /tmp/uc.html -w 'code=%{http_code} size=%{size_download}\n' "https://exosquelette.fr/Combien-Coute-Un-Exosquelette-En-2025/"
echo "title of returned page:"; grep -oiE '<title>[^<]*</title>' /tmp/uc.html | head -1
echo "canonical of returned page:"; grep -oiE '<link rel="canonical"[^>]*>' /tmp/uc.html | head -1
echo "is 404?:"; grep -oc 'page-404\|error404\|Erreur 404\|introuvable' /tmp/uc.html
} > "$OUT/upper.txt" 2>&1

# E. Author byline in visible HTML (placeholder check)
{
echo "=== 'ecrivain' occurrences in article HTML ==="
grep -oc 'ecrivain' "$H/combien-coute-un-exosquelette-en-2025.html"
echo "=== visible author area ==="
grep -oiE '(Par |auteur|author|rédigé par|écrit par)[^<]{0,40}' "$H/combien-coute-un-exosquelette-en-2025.html" | head -10
} > "$OUT/author.txt" 2>&1

# F. Home schema @types + sameAs + FAQ
{
echo "=== HOME JSON-LD @types ==="
grep -oE '"@type":"[^"]+"' "$H/__home.html" | sort | uniq -c | sort -rn
echo ""
echo "=== sameAs present anywhere? ==="; grep -oc 'sameAs' "$H/__home.html"
echo "=== contactPoint present? ==="; grep -oc 'contactPoint' "$H/__home.html"
echo "=== home FAQ questions ==="; grep -oE '"@type":"Question","name":"[^"]*"' "$H/__home.html" | sed 's/.*"name":"//; s/"$//' | head -12
} > "$OUT/homeschema.txt" 2>&1

# G. internal link counts (maillage) for a few page types
{
echo "=== internal link counts (<a href to exosquelette.fr or relative) ==="
for f in __home produit_hilti-exo-01 categorie-produit_militaire fabricant_avis-hilti combien-coute-un-exosquelette-en-2025; do
  n=$(grep -oiE 'href="(https://exosquelette\.fr|/)[^"]*"' "$H/$f.html" | wc -l)
  echo "$f : $n internal links"
done
} > "$OUT/maillage.txt" 2>&1

echo DONE
