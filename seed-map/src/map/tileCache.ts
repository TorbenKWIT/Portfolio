import type { Dimension, MCVersion, TileScale } from '../types.ts';

export interface TileKeyParts {
  mc: MCVersion;
  seedStr: string;
  dim: Dimension;
  yBlock: number;
  scale: TileScale;
  tileX: number;
  tileZ: number;
}

export function makeTileKey(p: TileKeyParts): string {
  return `${p.mc}:${p.seedStr}:${p.dim}:${p.yBlock}:${p.scale}:${p.tileX}:${p.tileZ}`;
}

export class TileCache {
  private readonly maxEntries: number;
  private readonly cache = new Map<string, ImageBitmap>();
  private readonly pending = new Set<string>();

  constructor(maxEntries = 360) {
    this.maxEntries = maxEntries;
  }

  get(key: string): ImageBitmap | undefined {
    const bmp = this.cache.get(key);
    if (!bmp) return undefined;
    // Refresh LRU order
    this.cache.delete(key);
    this.cache.set(key, bmp);
    return bmp;
  }

  has(key: string): boolean {
    return this.cache.has(key);
  }

  isPending(key: string): boolean {
    return this.pending.has(key);
  }

  markPending(key: string): void {
    this.pending.add(key);
  }

  clearPending(key: string): void {
    this.pending.delete(key);
  }

  set(key: string, bitmap: ImageBitmap): void {
    this.pending.delete(key);
    const existing = this.cache.get(key);
    if (existing) {
      existing.close();
      this.cache.delete(key);
    }
    this.cache.set(key, bitmap);
    while (this.cache.size > this.maxEntries) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey === undefined) break;
      const oldest = this.cache.get(oldestKey);
      oldest?.close();
      this.cache.delete(oldestKey);
    }
  }

  clear(): void {
    for (const bmp of this.cache.values()) {
      bmp.close();
    }
    this.cache.clear();
    this.pending.clear();
  }
}
