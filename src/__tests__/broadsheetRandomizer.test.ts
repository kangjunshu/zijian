import { describe, expect, it } from 'vitest';
import {
  contrastRatio,
  generateBroadsheetBatch,
  sampleBroadsheetDesign,
} from '../engine/broadsheetRandomizer';
import { computeBroadsheetRasterPlan } from '../export/broadsheetImageExport';
import { getNewspaperTemplateById } from '../templates/newspaper/registry';

describe('Broadsheet Constrained Randomizer & High-DPI Math', () => {
  const base = getNewspaperTemplateById('n01-classic-6col');

  it('produces deterministic output for identical seed', () => {
    const a = sampleBroadsheetDesign({ seed: 'BZ-FIX1', currentTemplate: base, currentOverrides: {}, scope: 'all', locks: {} });
    const b = sampleBroadsheetDesign({ seed: 'BZ-FIX1', currentTemplate: base, currentOverrides: {}, scope: 'all', locks: {} });
    expect(a.template.id).toBe(b.template.id);
    expect(a.overrides).toEqual(b.overrides);
  });

  it('generates 12 diverse candidates with 0 collisions and WCAG contrast >= 7:1', () => {
    const batch = generateBroadsheetBatch({
      baseSeed: 'BZ-12PACK',
      count: 12,
      currentTemplate: base,
      currentOverrides: {},
      scope: 'all',
      locks: {},
    });
    expect(batch.length).toBe(12);
    for (const c of batch) {
      expect(c.collisionCount).toBe(0);
      const pal = c.overrides.palette ?? c.template.palette;
      expect(contrastRatio(pal.ink, pal.paper)).toBeGreaterThanOrEqual(7.0);
    }
  });

  it('single-page randomizer only mutates target page variant override', () => {
    const res = sampleBroadsheetDesign({
      seed: 'BZ-P2',
      currentTemplate: base,
      currentOverrides: { formatId: 'oversize-600x750' },
      scope: 'single-page',
      locks: {},
      targetPageIndex: 1,
    });
    expect(res.template.id).toBe(base.id);
    expect(res.overrides.pageVariantOverrides?.[1]).toBeDefined();
    expect(res.overrides.pageVariantOverrides?.[0]).toBeUndefined();
  });

  it('calculates exact 600x750mm @ 300 DPI pixel dimensions (7087 x 8858 px)', () => {
    const plan = computeBroadsheetRasterPlan(600, 750, 300);
    expect(plan.targetWidthPx).toBe(7087);
    expect(plan.targetHeightPx).toBe(8858);
    expect(plan.needsTiling).toBe(true);
  });
});
