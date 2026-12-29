# Minecraft Seed Map Web App — Implementation Plan

Reference: Chunkbase Seed Map (https://www.chunkbase.com/apps/seed-map)
Target Directory: `/home/torben/Documents/Portfolio/seed-map`

## 1. Architecture & Tech Stack

Because this lives inside a static portfolio site, the entire app runs client-side in the browser with no backend server required.

- **Frontend**: TypeScript + Vite (builds to a static bundle deployable under `/seed-map/`).
- **World Generation Engine**: `cubiomes` (open-source C library, MIT license) compiled to WebAssembly (WASM) via Emscripten. Matches Minecraft Java Edition 1.7 through 1.21+ accurately at near-native speed.
- **Concurrency**: Web Worker pool (2–4 workers) loading the WASM module so tile generation and structure queries never block the UI thread.
- **Map Renderer**: HTML5 Canvas 2D (tiled biome/terrain base canvas + crisp overlay canvas for structure icons, grid lines, selection pins, and slime chunks).
- **State & Persistence**: URL hash parameters for deep linking (`#seed=...&version=...&dim=...&x=...&z=...&zoom=...`) plus `localStorage` for saved seeds, filter presets, and completed structures.

## 2. Core Technical Details (Avoiding Common Bugs)

- **64-Bit Seed Handling**:
  - Store and pass seeds exclusively as `BigInt` (and strings in URLs/JSON), passing them to WASM as two 32-bit ints (`lo`, `hi`).
  - For non-numeric text seeds, use Java's exact `String.hashCode()`:
    `h = 0; for each UTF-16 code unit c: h = (Math.imul(31, h) + c) | 0;`
  - Warn the user if leading/trailing whitespace is present.
- **Coordinate System & Negative Math**:
  - East = `+X`, West = `-X`, South = `+Z`, North = `-Z`.
  - Chunk coordinates use `Math.floor(x / 16)` and `Math.floor(z / 16)`.
  - Region coordinates use `Math.floor(x / 512)` and `Math.floor(z / 512)`.
- **Teleport Command (`/tp @s x y z`)**:
  - Default format: `/tp @s <x> ~ <z>` (preserves player Y, valid in Java & Bedrock).
  - Toggleable Surface / Structure Y mode: `/tp @s <x> <y> <z>` using `cubiomes` approximate surface height or known structure Y.
  - Clipboard copy via `navigator.clipboard.writeText()` with a fallback textarea and visual confirmation.
- **Edition Scope**:
  - v1 targets Minecraft Java Edition (1.18–1.21+, extendable down to 1.7 via `cubiomes`).
  - Bedrock Edition is kept as a separate future phase.

## 3. WASM Bridge (`cubiomes` API Surface)

Thin C wrapper compiled with Emscripten exposing:
- `init_generator(mc_version, flags, seed_lo, seed_hi, dimension)`
- `gen_biome_tile(scale, tile_x, tile_z, width, height, y_level, out_rgba_ptr)`
- `get_biome_at(x, y, z)`
- `get_approx_height(x, z)`
- `find_structures_in_region(structure_type, min_x, min_z, max_x, max_z)`
- `find_strongholds(count)`
- `get_world_spawn()`
- `is_slime_chunk(chunk_x, chunk_z)`

## 4. Structures & Display Filters

Organized by Dimension and automatically version-gated:
- **Overworld**: World Spawn, Slime Chunks, Village, Ancient City (1.19+), Woodland Mansion, Pillager Outpost, Ocean Monument, Stronghold, Desert Pyramid, Jungle Temple, Swamp Hut, Igloo, Ocean Ruin, Shipwreck, Buried Treasure, Ruined Portal (1.16+), Mineshaft, Trail Ruins (1.20+), Trial Chambers (1.21+).
- **The Nether**: Nether Fortress, Bastion Remnant (1.16+), Ruined Portal (1.16+).
- **The End**: End City.

Filter controls include per-structure toggle chips, Select All / Deselect All, and zoom-level LOD hiding for dense structures.

## 5. UI Layout & Interaction Design

- **Top Control Bar**: Seed input (64-bit integer or text with parsed preview), Random button, Version dropdown, Dimension selector.
- **Collapsible Features Filter Panel**: Grid of clickable structure filter chips with Select All / Deselect All.
- **Main Map Viewport**: Smooth pan & cursor-centered zoom, zoom/recenter/fullscreen/grid buttons, click popovers on structure icons and empty terrain with one-click `/tp @s x y z` copy.
- **Bottom Status & Navigation Bar**: Live cursor X/Z, Chunk X/Z, Biome name, Go-To Coordinates form, and optional Y-level slider for 1.18+ cave biomes.

## 6. Project Structure

```
seed-map/
  package.json
  tsconfig.json
  vite.config.ts
  index.html
  wasm/
    cubiomes/
    wrapper.c
    build.sh
  src/
    main.ts
    types.ts
    seed/parser.ts
    data/biomes.ts
    data/structures.ts
    workers/workerPool.ts
    workers/genWorker.ts
    map/camera.ts
    map/tileCache.ts
    map/renderer.ts
    map/interaction.ts
    ui/controls.ts
    ui/filters.ts
    ui/popover.ts
    ui/storage.ts
    styles/main.css
  public/
    icons/
    wasm/
```

## 7. Phased Implementation Roadmap

- **Phase 1: Project Setup & WASM Engine**
  - Initialize Vite + TypeScript project in `/home/torben/Documents/Portfolio/seed-map`.
  - Vendor `cubiomes` and write `wasm/wrapper.c` + `wasm/build.sh` using Emscripten.
  - Verify the WASM build with automated tests checking known seeds against verified Java Edition biome IDs and structure coordinates.
- **Phase 2: Worker Pool & Tiled Biome Map**
  - Implement `seed/parser.ts` (BigInt + Java string hash) with unit tests.
  - Build `tileCache.ts`, `workerPool.ts`, `genWorker.ts`, `camera.ts`, `renderer.ts`, and `interaction.ts`.
- **Phase 3: Structures & Display Filters**
  - Wire structure queries into `genWorker.ts`, add structure icons, zoom LOD, slime chunks, and Features filter panel.
- **Phase 4: Click Popover & `/tp` Command Copy**
  - Hit-testing, click popovers, Y-mode toggle, clipboard copy, Go-To coordinates, and URL hash deep-linking.
- **Phase 5: Polish & Verification**
  - `localStorage` persistence, keyboard shortcuts, cross-checking against Chunkbase/Minecraft `/locate`, negative quadrant checks, mobile touch, and production build verification.
