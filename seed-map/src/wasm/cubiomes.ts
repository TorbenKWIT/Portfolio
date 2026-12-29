import { Dimension, MCVersion, Point2D, StructureResult, StructureType, TileScale } from '../types.ts';
import { seedToLoHi } from '../seed/parser.ts';

export interface CubiomesRawModule {
  _malloc(bytes: number): number;
  _free(ptr: number): void;
  _init_generator(mc: number, flags: number, seedLo: number, seedHi: number, dim: number): void;
  _gen_biome_tile(
    scale: number,
    x: number,
    z: number,
    w: number,
    h: number,
    yBlock: number,
    outRgbaPtr: number,
  ): number;
  _get_biome_at(x: number, yBlock: number, z: number): number;
  _get_approx_height(x: number, z: number): number;
  _find_structures_in_region(
    structType: number,
    minX: number,
    minZ: number,
    maxX: number,
    maxZ: number,
    outXyPtr: number,
    maxOut: number,
  ): number;
  _find_strongholds(maxCount: number, outXyPtr: number): number;
  _get_world_spawn(outXyPtr: number): number;
  _is_slime_chunk(chunkX: number, chunkZ: number): number;
  _get_biome_color(biomeId: number): number;
  _get_biome_name(biomeId: number): number;
  UTF8ToString(ptr: number): string;
  HEAPU8: Uint8Array;
  HEAP32: Int32Array;
}

export class CubiomesEngine {
  private readonly mod: CubiomesRawModule;

  constructor(mod: CubiomesRawModule) {
    this.mod = mod;
  }

  init(mc: MCVersion, seed: bigint, dim: Dimension, flags = 0): void {
    const [lo, hi] = seedToLoHi(seed);
    this.mod._init_generator(mc, flags, lo, hi, dim);
  }

  genBiomeTile(
    scale: TileScale,
    x: number,
    z: number,
    width: number,
    height: number,
    yBlock: number,
  ): Uint8ClampedArray {
    const byteLen = width * height * 4;
    const ptr = this.mod._malloc(byteLen);
    if (ptr === 0) {
      throw new Error(`WASM malloc failed for ${byteLen} bytes`);
    }
    try {
      const err = this.mod._gen_biome_tile(scale, x, z, width, height, yBlock, ptr);
      if (err !== 0) {
        throw new Error(`gen_biome_tile failed with error code ${err}`);
      }
      const copy = new Uint8ClampedArray(byteLen);
      copy.set(this.mod.HEAPU8.subarray(ptr, ptr + byteLen));
      return copy;
    } finally {
      this.mod._free(ptr);
    }
  }

  getBiomeAt(x: number, yBlock: number, z: number): number {
    return this.mod._get_biome_at(x, yBlock, z);
  }

  getApproxHeight(x: number, z: number): number | null {
    const y = this.mod._get_approx_height(x, z);
    return y === -9999 ? null : y;
  }

  findStructuresInRegion(
    structType: StructureType,
    minX: number,
    minZ: number,
    maxX: number,
    maxZ: number,
    maxOut = 512,
  ): StructureResult[] {
    const byteLen = maxOut * 2 * 4;
    const ptr = this.mod._malloc(byteLen);
    if (ptr === 0) {
      throw new Error('WASM malloc failed for structure buffer');
    }
    try {
      const count = this.mod._find_structures_in_region(
        structType,
        minX,
        minZ,
        maxX,
        maxZ,
        ptr,
        maxOut,
      );
      const results: StructureResult[] = new Array(count);
      const base = ptr >> 2;
      for (let i = 0; i < count; i++) {
        results[i] = {
          type: structType,
          x: this.mod.HEAP32[base + i * 2],
          z: this.mod.HEAP32[base + i * 2 + 1],
        };
      }
      return results;
    } finally {
      this.mod._free(ptr);
    }
  }

  findStrongholds(maxCount = 128): Point2D[] {
    const byteLen = maxCount * 2 * 4;
    const ptr = this.mod._malloc(byteLen);
    if (ptr === 0) {
      throw new Error('WASM malloc failed for stronghold buffer');
    }
    try {
      const count = this.mod._find_strongholds(maxCount, ptr);
      const results: Point2D[] = new Array(count);
      const base = ptr >> 2;
      for (let i = 0; i < count; i++) {
        results[i] = {
          x: this.mod.HEAP32[base + i * 2],
          z: this.mod.HEAP32[base + i * 2 + 1],
        };
      }
      return results;
    } finally {
      this.mod._free(ptr);
    }
  }

  getWorldSpawn(): Point2D | null {
    const ptr = this.mod._malloc(8);
    if (ptr === 0) {
      throw new Error('WASM malloc failed for spawn buffer');
    }
    try {
      const ok = this.mod._get_world_spawn(ptr);
      if (!ok) {
        return null;
      }
      const base = ptr >> 2;
      return {
        x: this.mod.HEAP32[base],
        z: this.mod.HEAP32[base + 1],
      };
    } finally {
      this.mod._free(ptr);
    }
  }

  isSlimeChunk(chunkX: number, chunkZ: number): boolean {
    return this.mod._is_slime_chunk(chunkX, chunkZ) === 1;
  }

  getBiomeColorHex(biomeId: number): string {
    const rgb = this.mod._get_biome_color(biomeId) & 0xffffff;
    return `#${rgb.toString(16).padStart(6, '0')}`;
  }

  getBiomeName(biomeId: number): string {
    const ptr = this.mod._get_biome_name(biomeId);
    return this.mod.UTF8ToString(ptr);
  }
}
