import { Dimension, MCVersion, Point2D, StructureResult, StructureType } from '../types.ts';
import { FEATURE_BY_ID, type FeatureDef, getAvailableFeatures } from '../data/structures.ts';
import type { WorkerPool } from '../workers/workerPool.ts';

export const STRUCTURE_CELL_BLOCKS = 2048;
export const SLIME_CELL_CHUNKS = 32; // 32x32 chunks = 512x512 blocks

export interface MapMarker {
  key: string;
  feature: FeatureDef;
  x: number;
  z: number;
}

export class StructureCache {
  private readonly pool: WorkerPool;
  private readonly structCells = new Map<string, StructureResult[]>();
  private readonly pendingStructCells = new Set<string>();

  private specialKey = '';
  private specialPending = false;
  private spawn: Point2D | null = null;
  private strongholds: Point2D[] = [];

  private readonly slimeCells = new Map<string, number[]>();
  private readonly pendingSlimeCells = new Set<string>();

  private epoch = 0;

  constructor(pool: WorkerPool) {
    this.pool = pool;
  }

  clear(): void {
    this.epoch++;
    this.structCells.clear();
    this.pendingStructCells.clear();
    this.specialKey = '';
    this.specialPending = false;
    this.spawn = null;
    this.strongholds = [];
    this.slimeCells.clear();
    this.pendingSlimeCells.clear();
  }

  /**
   * Returns all currently cached markers within the viewport bounds for enabled features
   * that are visible at the current zoom level, and schedules worker queries for missing cells.
   */
  getVisibleMarkersAndSchedule(
    mc: MCVersion,
    seed: bigint,
    dim: Dimension,
    bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
    blocksPerPixel: number,
    enabledIds: ReadonlySet<string>,
    onDataArrived: () => void,
  ): { markers: MapMarker[]; hiddenByZoom: FeatureDef[] } {
    const available = getAvailableFeatures(dim, mc);
    const seedStr = seed.toString();
    const markers: MapMarker[] = [];
    const hiddenByZoom: FeatureDef[] = [];

    let needsSpecial = false;

    for (const feature of available) {
      if (!enabledIds.has(feature.id)) continue;

      if (blocksPerPixel > feature.maxBlocksPerPixel) {
        hiddenByZoom.push(feature);
        continue;
      }

      if (feature.kind === 'spawn' || feature.kind === 'stronghold') {
        needsSpecial = true;
        continue;
      }

      if (feature.kind === 'slime') {
        continue;
      }

      if (feature.structType === undefined) continue;

      const minCellX = Math.floor(bounds.minX / STRUCTURE_CELL_BLOCKS);
      const maxCellX = Math.floor(bounds.maxX / STRUCTURE_CELL_BLOCKS);
      const minCellZ = Math.floor(bounds.minZ / STRUCTURE_CELL_BLOCKS);
      const maxCellZ = Math.floor(bounds.maxZ / STRUCTURE_CELL_BLOCKS);

      for (let cz = minCellZ; cz <= maxCellZ; cz++) {
        for (let cx = minCellX; cx <= maxCellX; cx++) {
          const cellKey = `${mc}:${seedStr}:${dim}:${feature.structType}:${cx}:${cz}`;
          const cached = this.structCells.get(cellKey);
          if (cached) {
            for (const item of cached) {
              if (
                item.x >= bounds.minX - 64 &&
                item.x <= bounds.maxX + 64 &&
                item.z >= bounds.minZ - 64 &&
                item.z <= bounds.maxZ + 64
              ) {
                markers.push({
                  key: `${feature.id}:${item.x}:${item.z}`,
                  feature,
                  x: item.x,
                  z: item.z,
                });
              }
            }
          } else if (!this.pendingStructCells.has(cellKey)) {
            this.scheduleStructCell(
              cellKey,
              mc,
              seed,
              dim,
              feature.structType,
              cx,
              cz,
              onDataArrived,
            );
          }
        }
      }
    }

    if (needsSpecial && dim === Dimension.OVERWORLD) {
      const sKey = `${mc}:${seedStr}:${dim}`;
      if (this.specialKey !== sKey && !this.specialPending) {
        this.scheduleSpecial(sKey, mc, seed, dim, onDataArrived);
      }

      if (this.specialKey === sKey) {
        const spawnFeat = FEATURE_BY_ID.get('spawn');
        if (spawnFeat && enabledIds.has('spawn') && this.spawn) {
          markers.push({
            key: `spawn:${this.spawn.x}:${this.spawn.z}`,
            feature: spawnFeat,
            x: this.spawn.x,
            z: this.spawn.z,
          });
        }

        const shFeat = FEATURE_BY_ID.get('stronghold');
        if (shFeat && enabledIds.has('stronghold')) {
          for (const sh of this.strongholds) {
            if (
              sh.x >= bounds.minX - 64 &&
              sh.x <= bounds.maxX + 64 &&
              sh.z >= bounds.minZ - 64 &&
              sh.z <= bounds.maxZ + 64
            ) {
              markers.push({
                key: `stronghold:${sh.x}:${sh.z}`,
                feature: shFeat,
                x: sh.x,
                z: sh.z,
              });
            }
          }
        }
      }
    }

    return { markers, hiddenByZoom };
  }

  getVisibleSlimeChunksAndSchedule(
    seed: bigint,
    dim: Dimension,
    bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
    blocksPerPixel: number,
    enabledIds: ReadonlySet<string>,
    onDataArrived: () => void,
  ): number[] {
    if (dim !== Dimension.OVERWORLD || !enabledIds.has('slime')) {
      return [];
    }
    const slimeFeat = FEATURE_BY_ID.get('slime');
    if (!slimeFeat || blocksPerPixel > slimeFeat.maxBlocksPerPixel) {
      return [];
    }

    const seedStr = seed.toString();
    const minChunkX = Math.floor(bounds.minX / 16);
    const maxChunkX = Math.floor(bounds.maxX / 16);
    const minChunkZ = Math.floor(bounds.minZ / 16);
    const maxChunkZ = Math.floor(bounds.maxZ / 16);

    const minCellX = Math.floor(minChunkX / SLIME_CELL_CHUNKS);
    const maxCellX = Math.floor(maxChunkX / SLIME_CELL_CHUNKS);
    const minCellZ = Math.floor(minChunkZ / SLIME_CELL_CHUNKS);
    const maxCellZ = Math.floor(maxChunkZ / SLIME_CELL_CHUNKS);

    const visible: number[] = [];
    for (let cz = minCellZ; cz <= maxCellZ; cz++) {
      for (let cx = minCellX; cx <= maxCellX; cx++) {
        const key = `${seedStr}:${cx}:${cz}`;
        const cached = this.slimeCells.get(key);
        if (cached) {
          for (let i = 0; i < cached.length; i += 2) {
            const sx = cached[i];
            const sz = cached[i + 1];
            if (sx >= minChunkX && sx <= maxChunkX && sz >= minChunkZ && sz <= maxChunkZ) {
              visible.push(sx, sz);
            }
          }
        } else if (!this.pendingSlimeCells.has(key)) {
          this.scheduleSlimeCell(key, seed, cx, cz, onDataArrived);
        }
      }
    }
    return visible;
  }

  private scheduleStructCell(
    cellKey: string,
    mc: MCVersion,
    seed: bigint,
    dim: Dimension,
    structType: StructureType,
    cellX: number,
    cellZ: number,
    onDataArrived: () => void,
  ): void {
    const epoch = this.epoch;
    this.pendingStructCells.add(cellKey);
    const minX = cellX * STRUCTURE_CELL_BLOCKS;
    const minZ = cellZ * STRUCTURE_CELL_BLOCKS;
    const maxX = minX + STRUCTURE_CELL_BLOCKS - 1;
    const maxZ = minZ + STRUCTURE_CELL_BLOCKS - 1;

    this.pool
      .findStructures(mc, seed, dim, [structType], minX, minZ, maxX, maxZ)
      .then((items) => {
        this.pendingStructCells.delete(cellKey);
        if (epoch !== this.epoch) return;
        this.structCells.set(cellKey, items);
        onDataArrived();
      })
      .catch(() => {
        this.pendingStructCells.delete(cellKey);
      });
  }

  private scheduleSpecial(
    sKey: string,
    mc: MCVersion,
    seed: bigint,
    dim: Dimension,
    onDataArrived: () => void,
  ): void {
    const epoch = this.epoch;
    this.specialPending = true;
    this.pool
      .findSpecial(mc, seed, dim)
      .then((res) => {
        this.specialPending = false;
        if (epoch !== this.epoch) return;
        this.specialKey = sKey;
        this.spawn = res.spawn;
        this.strongholds = res.strongholds;
        onDataArrived();
      })
      .catch(() => {
        this.specialPending = false;
      });
  }

  private scheduleSlimeCell(
    key: string,
    seed: bigint,
    cellX: number,
    cellZ: number,
    onDataArrived: () => void,
  ): void {
    const epoch = this.epoch;
    this.pendingSlimeCells.add(key);
    const minCx = cellX * SLIME_CELL_CHUNKS;
    const minCz = cellZ * SLIME_CELL_CHUNKS;
    const maxCx = minCx + SLIME_CELL_CHUNKS - 1;
    const maxCz = minCz + SLIME_CELL_CHUNKS - 1;

    this.pool
      .findSlimeChunks(seed, minCx, minCz, maxCx, maxCz)
      .then((chunks) => {
        this.pendingSlimeCells.delete(key);
        if (epoch !== this.epoch) return;
        this.slimeCells.set(key, chunks);
        onDataArrived();
      })
      .catch(() => {
        this.pendingSlimeCells.delete(key);
      });
  }
}
