import { describe, expect, it } from 'vitest';
import {
  contrastRatio,
  generateBatchCandidates,
  sampleDesign,
} from '../engine/randomizer';
import { getTemplateById } from '../templates/registry';

describe('Constrained Seeded Randomizer', () => {
  const base = getTemplateById('t01-prose');

  it('is 100% deterministic for the same seed and locks', () => {
    const a = sampleDesign({
      seed: 'ZJ-FIX01',
      currentTemplate: base,
      currentOverrides: {},
      scope: 'all',
      locks: {},
      requireLongForm: true,
    });
    const b = sampleDesign({
      seed: 'ZJ-FIX01',
      currentTemplate: base,
      currentOverrides: {},
      scope: 'all',
      locks: {},
      requireLongForm: true,
    });
    expect(a.template.id).toBe(b.template.id);
    expect(a.overrides).toEqual(b.overrides);
  });

  it('respects locked attributes', () => {
    const customPal = { ...base.palette, id: 'locked-pal' };
    const res = sampleDesign({
      seed: 'ZJ-LOCK9',
      currentTemplate: base,
      currentOverrides: { palette: customPal },
      scope: 'all',
      locks: { template: true, palette: true, typography: true },
    });
    expect(res.template.id).toBe(base.id);
    expect(res.overrides.palette?.id).toBe('locked-pal');
    expect(res.overrides.typography).toBeUndefined();
  });

  it('enforces readable WCAG contrast (>= 7:1)', () => {
    const batch = generateBatchCandidates({
      baseSeed: 'ZJ-CONTRAST',
      count: 12,
      currentTemplate: base,
      currentOverrides: {},
      scope: 'all',
      locks: {},
      requireLongForm: true,
    });
    expect(batch.length).toBe(12);
    for (const c of batch) {
      const pal = c.overrides.palette ?? c.template.palette;
      expect(contrastRatio(pal.ink, pal.paper)).toBeGreaterThanOrEqual(7);
    }
  });

  it('generates exact requested batch counts (4/6/9/12)', () => {
    for (const count of [4, 6, 9, 12] as const) {
      const list = generateBatchCandidates({
        baseSeed: 'ZJ-B',
        count,
        currentTemplate: base,
        currentOverrides: {},
        scope: 'same-family',
        locks: {},
      });
      expect(list.length).toBe(count);
    }
  });
});
