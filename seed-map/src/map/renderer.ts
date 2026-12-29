import { Dimension, MCVersion, TileScale } from '../types.ts';
import type { FeatureDef } from '../data/structures.ts';
import type { WorkerPool } from '../workers/workerPool.ts';
import { Camera, pickTileScale } from './camera.ts';
import { TileCache, makeTileKey } from './tileCache.ts';
import { StructureCache, type MapMarker } from './structureCache.ts';
import { drawMarkerBadge } from './icons.ts';

export const TILE_SIZE = 128; // pixels per biome tile (128x128 is fast and responsive)

export interface WorldConfig {
  mc: MCVersion;
  seed: bigint;
  dim: Dimension;
  yBlock: number;
  showGrid: boolean;
}

export class MapRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly camera: Camera;
  private readonly pool: WorkerPool;
  private readonly tileCache: TileCache;
  private readonly structureCache: StructureCache;
  private config: WorldConfig;
  private enabledFeatureIds: ReadonlySet<string> = new Set();
  private completedKeys: ReadonlySet<string> = new Set();
  private selectedPin: { x: number; z: number } | null = null;
  private visibleMarkers: MapMarker[] = [];

  private viewportW = 0;
  private viewportH = 0;
  private dpr = 1;
  private dirty = true;
  private rafId = 0;
  private configEpoch = 0;
  private onBusyChange?: (busy: boolean) => void;
  private onHiddenByZoomChange?: (hidden: FeatureDef[]) => void;

  constructor(
    canvas: HTMLCanvasElement,
    camera: Camera,
    pool: WorkerPool,
    initialConfig: WorldConfig,
    initialEnabledFeatures: ReadonlySet<string>,
    onBusyChange?: (busy: boolean) => void,
    onHiddenByZoomChange?: (hidden: FeatureDef[]) => void,
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Could not acquire 2D canvas context');
    }
    this.ctx = ctx;
    this.camera = camera;
    this.pool = pool;
    this.tileCache = new TileCache(400);
    this.structureCache = new StructureCache(pool);
    this.config = { ...initialConfig };
    this.enabledFeatureIds = new Set(initialEnabledFeatures);
    this.onBusyChange = onBusyChange;
    this.onHiddenByZoomChange = onHiddenByZoomChange;

    this.resize();
    this.startLoop();
  }

  getConfig(): WorldConfig {
    return this.config;
  }

  setEnabledFeatures(ids: ReadonlySet<string>): void {
    this.enabledFeatureIds = new Set(ids);
    this.markDirty();
  }

  setCompletedKeys(keys: ReadonlySet<string>): void {
    this.completedKeys = new Set(keys);
    this.markDirty();
  }

  setSelectedPin(pin: { x: number; z: number } | null): void {
    this.selectedPin = pin ? { x: pin.x, z: pin.z } : null;
    this.markDirty();
  }

  hitTestMarker(sx: number, sy: number, hitRadius = 15): MapMarker | null {
    const r2 = hitRadius * hitRadius;
    // Iterate in reverse so top-most drawn marker wins
    for (let i = this.visibleMarkers.length - 1; i >= 0; i--) {
      const m = this.visibleMarkers[i];
      const pos = this.camera.worldToScreen(m.x, m.z, this.viewportW, this.viewportH);
      const dx = sx - pos.sx;
      const dy = sy - pos.sy;
      if (dx * dx + dy * dy <= r2) {
        return m;
      }
    }
    return null;
  }

  updateConfig(next: Partial<WorldConfig>): void {
    const worldChanged =
      (next.mc !== undefined && next.mc !== this.config.mc) ||
      (next.seed !== undefined && next.seed !== this.config.seed) ||
      (next.dim !== undefined && next.dim !== this.config.dim) ||
      (next.yBlock !== undefined && next.yBlock !== this.config.yBlock);

    const structsChanged =
      (next.mc !== undefined && next.mc !== this.config.mc) ||
      (next.seed !== undefined && next.seed !== this.config.seed) ||
      (next.dim !== undefined && next.dim !== this.config.dim);

    this.config = { ...this.config, ...next };

    if (worldChanged) {
      this.configEpoch++;
      this.pool.invalidateQueue();
      this.tileCache.clear();
    }
    if (structsChanged) {
      this.structureCache.clear();
    }
    this.markDirty();
  }

  resize(): void {
    const target = this.canvas.parentElement ?? this.canvas;
    const rect = target.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewportW = Math.max(1, Math.floor(rect.width));
    this.viewportH = Math.max(1, Math.floor(rect.height));
    this.canvas.width = Math.floor(this.viewportW * this.dpr);
    this.canvas.height = Math.floor(this.viewportH * this.dpr);
    this.markDirty();
  }

  getViewportSize(): { width: number; height: number } {
    return { width: this.viewportW, height: this.viewportH };
  }

  markDirty(): void {
    this.dirty = true;
  }

  dispose(): void {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    this.tileCache.clear();
  }

  private startLoop(): void {
    const frame = () => {
      this.rafId = requestAnimationFrame(frame);
      if (!this.dirty) return;
      this.dirty = false;
      this.render();
    };
    this.rafId = requestAnimationFrame(frame);
  }

  private render(): void {
    const { ctx, viewportW, viewportH, dpr } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;

    // Background fill
    ctx.fillStyle = '#12151c';
    ctx.fillRect(0, 0, viewportW, viewportH);

    const scale = pickTileScale(this.camera.blocksPerPixel);
    const tileWorldBlocks = TILE_SIZE * scale;
    const bounds = this.camera.getVisibleWorldBounds(viewportW, viewportH);

    const minTileX = Math.floor(bounds.minX / tileWorldBlocks);
    const maxTileX = Math.floor(bounds.maxX / tileWorldBlocks);
    const minTileZ = Math.floor(bounds.minZ / tileWorldBlocks);
    const maxTileZ = Math.floor(bounds.maxZ / tileWorldBlocks);

    const centerTileX = this.camera.centerX / tileWorldBlocks;
    const centerTileZ = this.camera.centerZ / tileWorldBlocks;
    const seedStr = this.config.seed.toString();

    for (let tz = minTileZ; tz <= maxTileZ; tz++) {
      for (let tx = minTileX; tx <= maxTileX; tx++) {
        const key = makeTileKey({
          mc: this.config.mc,
          seedStr,
          dim: this.config.dim,
          yBlock: this.config.yBlock,
          scale,
          tileX: tx,
          tileZ: tz,
        });

        const worldX = tx * tileWorldBlocks;
        const worldZ = tz * tileWorldBlocks;
        const topLeft = this.camera.worldToScreen(worldX, worldZ, viewportW, viewportH);
        const screenSize = tileWorldBlocks / this.camera.blocksPerPixel;

        const bmp = this.tileCache.get(key);
        if (bmp) {
          // Slight +0.5 overlap prevents 1px subpixel hairline seams between adjacent tiles
          ctx.drawImage(
            bmp,
            Math.floor(topLeft.sx),
            Math.floor(topLeft.sy),
            Math.ceil(screenSize) + 1,
            Math.ceil(screenSize) + 1,
          );
        } else {
          // Try drawing a coarser cached parent tile while this one loads
          this.drawCoarseFallback(
            ctx,
            seedStr,
            scale,
            tx,
            tz,
            topLeft.sx,
            topLeft.sy,
            screenSize,
          );

          if (!this.tileCache.isPending(key)) {
            const dx = tx + 0.5 - centerTileX;
            const dz = tz + 0.5 - centerTileZ;
            const priority = Math.round(dx * dx + dz * dz);
            this.scheduleTile(key, scale, tx, tz, priority);
          }
        }
      }
    }

    if (this.config.showGrid) {
      this.drawGrid(ctx, bounds, viewportW, viewportH);
    }

    // Slime chunks overlay
    const slimeChunks = this.structureCache.getVisibleSlimeChunksAndSchedule(
      this.config.seed,
      this.config.dim,
      bounds,
      this.camera.blocksPerPixel,
      this.enabledFeatureIds,
      () => this.markDirty(),
    );
    if (slimeChunks.length > 0) {
      const chunkPx = 16 / this.camera.blocksPerPixel;
      ctx.fillStyle = 'rgba(74, 222, 128, 0.36)';
      ctx.strokeStyle = 'rgba(22, 163, 74, 0.7)';
      ctx.lineWidth = 1;
      for (let i = 0; i < slimeChunks.length; i += 2) {
        const tl = this.camera.worldToScreen(
          slimeChunks[i] * 16,
          slimeChunks[i + 1] * 16,
          viewportW,
          viewportH,
        );
        ctx.fillRect(tl.sx, tl.sy, chunkPx, chunkPx);
        if (chunkPx >= 10) {
          ctx.strokeRect(tl.sx + 0.5, tl.sy + 0.5, chunkPx - 1, chunkPx - 1);
        }
      }
    }

    this.drawOriginAxes(ctx, viewportW, viewportH);

    // Structure markers overlay
    const { markers, hiddenByZoom } = this.structureCache.getVisibleMarkersAndSchedule(
      this.config.mc,
      this.config.seed,
      this.config.dim,
      bounds,
      this.camera.blocksPerPixel,
      this.enabledFeatureIds,
      () => this.markDirty(),
    );
    this.visibleMarkers = markers;
    this.onHiddenByZoomChange?.(hiddenByZoom);

    for (const marker of markers) {
      const pos = this.camera.worldToScreen(marker.x, marker.z, viewportW, viewportH);
      drawMarkerBadge(
        ctx,
        pos.sx,
        pos.sy,
        marker.feature,
        this.completedKeys.has(marker.key),
        () => this.markDirty(),
      );
    }

    if (this.selectedPin) {
      const p = this.camera.worldToScreen(this.selectedPin.x, this.selectedPin.z, viewportW, viewportH);
      ctx.save();
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, 15, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, 17, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.7)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, 3, 0, Math.PI * 2);
      ctx.fillStyle = '#4ade80';
      ctx.fill();
      ctx.restore();
    }

    this.onBusyChange?.(this.pool.activeCount > 0);
  }

  private drawCoarseFallback(
    ctx: CanvasRenderingContext2D,
    seedStr: string,
    scale: TileScale,
    tx: number,
    tz: number,
    dx: number,
    dy: number,
    dSize: number,
  ): void {
    const coarseScale = (scale * 4) as TileScale;
    if (coarseScale > 256) return;

    const parentX = Math.floor(tx / 4);
    const parentZ = Math.floor(tz / 4);
    const parentKey = makeTileKey({
      mc: this.config.mc,
      seedStr,
      dim: this.config.dim,
      yBlock: this.config.yBlock,
      scale: coarseScale,
      tileX: parentX,
      tileZ: parentZ,
    });

    const parentBmp = this.tileCache.get(parentKey);
    if (!parentBmp) return;

    const subX = ((tx % 4) + 4) % 4;
    const subZ = ((tz % 4) + 4) % 4;
    const subSize = TILE_SIZE / 4;

    ctx.drawImage(
      parentBmp,
      subX * subSize,
      subZ * subSize,
      subSize,
      subSize,
      Math.floor(dx),
      Math.floor(dy),
      Math.ceil(dSize) + 1,
      Math.ceil(dSize) + 1,
    );
  }

  private scheduleTile(
    key: string,
    scale: TileScale,
    tileX: number,
    tileZ: number,
    priority: number,
  ): void {
    const epoch = this.configEpoch;
    this.tileCache.markPending(key);

    this.pool
      .requestTile(
        this.config.mc,
        this.config.seed,
        this.config.dim,
        scale,
        tileX,
        tileZ,
        TILE_SIZE,
        this.config.yBlock,
        priority,
      )
      .then(async (res) => {
        if (epoch !== this.configEpoch) {
          this.tileCache.clearPending(key);
          return;
        }
        const imgData = new ImageData(new Uint8ClampedArray(res.rgba), res.width, res.height);
        const bitmap = await createImageBitmap(imgData);
        if (epoch !== this.configEpoch) {
          bitmap.close();
          this.tileCache.clearPending(key);
          return;
        }
        this.tileCache.set(key, bitmap);
        this.markDirty();
      })
      .catch(() => {
        this.tileCache.clearPending(key);
        this.onBusyChange?.(this.pool.activeCount > 0);
      });
  }

  private drawGrid(
    ctx: CanvasRenderingContext2D,
    bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
    viewportW: number,
    viewportH: number,
  ): void {
    const bpp = this.camera.blocksPerPixel;

    // Chunk grid (16 blocks) when chunks are at least 12px wide
    if (16 / bpp >= 12) {
      this.strokeGridLines(ctx, bounds, 16, 'rgba(255, 255, 255, 0.10)', 1, viewportW, viewportH);
    }

    // Region grid (512 blocks) when regions are at least 24px wide
    if (512 / bpp >= 24) {
      this.strokeGridLines(ctx, bounds, 512, 'rgba(255, 255, 255, 0.24)', 1, viewportW, viewportH);
    }
  }

  private strokeGridLines(
    ctx: CanvasRenderingContext2D,
    bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
    step: number,
    color: string,
    lineWidth: number,
    viewportW: number,
    viewportH: number,
  ): void {
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();

    const startX = Math.floor(bounds.minX / step) * step;
    for (let wx = startX; wx <= bounds.maxX; wx += step) {
      const sx = Math.round(this.camera.worldToScreen(wx, 0, viewportW, viewportH).sx) + 0.5;
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, viewportH);
    }

    const startZ = Math.floor(bounds.minZ / step) * step;
    for (let wz = startZ; wz <= bounds.maxZ; wz += step) {
      const sy = Math.round(this.camera.worldToScreen(0, wz, viewportW, viewportH).sy) + 0.5;
      ctx.moveTo(0, sy);
      ctx.lineTo(viewportW, sy);
    }

    ctx.stroke();
  }

  private drawOriginAxes(ctx: CanvasRenderingContext2D, viewportW: number, viewportH: number): void {
    const origin = this.camera.worldToScreen(0, 0, viewportW, viewportH);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (origin.sx >= 0 && origin.sx <= viewportW) {
      const x = Math.round(origin.sx) + 0.5;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, viewportH);
    }
    if (origin.sy >= 0 && origin.sy <= viewportH) {
      const y = Math.round(origin.sy) + 0.5;
      ctx.moveTo(0, y);
      ctx.lineTo(viewportW, y);
    }
    ctx.stroke();

    // Small origin (0,0) reticle
    if (origin.sx >= -12 && origin.sx <= viewportW + 12 && origin.sy >= -12 && origin.sy <= viewportH + 12) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(origin.sx - 6, origin.sy);
      ctx.lineTo(origin.sx + 6, origin.sy);
      ctx.moveTo(origin.sx, origin.sy - 6);
      ctx.lineTo(origin.sx, origin.sy + 6);
      ctx.stroke();
    }
  }
}
