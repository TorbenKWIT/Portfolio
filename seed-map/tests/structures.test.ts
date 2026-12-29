import { describe, expect, it } from 'vitest';
import { Dimension, MCVersion } from '../src/types.ts';
import { getAvailableFeatures, getDefaultEnabledFeatureIds } from '../src/data/structures.ts';

describe('structure filter registry', () => {
  it('gates Overworld structures accurately by Minecraft version', () => {
    const f112 = getAvailableFeatures(Dimension.OVERWORLD, MCVersion.MC_1_12).map((f) => f.id);
    expect(f112).toContain('village');
    expect(f112).toContain('stronghold');
    expect(f112).not.toContain('outpost');
    expect(f112).not.toContain('ancient_city');
    expect(f112).not.toContain('trial_chambers');

    const f119 = getAvailableFeatures(Dimension.OVERWORLD, MCVersion.MC_1_19).map((f) => f.id);
    expect(f119).toContain('ancient_city');
    expect(f119).toContain('outpost');
    expect(f119).not.toContain('trail_ruins');
    expect(f119).not.toContain('trial_chambers');

    const f121 = getAvailableFeatures(Dimension.OVERWORLD, MCVersion.MC_1_21_3).map((f) => f.id);
    expect(f121).toContain('trail_ruins');
    expect(f121).toContain('trial_chambers');
  });

  it('filters structures strictly by dimension', () => {
    const nether112 = getAvailableFeatures(Dimension.NETHER, MCVersion.MC_1_12).map((f) => f.id);
    expect(nether112).toEqual(['fortress']);

    const nether121 = getAvailableFeatures(Dimension.NETHER, MCVersion.MC_1_21_3).map((f) => f.id);
    expect(nether121).toEqual(['fortress', 'bastion', 'ruined_portal_nether']);

    const end121 = getAvailableFeatures(Dimension.END, MCVersion.MC_1_21_3).map((f) => f.id);
    expect(end121).toEqual(['end_city']);
  });

  it('provides sensible default enabled filters', () => {
    const defaults = getDefaultEnabledFeatureIds();
    expect(defaults.has('village')).toBe(true);
    expect(defaults.has('stronghold')).toBe(true);
    expect(defaults.has('fortress')).toBe(true);
    expect(defaults.has('end_city')).toBe(true);
    expect(defaults.has('mineshaft')).toBe(false);
    expect(defaults.has('slime')).toBe(false);
  });
});
