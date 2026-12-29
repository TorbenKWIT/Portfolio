const INT64_MIN = -(1n << 63n);
const INT64_MAX = (1n << 63n) - 1n;
const MASK_32 = 0xffffffffn;

export interface ParsedSeed {
  raw: string;
  seed: bigint;
  wasHashed: boolean;
  hasEdgeWhitespace: boolean;
}

/**
 * Exact Java String.hashCode() implementation (32-bit signed integer).
 */
export function javaStringHashCode(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  }
  return h;
}

/**
 * Parse a Minecraft Java Edition seed input string into a signed 64-bit BigInt.
 * - Numeric strings within signed 64-bit integer range are used directly.
 * - Non-numeric or out-of-range strings are hashed via Java String.hashCode().
 * - Empty input defaults to 0n.
 */
export function parseSeed(input: string): ParsedSeed {
  const hasEdgeWhitespace = input.length > 0 && input !== input.trim();

  if (input.length === 0) {
    return {
      raw: input,
      seed: 0n,
      wasHashed: false,
      hasEdgeWhitespace: false,
    };
  }

  if (/^[+-]?\d+$/.test(input)) {
    const value = BigInt(input);
    if (value >= INT64_MIN && value <= INT64_MAX) {
      return {
        raw: input,
        seed: value,
        wasHashed: false,
        hasEdgeWhitespace: false,
      };
    }
  }

  const hash32 = javaStringHashCode(input);
  return {
    raw: input,
    seed: BigInt(hash32),
    wasHashed: true,
    hasEdgeWhitespace,
  };
}

/**
 * Split a signed 64-bit BigInt into unsigned 32-bit (lo, hi) parts for WASM.
 */
export function seedToLoHi(seed: bigint): [number, number] {
  const unsigned = BigInt.asUintN(64, seed);
  const lo = Number(unsigned & MASK_32);
  const hi = Number((unsigned >> 32n) & MASK_32);
  return [lo, hi];
}

/**
 * Generate a cryptographically random signed 64-bit Minecraft seed.
 */
export function randomSeed(): bigint {
  const buf = new BigInt64Array(1);
  crypto.getRandomValues(buf);
  return buf[0];
}
