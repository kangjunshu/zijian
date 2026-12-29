export const NEWSPAPER_SCHEMA_VERSION = 2 as const;

export type BroadsheetFormatId =
  | 'oversize-600x750'
  | 'broadsheet-ref'
  | 'a2'
  | 'a1'
  | 'a0'
  | 'custom';

export interface BroadsheetFormatSpec {
  id: BroadsheetFormatId;
  label: string;
  widthMm: number;
  heightMm: number;
  note: string;
}

export const BROADSHEET_FORMAT_DISCLAIMER =
  '报纸实际规格因地区和出版机构而异，以上尺寸仅作常见出版参考，并非全球统一标准。';

export const BROADSHEET_FORMATS: Record<Exclude<BroadsheetFormatId, 'custom'>, BroadsheetFormatSpec> = {
  'oversize-600x750': {
    id: 'oversize-600x750',
    label: '超大开本（600×750mm）',
    widthMm: 600,
    heightMm: 750,
    note: '默认自定义超大报纸版面，适合人文专题与展览报刊',
  },
  'broadsheet-ref': {
    id: 'broadsheet-ref',
    label: '大报参考规格（375×600mm）',
    widthMm: 375,
    heightMm: 600,
    note: '常见对开/大报尺寸参考范围',
  },
  a2: {
    id: 'a2',
    label: 'A2（420×594mm）',
    widthMm: 420,
    heightMm: 594,
    note: 'ISO A2 国际纸张规格',
  },
  a1: {
    id: 'a1',
    label: 'A1（594×841mm）',
    widthMm: 594,
    heightMm: 841,
    note: 'ISO A1 大幅海报/特刊规格',
  },
  a0: {
    id: 'a0',
    label: 'A0（841×1189mm）',
    widthMm: 841,
    heightMm: 1189,
    note: 'ISO A0 超大幅展览报规格',
  },
};

export type NewspaperSeriesId =
  | 'classic'
  | 'humanities'
  | 'swiss'
  | 'oriental'
  | 'visual'
  | 'experimental';

export type NewspaperColumnCount = 4 | 5 | 6 | 7 | 8 | 10 | 12;

export type PageRole =
  | 'frontPage'
  | 'bodyPage'
  | 'chapterPage'
  | 'photoPage'
  | 'closingPage';

export type ModuleKind =
  | 'masthead'
  | 'folioBar'
  | 'headline'
  | 'heroMedia'
  | 'pullQuote'
  | 'auxRail'
  | 'textFlow'
  | 'colophon';

export interface ModuleZone {
  id: string;
  kind: ModuleKind;
  /** 0-based starting column index */
  colStart: number;
  /** number of grid columns spanned */
  colSpan: number;
  /** vertical start fraction of usable content height [0..1] (for non-fixed bars) */
  yStart: number;
  /** vertical height fraction of usable content height [0..1] */
  ySpan: number;
  /** number of text columns inside this zone (defaults to colSpan for textFlow when horizontal) */
  subCols?: number;
  /** writing mode for this module zone */
  writingMode?: 'horizontal-tb' | 'vertical-rl';
  /** tiered vertical-rl rows (classic eastern newspapers split pages into 2-3 horizontal tiers of vertical text) */
  verticalTiers?: number;
  /** optional visual style hint */
  style?: 'rule-box' | 'shaded' | 'bordered' | 'plain' | 'accent-top' | 'caption-side';
}

export interface PageBlueprint {
  role: PageRole;
  label: string;
  zones: ModuleZone[];
}

export interface BroadsheetGridSpec {
  columns: NewspaperColumnCount;
  /** Relative width weights per column; length MUST match `columns` */
  trackRatios: number[];
  gutterMm: number;
  marginsMm: {
    top: number;
    bottom: number;
    inner: number;
    outer: number;
  };
  baselineMm: number;
  columnRule: 'hairline' | 'double' | 'dotted' | 'accent' | 'none';
  sectionRule: 'heavy-double' | 'heavy-single' | 'thin' | 'none';
}

export interface NewspaperPalette {
  id: string;
  label: string;
  paper: string;
  surface: string;
  ink: string;
  muted: string;
  rule: string;
  accent: string;
}

export interface NewspaperTypography {
  bodyFontId: string;
  headingFontId: string;
  metaFontId: string;
  bodySizePt: number;
  lineHeight: number;
  letterSpacingEm: number;
  paragraphGapEm: number;
  indentEm: number;
  textAlign: 'justify' | 'left';
  leadTitlePt: number;
  sectionTitlePt: number;
  deckPt: number;
  pullQuotePt: number;
  metaPt: number;
  headingWeight: 400 | 500 | 600 | 700;
  bodyWeight: 400 | 500;
  dropCapLines: 0 | 2 | 3;
}

export type MastheadStyle =
  | 'classic-double-rule'
  | 'modern-bar'
  | 'swiss-flush'
  | 'eastern-vertical'
  | 'editorial-minimal'
  | 'boxed-press'
  | 'heavy-block'
  | 'salmon-ledger';

export type HeadlineTreatment =
  | 'top-span'
  | 'left-anchor'
  | 'stacked-serif'
  | 'oversized-grotesk'
  | 'vertical-right'
  | 'ruled-band'
  | 'asymmetric-step'
  | 'framed-banner';

export interface NewspaperTemplate {
  schemaVersion: number;
  id: string;
  number: string; // '01'..'36'
  name: string;
  series: NewspaperSeriesId;
  seriesLabel: string;
  summary: string;
  defaultFormat: Exclude<BroadsheetFormatId, 'custom'>;
  defaultOrientation: 'portrait' | 'landscape';
  writingMode: 'horizontal-tb' | 'vertical-rl' | 'mixed';
  pageDirection: 'ltr' | 'rtl';
  grid: BroadsheetGridSpec;
  typography: NewspaperTypography;
  mastheadStyle: MastheadStyle;
  headlineTreatment: HeadlineTreatment;
  palette: NewspaperPalette;
  blueprints: Record<PageRole, PageBlueprint>;
  tags: string[];
  randomBounds: {
    allowedColumns: NewspaperColumnCount[];
    bodySizePt: [number, number];
    lineHeight: [number, number];
    allowedBodyFonts: string[];
    allowedHeadingFonts: string[];
    allowedPalettes: NewspaperPalette[];
    marginScale: [number, number];
  };
}

export interface NewspaperOverrides {
  formatId?: BroadsheetFormatId;
  customWidthMm?: number;
  customHeightMm?: number;
  orientation?: 'portrait' | 'landscape';
  columns?: NewspaperColumnCount;
  gutterMm?: number;
  marginsMm?: Partial<BroadsheetGridSpec['marginsMm']>;
  columnRule?: BroadsheetGridSpec['columnRule'];
  sectionRule?: BroadsheetGridSpec['sectionRule'];
  typography?: Partial<NewspaperTypography>;
  palette?: NewspaperPalette;
  mastheadStyle?: MastheadStyle;
  headlineTreatment?: HeadlineTreatment;
  /** Optional user-requested target page count; null = natural flow */
  targetPages?: number | null;
  /** Per-page blueprint variation index (used by single-page randomizer!) */
  pageVariantOverrides?: Record<number, number>;
  /** Custom masthead nameplate override (empty uses manuscript title/series) */
  nameplate?: string;
  editionLabel?: string;
}

export function resolveNewspaperSize(
  template: NewspaperTemplate,
  overrides?: NewspaperOverrides
): BroadsheetFormatSpec {
  const formatId = overrides?.formatId ?? template.defaultFormat;
  const orientation = overrides?.orientation ?? template.defaultOrientation;
  let base: BroadsheetFormatSpec;
  if (formatId === 'custom' && overrides?.customWidthMm && overrides?.customHeightMm) {
    const w = Math.max(200, Math.min(1200, overrides.customWidthMm));
    const h = Math.max(260, Math.min(1500, overrides.customHeightMm));
    base = {
      id: 'custom',
      label: `自定义（${w}×${h}mm）`,
      widthMm: w,
      heightMm: h,
      note: '用户自定义物理开本',
    };
  } else {
    base = BROADSHEET_FORMATS[formatId === 'custom' ? template.defaultFormat : formatId];
  }
  const wantLandscape = orientation === 'landscape';
  const w = wantLandscape ? Math.max(base.widthMm, base.heightMm) : Math.min(base.widthMm, base.heightMm);
  const h = wantLandscape ? Math.min(base.widthMm, base.heightMm) : Math.max(base.widthMm, base.heightMm);
  return { ...base, widthMm: w, heightMm: h };
}

export function normalizeTrackRatios(columns: number, existing?: number[]): number[] {
  if (existing && existing.length === columns && existing.every(v => v > 0)) {
    return existing;
  }
  return Array.from({ length: columns }, () => 1);
}

export function resolveNewspaperTemplate(
  base: NewspaperTemplate,
  overrides?: NewspaperOverrides
): { config: NewspaperTemplate; size: BroadsheetFormatSpec } {
  const size = resolveNewspaperSize(base, overrides);
  const columns = overrides?.columns ?? base.grid.columns;
  const trackRatios =
    overrides?.columns && overrides.columns !== base.grid.columns
      ? Array.from({ length: columns }, () => 1)
      : normalizeTrackRatios(columns, base.grid.trackRatios);

  const config: NewspaperTemplate = {
    ...base,
    grid: {
      ...base.grid,
      columns,
      trackRatios,
      gutterMm: overrides?.gutterMm ?? base.grid.gutterMm,
      marginsMm: {
        ...base.grid.marginsMm,
        ...(overrides?.marginsMm || {}),
      },
      columnRule: overrides?.columnRule ?? base.grid.columnRule,
      sectionRule: overrides?.sectionRule ?? base.grid.sectionRule,
    },
    typography: {
      ...base.typography,
      ...(overrides?.typography || {}),
    },
    palette: overrides?.palette ? { ...overrides.palette } : base.palette,
    mastheadStyle: overrides?.mastheadStyle ?? base.mastheadStyle,
    headlineTreatment: overrides?.headlineTreatment ?? base.headlineTreatment,
  };

  return { config, size };
}

export const NEWSPAPER_PALETTES: NewspaperPalette[] = [
  { id: 'newsprint-ivory', label: '新闻纸暖灰', paper: '#f5f2ea', surface: '#ebe6da', ink: '#171614', muted: '#57524a', rule: '#bfb8aa', accent: '#8e2b20' },
  { id: 'classic-white', label: '胶版素白', paper: '#faf9f5', surface: '#efefea', ink: '#141413', muted: '#53524f', rule: '#c9c6be', accent: '#1d3c58' },
  { id: 'salmon-ft', label: '粉鲑财经纸', paper: '#f4dfd0', surface: '#e9cfbd', ink: '#1b1411', muted: '#5f4d43', rule: '#c7aa97', accent: '#8c2320' },
  { id: 'pure-broadsheet', label: '纯黑白印', paper: '#ffffff', surface: '#f1f1f0', ink: '#0e0e0e', muted: '#4f4f4d', rule: '#c6c6c4', accent: '#0e0e0e' },
  { id: 'slate-journal', label: '青灰学刊纸', paper: '#f2f4f3', surface: '#e5e9e8', ink: '#161f22', muted: '#515f63', rule: '#bcc6c8', accent: '#1f4e5f' },
  { id: 'rice-literary', label: '宣黄副刊纸', paper: '#f3eddf', surface: '#e8dec8', ink: '#201a12', muted: '#615442', rule: '#c8b99c', accent: '#7b2c22' },
];
