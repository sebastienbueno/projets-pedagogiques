#!/usr/bin/env bash
# Assemble l'écran d'ouverture (escena-0, la source) et les cinq scènes, dans l'ordre,
# en une seule vidéo : videos/reyes-magos.mp4
# Usage, depuis la racine du dépôt :  bash reyes-magos/escenas/outils/compiler.sh
set -euo pipefail
cd "$(dirname "$0")/../videos"
entrees=(); filtre=""; chaine=""
for n in 0 1 2 3 4 5; do
  entrees+=(-i "escena-$n.mp4")
  d=$(ffprobe -v error -select_streams v:0 -show_entries stream=duration -of csv=p=0 "escena-$n.mp4")
  # la voix est plus courte que l'image : on la complète par du silence jusqu'à la fin de la scène
  filtre+="[$n:a]aresample=48000,apad,atrim=0:$d,asetpts=N/SR/TB[a$n];"
  chaine+="[$n:v][a$n]"
done
ffmpeg -loglevel error -y "${entrees[@]}" -filter_complex "${filtre}${chaine}concat=n=6:v=1:a=1[v][a]" \
  -map "[v]" -map "[a]" -c:v libx264 -pix_fmt yuv420p -crf 18 -preset medium -c:a aac -b:a 160k -movflags +faststart reyes-magos.mp4
ffprobe -v error -show_entries format=duration -of csv=p=0 reyes-magos.mp4
