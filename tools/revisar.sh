#!/usr/bin/env bash
# Revisa tipos y compila en la carpeta indicada (dist2 por defecto).
set -e
cd "$(dirname "$0")/.."
npx tsc --noEmit --skipLibCheck --target es2022 --module esnext --moduleResolution bundler --lib es2022,dom,dom.iterable --strict src/app/principal.ts
npx astro build --outDir "${1:-dist2}" 2>&1 | grep -iE "error|warn" || true
echo "tipos y compilación: listo"
