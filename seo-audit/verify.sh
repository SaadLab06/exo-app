#!/usr/bin/env bash
OUT="/e/saad/exo/seo-audit"
UA="Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0 Safari/537.36"
{
echo "=== CHARSET HEADERS (broken vs clean) ==="
echo "-- blog (shows mojibake in title) --"
curl -sI -A "$UA" https://exosquelette.fr/blog/ | grep -i content-type
echo "-- home (clean accents) --"
curl -sI -A "$UA" https://exosquelette.fr/ | grep -i content-type
echo ""
echo "=== RAW BYTES around accented char in <title> ==="
echo "-- blog: title bytes (expect C3A9 for proper UTF-8 e-acute, or E9/EF BF BD if broken) --"
curl -s -A "$UA" https://exosquelette.fr/blog/ | grep -ao '<title>[^<]*</title>' | head -c 200 | xxd | head -6
echo "-- home: title bytes --"
curl -s -A "$UA" https://exosquelette.fr/ | grep -ao '<title>[^<]*</title>' | head -c 200 | xxd | head -6
} > "$OUT/charset_check.txt" 2>&1

# Empty alt="" detection across all saved html
perl -e '
use strict; use warnings;
opendir(my $d,"/e/saad/exo/seo-audit/html"); my @f=grep {/\.html$/} readdir($d);
open(my $O,">","/e/saad/exo/seo-audit/emptyalt.tsv");
print $O "file\temptyAltCount\tsampleSrc\n";
for my $f (@f){ local $/; open(my $h,"<",  "/e/saad/exo/seo-audit/html/$f"); my $html=<$h>; close $h;
  my @imgs=($html=~/<img\b[^>]*>/igs); my $n=0; my $sample="";
  for my $im (@imgs){ if($im=~/\balt\s*=\s*("")|(\balt\s*=\s*'"'"''"'"')/i){ $n++; if(!$sample){ ($sample)=($im=~/src\s*=\s*"([^"]*)"/i); $sample//=""; } } }
  print $O "$f\t$n\t$sample\n" if $n>0;
}
close $O;
'
echo "DONE"
wc -l "$OUT/emptyalt.tsv"
