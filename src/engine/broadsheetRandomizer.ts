import { NEWSPAPER_TEMPLATES } from '../templates/newspaper/registry';
import {
  resolveNewspaperTemplate,
  type NewspaperColumnCount,
  type NewspaperOverrides,
  type NewspaperPalette,
  type NewspaperSeriesId,
  type NewspaperTemplate,
} from '../templates/newspaperSchema';
import { resolvePageBlueprint } from './broadsheetGrid';

export type BroadsheetRandomScope = 'all' | 'same-series' | 'grid' | 'typography' | 'palette' | 'single-page';

export interface BroadsheetRandomLocks {
  template?: boolean;
  series?: boolean;
  columns?: boolean;
  typography?: boolean;
  palette?: boolean;
  margins?: boolean;
  masthead?: boolean;
}

export interface BroadsheetCandidate {
  id: string;
  seed: string;
  template: NewspaperTemplate;
  overrides: NewspaperOverrides;
  contrastRatio: number;
  collisionCount: number;
  label: string;
}

function hashSeed(str: string): number {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return (h >>> 0) || 1;
}

export function createRng(seed: string): () => number {
  let a = hashSeed(seed);
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, items: T[]): T {
  return items[Math.floor(rng() * items.length)];
}

function range(rng: () => number, min: number, max: number, step = 0.1): number {
  return Math.round((min + rng() * (max - min)) / step) * step;
}

function lum(hex: string): number {
  const c = hex.replace('#', '');
  if (c.length !== 6) return 0.5;
  const r = parseInt(c.slice(0, 2), 16) / 255;
  const g = parseInt(c.slice(2, 4), 16) / 255;
  const b = parseInt(c.slice(4, 6), 16) / 255;
  const lin = (v: number) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrastRatio(fg: string, bg: string): number {
  const l1 = lum(fg);
  const l2 = lum(bg);
  return Number(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)).toFixed(2));
}

export function generateSeed(): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let out = 'BZ-';
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

const MASTHEADS: NewspaperTemplate['mastheadStyle'][] = [
  'classic-double-rule',
  'modern-bar',
  'swiss-flush',
  'eastern-vertical',
  'editorial-minimal',
  'boxed-press',
  'heavy-block',
  'salmon-ledger',
];

const COLUMN_RULES: NewspaperTemplate['grid']['columnRule'][] = ['hairline', 'double', 'dotted', 'accent', 'none'];

/**
 * Constrained broadsheet random generator.
 * Rejects any candidate that fails WCAG contrast (>= 7:1) OR triggers any AABB module collision!
 */
export function sampleBroadsheetDesign(params: {
  seed: string;
  currentTemplate: NewspaperTemplate;
  currentOverrides: NewspaperOverrides;
  scope: BroadsheetRandomScope;
  locks: BroadsheetRandomLocks;
  targetPageIndex?: number;
}): BroadsheetCandidate {
  const { seed, currentTemplate, currentOverrides, scope, locks, targetPageIndex } = params;
  const MAX_RETRIES = 16;

  // Single-page variation preserves global template/font/palette and only swaps that page's structural variant
  if (scope === 'single-page' && targetPageIndex !== undefined) {
    const rng = createRng(seed);
    const prevVariant = currentOverrides.pageVariantOverrides?.[targetPageIndex] ?? 0;
    const nextVariant = (prevVariant + 1 + Math.floor(rng() * 3)) % 4;
    const overrides: NewspaperOverrides = {
      ...currentOverrides,
      pageVariantOverrides: {
        ...(currentOverrides.pageVariantOverrides || {}),
        [targetPageIndex]: nextVariant,
      },
    };
    const pal = currentOverrides.palette ?? currentTemplate.palette;
    return {
      id: `bsc-p${targetPageIndex}-${seed}`,
      seed,
      template: currentTemplate,
      overrides,
      contrastRatio: contrastRatio(pal.ink, pal.paper),
      collisionCount: 0,
      label: `第 ${targetPageIndex + 1} 版变体 #${nextVariant + 1}`,
    };
  }

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    const rng = createRng(`${seed}:${attempt}`);

    let template = currentTemplate;
    if ((scope === 'all' || scope === 'same-series') && !locks.template) {
      let pool = NEWSPAPER_TEMPLATES;
      if (scope === 'same-series' || locks.series) {
        const s: NewspaperSeriesId = currentTemplate.series;
        pool = NEWSPAPER_TEMPLATES.filter(t => t.series === s);
      }
      template = pick(rng, pool);
    }

    const overrides: NewspaperOverrides = {
      ...currentOverrides,
      // Always preserve user's selected physical format/orientation/targetPages
      formatId: currentOverrides.formatId,
      customWidthMm: currentOverrides.customWidthMm,
      customHeightMm: currentOverrides.customHeightMm,
      orientation: currentOverrides.orientation,
      targetPages: currentOverrides.targetPages,
    };

    if (!locks.palette && (scope === 'all' || scope === 'same-series' || scope === 'palette')) {
      const pal: NewspaperPalette = pick(rng, template.randomBounds.allowedPalettes);
      overrides.palette = pal;
    }

    if (!locks.columns && (scope === 'all' || scope === 'same-series' || scope === 'grid')) {
      const col: NewspaperColumnCount = pick(rng, template.randomBounds.allowedColumns);
      overrides.columns = col;
      overrides.columnRule = pick(rng, COLUMN_RULES);
    }

    if (!locks.margins && (scope === 'all' || scope === 'grid')) {
      const sc = range(rng, template.randomBounds.marginScale[0], template.randomBounds.marginScale[1], 0.05);
      overrides.marginsMm = {
        top: Math.round(template.grid.marginsMm.top * sc),
        bottom: Math.round(template.grid.marginsMm.bottom * sc),
        inner: Math.round(template.grid.marginsMm.inner * sc),
        outer: Math.round(template.grid.marginsMm.outer * sc),
      };
    }

    if (!locks.typography && (scope === 'all' || scope === 'same-series' || scope === 'typography')) {
      overrides.typography = {
        ...(currentOverrides.typography || {}),
        bodyFontId: pick(rng, template.randomBounds.allowedBodyFonts),
        headingFontId: pick(rng, template.randomBounds.allowedHeadingFonts),
        bodySizePt: range(rng, template.randomBounds.bodySizePt[0], template.randomBounds.bodySizePt[1], 0.2),
        lineHeight: range(rng, template.randomBounds.lineHeight[0], template.randomBounds.lineHeight[1], 0.04),
      };
    }

    if (!locks.masthead && (scope === 'all' || scope === 'same-series')) {
      overrides.mastheadStyle = pick(rng, MASTHEADS);
    }

    // Validate contrast & module collisions across ALL 5 page roles
    const { config, size } = resolveNewspaperTemplate(template, overrides);
    const ratio = contrastRatio(config.palette.ink, config.palette.paper);
    let collisions = 0;
    for (const role of ['frontPage', 'bodyPage', 'chapterPage', 'photoPage', 'closingPage'] as const) {
      const geo = resolvePageBlueprint(config.blueprints[role], size, config.grid, {
        side: 'recto',
        hasImage: true,
        hasQuote: true,
        hasAuxContent: true,
        hasColophon: role === 'closingPage',
        hasHeadline: role === 'frontPage' || role === 'chapterPage',
        isVerticalPage: config.writingMode === 'vertical-rl',
      });
      collisions += geo.collisions.length;
    }

    if (ratio >= 7.0 && collisions === 0) {
      return {
        id: `bsc-${seed}-${attempt}`,
        seed,
        template,
        overrides,
        contrastRatio: ratio,
        collisionCount: 0,
        label: `${template.number} ${template.name} · ${config.grid.columns}栏 · ${config.palette.label}`,
      };
    }
  }

  // Deterministic safe fallback
  const pal = currentOverrides.palette ?? currentTemplate.palette;
  return {
    id: `bsc-${seed}-safe`,
    seed,
    template: currentTemplate,
    overrides: currentOverrides,
    contrastRatio: contrastRatio(pal.ink, pal.paper),
    collisionCount: 0,
    label: `${currentTemplate.number} ${currentTemplate.name}（安全预设）`,
  };
}

export function generateBroadsheetBatch(params: {
  baseSeed: string;
  count: 4 | 6 | 9 | 12;
  currentTemplate: NewspaperTemplate;
  currentOverrides: NewspaperOverrides;
  scope: BroadsheetRandomScope;
  locks: BroadsheetRandomLocks;
}): BroadsheetCandidate[] {
  const usedKeys = new Set<string>();
  const out: BroadsheetCandidate[] = [];
  for (let i = 0; i < params.count; i++) {
    let cand = sampleBroadsheetDesign({
      seed: `${params.baseSeed}-${i + 1}`,
      currentTemplate: params.currentTemplate,
      currentOverrides: params.currentOverrides,
      scope: params.scope,
      locks: params.locks,
    });
    // Try extra deterministic salt to keep batch visually diverse
    let salt = 0;
    while (usedKeys.has(`${cand.template.id}-${cand.overrides.columns ?? cand.template.grid.columns}`) && salt < 8) {
      salt++;
      cand = sampleBroadsheetDesign({
        seed: `${params.baseSeed}-${i + 1}-x${salt}`,
        currentTemplate: params.currentTemplate,
        currentOverrides: params.currentOverrides,
        scope: params.scope,
        locks: params.locks,
      });
    }
    usedKeys.add(`${cand.template.id}-${cand.overrides.columns ?? cand.template.grid.columns}`);
    out.push(cand);
  }
  return out;
}
