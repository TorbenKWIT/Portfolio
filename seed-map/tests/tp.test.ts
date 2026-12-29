import { describe, expect, it } from 'vitest';
import { formatTpCommand } from '../src/ui/popover.ts';
import { decodeHashState, encodeHashState } from '../src/ui/storage.ts';
import { Dimension, MCVersion } from '../src/types.ts';

describe('/tp command formatter', () => {
  it('formats tilde Y commands accurately for positive and negative coordinates', () => {
    expect(formatTpCommand(1248, -512, 'tilde', 72)).toBe('/tp @s 1248 ~ -512');
    expect(formatTpCommand(-4096, -8192, 'tilde', null)).toBe('/tp @s -4096 ~ -8192');
    expect(formatTpCommand(0, 0, 'tilde', 64)).toBe('/tp @s 0 ~ 0');
  });

  it('formats exact Y commands when Y is known and falls back to ~ when null', () => {
    expect(formatTpCommand(500, -300, 'exact', -51)).toBe('/tp @s 500 -51 -300');
    expect(formatTpCommand(500, -300, 'exact', 84)).toBe('/tp @s 500 84 -300');
    expect(formatTpCommand(500, -300, 'exact', null)).toBe('/tp @s 500 ~ -300');
  });
});

describe('URL hash deep-link encoding', () => {
  it('round-trips seed, version, dimension, coordinates, and zoom', () => {
    const hash = encodeHashState({
      seedRaw: '-4172144997902289642',
      mc: MCVersion.MC_1_21_3,
      dim: Dimension.NETHER,
      x: -1024,
      z: 2048,
      bpp: 2.5,
    });

    const decoded = decodeHashState(hash);
    expect(decoded).toEqual({
      seedRaw: '-4172144997902289642',
      mc: MCVersion.MC_1_21_3,
      dim: Dimension.NETHER,
      x: -1024,
      z: 2048,
      bpp: 2.5,
    });
  });

  it('ignores invalid version or dimension values safely', () => {
    const decoded = decodeHashState('#seed=hello&mc=999&dim=42&x=10&z=-20');
    expect(decoded.seedRaw).toBe('hello');
    expect(decoded.mc).toBeUndefined();
    expect(decoded.dim).toBeUndefined();
    expect(decoded.x).toBe(10);
    expect(decoded.z).toBe(-20);
  });
});
