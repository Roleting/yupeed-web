#!/bin/bash
# compila y captura: banco/rapido.sh prefijo tam "codigo" "nombres" cols ancho [movil] [query] [extra]
cd /home/user/yupeed-piloto-v3 && npx astro build 2>&1 | grep -i -E "error" ; timeout 58 node banco/web.cjs "$1" "$2" "$3" "$7" "$8" "$9" && python3 banco/hoja.py "$1" "$4" $5 $6
