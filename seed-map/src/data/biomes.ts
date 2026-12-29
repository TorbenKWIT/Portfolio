import { Dimension, MCVersion } from '../types.ts';

export interface VersionOption {
  value: MCVersion;
  label: string;
}

export const VERSION_OPTIONS: VersionOption[] = [
  { value: MCVersion.MC_1_21_WD, label: 'Java 1.21.4+' },
  { value: MCVersion.MC_1_21_3, label: 'Java 1.21.3' },
  { value: MCVersion.MC_1_21_1, label: 'Java 1.21.1' },
  { value: MCVersion.MC_1_20, label: 'Java 1.20' },
  { value: MCVersion.MC_1_19, label: 'Java 1.19' },
  { value: MCVersion.MC_1_18, label: 'Java 1.18' },
  { value: MCVersion.MC_1_17, label: 'Java 1.17' },
  { value: MCVersion.MC_1_16, label: 'Java 1.16' },
  { value: MCVersion.MC_1_14, label: 'Java 1.14' },
  { value: MCVersion.MC_1_12, label: 'Java 1.12' },
];

export interface DimensionOption {
  value: Dimension;
  label: string;
}

export const DIMENSION_OPTIONS: DimensionOption[] = [
  { value: Dimension.OVERWORLD, label: 'Overworld' },
  { value: Dimension.NETHER, label: 'The Nether' },
  { value: Dimension.END, label: 'The End' },
];

export function formatBiomeName(raw: string): string {
  if (!raw || raw === 'unknown') {
    return 'Unknown';
  }
  return raw
    .split('_')
    .map((part) => (part.length > 0 ? part[0].toUpperCase() + part.slice(1) : part))
    .join(' ');
}
