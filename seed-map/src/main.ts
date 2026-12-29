import './styles/main.css';
import { Dimension, MCVersion } from './types.ts';
import { parseSeed, randomSeed } from './seed/parser.ts';
import { DIMENSION_OPTIONS, VERSION_OPTIONS, formatBiomeName } from './data/biomes.ts';
import { getDefaultEnabledFeatureIds } from './data/structures.ts';
import { WorkerPool } from './workers/workerPool.ts';
import { Camera, blockToChunk, blockToRegion } from './map/camera.ts';
import { MapRenderer } from './map/renderer.ts';
import { MapInteraction } from './map/interaction.ts';
import { FilterPanel } from './ui/filters.ts';
import { MapPopover, copyTextToClipboard } from './ui/popover.ts';
import {
  addRecentSeed,
  decodeHashState,
  encodeHashState,
  loadCompletedKeys,
  loadSavedEnabledFeatures,
  saveCompletedKeys,
  saveEnabledFeatures,
} from './ui/storage.ts';

function buildLayout(root: HTMLElement): void {
  root.innerHTML = `
    <header class="topbar">
      <div class="brand">Minecraft Seed Map</div>

      <div class="control-group">
        <label for="seed-input">Seed</label>
        <input id="seed-input" type="text" list="recent-seeds" value="1234567890" spellcheck="false" autocomplete="off" />
        <datalist id="recent-seeds"></datalist>
        <button id="random-seed-btn" title="Random Seed (R)">Random</button>
        <span id="seed-meta" class="seed-meta"></span>
      </div>

      <div class="control-group">
        <label for="version-select">Version</label>
        <select id="version-select"></select>
      </div>

      <div class="control-group">
        <label for="dimension-select">Dimension</label>
        <select id="dimension-select"></select>
      </div>

      <div class="control-group">
        <button id="grid-toggle-btn" class="active" title="Toggle Chunk/Region Grid">Grid</button>
        <button id="recenter-btn" title="Recenter to (0, 0)">Origin</button>
        <button id="share-btn" title="Copy Shareable Link">Share</button>
      </div>
    </header>

    <section id="filters-bar" class="filters-bar"></section>

    <main class="map-stage" id="map-stage">
      <canvas id="map-canvas"></canvas>
      <div id="busy-badge" class="busy-badge">Generating...</div>
      <div class="map-overlay-controls">
        <button id="expand-btn" title="Toggle Expanded View (T)">&#x26F6;</button>
        <button id="zoom-in-btn" title="Zoom In (+)">+</button>
        <button id="zoom-out-btn" title="Zoom Out (-)">&minus;</button>
      </div>
    </main>

    <footer class="statusbar">
      <div class="coords-readout">
        <span id="cursor-block">X: 0, Z: 0</span>
        <span id="cursor-chunk">Chunk: 0, 0</span>
        <span id="cursor-region">Region: r.0.0</span>
        <span class="biome-pill">
          <span id="biome-swatch" class="biome-swatch"></span>
          <span id="cursor-biome">Move cursor over map</span>
        </span>
      </div>
      <form class="goto-form" id="goto-form">
        <input id="goto-x" type="number" placeholder="X" aria-label="Go to X" />
        <input id="goto-z" type="number" placeholder="Z" aria-label="Go to Z" />
        <button type="submit">Go</button>
      </form>
      <div class="y-control" id="y-control">
        <label for="y-slider">Y: <span id="y-value">64</span></label>
        <input id="y-slider" type="range" min="-64" max="320" step="4" value="64" />
      </div>
    </footer>
  `;
}

function bootstrap(): void {
  const root = document.getElementById('app');
  if (!root) return;
  buildLayout(root);

  const seedInput = document.getElementById('seed-input') as HTMLInputElement;
  const seedMeta = document.getElementById('seed-meta') as HTMLSpanElement;
  const randomSeedBtn = document.getElementById('random-seed-btn') as HTMLButtonElement;
  const versionSelect = document.getElementById('version-select') as HTMLSelectElement;
  const dimensionSelect = document.getElementById('dimension-select') as HTMLSelectElement;
  const gridToggleBtn = document.getElementById('grid-toggle-btn') as HTMLButtonElement;
  const recenterBtn = document.getElementById('recenter-btn') as HTMLButtonElement;
  const shareBtn = document.getElementById('share-btn') as HTMLButtonElement;
  const expandBtn = document.getElementById('expand-btn') as HTMLButtonElement;
  const recentSeedsList = document.getElementById('recent-seeds') as HTMLDataListElement;
  const zoomInBtn = document.getElementById('zoom-in-btn') as HTMLButtonElement;
  const zoomOutBtn = document.getElementById('zoom-out-btn') as HTMLButtonElement;
  const busyBadge = document.getElementById('busy-badge') as HTMLDivElement;
  const mapStage = document.getElementById('map-stage') as HTMLElement;
  const canvas = document.getElementById('map-canvas') as HTMLCanvasElement;

  const cursorBlock = document.getElementById('cursor-block') as HTMLSpanElement;
  const cursorChunk = document.getElementById('cursor-chunk') as HTMLSpanElement;
  const cursorRegion = document.getElementById('cursor-region') as HTMLSpanElement;
  const cursorBiome = document.getElementById('cursor-biome') as HTMLSpanElement;
  const biomeSwatch = document.getElementById('biome-swatch') as HTMLSpanElement;
  const gotoForm = document.getElementById('goto-form') as HTMLFormElement;
  const gotoX = document.getElementById('goto-x') as HTMLInputElement;
  const gotoZ = document.getElementById('goto-z') as HTMLInputElement;
  const ySlider = document.getElementById('y-slider') as HTMLInputElement;
  const yValue = document.getElementById('y-value') as HTMLSpanElement;

  const hashState = decodeHashState(window.location.hash);
  if (hashState.seedRaw) {
    seedInput.value = hashState.seedRaw;
  }

  const initialMc = hashState.mc ?? MCVersion.MC_1_21_WD;
  const initialDim = hashState.dim ?? Dimension.OVERWORLD;

  for (const opt of VERSION_OPTIONS) {
    const el = document.createElement('option');
    el.value = String(opt.value);
    el.textContent = opt.label;
    versionSelect.appendChild(el);
  }
  versionSelect.value = String(initialMc);

  for (const opt of DIMENSION_OPTIONS) {
    const el = document.createElement('option');
    el.value = String(opt.value);
    el.textContent = opt.label;
    dimensionSelect.appendChild(el);
  }
  dimensionSelect.value = String(initialDim);

  const pool = new WorkerPool();
  const camera = new Camera(hashState.x ?? 0, hashState.z ?? 0, hashState.bpp ?? 4);
  const initialParsed = parseSeed(seedInput.value);
  const initialEnabled = loadSavedEnabledFeatures() ?? getDefaultEnabledFeatureIds();
  const filtersEl = document.getElementById('filters-bar') as HTMLElement;
  let completedKeys = loadCompletedKeys(initialParsed.seed, initialDim);

  const renderRecentSeeds = (seeds: string[]): void => {
    recentSeedsList.innerHTML = '';
    for (const s of seeds) {
      const opt = document.createElement('option');
      opt.value = s;
      recentSeedsList.appendChild(opt);
    }
  };
  renderRecentSeeds(addRecentSeed(seedInput.value));

  let renderer!: MapRenderer;
  const filterPanel = new FilterPanel(
    filtersEl,
    initialDim,
    initialMc,
    initialEnabled,
    (enabledIds) => {
      saveEnabledFeatures(enabledIds);
      renderer.setEnabledFeatures(enabledIds);
    },
  );

  renderer = new MapRenderer(
    canvas,
    camera,
    pool,
    {
      mc: initialMc,
      seed: initialParsed.seed,
      dim: initialDim,
      yBlock: 64,
      showGrid: true,
    },
    initialEnabled,
    (busy) => {
      busyBadge.classList.toggle('visible', busy);
    },
    (hidden) => {
      filterPanel.setHiddenByZoom(hidden);
    },
  );
  renderer.setCompletedKeys(completedKeys);

  const popover = new MapPopover(mapStage, {
    onClose: () => {
      renderer.setSelectedPin(null);
    },
    onToggleCompleted: (markerKey, completed) => {
      if (completed) {
        completedKeys.add(markerKey);
      } else {
        completedKeys.delete(markerKey);
      }
      const cfg = renderer.getConfig();
      saveCompletedKeys(cfg.seed, cfg.dim, completedKeys);
      renderer.setCompletedKeys(completedKeys);
    },
  });

  let probeSeq = 0;
  let clickProbeSeq = 0;
  let hashSyncTimer = 0;

  const syncUrlHash = (): void => {
    window.clearTimeout(hashSyncTimer);
    hashSyncTimer = window.setTimeout(() => {
      const cfg = renderer.getConfig();
      const nextHash = encodeHashState({
        seedRaw: seedInput.value || '0',
        mc: cfg.mc,
        dim: cfg.dim,
        x: camera.centerX,
        z: camera.centerZ,
        bpp: camera.blocksPerPixel,
      });
      if (window.location.hash !== nextHash) {
        window.history.replaceState(null, '', nextHash);
      }
    }, 250);
  };

  const syncPopoverPosition = (): void => {
    const target = popover.getTarget();
    if (!target) return;
    const { width, height } = renderer.getViewportSize();
    const pos = camera.worldToScreen(target.x, target.z, width, height);
    popover.updatePosition(pos.sx, pos.sy, width, height);
  };

  const openSelectionAt = (bx: number, bz: number, sx?: number, sy?: number): void => {
    const { width, height } = renderer.getViewportSize();
    const marker = sx !== undefined && sy !== undefined ? renderer.hitTestMarker(sx, sy) : null;
    const targetX = marker ? marker.x : bx;
    const targetZ = marker ? marker.z : bz;
    const screenPos = camera.worldToScreen(targetX, targetZ, width, height);

    renderer.setSelectedPin({ x: targetX, z: targetZ });

    const knownY = marker?.feature.knownY ?? null;
    popover.show(
      {
        x: targetX,
        z: targetZ,
        marker,
        biomeName: 'Loading...',
        biomeColorHex: '#333333',
        suggestedY: knownY,
        ySourceLabel: knownY !== null ? 'Structure Y' : '',
        completed: marker ? completedKeys.has(marker.key) : false,
      },
      screenPos.sx,
      screenPos.sy,
      width,
      height,
    );

    const seq = ++clickProbeSeq;
    const cfg = renderer.getConfig();
    pool
      .probePoint(cfg.mc, cfg.seed, cfg.dim, targetX, cfg.yBlock, targetZ)
      .then((res) => {
        if (seq !== clickProbeSeq) return;
        popover.updateProbe(res.biomeName, res.biomeColorHex, res.approxY);
        syncPopoverPosition();
      })
      .catch(() => {
        // Ignore cancelled probe
      });
  };

  const applySeedInput = (): void => {
    const parsed = parseSeed(seedInput.value);
    if (parsed.hasEdgeWhitespace) {
      seedMeta.textContent = `Hashed (${parsed.seed.toString()}) — leading/trailing spaces included`;
      seedMeta.className = 'seed-meta warn';
    } else if (parsed.wasHashed) {
      seedMeta.textContent = `Numeric: ${parsed.seed.toString()}`;
      seedMeta.className = 'seed-meta';
    } else {
      seedMeta.textContent = '';
      seedMeta.className = 'seed-meta';
    }
    popover.hide();
    renderer.setSelectedPin(null);
    const cfg = renderer.getConfig();
    completedKeys = loadCompletedKeys(parsed.seed, cfg.dim);
    renderer.setCompletedKeys(completedKeys);
    renderer.updateConfig({ seed: parsed.seed });
    renderRecentSeeds(addRecentSeed(seedInput.value));
    syncUrlHash();
  };

  const toggleExpand = (): void => {
    const expanded = root.classList.toggle('expanded');
    expandBtn.classList.toggle('active', expanded);
    renderer.resize();
    syncPopoverPosition();
  };

  const triggerRandomSeed = (): void => {
    const next = randomSeed();
    seedInput.value = next.toString();
    applySeedInput();
  };

  const recenter = (): void => {
    camera.centerX = 0;
    camera.centerZ = 0;
    renderer.markDirty();
    syncPopoverPosition();
    syncUrlHash();
  };

  let seedDebounce = 0;
  seedInput.addEventListener('input', () => {
    window.clearTimeout(seedDebounce);
    seedDebounce = window.setTimeout(applySeedInput, 180);
  });
  seedInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      window.clearTimeout(seedDebounce);
      applySeedInput();
    }
  });

  randomSeedBtn.addEventListener('click', triggerRandomSeed);

  versionSelect.addEventListener('change', () => {
    const mc = Number(versionSelect.value) as MCVersion;
    popover.hide();
    renderer.setSelectedPin(null);
    filterPanel.setContext(renderer.getConfig().dim, mc);
    renderer.updateConfig({ mc });
    renderer.resize();
    syncUrlHash();
  });

  dimensionSelect.addEventListener('change', () => {
    const dim = Number(dimensionSelect.value) as Dimension;
    popover.hide();
    renderer.setSelectedPin(null);
    completedKeys = loadCompletedKeys(renderer.getConfig().seed, dim);
    renderer.setCompletedKeys(completedKeys);
    filterPanel.setContext(dim, renderer.getConfig().mc);
    renderer.updateConfig({ dim });
    renderer.resize();
    syncUrlHash();
  });

  gridToggleBtn.addEventListener('click', () => {
    const next = !renderer.getConfig().showGrid;
    gridToggleBtn.classList.toggle('active', next);
    renderer.updateConfig({ showGrid: next });
  });

  recenterBtn.addEventListener('click', recenter);
  expandBtn.addEventListener('click', toggleExpand);

  shareBtn.addEventListener('click', async () => {
    const cfg = renderer.getConfig();
    const nextHash = encodeHashState({
      seedRaw: seedInput.value || '0',
      mc: cfg.mc,
      dim: cfg.dim,
      x: camera.centerX,
      z: camera.centerZ,
      bpp: camera.blocksPerPixel,
    });
    window.history.replaceState(null, '', nextHash);
    const ok = await copyTextToClipboard(window.location.href);
    shareBtn.textContent = ok ? 'Copied!' : 'Failed';
    window.setTimeout(() => {
      shareBtn.textContent = 'Share';
    }, 1500);
  });

  gotoForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const x = Number(gotoX.value);
    const z = Number(gotoZ.value);
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    const ix = Math.round(x);
    const iz = Math.round(z);
    camera.centerX = ix;
    camera.centerZ = iz;
    renderer.markDirty();
    openSelectionAt(ix, iz);
    syncUrlHash();
  });

  zoomInBtn.addEventListener('click', () => {
    const { width, height } = renderer.getViewportSize();
    if (camera.zoomAt(0.65, width * 0.5, height * 0.5, width, height)) {
      renderer.markDirty();
      syncPopoverPosition();
      syncUrlHash();
    }
  });

  zoomOutBtn.addEventListener('click', () => {
    const { width, height } = renderer.getViewportSize();
    if (camera.zoomAt(1 / 0.65, width * 0.5, height * 0.5, width, height)) {
      renderer.markDirty();
      syncPopoverPosition();
      syncUrlHash();
    }
  });

  let yDebounce = 0;
  ySlider.addEventListener('input', () => {
    yValue.textContent = ySlider.value;
    window.clearTimeout(yDebounce);
    yDebounce = window.setTimeout(() => {
      renderer.updateConfig({ yBlock: Number(ySlider.value) });
    }, 100);
  });

  new MapInteraction(canvas, camera, renderer, {
    onHoverBlock: (bx, bz) => {
      const cx = blockToChunk(bx);
      const cz = blockToChunk(bz);
      const rx = blockToRegion(bx);
      const rz = blockToRegion(bz);
      cursorBlock.textContent = `X: ${bx}, Z: ${bz}`;
      cursorChunk.textContent = `Chunk: ${cx}, ${cz}`;
      cursorRegion.textContent = `Region: r.${rx}.${rz}`;

      const seq = ++probeSeq;
      const cfg = renderer.getConfig();
      pool
        .probePoint(cfg.mc, cfg.seed, cfg.dim, bx, cfg.yBlock, bz)
        .then((res) => {
          if (seq !== probeSeq) return;
          cursorBiome.textContent = formatBiomeName(res.biomeName);
          biomeSwatch.style.background = res.biomeColorHex;
        })
        .catch(() => {
          // Ignore cancelled probe on rapid seed switch
        });
    },
    onClickMap: (sx, sy, bx, bz) => {
      openSelectionAt(bx, bz, sx, sy);
    },
    onViewChanged: () => {
      syncPopoverPosition();
      syncUrlHash();
    },
    onClosePopover: () => {
      if (popover.getTarget()) {
        popover.hide();
        renderer.setSelectedPin(null);
      } else if (root.classList.contains('expanded')) {
        toggleExpand();
      }
    },
    onToggleExpand: toggleExpand,
    onRandomSeed: triggerRandomSeed,
    onRecenter: recenter,
  });

  window.addEventListener('resize', () => {
    renderer.resize();
    syncPopoverPosition();
  });
  if (typeof ResizeObserver !== 'undefined' && canvas.parentElement) {
    new ResizeObserver(() => {
      renderer.resize();
      syncPopoverPosition();
    }).observe(canvas.parentElement);
  }
}

bootstrap();
