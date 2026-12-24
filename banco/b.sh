#!/bin/bash
# uso: banco/b.sh salida.png "codigo"
cd /home/user/yupeed-piloto-v3 && npx esbuild banco/zip.ts --bundle --format=esm --outfile=banco/dist/zip.js --log-level=warning && node banco/foto.cjs "$1" "$2"
