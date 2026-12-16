#!/bin/bash
# Prepara los sonidos del juego a partir de los archivos originales (ElevenLabs): volumen igualado, silencios cortados, MP3 ligeros.
# Uso: outils/preparar-audio.sh carpeta_de_originales     → escribe en assets/audio/
#   mus_*.mp3  músicas: mismo volumen (-16 LUFS), sin cortar nada (el bucle va a compás, ver PERIODOS en js/sonido.js)
#   amb_*.mp3  ambientes en bucle: -22 LUFS (o menos si el pico no lo permite)
#   otros      efectos: pico a -3 dB, silencio del principio y del final cortado, final suavizado
set -e
origen="$1"; destino="$(dirname "$0")/../assets/audio"; mkdir -p "$destino"
lufs() { ffmpeg -hide_banner -nostats -i "$1" -af ebur128=framelog=quiet -f null - 2>&1 | awk '/I:/{v=$2} END{print v}'; }
pico() { ffmpeg -hide_banner -nostats -i "$1" -af volumedetect -f null - 2>&1 | awk '/max_volume/{print $5}'; }
for f in "$origen"/*.mp3; do
  n="$(basename "$f")"; p=$(pico "$f")
  case "$n" in
    mus_*) g=$(awk -v l="$(lufs "$f")" -v p="$p" 'BEGIN{g=-16-l; if(p+g>-1.5)g=-1.5-p; print g}'); ffmpeg -hide_banner -loglevel error -y -i "$f" -af "volume=${g}dB" -ar 44100 -c:a libmp3lame -b:a 128k "$destino/$n" ;;
    amb_*) g=$(awk -v l="$(lufs "$f")" -v p="$p" 'BEGIN{g=-22-l; if(p+g>-2.5)g=-2.5-p; print g}'); ffmpeg -hide_banner -loglevel error -y -i "$f" -af "volume=${g}dB" -ar 44100 -c:a libmp3lame -b:a 112k "$destino/$n" ;;
    *) g=$(awk -v p="$p" 'BEGIN{print -3-p}')
       ffmpeg -hide_banner -loglevel error -y -i "$f" -af "volume=${g}dB,silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.004,areverse,silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.03,afade=t=in:d=0.04,areverse" -ar 44100 -c:a libmp3lame -b:a 96k "$destino/$n" ;;
  esac
  echo "$n  ganancia ${g} dB  $(ffprobe -v error -show_entries format=duration -of csv=p=0 "$destino/$n") s  $(stat -c %s "$destino/$n") o"
done
