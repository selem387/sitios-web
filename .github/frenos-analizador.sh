#!/usr/bin/env bash
# Los frenos de la mejora automática del analizador (27-dic-2026). Revisa un cambio de una rama mejora-analizador/* y truena si se sale de lo que
# puede tocar, si quita o cambia una prueba o un freno, o si agrega algo que gasta, borra o le escribe a alguien.
# Se corre SIEMPRE la copia que está en main (la base), nunca la del cambio: así una mejora no puede aflojarlos.
#   frenos-analizador.sh <base> <cabeza> <rama>
set -uo pipefail
BASE="$1"; CABEZA="$2"; RAMA="$3"; MAL=0
no() { echo "::error::$1"; MAL=1; }
[[ "$RAMA" =~ ^mejora-analizador/[a-z0-9-]+$ ]] || { no "la rama debe llamarse mejora-analizador/<nombre> con minúsculas, números y guiones"; exit 1; }
PUNTO=$(git merge-base "$BASE" "$CABEZA") || { no "no se encuentra de dónde salió la rama"; exit 1; }
LIBRETA='^docs/analizador/(mejoras\.json|CAMBIOS\.md)$'

# Marcha atrás: mejora-analizador/revertir-<sha>. Solo vale si deja todo como estaba antes de ese cambio, salvo la libreta de mejoras.
if [[ "$RAMA" =~ ^mejora-analizador/revertir-([0-9a-f]{7,40})$ ]]; then
  X=$(git rev-parse --verify -q "${BASH_REMATCH[1]}^{commit}") && git merge-base --is-ancestor "$X" "$PUNTO" || { no "ese cambio no está en main"; exit 1; }
  TITULO=$(git log -1 --format=%s "$X")
  [[ "$TITULO" == "Mejora del analizador:"* ]] || { no "solo se da marcha atrás a una mejora automática y ese cambio es: $TITULO"; exit 1; }
  T=$(mktemp -d); git worktree add -q --detach "$T/w" "$PUNTO"
  ( cd "$T/w" && git -c user.name=frenos -c user.email=frenos@localhost revert -n "$X" >/dev/null 2>&1; git checkout -q "$PUNTO" -- docs/analizador 2>/dev/null; git add -A; git write-tree > "$T/espera" )
  FUERA=$(git diff --name-only "$(cat "$T/espera")" "$CABEZA" | grep -Ev "$LIBRETA" || true)
  git worktree remove --force "$T/w"; rm -r "$T"
  [ -z "$FUERA" ] || { no "la marcha atrás no deja estos archivos como estaban antes de $X:"; echo "$FUERA"; exit 1; }
  echo "Marcha atrás exacta de: $TITULO"; exit 0
fi

SUYO='^(backend/src/mes/estudio/(index|reglas|medidas|dudas|temporadas|giros|lugar|formulas|texto)\.js|backend/src/analizador/(datos|pagina)\.js|backend/src/analizador/estilo\.css|backend/test/analizador_mejora_[a-z0-9_]+\.test\.mjs|backend/test/analizador_oro\.json|docs/analizador/(mejoras\.json|CAMBIOS\.md))$'
CAMBIOS=$(git diff --no-renames --name-status "$PUNTO" "$CABEZA")
[ -n "$CAMBIOS" ] || { no "no cambia nada"; exit 1; }
while IFS=$'\t' read -r COMO ARCHIVO; do
  [[ "$ARCHIVO" =~ $SUYO ]] || no "$ARCHIVO no lo puede tocar la mejora automática"
  [ "$COMO" = D ] && no "$ARCHIVO: no se borran archivos"
  if [ "$COMO" = M ] && [[ "$ARCHIVO" == backend/test/*.mjs ]]; then no "$ARCHIVO: las pruebas que ya existen no se cambian; agrega una nueva"; fi
done <<< "$CAMBIOS"
git diff --raw --no-renames "$PUNTO" "$CABEZA" | awk '$2!="100644"' | grep -v '^:100644 000000' | grep -q . && no "solo archivos normales: sin ligas ni ejecutables"
git diff --numstat "$PUNTO" "$CABEZA" | grep -q '^-' && no "sin archivos binarios"
LINEAS=$(git diff --numstat "$PUNTO" "$CABEZA" -- backend/src | awk '{s+=$1+$2} END {print s+0}')
[ "$LINEAS" -le 250 ] || no "una mejora por cambio: van $LINEAS líneas de programa y el máximo es 250"

# Lo agregado no puede llegar a la red, al sistema, a las claves, a los interruptores ni a tablas que no son del estudio.
MAS=$(git diff -U0 "$PUNTO" "$CABEZA" -- backend/src backend/test/'*.mjs' | grep -E '^\+' | grep -vE '^\+\+\+' || true)
PROHIBIDO='process\.(env|exit|binding|mainModule)|globalThis|child_process|\beval\b|\bFunction\(|\bfetch\b|XMLHttpRequest|WebSocket|\brequire\(|node:(fs|net|tls|http|https|http2|dgram|dns|vm|worker_threads|child_process|module)|\b(DROP|TRUNCATE|GRANT|REVOKE)\b|DELETE FROM|analizador_clientes|estudio_giro|estudio_textos|automaticos|guardarClave|\bcambiar\(|api\.telegram|ycloud|innerHTML|<script|\bskip\b|\.only\(|\btodo:'
HAY=$(grep -nE "$PROHIBIDO" <<< "$MAS" | cut -c1-200 || true)
[ -z "$HAY" ] || { no "lo agregado usa algo que la mejora automática no puede usar:"; echo "$HAY"; }
HAY=$(grep -niE '(INSERT INTO|UPDATE|ALTER TABLE|CREATE TABLE( IF NOT EXISTS)?)[[:space:]]+[a-z_]*\.?[a-z_]+' <<< "$MAS" | grep -viE 'ON CONFLICT[^;]*DO UPDATE SET|prospeccion\.estudio' | cut -c1-200 || true)
[ -z "$HAY" ] || { no "solo se escribe en las tablas del estudio (prospeccion.estudio*):"; echo "$HAY"; }
HAY=$(grep -E "\bimport\b.*['\"]|\bfrom ['\"]" <<< "$MAS" | grep -oE "(from|import|import\() *['\"][^'\"]+['\"]" | grep -vE "['\"](\./|\.\./(mes/)?(estudio|analizador)/|\.\./src/(mes/estudio|analizador)/|node:(test|assert|assert/strict)['\"])" || true)
[ -z "$HAY" ] || { no "lo agregado trae cosas de fuera del analizador:"; echo "$HAY"; }

# Los casos revisados solo crecen.
if grep -q 'analizador_oro.json' <<< "$CAMBIOS"; then
  A=$(mktemp); B=$(mktemp); git show "$PUNTO:backend/test/analizador_oro.json" > "$A"; git show "$CABEZA:backend/test/analizador_oro.json" > "$B"
  jq -en --slurpfile a "$A" --slurpfile b "$B" '$a[0] as $a | $b[0] as $b | $a | to_entries | all(.key as $k | if (.value|type)=="array" then (.value - ($b[$k] // []) | length)==0 else .value==$b[$k] end)' >/dev/null || no "a los casos revisados se les puede agregar, no quitar ni cambiar"
  rm "$A" "$B"
fi
grep -q 'docs/analizador/mejoras.json' <<< "$CAMBIOS" || no "falta anotar la mejora en docs/analizador/mejoras.json"
grep -q 'docs/analizador/CAMBIOS.md' <<< "$CAMBIOS" || no "falta contar el cambio en docs/analizador/CAMBIOS.md"
[ $MAL = 0 ] && echo "Dentro de sus límites: $(wc -l <<< "$CAMBIOS") archivos, $LINEAS líneas de programa"
exit $MAL
