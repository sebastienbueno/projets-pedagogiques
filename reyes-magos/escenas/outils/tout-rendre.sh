#!/usr/bin/env bash
# Régénère l'écran d'ouverture (0) et les cinq vidéos (et leurs images de fin), puis les contrôle.
# Usage, depuis la racine du dépôt :  bash reyes-magos/escenas/outils/tout-rendre.sh [numéros…]
# La voix est prise dans audio/frase-N.(mp3|m4a|wav) si elle existe, et l'horodatage
# des mots dans datos/frase-N.json ; sinon la scène est rendue muette, au minutage estimé.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p videos
for n in "${@:-0 1 2 3 4 5}"; do for n in $n; do
  audio=""
  for ext in mp3 m4a wav; do [ -f "audio/frase-$n.$ext" ] && audio="audio/frase-$n.$ext"; done
  echo "── Scène $n ${audio:+(voix : $audio)}"
  node outils/rendre.mjs "escena-$n.html" "videos/escena-$n.mp4" 30 $audio
done; done
bash outils/controler.sh
