#!/usr/bin/env perl
use strict; use warnings;
my $OUT="/e/saad/exo/seo-audit";
open(my $S, "<", "$OUT/statuses.tsv") or die $!;
open(my $SUM, ">", "$OUT/summary.tsv") or die $!;
open(my $IMG, ">", "$OUT/images_noalt.tsv") or die $!;
open(my $JLD, ">", "$OUT/jsonld.tsv") or die $!;
print $SUM join("\t", qw(url status titleLen title descLen desc robots canonical lang h1count h1 hreflang imgTotal imgNoAlt ogTitle ogImage ogLocale jsonldTypes wordcount))."\n";

sub attr { my ($tag,$name)=@_; if ($tag =~ /\b\Q$name\E\s*=\s*"([^"]*)"/i){return $1} if ($tag =~ /\b\Q$name\E\s*=\s*'([^']*)'/i){return $1} return ""; }

while (my $line=<$S>) {
  chomp $line; my ($code,$url,$f)=split(/\t/,$line);
  my $path="$OUT/html/$f.html";
  next unless -e $path;
  local $/; open(my $H,"<:encoding(UTF-8)",$path) or next; my $html=<$H>; close $H;
  $html =~ s/\r//g;

  # title
  my $title=""; $title=$1 if $html =~ /<title[^>]*>(.*?)<\/title>/is; $title=~s/\s+/ /g; $title=~s/^\s+|\s+$//g;
  # meta tags - iterate
  my ($desc,$robots,$ogtitle,$ogimg,$oglocale)=("","","","","");
  while ($html =~ /<meta\b([^>]*)>/igs) {
    my $t=$1;
    my $name=attr($t,"name"); my $prop=attr($t,"property"); my $content=attr($t,"content");
    if (lc($name) eq "description") { $desc=$content; }
    elsif (lc($name) eq "robots") { $robots=$content; }
    elsif (lc($prop) eq "og:title") { $ogtitle=$content; }
    elsif (lc($prop) eq "og:image") { $ogimg=$content; }
    elsif (lc($prop) eq "og:locale") { $oglocale=$content; }
  }
  # canonical
  my $canon=""; while ($html =~ /<link\b([^>]*)>/igs){ my $t=$1; if (lc(attr($t,"rel")) eq "canonical"){ $canon=attr($t,"href"); last; } }
  # hreflang count
  my $hreflang=0; $hreflang++ while $html =~ /hreflang\s*=/ig;
  # html lang
  my $lang=""; $lang=attr($1,"lang") if $html =~ /<html\b([^>]*)>/is;
  # h1
  my @h1; while ($html =~ /<h1\b[^>]*>(.*?)<\/h1>/igs){ my $h=$1; $h=~s/<[^>]+>//g; $h=~s/\s+/ /g; $h=~s/^\s+|\s+$//g; push @h1,$h if length $h; }
  my $h1count=scalar @h1; my $h1txt=join(" || ",@h1);
  # images
  my @imgs = ($html =~ /<img\b[^>]*>/igs);
  my $imgTotal=scalar @imgs; my $imgNoAlt=0;
  for my $im (@imgs) {
    my $alt; my $hasalt = ($im =~ /\balt\s*=/i);
    my $src=attr($im,"src"); my $dsrc=attr($im,"data-src"); my $lazy=attr($im,"data-lazy-src");
    $src=$dsrc if (!$src && $dsrc); $src=$lazy if (!$src && $lazy);
    if (!$hasalt) { $imgNoAlt++; print $IMG join("\t",$url,$src)."\n"; }
    else { my $a=attr($im,"alt"); if ($a eq "") { } }
  }
  # json-ld types
  my %types;
  while ($html =~ /<script[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>(.*?)<\/script>/igs) {
    my $j=$1;
    while ($j =~ /"\@type"\s*:\s*"([^"]+)"/g){ $types{$1}=1; }
    while ($j =~ /"\@type"\s*:\s*\[([^\]]+)\]/g){ my $arr=$1; while($arr=~/"([^"]+)"/g){$types{$1}=1;} }
  }
  my $jtypes=join(",", sort keys %types);
  print $JLD join("\t",$url,$jtypes)."\n";
  # rough word count of visible text in <body>
  my $body=$html; $body =~ s/<script.*?<\/script>//igs; $body=~s/<style.*?<\/style>//igs; $body=~s/<[^>]+>/ /gs;
  my @w=split(/\s+/,$body); my $wc=scalar grep {/\w/} @w;

  print $SUM join("\t",$url,$code,length($title),$title,length($desc),$desc,$robots,$canon,$lang,$h1count,$h1txt,$hreflang,$imgTotal,$imgNoAlt,$ogtitle,$ogimg,$oglocale,$jtypes,$wc)."\n";
}
close $SUM; close $IMG; close $JLD;
print "Parsed. summary.tsv, images_noalt.tsv, jsonld.tsv written.\n";
