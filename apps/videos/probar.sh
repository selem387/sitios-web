#!/bin/bash
# ./probar.sh http://127.0.0.1:8099 : prueba ligas, video por partes (iPhone lo exige), vista previa y 404
B=$1; f=0; ok(){ [ "$2" = "$3" ] && echo "ok  $1" || { echo "MAL $1: $2 != $3"; f=1; }; }
for r in "" /cafe-luna; do for n in ano-nuevo rosca libro rosca-angelica rosca-valentina; do
 ok "$r/$n" "$(curl -s -o /tmp/p.html -w '%{http_code} %{content_type}' $B$r/$n)" "200 text/html"
 ok "$r/$n robots" "$(curl -sI $B$r/$n | grep -ci 'x-robots-tag: noindex')" 1
 ok "$r/$n partes" "$(curl -s -o /dev/null -H 'Range: bytes=0-1023' -w '%{http_code} %{content_type} %{size_download}' $B$r/$n.mp4)" "206 video/mp4 1024"
 ok "$r/$n vista" "$(curl -s -o /dev/null -w '%{http_code} %{content_type}' $B$r/$n-vista.jpg)" "200 image/jpeg"
 grep -q "og:image\" content=\"https://websites.timewins.ai/cafe-luna/$n-vista.jpg" /tmp/p.html || { echo MAL og $n; f=1; }
done; done
ok "sin índice" "$(curl -s -o /dev/null -w '%{http_code}' $B/)" 404
ok "no existe" "$(curl -s -o /dev/null -w '%{http_code}' $B/cafe-luna/nada)" 404
exit $f
