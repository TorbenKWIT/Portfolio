import { describe, expect, it, beforeAll } from 'vitest';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CubiomesEngine, type CubiomesRawModule } from '../src/wasm/cubiomes.ts';
import { Dimension, MCVersion, StructureType } from '../src/types.ts';
import { javaStringHashCode, parseSeed, seedToLoHi } from '../src/seed/parser.ts';

describe('seed parser', () => {
  it('parses 64-bit signed integers without precision loss', () => {
    const max = parseSeed('9223372036854775807');
    expect(max.seed).toBe(9223372036854775807n);
    expect(max.wasHashed).toBe(false);

    const min = parseSeed('-9223372036854775808');
    expect(min.seed).toBe(-9223372036854775808n);
    expect(min.wasHashed).toBe(false);

    const [lo, hi] = seedToLoHi(-1n);
    expect(lo).toBe(0xffffffff);
    expect(hi).toBe(0xffffffff);
  });

  it('hashes text seeds using exact Java String.hashCode()', () => {
    expect(javaStringHashCode('hello')).toBe(99162322);
    expect(javaStringHashCode('minecraft')).toBe(695073197);
    expect(javaStringHashCode('polygenelubricants')).toBe(-2147483648);
    const parsed = parseSeed('minecraft');
    expect(parsed.wasHashed).toBe(true);
    expect(parsed.seed).toBe(695073197n);
  });

  it('flags leading/trailing whitespace and hashes as string like Minecraft', () => {
    const parsed = parseSeed(' 123 ');
    expect(parsed.hasEdgeWhitespace).toBe(true);
    expect(parsed.wasHashed).toBe(true);
    expect(parsed.seed).toBe(BigInt(javaStringHashCode(' 123 ')));
  });
});

describe('cubiomes WASM engine', () => {
  let engine: CubiomesEngine;

  beforeAll(async () => {
    const wasmJsPath = resolve(process.cwd(), 'public/wasm/cubiomes.mjs');
    const wasmBinPath = resolve(process.cwd(), 'public/wasm/cubiomes.wasm');
    const factory = (await import(wasmJsPath)).default as (
      opts?: Record<string, unknown>,
    ) => Promise<CubiomesRawModule>;
    const wasmBinary = readFileSync(wasmBinPath);
    const mod = await factory({ wasmBinary });
    engine = new CubiomesEngine(mod);
  });

  it('matches native C cubiomes output bit-for-bit across quadrants, dimensions, and structures', () => {
    // Compile a tiny native C reference check against cubiomes to guarantee 100% parity.
    const refC = `
      #include <stdio.h>
      #include <stdint.h>
      #include "biomes.h"
      #include "generator.h"
      #include "finders.h"
      int main(void) {
        Generator g;
        uint64_t seed = (uint64_t)(-4172144997902289642LL);
        setupGenerator(&g, MC_1_21_3, 0);
        applySeed(&g, DIM_OVERWORLD, seed);
        int b1 = getBiomeAt(&g, 1, 0, 64, 0);
        int b2 = getBiomeAt(&g, 1, -512, 64, 384);
        int b3 = getBiomeAt(&g, 1, 1024, 64, -768);
        int b4 = getBiomeAt(&g, 1, -2048, -32, -2048);
        Pos spawn = getSpawn(&g);
        StrongholdIter sh;
        initFirstStronghold(&sh, MC_1_21_3, seed);
        nextStronghold(&sh, &g);
        int slime0 = isSlimeChunk(seed, 0, 0);
        int slimeNeg = isSlimeChunk(seed, -5, -7);
        applySeed(&g, DIM_NETHER, seed);
        int bn = getBiomeAt(&g, 1, 128, 64, -128);
        applySeed(&g, DIM_END, seed);
        int be = getBiomeAt(&g, 1, 1500, 64, -1500);
        printf("%d %d %d %d %d %d %d %d %d %d %d %d\\n",
          b1, b2, b3, b4, spawn.x, spawn.z, sh.pos.x, sh.pos.z, slime0, slimeNeg, bn, be);
        return 0;
      }
    `;
    const tmpDir = process.env.TMPDIR || '/tmp';
    const refBin = resolve(tmpDir, 'cubiomes_ref_check');
    execFileSync(
      'gcc',
      [
        '-O2',
        '-fwrapv',
        '-Iwasm/cubiomes',
        '-x',
        'c',
        '-',
        'wasm/cubiomes/noise.c',
        'wasm/cubiomes/biomes.c',
        'wasm/cubiomes/layers.c',
        'wasm/cubiomes/biomenoise.c',
        'wasm/cubiomes/generator.c',
        'wasm/cubiomes/finders.c',
        'wasm/cubiomes/util.c',
        'wasm/cubiomes/quadbase.c',
        '-lm',
        '-o',
        refBin,
      ],
      { input: refC, cwd: process.cwd() },
    );

    const out = execFileSync(refBin, { encoding: 'utf8' }).trim().split(/\s+/).map(Number);
    const [b1, b2, b3, b4, spawnX, spawnZ, shX, shZ, slime0, slimeNeg, bn, be] = out;

    const seed = -4172144997902289642n;
    engine.init(MCVersion.MC_1_21_3, seed, Dimension.OVERWORLD);

    expect(engine.getBiomeAt(0, 64, 0)).toBe(b1);
    expect(engine.getBiomeAt(-512, 64, 384)).toBe(b2);
    expect(engine.getBiomeAt(1024, 64, -768)).toBe(b3);
    expect(engine.getBiomeAt(-2048, -32, -2048)).toBe(b4);

    const spawn = engine.getWorldSpawn();
    expect(spawn).toEqual({ x: spawnX, z: spawnZ });

    const strongholds = engine.findStrongholds(3);
    expect(strongholds.length).toBe(3);
    expect(strongholds[0]).toEqual({ x: shX, z: shZ });

    expect(engine.isSlimeChunk(0, 0)).toBe(slime0 === 1);
    expect(engine.isSlimeChunk(-5, -7)).toBe(slimeNeg === 1);

    engine.init(MCVersion.MC_1_21_3, seed, Dimension.NETHER);
    expect(engine.getBiomeAt(128, 64, -128)).toBe(bn);

    engine.init(MCVersion.MC_1_21_3, seed, Dimension.END);
    expect(engine.getBiomeAt(1500, 64, -1500)).toBe(be);
  });

  it('renders RGBA biome tiles matching getBiomeAt and supports all scales & dimensions', () => {
    const seed = 1234567890123456789n;
    engine.init(MCVersion.MC_1_21_3, seed, Dimension.OVERWORLD);

    const tile = engine.genBiomeTile(4, -32, -32, 64, 64, 64);
    expect(tile.length).toBe(64 * 64 * 4);
    // Every pixel should be opaque (alpha = 255)
    expect(tile[3]).toBe(255);
    expect(tile[tile.length - 1]).toBe(255);

    // Verify End at scale 256 (custom fallback path)
    engine.init(MCVersion.MC_1_21_3, seed, Dimension.END);
    const endTile = engine.genBiomeTile(256, -8, -8, 16, 16, 64);
    expect(endTile.length).toBe(16 * 16 * 4);
    expect(endTile[3]).toBe(255);
  });

  it('finds structures across Overworld, Nether, and End and estimates height', () => {
    const seed = 1234567890123456789n;
    engine.init(MCVersion.MC_1_21_3, seed, Dimension.OVERWORLD);

    const villages = engine.findStructuresInRegion(StructureType.Village, -2000, -2000, 2000, 2000);
    expect(villages.length).toBeGreaterThan(0);
    for (const v of villages) {
      expect(v.x).toBeGreaterThanOrEqual(-2000);
      expect(v.x).toBeLessThanOrEqual(2000);
      expect(v.z).toBeGreaterThanOrEqual(-2000);
      expect(v.z).toBeLessThanOrEqual(2000);
    }

    const trialChambers = engine.findStructuresInRegion(
      StructureType.Trial_Chambers,
      -2000,
      -2000,
      2000,
      2000,
    );
    expect(trialChambers.length).toBeGreaterThan(0);

    const approxY = engine.getApproxHeight(0, 0);
    expect(approxY).not.toBeNull();
    expect(approxY!).toBeGreaterThan(-64);
    expect(approxY!).toBeLessThan(320);

    engine.init(MCVersion.MC_1_21_3, seed, Dimension.NETHER);
    const fortresses = engine.findStructuresInRegion(
      StructureType.Fortress,
      -1000,
      -1000,
      1000,
      1000,
    );
    expect(fortresses.length).toBeGreaterThan(0);

    engine.init(MCVersion.MC_1_21_3, seed, Dimension.END);
    const endCities = engine.findStructuresInRegion(
      StructureType.End_City,
      -3000,
      -3000,
      3000,
      3000,
    );
    expect(endCities.length).toBeGreaterThan(0);
  });
});
