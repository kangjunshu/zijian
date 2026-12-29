import { describe, expect, it } from 'vitest';
import {
  createSampleBook30k,
  createSampleEdgeCases,
  createSampleEssay8p,
  createSampleIllustrated10k,
  createSampleShort300,
  createSampleStress100k,
} from '../data/samples';
import { paginateManuscript } from '../engine/paginator';
import { getLongFormTemplates, getTemplateById } from '../templates/registry';

describe('Pagination Content Integrity Gate', () => {
  it('preserves 100% of characters for 300-char short essay', async () => {
    const doc = createSampleShort300();
    const snap = await paginateManuscript(doc, getTemplateById('t01-prose'), { useDom: false });
    expect(snap.integrity.missingChars).toBe(0);
    expect(snap.integrity.duplicateChars).toBe(0);
    expect(snap.integrity.outOfOrderCount).toBe(0);
    expect(snap.integrity.droppedImages).toBe(0);
  });

  it('paginates 8-page essay across ALL 24+ long-form templates with zero data loss', async () => {
    const doc = createSampleEssay8p();
    const longTemplates = getLongFormTemplates();
    for (const tpl of longTemplates) {
      const snap = await paginateManuscript(doc, tpl, { useDom: false });
      const minPages = tpl.paginationMode === 'scroll' ? 1 : 5;
      expect(snap.pages.length, tpl.id).toBeGreaterThanOrEqual(minPages);
      expect(snap.integrity.missingChars, tpl.id).toBe(0);
      expect(snap.integrity.duplicateChars, tpl.id).toBe(0);
      expect(snap.integrity.outOfOrderCount, tpl.id).toBe(0);
      expect(snap.integrity.droppedImages, tpl.id).toBe(0);
      expect(snap.integrity.droppedFootnotes, tpl.id).toBe(0);
    }
  }, 30000);

  it('handles edge cases (rare CJK, long URL, poem, table, long footnote, manual pagebreak)', async () => {
    const doc = createSampleEdgeCases();
    const tplIds = ['t01-prose', 't12-reportage', 't14-vertical-classic', 't19-swiss-grid'];
    for (const id of tplIds) {
      const snap = await paginateManuscript(doc, getTemplateById(id), { useDom: false });
      expect(snap.integrity.missingChars, id).toBe(0);
      expect(snap.integrity.duplicateChars, id).toBe(0);
      expect(snap.integrity.outOfOrderCount, id).toBe(0);
      expect(snap.integrity.droppedImages, id).toBe(0);
      expect(snap.integrity.droppedFootnotes, id).toBe(0);
    }
  });

  it('handles 10k illustrated manuscript cleanly', async () => {
    const doc = createSampleIllustrated10k();
    const snap = await paginateManuscript(doc, getTemplateById('t07-lifestyle-mag'), { useDom: false });
    expect(snap.pages.length).toBeGreaterThanOrEqual(10);
    expect(snap.integrity.missingChars).toBe(0);
    expect(snap.integrity.duplicateChars).toBe(0);
    expect(snap.integrity.droppedImages).toBe(0);
    expect(snap.integrity.droppedFootnotes).toBe(0);
  });

  it('handles 30k multi-chapter manuscript cleanly', async () => {
    const doc = createSampleBook30k();
    const snap = await paginateManuscript(doc, getTemplateById('t03-novel'), { useDom: false });
    expect(snap.pages.length).toBeGreaterThanOrEqual(20);
    expect(snap.integrity.missingChars).toBe(0);
    expect(snap.integrity.duplicateChars).toBe(0);
    expect(snap.integrity.outOfOrderCount).toBe(0);
  }, 20000);

  it('survives 100k-char stress manuscript without loss or hang', async () => {
    const doc = createSampleStress100k();
    const snap = await paginateManuscript(doc, getTemplateById('t01-prose'), { useDom: false });
    expect(snap.pages.length).toBeGreaterThanOrEqual(60);
    expect(snap.integrity.missingChars).toBe(0);
    expect(snap.integrity.duplicateChars).toBe(0);
    expect(snap.integrity.outOfOrderCount).toBe(0);
  }, 30000);
});
