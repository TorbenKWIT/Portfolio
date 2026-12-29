#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
OUT_DIR="$PROJECT_DIR/public/wasm"

if ! command -v emcc >/dev/null 2>&1; then
  if [ -f "$HOME/.local/emsdk/emsdk_env.sh" ]; then
    # shellcheck disable=SC1091
    source "$HOME/.local/emsdk/emsdk_env.sh" >/dev/null
  else
    echo "Error: emcc not found and $HOME/.local/emsdk/emsdk_env.sh missing." >&2
    exit 1
  fi
fi

mkdir -p "$OUT_DIR"

CUBIOMES_SRC=(
  "$SCRIPT_DIR/cubiomes/noise.c"
  "$SCRIPT_DIR/cubiomes/biomes.c"
  "$SCRIPT_DIR/cubiomes/layers.c"
  "$SCRIPT_DIR/cubiomes/biomenoise.c"
  "$SCRIPT_DIR/cubiomes/generator.c"
  "$SCRIPT_DIR/cubiomes/finders.c"
  "$SCRIPT_DIR/cubiomes/util.c"
  "$SCRIPT_DIR/cubiomes/quadbase.c"
)

emcc \
  -O3 \
  -fwrapv \
  -I"$SCRIPT_DIR" \
  -I"$SCRIPT_DIR/cubiomes" \
  "$SCRIPT_DIR/wrapper.c" \
  "${CUBIOMES_SRC[@]}" \
  -s WASM=1 \
  -s MODULARIZE=1 \
  -s EXPORT_ES6=1 \
  -s EXPORT_NAME=createCubiomesModule \
  -s ENVIRONMENT='web,worker,node' \
  -s ALLOW_MEMORY_GROWTH=1 \
  -s INITIAL_MEMORY=33554432 \
  -s EXPORTED_FUNCTIONS='["_malloc","_free","_init_generator","_gen_biome_tile","_get_biome_at","_get_approx_height","_find_structures_in_region","_find_strongholds","_get_world_spawn","_is_slime_chunk","_get_biome_color","_get_biome_name"]' \
  -s EXPORTED_RUNTIME_METHODS='["UTF8ToString","HEAPU8","HEAP32"]' \
  -o "$OUT_DIR/cubiomes.mjs"

echo "Built $OUT_DIR/cubiomes.mjs and $OUT_DIR/cubiomes.wasm"
