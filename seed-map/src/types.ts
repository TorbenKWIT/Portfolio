// Exact enum values matching wasm/cubiomes/biomes.h and wasm/cubiomes/finders.h.

export enum MCVersion {
  MC_UNDEF = 0,
  MC_B1_7 = 1,
  MC_B1_8 = 2,
  MC_1_0 = 3,
  MC_1_1 = 4,
  MC_1_2 = 5,
  MC_1_3 = 6,
  MC_1_4 = 7,
  MC_1_5 = 8,
  MC_1_6 = 9,
  MC_1_7 = 10,
  MC_1_8 = 11,
  MC_1_9 = 12,
  MC_1_10 = 13,
  MC_1_11 = 14,
  MC_1_12 = 15,
  MC_1_13 = 16,
  MC_1_14 = 17,
  MC_1_15 = 18,
  MC_1_16_1 = 19,
  MC_1_16 = 20,
  MC_1_17 = 21,
  MC_1_18 = 22,
  MC_1_19_2 = 23,
  MC_1_19 = 24,
  MC_1_20 = 25,
  MC_1_21_1 = 26,
  MC_1_21_3 = 27,
  MC_1_21_WD = 28,
}

export enum Dimension {
  NETHER = -1,
  OVERWORLD = 0,
  END = 1,
}

export enum StructureType {
  Feature = 0,
  Desert_Pyramid = 1,
  Jungle_Temple = 2,
  Swamp_Hut = 3,
  Igloo = 4,
  Village = 5,
  Ocean_Ruin = 6,
  Shipwreck = 7,
  Monument = 8,
  Mansion = 9,
  Outpost = 10,
  Ruined_Portal = 11,
  Ruined_Portal_N = 12,
  Ancient_City = 13,
  Treasure = 14,
  Mineshaft = 15,
  Desert_Well = 16,
  Geode = 17,
  Fortress = 18,
  Bastion = 19,
  End_City = 20,
  End_Gateway = 21,
  End_Island = 22,
  Trail_Ruins = 23,
  Trial_Chambers = 24,
}

export interface Point2D {
  x: number;
  z: number;
}

export interface StructureResult extends Point2D {
  type: StructureType;
}

export type TileScale = 1 | 4 | 16 | 64 | 256;
