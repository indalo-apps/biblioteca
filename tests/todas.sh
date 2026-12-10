#!/usr/bin/env bash
# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pasa todas las pruebas de Biblioteca (2.20.1). Uso, desde la carpeta de la app:
#   AXE=/ruta/a/axe.min.js bash tests/todas.sh            todas
#   AXE=… bash tests/todas.sh margen v2201                solo esas
# Necesita: python3 con playwright y Pillow, node, y «npm ci» hecho en servidor/ (para las de sincronización).
# Las que usan el servidor de sincronización arrancan uno local vacío cada una (wrangler, puerto 8787).
set -u
cd "$(dirname "$0")/.."
export AXE="${AXE:-node_modules/axe-core/axe.min.js}"
SIN="prueba v219 v220 v2201 organizar fusion orden recuperar v214 v215 subrayado continuo estilo safari paginas tamano ubicacion portadas margen guiones alineacion carpeta"
CON="nube seguridad sinarchivo limpieza"
[ $# -gt 0 ] && { PEDIDAS=" $* "; f=""; for t in $SIN; do [[ "$PEDIDAS" == *" $t "* ]] && f="$f $t"; done; SIN="$f"; f=""; for t in $CON; do [[ "$PEDIDAS" == *" $t "* ]] && f="$f $t"; done; CON="$f"; }
node herramientas/sellar.js --comprobar || exit 1
python3 tests/hacer_epub.py tests/datos/prueba.epub >/dev/null
python3 -m http.server 8123 >/dev/null 2>&1 & WEB=$!
NUBE_PID=""
trap 'kill $WEB 2>/dev/null; [ -n "$NUBE_PID" ] && kill $NUBE_PID 2>/dev/null' EXIT
sleep 1
FALLAN=""
pasa(){ echo "=== $1"; if timeout 420 python3 "tests/$1.py" > "/tmp/prueba_$1.log" 2>&1; then echo "    bien ($(grep -c '✓' /tmp/prueba_$1.log) comprobaciones)"; else echo "    FALLA"; grep '✗' "/tmp/prueba_$1.log" | head -8; tail -4 "/tmp/prueba_$1.log"; FALLAN="$FALLAN $1"; fi; }
for t in $SIN; do pasa "$t"; done
for t in $CON; do
  D=$(mktemp -d)
  (cd servidor && exec npx wrangler dev --port 8787 --persist-to "$D" >/tmp/wrangler_$t.log 2>&1) & NUBE_PID=$!
  for i in $(seq 1 60); do curl -s -m 2 http://127.0.0.1:8787/ >/dev/null && break; sleep 1; done
  pasa "$t"
  pkill -P $NUBE_PID 2>/dev/null; kill $NUBE_PID 2>/dev/null; pkill -f "workerd.*8787" 2>/dev/null; NUBE_PID=""; sleep 2
done
if [ -n "$CON" ]; then
  D=$(mktemp -d); (cd servidor && exec npx wrangler dev --port 8787 --persist-to "$D" >/tmp/wrangler_srv.log 2>&1) & NUBE_PID=$!
  for i in $(seq 1 60); do curl -s -m 2 http://127.0.0.1:8787/ >/dev/null && break; sleep 1; done
  echo "=== servidor"; if (cd servidor && timeout 120 node pruebas.mjs > /tmp/prueba_servidor.log 2>&1); then echo "    bien"; else echo "    FALLA"; tail -5 /tmp/prueba_servidor.log; FALLAN="$FALLAN servidor"; fi
fi
[ -z "$FALLAN" ] && { echo "TODAS BIEN"; exit 0; }
echo "FALLAN:$FALLAN"; exit 1
