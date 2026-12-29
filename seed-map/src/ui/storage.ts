import { Dimension, MCVersion } from '../types.ts';
import { VERSION_OPTIONS } from '../data/biomes.ts';

export interface UrlHashState {
  seedRaw?: string;
  mc?: MCVersion;
  dim?: Dimension;
  x?: number;
  z?: number;
  bpp?: number;
}

const VALID_MC = new Set<number>(VERSION_OPTIONS.map((v) => v.value));
const VALID_DIM = new Set<number>([Dimension.NETHER, Dimension.OVERWORLD, Dimension.END]);

export function encodeHashState(state: Required<UrlHashState>): string {
  const params = new URLSearchParams();
  params.set('seed', state.seedRaw);
  params.set('mc', String(state.mc));
  params.set('dim', String(state.dim));
  params.set('x', String(Math.round(state.x)));
  params.set('z', String(Math.round(state.z)));
  params.set('zoom', Number(state.bpp.toFixed(3)).toString());
  return `#${params.toString()}`;
}

export function decodeHashState(hash: string): UrlHashState {
  const cleaned = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!cleaned) return {};

  const params = new URLSearchParams(cleaned);
  const out: UrlHashState = {};

  const seedRaw = params.get('seed');
  if (seedRaw !== null && seedRaw.length > 0) {
    out.seedRaw = seedRaw;
  }

  const mcNum = Number(params.get('mc'));
  if (params.has('mc') && Number.isInteger(mcNum) && VALID_MC.has(mcNum)) {
    out.mc = mcNum as MCVersion;
  }

  const dimNum = Number(params.get('dim'));
  if (params.has('dim') && Number.isInteger(dimNum) && VALID_DIM.has(dimNum)) {
    out.dim = dimNum as Dimension;
  }

  const xNum = Number(params.get('x'));
  if (params.has('x') && Number.isFinite(xNum)) {
    out.x = xNum;
  }

  const zNum = Number(params.get('z'));
  if (params.has('z') && Number.isFinite(zNum)) {
    out.z = zNum;
  }

  const bppNum = Number(params.get('zoom'));
  if (params.has('zoom') && Number.isFinite(bppNum) && bppNum > 0) {
    out.bpp = bppNum;
  }

  return out;
}

const COMPLETED_PREFIX = 'seedmap:completed:';
const FILTERS_KEY = 'seedmap:filters';
const RECENT_SEEDS_KEY = 'seedmap:recent_seeds';

function safeStorage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function loadCompletedKeys(seed: bigint, dim: Dimension): Set<string> {
  const store = safeStorage();
  if (!store) return new Set();
  try {
    const raw = store.getItem(`${COMPLETED_PREFIX}${seed.toString()}:${dim}`);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((v): v is string => typeof v === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

export function saveCompletedKeys(seed: bigint, dim: Dimension, keys: ReadonlySet<string>): void {
  const store = safeStorage();
  if (!store) return;
  try {
    const key = `${COMPLETED_PREFIX}${seed.toString()}:${dim}`;
    if (keys.size === 0) {
      store.removeItem(key);
    } else {
      store.setItem(key, JSON.stringify(Array.from(keys)));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSavedEnabledFeatures(): Set<string> | null {
  const store = safeStorage();
  if (!store) return null;
  try {
    const raw = store.getItem(FILTERS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((v): v is string => typeof v === 'string')) : null;
  } catch {
    return null;
  }
}

export function saveEnabledFeatures(ids: ReadonlySet<string>): void {
  const store = safeStorage();
  if (!store) return;
  try {
    store.setItem(FILTERS_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadRecentSeeds(): string[] {
  const store = safeStorage();
  if (!store) return [];
  try {
    const raw = store.getItem(RECENT_SEEDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

export function addRecentSeed(seedRaw: string, maxItems = 10): string[] {
  const trimmed = seedRaw.length > 0 ? seedRaw : '0';
  const next = [trimmed, ...loadRecentSeeds().filter((s) => s !== trimmed)].slice(0, maxItems);
  const store = safeStorage();
  if (store) {
    try {
      store.setItem(RECENT_SEEDS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}
