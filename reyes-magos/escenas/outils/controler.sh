#!/usr/bin/env bash
# Contrôle les vidéos : dimensions, durée entre 8 et 12 s, présence et niveau de la piste audio.
cd "$(dirname "$0")/.."
for f in videos/escena-[1-5].mp4; do
  [ -f "$f" ] || continue
  taille=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0:s=x "$f")
  duree=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f")
  ok_duree=$(awk -v d="$duree" 'BEGIN{print (d>=8 && d<=12.05) ? "ok" : "HORS FOURCHETTE"}')
  if [ -n "$(ffprobe -v error -select_streams a -show_entries stream=codec_name -of csv=p=0 "$f")" ]; then
    niveau=$(ffmpeg -hide_banner -i "$f" -af volumedetect -vn -f null - 2>&1 | sed -n 's/.*mean_volume: \(.*\) dB/\1/p')
    son=$(awk -v v="$niveau" 'BEGIN{print (v>-50) ? "voix présente (" v " dB)" : "PISTE SILENCIEUSE (" v " dB)"}')
  else son="PAS DE PISTE AUDIO"; fi
  printf '%s : %s, %.1f s (%s), %s\n' "$f" "$taille" "$duree" "$ok_duree" "$son"
done
