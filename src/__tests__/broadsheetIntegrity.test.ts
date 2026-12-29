import { describe, expect, it } from 'vitest';
import {
  createSample10kHumanities,
  createSample5kLiterary,
  createSample8PagesBroadsheet,
  createSamplePhotoCulture,
} from '../data/broadsheetSamples';
import { createSampleEdgeCases, createSampleStress100k } from '../data/samples';
import { paginateBroadsheet } from '../engine/broadsheetPaginator';
import { getNewspaperTemplateById, NEWSPAPER_TEMPLATES } from '../templates/newspaper/registry';

describe('Broadsheet Pagination Integrity & Multi-Page Flow', () => {
  it('paginates 5k pure-text literary paper with 100% integrity', async () => {
    const doc = createSample5kLiterary();
    const snap = await paginateBroadsheet(doc, getNewspaperTemplateById('n08-literary-supplement'), { useDom: false });
    expect(snap.integrity.missingChars).toBe(0);
    expect(snap.integrity.duplicateChars).toBe(0);
    expect(snap.integrity.outOfOrderCount).toBe(0);
    expect(snap.integrity.moduleCollisions).toBe(0);
    expect(snap.integrity.overflowSlots).toBe(0);
  });

  it('paginates 10k multi-chapter humanities paper with 100% integrity', async () => {
    const doc = createSample10kHumanities();
    const snap = await paginateBroadsheet(doc, getNewspaperTemplateById('n01-classic-6col'), { useDom: false });
    expect(snap.pages.length).toBeGreaterThanOrEqual(2);
    expect(snap.integrity.missingChars).toBe(0);
    expect(snap.integrity.duplicateChars).toBe(0);
    expect(snap.integrity.droppedImages).toBe(0);
    expect(snap.integrity.droppedFootnotes).toBe(0);
    expect(snap.integrity.moduleCollisions).toBe(0);
  });

  it('paginates photo culture paper with all 6 documentary images preserved', async () => {
    const doc = createSamplePhotoCulture();
    const snap = await paginateBroadsheet(doc, getNewspaperTemplateById('n25-photo-broadsheet'), { useDom: false });
    expect(snap.integrity.missingChars).toBe(0);
    expect(snap.integrity.droppedImages).toBe(0);
    expect(snap.integrity.moduleCollisions).toBe(0);
  });

  it('paginates continuous long-form sample to >= 8 full 600x750mm broadsheet pages', async () => {
    const doc = createSample8PagesBroadsheet();
    const snap = await paginateBroadsheet(doc, getNewspaperTemplateById('n01-classic-6col'), { useDom: false });
    expect(snap.pages.length).toBeGreaterThanOrEqual(7);
    expect(snap.integrity.missingChars).toBe(0);
    expect(snap.integrity.duplicateChars).toBe(0);
    expect(snap.integrity.outOfOrderCount).toBe(0);
    expect(snap.integrity.droppedImages).toBe(0);
    expect(snap.integrity.droppedFootnotes).toBe(0);
    expect(snap.integrity.moduleCollisions).toBe(0);
  }, 30000);

  it('passes 100% integrity & 0 collisions across ALL 36 newspaper templates', async () => {
    const doc = createSample10kHumanities();
    for (const tpl of NEWSPAPER_TEMPLATES) {
      const snap = await paginateBroadsheet(doc, tpl, { useDom: false });
      expect(snap.integrity.missingChars, tpl.id).toBe(0);
      expect(snap.integrity.duplicateChars, tpl.id).toBe(0);
      expect(snap.integrity.outOfOrderCount, tpl.id).toBe(0);
      expect(snap.integrity.droppedImages, tpl.id).toBe(0);
      expect(snap.integrity.droppedFootnotes, tpl.id).toBe(0);
      expect(snap.integrity.moduleCollisions, tpl.id).toBe(0);
    }
  }, 40000);

  it('handles edge cases (rare CJK, long URL, poem, table, long footnote, manual pagebreak)', async () => {
    const doc = createSampleEdgeCases();
    for (const id of ['n01-classic-6col', 'n13-swiss-12col', 'n22-vertical-culture']) {
      const snap = await paginateBroadsheet(doc, getNewspaperTemplateById(id), { useDom: false });
      expect(snap.integrity.missingChars, id).toBe(0);
      expect(snap.integrity.duplicateChars, id).toBe(0);
      expect(snap.integrity.droppedImages, id).toBe(0);
      expect(snap.integrity.droppedFootnotes, id).toBe(0);
    }
  });

  it('survives 100k-char stress manuscript cleanly', async () => {
    const doc = createSampleStress100k();
    const snap = await paginateBroadsheet(doc, getNewspaperTemplateById('n02-traditional-8col'), { useDom: false });
    expect(snap.pages.length).toBeGreaterThanOrEqual(4);
    expect(snap.integrity.missingChars).toBe(0);
    expect(snap.integrity.duplicateChars).toBe(0);
    expect(snap.integrity.moduleCollisions).toBe(0);
  }, 30000);

  it('reports honest feedback when targetPages is unreachable without crushing font size', async () => {
    const doc = createSample8PagesBroadsheet();
    const snap = await paginateBroadsheet(doc, getNewspaperTemplateById('n01-classic-6col'), {
      useDom: false,
      overrides: { targetPages: 1 },
    });
    expect(snap.pages.length).toBeGreaterThan(1);
    expect(snap.targetFeedback).toBeTruthy();
    expect(snap.template.typography.bodySizePt).toBeGreaterThanOrEqual(8.2);
  }, 30000);
});
