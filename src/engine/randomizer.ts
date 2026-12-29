import { TEMPLATES } from '../templates/registry';
import type { DesignOverrides, PaletteSpec, TemplateConfig, TemplateFamilyId } from '../templates/schema';

export type RandomScope = 'all' | 'same-family' | 'palette' | 'typography' | 'margins' | 'cover';

export interface RandomLocks {
  template?: boolean;
  family?: boolean;
  typography?: boolean;
  palette?: boolean;
  margins?: boolean;
  titleStyle?: boolean;
}

export interface RandomCandidate {
  id: string;
  seed: string;
  template: TemplateConfig;
  overrides: DesignOverrides;
  contrastRatio: number;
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

/** Deterministic mulberry32 PRNG */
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
  const n = min + rng() * (max - min);
  return Math.round(n / step) * step;
}

function hexToLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 0.5;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = hexToLuminance(fgHex);
  const l2 = hexToLuminance(bgHex);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return Number(((hi + 0.05) / (lo + 0.05)).toFixed(2));
}

export function generateSeed(): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let out = 'ZJ-';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

const SAFE_TITLE_STYLES: TemplateConfig['titleStyle'][] = [
  'quiet-serif',
  'centered-classic',
  'left-bar',
  'spanning-rule',
  'underline-minimal',
  'epigraph-lead',
  'numbered-index',
  'framed-box',
];

const SAFE_CHAPTER_OPENERS: TemplateConfig['chapterOpener'][] = [
  'sink-top',
  'rule-numbered',
  'asymmetric-left',
  'full-page-title',
];

export function sampleDesign(params: {
  seed: string;
  currentTemplate: TemplateConfig;
  currentOverrides: DesignOverrides;
  scope: RandomScope;
  locks: RandomLocks;
  requireLongForm?: boolean;
}): RandomCandidate {
  const { seed, currentTemplate, currentOverrides, scope, locks, requireLongForm } = params;
  const MAX_RETRIES = 12;

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    const rng = createRng(`${seed}:${attempt}`);

    // 1. Template selection
    let template = currentTemplate;
    if ((scope === 'all' || scope === 'same-family') && !locks.template) {
      let pool = TEMPLATES.filter(t => (!requireLongForm || t.capabilities.longForm));
      if (scope === 'same-family' || locks.family) {
        const fam: TemplateFamilyId = currentTemplate.family;
        const famPool = pool.filter(t => t.family === fam);
        if (famPool.length) pool = famPool;
      }
      template = pick(rng, pool);
    }

    const overrides: DesignOverrides = { ...currentOverrides };

    // 2. Palette
    let palette: PaletteSpec = currentOverrides.palette ?? template.palette;
    if (!locks.palette && (scope === 'all' || scope === 'same-family' || scope === 'palette')) {
      palette = pick(rng, template.randomBounds.allowedPalettes);
      overrides.palette = palette;
    }

    // 3. Typography
    if (!locks.typography && (scope === 'all' || scope === 'same-family' || scope === 'typography')) {
      const b = template.randomBounds;
      overrides.typography = {
        ...(currentOverrides.typography || {}),
        bodyFontId: pick(rng, b.allowedFonts),
        headingFontId: pick(rng, b.allowedHeadingFonts),
        bodySizePt: range(rng, b.bodySizePt[0], b.bodySizePt[1], 0.2),
        lineHeight: range(rng, b.lineHeight[0], b.lineHeight[1], 0.04),
      };
    }

    // 4. Margins
    if (!locks.margins && (scope === 'all' || scope === 'same-family' || scope === 'margins')) {
      const scale = range(rng, template.randomBounds.marginScale[0], template.randomBounds.marginScale[1], 0.02);
      overrides.margins = {
        top: Math.round(template.margins.top * scale),
        bottom: Math.round(template.margins.bottom * scale),
        inner: Math.round(template.margins.inner * scale),
        outer: Math.round(template.margins.outer * scale),
      };
    }

    // 5. Title & chapter opener (cover / rhythm)
    if (!locks.titleStyle && (scope === 'all' || scope === 'cover')) {
      if (template.writingMode === 'horizontal-tb') {
        overrides.titleStyle = pick(rng, SAFE_TITLE_STYLES);
        if (template.paginationMode === 'paged') {
          overrides.chapterOpener = pick(rng, SAFE_CHAPTER_OPENERS);
        }
      }
    }

    const ratio = contrastRatio(palette.ink, palette.paper);
    if (ratio >= 7.0) {
      return {
        id: `cand-${seed}-${attempt}`,
        seed,
        template,
        overrides,
        contrastRatio: ratio,
        label: `${template.number} ${template.name} · ${palette.label}`,
      };
    }
  }

  // Safe deterministic fallback if retries exhausted
  return {
    id: `cand-${seed}-safe`,
    seed,
    template: currentTemplate,
    overrides: currentOverrides,
    contrastRatio: contrastRatio(currentTemplate.palette.ink, currentTemplate.palette.paper),
    label: `${currentTemplate.number} ${currentTemplate.name}（安全预设）`,
  };
}

export function generateBatchCandidates(params: {
  baseSeed: string;
  count: 4 | 6 | 9 | 12;
  currentTemplate: TemplateConfig;
  currentOverrides: DesignOverrides;
  scope: RandomScope;
  locks: RandomLocks;
  requireLongForm?: boolean;
}): RandomCandidate[] {
  const results: RandomCandidate[] = [];
  for (let i = 0; i < params.count; i++) {
    results.push(
      sampleDesign({
        seed: `${params.baseSeed}-${i + 1}`,
        currentTemplate: params.currentTemplate,
        currentOverrides: params.currentOverrides,
        scope: params.scope,
        locks: params.locks,
        requireLongForm: params.requireLongForm,
      })
    );
  }
  return results;
}
