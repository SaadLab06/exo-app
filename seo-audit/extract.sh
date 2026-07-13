#!/usr/bin/env bash
set -u
UA="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"
OUT="/e/saad/exo/seo-audit"
mkdir -p "$OUT/html"

# 1. Build urls.txt from downloaded sitemaps
grep -hoE '<loc>[^<]+</loc>' "$OUT"/raw/*.xml | sed 's#</\?loc>##g' | sort -u > "$OUT/urls.txt"
echo "URL count: $(wc -l < "$OUT/urls.txt")"

fname() { local u="$1"; u="${u#https://exosquelette.fr/}"; u="${u%/}"; [ -z "$u" ] && u="__home"; echo "$u" | sed 's#[/%?=&:.]#_#g' | cut -c1-120; }
export -f fname; export UA OUT

dl() {
  local url="$1"; local f; f=$(fname "$url")
  local code; code=$(curl -sL -A "$UA" --max-time 35 -w '%{http_code}' -o "$OUT/html/$f.html" "$url")
  printf '%s\t%s\t%s\n' "$code" "$url" "$f"
}
export -f dl

echo "Downloading..."
cat "$OUT/urls.txt" | xargs -P 10 -I{} bash -c 'dl "$@"' _ {} > "$OUT/statuses.tsv" 2>/dev/null
echo "Downloaded: $(wc -l < "$OUT/statuses.tsv") pages"
echo "Status codes:"; cut -f1 "$OUT/statuses.tsv" | sort | uniq -c
