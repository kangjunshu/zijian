import { describe, expect, it } from 'vitest';
import { resolvePageBlueprint } from '../engine/broadsheetGrid';
import {
  NEWSPAPER_SERIES,
  NEWSPAPER_TEMPLATES,
  newspaperStructuralSignature,
} from '../templates/newspaper/registry';
import { BROADSHEET_FORMATS } from '../templates/newspaperSchema';

describe('Broadsheet Template Registry (36 unique newspaper layouts)', () => {
  it('has exactly 36 unique templates across 6 series (6 each)', () => {
    expect(NEWSPAPER_TEMPLATES.length).toBe(36);
    expect(new Set(NEWSPAPER_TEMPLATES.map(t => t.id)).size).toBe(36);
    expect(new Set(NEWSPAPER_TEMPLATES.map(t => t.number)).size).toBe(36);
    for (const s of NEWSPAPER_SERIES.filter(x => x.id !== 'all')) {
      expect(s.count, s.id).toBe(6);
    }
  });

  it('guarantees zero structural duplicates (no color-only clones)', () => {
    const seen = new Map<string, string>();
    const dupes: string[] = [];
    for (const t of NEWSPAPER_TEMPLATES) {
      const sig = newspaperStructuralSignature(t);
      if (seen.has(sig)) dupes.push(`${seen.get(sig)} === ${t.id}`);
      else seen.set(sig, t.id);
    }
    expect(dupes).toEqual([]);
  });

  it('defaults to 600x750mm oversize format and passes zero AABB collisions on all 180 page blueprints', () => {
    const roles = ['frontPage', 'bodyPage', 'chapterPage', 'photoPage', 'closingPage'] as const;
    const collisionErrors: string[] = [];

    for (const t of NEWSPAPER_TEMPLATES) {
      expect(t.defaultFormat).toBe('oversize-600x750');
      const base = BROADSHEET_FORMATS[t.defaultFormat];
      const size = t.defaultOrientation === 'landscape'
        ? { ...base, widthMm: base.heightMm, heightMm: base.widthMm }
        : base;

      for (const role of roles) {
        expect(t.blueprints[role]?.zones.length, `${t.id}.${role}`).toBeGreaterThan(0);
        const geo = resolvePageBlueprint(t.blueprints[role], size, t.grid, {
          side: 'recto',
          hasImage: true,
          hasQuote: true,
          hasAuxContent: true,
          hasColophon: role === 'closingPage',
          hasHeadline: role === 'frontPage' || role === 'chapterPage',
          isVerticalPage: t.writingMode === 'vertical-rl',
        });
        if (geo.collisions.length > 0) {
          collisionErrors.push(`${t.id}.${role}: ${geo.collisions.map(c => c.message).join('; ')}`);
        }
      }
    }
    expect(collisionErrors).toEqual([]);
  });
});
