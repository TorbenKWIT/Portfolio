/// <reference lib="webworker" />

import { CubiomesEngine, type CubiomesRawModule } from '../wasm/cubiomes.ts';
import type { WorkerRequest, WorkerResponse } from './protocol.ts';

let engine: CubiomesEngine | null = null;
let currentKey = '';

function ensureEngineConfig(mc: number, seedStr: string, dim: number): void {
  if (!engine) {
    throw new Error('WASM engine not initialized');
  }
  const key = `${mc}:${seedStr}:${dim}`;
  if (key !== currentKey) {
    engine.init(mc, BigInt(seedStr), dim);
    currentKey = key;
  }
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;

  try {
    if (msg.type === 'init') {
      const moduleUrl = `${msg.wasmBaseUrl}wasm/cubiomes.mjs`;
      const imported = await import(/* @vite-ignore */ moduleUrl);
      const factory = imported.default as (
        opts?: Record<string, unknown>,
      ) => Promise<CubiomesRawModule>;
      const mod = await factory({
        locateFile: (file: string) => `${msg.wasmBaseUrl}wasm/${file}`,
      });
      engine = new CubiomesEngine(mod);
      currentKey = '';
      const reply: WorkerResponse = { type: 'ready' };
      self.postMessage(reply);
      return;
    }

    if (msg.type === 'tile') {
      ensureEngineConfig(msg.mc, msg.seedStr, msg.dim);
      const startX = msg.tileX * msg.tileSize;
      const startZ = msg.tileZ * msg.tileSize;
      const rgba = engine!.genBiomeTile(
        msg.scale,
        startX,
        startZ,
        msg.tileSize,
        msg.tileSize,
        msg.yBlock,
      );
      const buffer = rgba.buffer as ArrayBuffer;
      const reply: WorkerResponse = {
        type: 'tile',
        id: msg.id,
        tileX: msg.tileX,
        tileZ: msg.tileZ,
        scale: msg.scale,
        width: msg.tileSize,
        height: msg.tileSize,
        buffer,
      };
      self.postMessage(reply, [buffer]);
      return;
    }

    if (msg.type === 'probe') {
      ensureEngineConfig(msg.mc, msg.seedStr, msg.dim);
      const biomeId = engine!.getBiomeAt(msg.x, msg.yBlock, msg.z);
      const biomeName = engine!.getBiomeName(biomeId);
      const biomeColorHex = engine!.getBiomeColorHex(biomeId);
      const approxY = engine!.getApproxHeight(msg.x, msg.z);
      const reply: WorkerResponse = {
        type: 'probe',
        id: msg.id,
        x: msg.x,
        z: msg.z,
        biomeId,
        biomeName,
        biomeColorHex,
        approxY,
      };
      self.postMessage(reply);
      return;
    }

    if (msg.type === 'structures') {
      ensureEngineConfig(msg.mc, msg.seedStr, msg.dim);
      const items = [];
      for (const stype of msg.structTypes) {
        const found = engine!.findStructuresInRegion(
          stype,
          msg.minX,
          msg.minZ,
          msg.maxX,
          msg.maxZ,
          512,
        );
        for (const f of found) {
          items.push(f);
        }
      }
      const reply: WorkerResponse = {
        type: 'structures',
        id: msg.id,
        items,
      };
      self.postMessage(reply);
      return;
    }

    if (msg.type === 'special') {
      ensureEngineConfig(msg.mc, msg.seedStr, msg.dim);
      const spawn = engine!.getWorldSpawn();
      const strongholds = engine!.findStrongholds(128);
      const reply: WorkerResponse = {
        type: 'special',
        id: msg.id,
        spawn,
        strongholds,
      };
      self.postMessage(reply);
      return;
    }

    if (msg.type === 'slime') {
      // Slime chunks only depend on seed; init Overworld 1.21 if needed
      if (!currentKey.includes(`:${msg.seedStr}:`)) {
        ensureEngineConfig(28, msg.seedStr, 0);
      }
      const chunks: number[] = [];
      for (let cz = msg.minChunkZ; cz <= msg.maxChunkZ; cz++) {
        for (let cx = msg.minChunkX; cx <= msg.maxChunkX; cx++) {
          if (engine!.isSlimeChunk(cx, cz)) {
            chunks.push(cx, cz);
          }
        }
      }
      const reply: WorkerResponse = {
        type: 'slime',
        id: msg.id,
        chunks,
      };
      self.postMessage(reply);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const reply: WorkerResponse = {
      type: 'error',
      id: 'id' in msg ? msg.id : undefined,
      message,
    };
    self.postMessage(reply);
  }
};
