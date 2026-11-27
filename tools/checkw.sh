#!/usr/bin/env bash
# Usage : tools/checkw.sh <monde> [indices...] — vérifie les salles en parallèle (4 à la fois).
w=$1; shift
idx=${@:-0 1 2 3 4 5 6 7 8 9 10}
printf '%s\n' $idx | xargs -P 4 -I{} timeout 900 npx tsx tools/check.ts $w {} 2>&1 | sort
