import { Dimension, MCVersion, Point2D, StructureResult, StructureType, TileScale } from '../types.ts';

export type WorkerRequest =
  | {
      type: 'init';
      wasmBaseUrl: string;
    }
  | {
      type: 'tile';
      id: number;
      mc: MCVersion;
      seedStr: string;
      dim: Dimension;
      scale: TileScale;
      tileX: number;
      tileZ: number;
      tileSize: number;
      yBlock: number;
    }
  | {
      type: 'probe';
      id: number;
      mc: MCVersion;
      seedStr: string;
      dim: Dimension;
      x: number;
      yBlock: number;
      z: number;
    }
  | {
      type: 'structures';
      id: number;
      mc: MCVersion;
      seedStr: string;
      dim: Dimension;
      structTypes: StructureType[];
      minX: number;
      minZ: number;
      maxX: number;
      maxZ: number;
    }
  | {
      type: 'special';
      id: number;
      mc: MCVersion;
      seedStr: string;
      dim: Dimension;
    }
  | {
      type: 'slime';
      id: number;
      seedStr: string;
      minChunkX: number;
      minChunkZ: number;
      maxChunkX: number;
      maxChunkZ: number;
    };

export type WorkerResponse =
  | {
      type: 'ready';
    }
  | {
      type: 'tile';
      id: number;
      tileX: number;
      tileZ: number;
      scale: TileScale;
      width: number;
      height: number;
      buffer: ArrayBuffer;
    }
  | {
      type: 'probe';
      id: number;
      x: number;
      z: number;
      biomeId: number;
      biomeName: string;
      biomeColorHex: string;
      approxY: number | null;
    }
  | {
      type: 'structures';
      id: number;
      items: StructureResult[];
    }
  | {
      type: 'special';
      id: number;
      spawn: Point2D | null;
      strongholds: Point2D[];
    }
  | {
      type: 'slime';
      id: number;
      chunks: number[];
    }
  | {
      type: 'error';
      id?: number;
      message: string;
    };
