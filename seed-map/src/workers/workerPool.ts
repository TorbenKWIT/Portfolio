import { Dimension, MCVersion, Point2D, StructureResult, StructureType, TileScale } from '../types.ts';
import type { WorkerRequest, WorkerResponse } from './protocol.ts';

export interface TileJobResult {
  tileX: number;
  tileZ: number;
  scale: TileScale;
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
}

export interface ProbeResult {
  x: number;
  z: number;
  biomeId: number;
  biomeName: string;
  biomeColorHex: string;
  approxY: number | null;
}

export interface SpecialResult {
  spawn: Point2D | null;
  strongholds: Point2D[];
}

interface QueuedJob {
  id: number;
  epoch: number;
  priority: number;
  request: WorkerRequest;
  resolve: (value: unknown) => void;
  reject: (err: Error) => void;
}

interface WorkerSlot {
  worker: Worker;
  ready: boolean;
  busy: boolean;
  activeJob: QueuedJob | null;
}

export class WorkerPool {
  private readonly slots: WorkerSlot[] = [];
  private readonly queue: QueuedJob[] = [];
  private nextId = 1;
  private epoch = 0;

  constructor(workerCount?: number) {
    const count =
      workerCount ??
      Math.min(4, Math.max(2, typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 2 : 2));
    const wasmBaseUrl = new URL('./', window.location.href).href;

    for (let i = 0; i < count; i++) {
      const worker = new Worker(new URL('./genWorker.ts', import.meta.url), { type: 'module' });
      const slot: WorkerSlot = {
        worker,
        ready: false,
        busy: false,
        activeJob: null,
      };
      worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
        this.handleMessage(slot, event.data);
      };
      worker.onerror = (err) => {
        if (slot.activeJob) {
          slot.activeJob.reject(new Error(err.message || 'Worker error'));
          slot.activeJob = null;
          slot.busy = false;
        }
        this.pump();
      };
      this.slots.push(slot);
      const initMsg: WorkerRequest = { type: 'init', wasmBaseUrl };
      worker.postMessage(initMsg);
    }
  }

  /**
   * Drop all queued jobs from previous epochs (e.g. after seed/dimension change).
   */
  invalidateQueue(): void {
    this.epoch++;
    while (this.queue.length > 0) {
      const job = this.queue.pop()!;
      job.reject(new Error('cancelled'));
    }
  }

  get activeCount(): number {
    let busy = this.queue.length;
    for (const slot of this.slots) {
      if (slot.busy) busy++;
    }
    return busy;
  }

  requestTile(
    mc: MCVersion,
    seed: bigint,
    dim: Dimension,
    scale: TileScale,
    tileX: number,
    tileZ: number,
    tileSize: number,
    yBlock: number,
    priority = 0,
  ): Promise<TileJobResult> {
    const id = this.nextId++;
    const request: WorkerRequest = {
      type: 'tile',
      id,
      mc,
      seedStr: seed.toString(),
      dim,
      scale,
      tileX,
      tileZ,
      tileSize,
      yBlock,
    };
    return this.enqueue<TileJobResult>(id, priority, request);
  }

  probePoint(
    mc: MCVersion,
    seed: bigint,
    dim: Dimension,
    x: number,
    yBlock: number,
    z: number,
  ): Promise<ProbeResult> {
    const id = this.nextId++;
    const request: WorkerRequest = {
      type: 'probe',
      id,
      mc,
      seedStr: seed.toString(),
      dim,
      x,
      yBlock,
      z,
    };
    // Probe gets high priority (-1) so hover readout feels instant
    return this.enqueue<ProbeResult>(id, -1, request);
  }

  findStructures(
    mc: MCVersion,
    seed: bigint,
    dim: Dimension,
    structTypes: StructureType[],
    minX: number,
    minZ: number,
    maxX: number,
    maxZ: number,
  ): Promise<StructureResult[]> {
    const id = this.nextId++;
    const request: WorkerRequest = {
      type: 'structures',
      id,
      mc,
      seedStr: seed.toString(),
      dim,
      structTypes,
      minX,
      minZ,
      maxX,
      maxZ,
    };
    return this.enqueue<StructureResult[]>(id, 100, request);
  }

  findSpecial(mc: MCVersion, seed: bigint, dim: Dimension): Promise<SpecialResult> {
    const id = this.nextId++;
    const request: WorkerRequest = {
      type: 'special',
      id,
      mc,
      seedStr: seed.toString(),
      dim,
    };
    return this.enqueue<SpecialResult>(id, 120, request);
  }

  findSlimeChunks(
    seed: bigint,
    minChunkX: number,
    minChunkZ: number,
    maxChunkX: number,
    maxChunkZ: number,
  ): Promise<number[]> {
    const id = this.nextId++;
    const request: WorkerRequest = {
      type: 'slime',
      id,
      seedStr: seed.toString(),
      minChunkX,
      minChunkZ,
      maxChunkX,
      maxChunkZ,
    };
    return this.enqueue<number[]>(id, 110, request);
  }

  dispose(): void {
    this.invalidateQueue();
    for (const slot of this.slots) {
      slot.worker.terminate();
    }
    this.slots.length = 0;
  }

  private enqueue<T>(id: number, priority: number, request: WorkerRequest): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      this.queue.push({
        id,
        epoch: this.epoch,
        priority,
        request,
        resolve: resolve as (v: unknown) => void,
        reject,
      });
      this.queue.sort((a, b) => a.priority - b.priority);
      this.pump();
    });
  }

  private handleMessage(slot: WorkerSlot, msg: WorkerResponse): void {
    if (msg.type === 'ready') {
      slot.ready = true;
      this.pump();
      return;
    }

    const job = slot.activeJob;
    slot.activeJob = null;
    slot.busy = false;

    if (job) {
      if (msg.type === 'error') {
        job.reject(new Error(msg.message));
      } else if (job.epoch !== this.epoch && msg.type === 'tile') {
        job.reject(new Error('cancelled'));
      } else if (msg.type === 'tile') {
        job.resolve({
          tileX: msg.tileX,
          tileZ: msg.tileZ,
          scale: msg.scale,
          width: msg.width,
          height: msg.height,
          rgba: new Uint8ClampedArray(msg.buffer),
        } satisfies TileJobResult);
      } else if (msg.type === 'probe') {
        job.resolve({
          x: msg.x,
          z: msg.z,
          biomeId: msg.biomeId,
          biomeName: msg.biomeName,
          biomeColorHex: msg.biomeColorHex,
          approxY: msg.approxY,
        } satisfies ProbeResult);
      } else if (msg.type === 'structures') {
        job.resolve(msg.items);
      } else if (msg.type === 'special') {
        job.resolve({
          spawn: msg.spawn,
          strongholds: msg.strongholds,
        } satisfies SpecialResult);
      } else if (msg.type === 'slime') {
        job.resolve(msg.chunks);
      }
    }

    this.pump();
  }

  private pump(): void {
    for (const slot of this.slots) {
      if (!slot.ready || slot.busy) {
        continue;
      }
      const next = this.queue.shift();
      if (!next) {
        return;
      }
      slot.busy = true;
      slot.activeJob = next;
      slot.worker.postMessage(next.request);
    }
  }
}
