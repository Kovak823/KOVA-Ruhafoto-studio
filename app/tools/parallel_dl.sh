#!/usr/bin/env bash
# Párhuzamos, szeletelt letöltés folytatással: parallel_dl.sh <url> <cél> [szeletek]
url="$1"; out="$2"; n="${3:-8}"; part="$out.part"
total=$(curl -sIL "$url" | grep -i '^content-length' | tail -1 | tr -dc '0-9')
have=$( [ -f "$part" ] && stat -c %s "$part" || echo 0 )
echo "meret=$total megvan=$have"
rest=$((total-have)); chunk=$(( (rest + n - 1) / n ))
for i in $(seq 0 $((n-1))); do
  s=$((have + i*chunk)); e=$((s + chunk - 1)); [ $e -ge $((total-1)) ] && e=$((total-1))
  [ $s -gt $e ] && continue
  ( f="$part.$i"; want=$((e-s+1))
    for t in $(seq 1 40); do
      got=$( [ -f "$f" ] && stat -c %s "$f" || echo 0 ); [ $got -ge $want ] && break
      curl -sL --speed-limit 300000 --speed-time 20 -r $((s+got))-$e "$url" >> "$f"
    done; echo "szelet $i kesz" ) &
done
wait
for i in $(seq 0 $((n-1))); do [ -f "$part.$i" ] && cat "$part.$i" >> "$part" && rm "$part.$i"; done
[ $(stat -c %s "$part") -eq $total ] && mv "$part" "$out" && echo "KESZ $out" || echo "HIBA: meret nem egyezik"
