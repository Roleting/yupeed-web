#!/usr/bin/env bash
# Graba tramos en paralelo. banco/grabar.sh <carpeta_salida> <puerto> <guion> [guion...]
sal="$1"; puerto="$2"; shift 2
cd "$(dirname "$0")/.."
mkdir -p "$sal"
for g in "$@"; do node banco/video.cjs "banco/guiones/$g.cjs" "$sal/$g.mp4" "$puerto" & done
wait
echo "tramos listos: $*"
