export const TEMPLATE_SCHEMA_VERSION = 1 as const;

export type TemplateFamilyId =
  | 'literary'
  | 'magazine'
  | 'oriental'
  | 'modern'
  | 'digital'
  | 'visual';

export type PaperPresetId =
  | 'a5'
  | 'a4'
  | 'b5'
  | 'd32'
  | 'bunko'
  | 'square200'
  | 'mobile-long'
  | 'card-4x5'
  | 'custom';

export interface PaperSize {
  id: PaperPresetId;
  label: string;
  widthMm: number;
  heightMm: number;
}

export const PAPER_PRESETS: Record<Exclude<PaperPresetId, 'custom'>, PaperSize> = {
  a5: { id: 'a5', label: 'A5 书籍（148×210mm）', widthMm: 148, heightMm: 210 },
  a4: { id: 'a4', label: 'A4 杂志/报告（210×297mm）', widthMm: 210, heightMm: 297 },
  b5: { id: 'b5', label: 'B5 期刊（176×250mm）', widthMm: 176, heightMm: 250 },
  d32: { id: 'd32', label: '大 32 开（140×203mm）', widthMm: 140, heightMm: 203 },
  bunko: { id: 'bunko', label: '口袋文库（105×148mm）', widthMm: 105, heightMm: 148 },
  square200: { id: 'square200', label: '正方画册（200×200mm）', widthMm: 200, heightMm: 200 },
  'mobile-long': { id: 'mobile-long', label: '手机长图/公众号（108×192mm）', widthMm: 108, heightMm: 192 },
  'card-4x5': { id: 'card-4x5', label: '阅读卡片（120×150mm）', widthMm: 120, heightMm: 150 },
};

export interface MarginsMm {
  top: number;
  bottom: number;
  inner: number;
  outer: number;
  gutterExtra: number; // Extra binding gutter
  bleed: number;
}

export type GridMode =
  | 'single'
  | 'literary-wide'
  | 'sidenote'
  | 'two-column'
  | 'swiss-grid'
  | 'bauhaus'
  | 'classical-frame'
  | 'letter'
  | 'qa'
  | 'poetry'
  | 'gallery'
  | 'cinema'
  | 'catalog'
  | 'academic'
  | 'card'
  | 'editorial-asym'
  | 'vertical-classic'
  | 'vertical-modern';

export type TitleStyle =
  | 'quiet-serif'
  | 'centered-classic'
  | 'left-bar'
  | 'spanning-rule'
  | 'oversized-grotesk'
  | 'geometric-block'
  | 'vertical-spine'
  | 'numbered-index'
  | 'epigraph-lead'
  | 'underline-minimal'
  | 'framed-box'
  | 'cinema-letterbox';

export type ChapterOpenerStyle =
  | 'none'
  | 'sink-top'
  | 'full-page-title'
  | 'rule-numbered'
  | 'vertical-band'
  | 'asymmetric-left';

export type FolioStyle =
  | 'bottom-center'
  | 'bottom-outer'
  | 'top-outer'
  | 'bottom-rule-pair'
  | 'side-vertical'
  | 'hidden';

export type RunningHeaderStyle =
  | 'none'
  | 'split-rule'
  | 'centered-small'
  | 'outer-meta'
  | 'index-tag'
  | 'vertical-title';

export type ImageStyle =
  | 'inline-framed'
  | 'inset-caption'
  | 'full-width'
  | 'cinema-235'
  | 'gallery-plate'
  | 'monochrome'
  | 'offset-grid';

export interface PaletteSpec {
  id: string;
  label: string;
  paper: string;
  surface: string;
  ink: string;
  muted: string;
  rule: string;
  accent: string;
}

export interface TypographySpec {
  bodyFontId: string;
  headingFontId: string;
  metaFontId: string;
  bodySizePt: number;
  lineHeight: number;
  letterSpacingEm: number;
  paragraphGapEm: number;
  indentEm: number;
  textAlign: 'justify' | 'left';
  headingScale: number;
  headingWeight: number;
  bodyWeight: number;
}

export interface FrontMatterConfig {
  cover: boolean;
  titlePage: boolean;
  preface: boolean;
  toc: boolean;
  afterword: boolean;
  colophon: boolean;
  coverCountsInFolio: boolean;
  chapterStartsNewPage: boolean;
}

export interface TemplateCapabilities {
  longForm: boolean;
  multiPage: boolean;
  vertical: boolean;
  pdf: boolean;
  image: boolean;
  wechat: boolean;
  epub: boolean;
  footnotes: boolean;
}

export interface TemplateConfig {
  schemaVersion: number;
  id: string;
  number: string; // '01' .. '36'
  name: string;
  family: TemplateFamilyId;
  familyLabel: string;
  summary: string;
  recommendedLength: string;
  gridMode: GridMode;
  writingMode: 'horizontal-tb' | 'vertical-rl';
  pageDirection: 'ltr' | 'rtl';
  paginationMode: 'paged' | 'scroll' | 'card';
  paperPreset: Exclude<PaperPresetId, 'custom'>;
  margins: MarginsMm;
  columns: 1 | 2;
  columnGapMm: number;
  mirroredMargins: boolean;
  typography: TypographySpec;
  titleStyle: TitleStyle;
  chapterOpener: ChapterOpenerStyle;
  runningHeader: RunningHeaderStyle;
  folioStyle: FolioStyle;
  imageStyle: ImageStyle;
  palette: PaletteSpec;
  frontMatter: FrontMatterConfig;
  capabilities: TemplateCapabilities;
  tags: string[];
  randomBounds: {
    bodySizePt: [number, number];
    lineHeight: [number, number];
    allowedFonts: string[];
    allowedHeadingFonts: string[];
    allowedPalettes: PaletteSpec[];
    marginScale: [number, number];
  };
}

export interface DesignOverrides {
  paperPreset?: PaperPresetId;
  customWidthMm?: number;
  customHeightMm?: number;
  margins?: Partial<MarginsMm>;
  mirroredMargins?: boolean;
  columns?: 1 | 2;
  typography?: Partial<TypographySpec>;
  palette?: PaletteSpec;
  frontMatter?: Partial<FrontMatterConfig>;
  showGuides?: boolean;
  folioStyle?: FolioStyle;
  runningHeader?: RunningHeaderStyle;
  titleStyle?: TitleStyle;
  chapterOpener?: ChapterOpenerStyle;
  imageStyle?: ImageStyle;
}

export function resolveTemplate(base: TemplateConfig, overrides?: DesignOverrides): {
  config: TemplateConfig;
  paper: PaperSize;
} {
  const merged: TemplateConfig = {
    ...base,
    margins: { ...base.margins, ...(overrides?.margins || {}) },
    mirroredMargins: overrides?.mirroredMargins ?? base.mirroredMargins,
    columns: overrides?.columns ?? base.columns,
    typography: { ...base.typography, ...(overrides?.typography || {}) },
    palette: overrides?.palette ? { ...overrides.palette } : base.palette,
    frontMatter: { ...base.frontMatter, ...(overrides?.frontMatter || {}) },
    folioStyle: overrides?.folioStyle ?? base.folioStyle,
    runningHeader: overrides?.runningHeader ?? base.runningHeader,
    titleStyle: overrides?.titleStyle ?? base.titleStyle,
    chapterOpener: overrides?.chapterOpener ?? base.chapterOpener,
    imageStyle: overrides?.imageStyle ?? base.imageStyle,
  };

  const presetId = overrides?.paperPreset ?? base.paperPreset;
  let paper: PaperSize;
  if (presetId === 'custom' && overrides?.customWidthMm && overrides?.customHeightMm) {
    paper = {
      id: 'custom',
      label: `自定义（${overrides.customWidthMm}×${overrides.customHeightMm}mm）`,
      widthMm: Math.max(80, Math.min(420, overrides.customWidthMm)),
      heightMm: Math.max(100, Math.min(600, overrides.customHeightMm)),
    };
  } else {
    paper = PAPER_PRESETS[presetId === 'custom' ? base.paperPreset : presetId];
  }

  return { config: merged, paper };
}

export const SHARED_PALETTES: PaletteSpec[] = [
  { id: 'warm-ivory', label: '暖宣米白', paper: '#f8f5ee', surface: '#f1ece1', ink: '#1f1d1a', muted: '#6b655c', rule: '#d8d1c4', accent: '#8c3b2e' },
  { id: 'pure-gallery', label: '画廊素白', paper: '#fdfdfc', surface: '#f4f4f1', ink: '#181817', muted: '#646460', rule: '#dfdfda', accent: '#2f4858' },
  { id: 'soft-stone', label: '浅灰石色', paper: '#f3f3f0', surface: '#e8e8e3', ink: '#1b1c1c', muted: '#5f6260', rule: '#cfcfc9', accent: '#3d5a80' },
  { id: 'rice-paper', label: '古宣淡黄', paper: '#f4efe2', surface: '#eae2cf', ink: '#241f18', muted: '#6d6253', rule: '#d0c4ae', accent: '#7a2e22' },
  { id: 'nordic-mist', label: '北欧冷雾', paper: '#f4f6f5', surface: '#e9eded', ink: '#1c2321', muted: '#596461', rule: '#cdd4d1', accent: '#355c58' },
  { id: 'pure-mono', label: '黑白印刷', paper: '#ffffff', surface: '#f2f2f2', ink: '#111111', muted: '#595959', rule: '#d4d4d4', accent: '#111111' },
  { id: 'slate-ink', label: '青墨素纸', paper: '#f6f6f3', surface: '#ebece7', ink: '#1b242c', muted: '#5d6870', rule: '#cfd4d8', accent: '#24476b' },
  { id: 'sakura-haze', label: '薄樱灰白', paper: '#f9f6f4', surface: '#f0e9e6', ink: '#251e1e', muted: '#6f6262', rule: '#ded4d1', accent: '#7c4d52' },
];
