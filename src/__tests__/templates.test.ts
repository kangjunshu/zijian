import { describe, expect, it } from 'vitest';
import {
  TEMPLATES,
  getLongFormTemplates,
  structuralSignature,
} from '../templates/registry';

describe('Template Registry (36 independent layouts)', () => {
  it('contains exactly 36 templates with unique IDs and numbers', () => {
    expect(TEMPLATES.length).toBe(36);
    const ids = new Set(TEMPLATES.map(t => t.id));
    const nums = new Set(TEMPLATES.map(t => t.number));
    expect(ids.size).toBe(36);
    expect(nums.size).toBe(36);
  });

  it('has at least 24 long-form multi-page templates', () => {
    const longForm = getLongFormTemplates();
    expect(longForm.length).toBeGreaterThanOrEqual(24);
  });

  it('ensures no two templates share the exact same structural signature (no color-only clones)', () => {
    const seen = new Map<string, string>();
    const dupes: string[] = [];
    for (const t of TEMPLATES) {
      const sig = structuralSignature(t);
      if (seen.has(sig)) {
        dupes.push(`${seen.get(sig)} === ${t.id} (${sig})`);
      } else {
        seen.set(sig, t.id);
      }
    }
    expect(dupes).toEqual([]);
  });

  it('includes both traditional and modern vertical-rl templates', () => {
    const vertical = TEMPLATES.filter(t => t.writingMode === 'vertical-rl');
    expect(vertical.length).toBeGreaterThanOrEqual(2);
    expect(vertical.every(t => t.capabilities.vertical)).toBe(true);
  });
});
