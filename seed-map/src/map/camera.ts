import type { TileScale } from '../types.ts';

export const MIN_BLOCKS_PER_PIXEL = 0.25; // 4 px per block (zoomed in)
export const MAX_BLOCKS_PER_PIXEL = 64;   // 64 blocks per pixel (zoomed out)

export class Camera {
  centerX: number;
  centerZ: number;
  blocksPerPixel: number;

  constructor(centerX = 0, centerZ = 0, blocksPerPixel = 4) {
    this.centerX = centerX;
    this.centerZ = centerZ;
    this.blocksPerPixel = clamp(blocksPerPixel, MIN_BLOCKS_PER_PIXEL, MAX_BLOCKS_PER_PIXEL);
  }

  worldToScreen(wx: number, wz: number, viewportW: number, viewportH: number): { sx: number; sy: number } {
    return {
      sx: (wx - this.centerX) / this.blocksPerPixel + viewportW * 0.5,
      sy: (wz - this.centerZ) / this.blocksPerPixel + viewportH * 0.5,
    };
  }

  screenToWorld(sx: number, sy: number, viewportW: number, viewportH: number): { wx: number; wz: number } {
    return {
      wx: this.centerX + (sx - viewportW * 0.5) * this.blocksPerPixel,
      wz: this.centerZ + (sy - viewportH * 0.5) * this.blocksPerPixel,
    };
  }

  panByPixels(dx: number, dy: number): void {
    this.centerX -= dx * this.blocksPerPixel;
    this.centerZ -= dy * this.blocksPerPixel;
  }

  /**
   * Zoom by a multiplicative factor on blocksPerPixel (< 1 zooms in, > 1 zooms out)
   * while keeping the world point under (screenX, screenY) pinned in place.
   */
  zoomAt(factor: number, screenX: number, screenY: number, viewportW: number, viewportH: number): boolean {
    const nextBpp = clamp(this.blocksPerPixel * factor, MIN_BLOCKS_PER_PIXEL, MAX_BLOCKS_PER_PIXEL);
    if (nextBpp === this.blocksPerPixel) {
      return false;
    }
    const before = this.screenToWorld(screenX, screenY, viewportW, viewportH);
    this.blocksPerPixel = nextBpp;
    this.centerX = before.wx - (screenX - viewportW * 0.5) * this.blocksPerPixel;
    this.centerZ = before.wz - (screenY - viewportH * 0.5) * this.blocksPerPixel;
    return true;
  }

  getVisibleWorldBounds(viewportW: number, viewportH: number): {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
  } {
    const halfW = viewportW * 0.5 * this.blocksPerPixel;
    const halfH = viewportH * 0.5 * this.blocksPerPixel;
    return {
      minX: this.centerX - halfW,
      maxX: this.centerX + halfW,
      minZ: this.centerZ - halfH,
      maxZ: this.centerZ + halfH,
    };
  }
}

export function blockToChunk(blockCoord: number): number {
  return Math.floor(blockCoord / 16);
}

export function blockToRegion(blockCoord: number): number {
  return Math.floor(blockCoord / 512);
}

export function pickTileScale(blocksPerPixel: number): TileScale {
  if (blocksPerPixel <= 1.5) return 1;
  if (blocksPerPixel <= 6) return 4;
  if (blocksPerPixel <= 24) return 16;
  if (blocksPerPixel <= 96) return 64;
  return 256;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}
