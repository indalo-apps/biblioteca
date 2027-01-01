#!/usr/bin/env bash
# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pasa todas las pruebas de Biblioteca (2.21.1). Uso, desde la carpeta de la app:
#   AXE=/ruta/a/axe.min.js bash tests/todas.sh            todas
#   AXE=… bash tests/todas.sh margen v2211                solo esas
#   MOTOR=webkit AXE=… bash tests/todas.sh v331          con el motor de Safari (3.32; las que valen, en «SAFARI»)
#   GRUPO=2/5 AXE=… bash tests/todas.sh                    uno de cinco grupos (así van en GitHub, a la vez)
# Necesita: python3 con playwright y Pillow, node, y «npm ci» hecho en servidor/ (para las de sincronización).
# Las que usan el servidor de sincronización arrancan uno local vacío cada una (wrangler, puerto 8787).
# Al añadir una prueba nueva, se pone en la carpeta de su tema y hay que apuntarla aquí (en SIN o en CON).
set -u
cd "$(dirname "$0")/.."
export AXE="${AXE:-node_modules/axe-core/axe.min.js}"
SIN="v332 v331 v330 v329 v328 v327 prueba v3151 v314 v313 v312 v311 v3111 rendimiento v219 v220 v221 v2211 v222 v223 organizar fusion orden recuperar v214 v215 subrayado continuo estilo safari paginas tamano ubicacion portadas margen guiones alineacion carpeta v226 v227 v228 v229 v230 v2301 v231 v232 v233 v234 v236 v237 v238 v300 v310 v320 v330 v340 v350 v370 v380 v390 v3100 v317 v318 v319 consultas v321 v3211 v322 v3221 v323 v3232 v3233 v324 v3241 v325 v326"
CON="nube seguridad sinarchivo limpieza v224 librosnube v316 v324s v330s"
# 3.32: con MOTOR=webkit (el motor de Safari) no se pasan las del servidor ni las que usan algo que ahí no existe o no se puede imitar:
# el dedo simulado y el procesador frenado (CDP, solo de Chromium), la carpeta conectada, el portapapeles, la voz y arrastrar con el ratón.
# Las nuevas entran solas; v326 y v3232 ya llevan su parte de WebKit.
NO_SAFARI=" prueba subrayado v3233 v370 v215 v326 v3232 rendimiento v3221 safari carpeta v2301 consultas v329 "
if [ -n "${MOTOR:-}" ]; then CON=""; S=""; for t in $SIN; do [[ "$NO_SAFARI" == *" $t "* ]] || S="$S $t"; done; SIN="$S"; fi
elige(){ local f="" t; for t in $1; do [[ "$PEDIDAS" == *" $t "* ]] && f="$f $t"; done; echo "$f"; }
if [ $# -gt 0 ]; then PEDIDAS=" $* "; SIN=$(elige "$SIN"); CON=$(elige "$CON"); fi
# 3.30: GRUPO=2/5 pasa solo el segundo de cinco grupos (una de cada cinco); las del servidor sueltas, en el primero
G=${GRUPO:-1/1}; GI=${G%/*}; GN=${G#*/}
parte(){ local n=0 t; for t in $1; do n=$((n+1)); [ $(( (n-1) % GN + 1 )) -eq "$GI" ] && printf ' %s' "$t"; done; }
SIN=$(parte "$SIN"); CON=$(parte "$CON"); [ "$GN" -gt 1 ] && echo "Grupo $GI de $GN:$SIN$CON"
# v222 (letras con varias caras) necesita archivos de letra que no van en el repositorio: solo se pasa con LETRAS=carpeta
if [ -z "${LETRAS:-}" ]; then SIN=$(echo " $SIN " | sed 's/ v222 / /'); echo "(v222 no se pasa: falta LETRAS=, la carpeta con los archivos de Literata)"; fi
node herramientas/sellar.js --comprobar || exit 1
python3 tests/hacer_epub.py tests/datos/prueba.epub >/dev/null
python3 -m http.server 8123 >/dev/null 2>&1 & WEB=$!
NUBE_PID=""
# el servidor local se arranca en su propio grupo de procesos para poder pararlo entero (wrangler deja hijos: workerd)
arranca(){ setsid bash -c "cd servidor && exec npx wrangler dev --port 8787 --var PERMITIR_SUBIR:1 --persist-to '$1'" >"/tmp/wrangler_$2.log" 2>&1 & NUBE_PID=$!
  local i; for i in $(seq 1 60); do curl -s -m 2 http://127.0.0.1:8787/ >/dev/null && return 0; sleep 1; done; echo "    el servidor local no arranca"; return 1; }
para(){ [ -n "$NUBE_PID" ] && { kill -- -$NUBE_PID 2>/dev/null; kill $NUBE_PID 2>/dev/null; }; NUBE_PID=""
  local i; for i in $(seq 1 20); do curl -s -m 1 http://127.0.0.1:8787/ >/dev/null || return 0; sleep 1; done; echo "    AVISO: sigue habiendo un servidor en el puerto 8787"; }
trap 'kill $WEB 2>/dev/null; para' EXIT
sleep 1
FALLAN=""
# una prueba que falla se repite una vez: alguna depende del tiempo y falla de tarde en tarde con la máquina cargada
# 3.12: las pruebas van en carpetas por tema (tests/general, lector, subrayado, pdf, biblioteca, notas, sincronizar); se buscan por su nombre
ruta(){ local f; f=$(ls tests/*/"$1".py 2>/dev/null | head -1); echo "${f:-tests/$1.py}"; }
una(){ timeout 420 python3 ${MOTOR:+tests/motor.py $MOTOR} "$(ruta "$1")" > "/tmp/prueba_$1.log" 2>&1; }
pasa(){ echo "=== $1"; if una "$1" || { echo "    falla a la primera; se repite"; cp "/tmp/prueba_$1.log" "/tmp/prueba_$1.primera.log"; una "$1"; }; then echo "    bien ($(grep -c '✓' /tmp/prueba_$1.log) comprobaciones)"; else echo "    FALLA"; grep '✗' "/tmp/prueba_$1.log" | head -8; tail -4 "/tmp/prueba_$1.log"; FALLAN="$FALLAN $1"; fi; }
for t in $SIN; do pasa "$t"; done
if [ -n "$CON" ] && curl -s -m 2 http://127.0.0.1:8787/ >/dev/null; then echo "Ya hay un servidor en el puerto 8787: páralo antes (las pruebas necesitan uno vacío)."; exit 1; fi
# con servidor: cada pasada (también la repetición) con un servidor local vacío
for t in $CON; do
  echo "=== $t"; bien=""
  for vez in 1 2; do
    if arranca "$(mktemp -d)" "$t" && una "$t"; then bien=1; para; break; fi
    para; [ $vez = 1 ] && { echo "    falla a la primera; se repite con otro servidor vacío"; cp "/tmp/prueba_$t.log" "/tmp/prueba_$t.primera.log"; }
  done
  if [ -n "$bien" ]; then echo "    bien ($(grep -c '✓' /tmp/prueba_$t.log) comprobaciones)"; else echo "    FALLA"; grep '✗' "/tmp/prueba_$t.log" | head -8; tail -4 "/tmp/prueba_$t.log"; FALLAN="$FALLAN $t"; fi
done
if [ -n "$CON" ] && [ "$GI" = 1 ]; then
  arranca "$(mktemp -d)" srv
  echo "=== servidor"; if (cd servidor && timeout 120 node pruebas.mjs > /tmp/prueba_servidor.log 2>&1); then echo "    bien"; else echo "    FALLA"; tail -5 /tmp/prueba_servidor.log; FALLAN="$FALLAN servidor"; fi
  para
fi
[ -z "$FALLAN" ] && { echo "TODAS BIEN"; exit 0; }
echo "FALLAN:$FALLAN"; exit 1
