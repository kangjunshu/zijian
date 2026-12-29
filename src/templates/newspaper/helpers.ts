import type {
  ModuleZone,
  NewspaperColumnCount,
  PageBlueprint,
  PageRole,
} from '../newspaperSchema';

export function mz(
  id: string,
  kind: ModuleZone['kind'],
  colStart: number,
  colSpan: number,
  yStart: number,
  ySpan: number,
  extra?: Partial<ModuleZone>
): ModuleZone {
  return { id, kind, colStart, colSpan, yStart, ySpan, ...extra };
}

/**
 * Helper to construct a mathematically non-overlapping 5-role blueprint set
 * for any column count (4, 5, 6, 7, 8, 10, 12).
 */
export function buildBroadsheetBlueprints(
  cols: NewspaperColumnCount,
  opts: {
    frontVariant:
      | 'classic-lead'
      | 'split-media-right'
      | 'full-hero-top'
      | 'aux-left'
      | 'swiss-asymmetric'
      | 'vertical-front'
      | 'poster-heavy'
      | 'gallery-center'
      | 'multi-module'
      | 'mixed-oriental';
    bodyVariant:
      | 'uniform'
      | 'pullquote-center'
      | 'aux-right'
      | 'aux-left'
      | 'split-tier'
      | 'vertical-tiered'
      | 'wide-lead-flow'
      | 'offset-quote';
    verticalTiers?: number;
  }
): Record<PageRole, PageBlueprint> {
  const c = cols;
  const half = Math.floor(c / 2);
  const leftWide = Math.max(2, Math.ceil(c * 0.62));
  const rightRem = Math.max(1, c - leftWide);
  const side = c >= 8 ? 2 : 1;
  const main = c - side;
  const isVert = opts.frontVariant === 'vertical-front';
  const tiers = opts.verticalTiers ?? 2;

  const frontZones: ModuleZone[] = (() => {
    switch (opts.frontVariant) {
      case 'split-media-right':
        return [
          mz('fm', 'masthead', 0, c, 0, 0.085),
          mz('fh', 'headline', 0, leftWide, 0.085, 0.145),
          mz('fimg', 'heroMedia', leftWide, rightRem, 0.085, 0.34, { style: 'bordered' }),
          mz('ft1', 'textFlow', 0, leftWide, 0.23, 0.34),
          mz('ft2', 'textFlow', leftWide, rightRem, 0.425, 0.145),
          mz('fq', 'pullQuote', 0, Math.min(2, c), 0.57, 0.13, { style: 'accent-top' }),
          mz('ft3', 'textFlow', Math.min(2, c), c - Math.min(2, c), 0.57, 0.43),
          mz('ft4', 'textFlow', 0, Math.min(2, c), 0.70, 0.30),
        ];
      case 'full-hero-top':
        return [
          mz('fm', 'masthead', 0, c, 0, 0.075),
          mz('fh', 'headline', 0, c, 0.075, 0.135),
          mz('fimg', 'heroMedia', 0, c, 0.21, 0.32, { style: 'caption-side' }),
          mz('ft1', 'textFlow', 0, c, 0.53, 0.47),
        ];
      case 'aux-left':
        return [
          mz('fm', 'masthead', 0, c, 0, 0.085),
          mz('faux', 'auxRail', 0, side, 0.085, 0.915, { style: 'shaded' }),
          mz('fh', 'headline', side, main, 0.085, 0.155),
          mz('fimg', 'heroMedia', side, main, 0.24, 0.27),
          mz('ft1', 'textFlow', side, main, 0.51, 0.49),
        ];
      case 'swiss-asymmetric':
        return [
          mz('fm', 'masthead', 0, c, 0, 0.07),
          mz('fh', 'headline', 0, Math.max(2, c - side), 0.07, 0.17, { style: 'accent-top' }),
          mz('faux', 'auxRail', Math.max(2, c - side), side, 0.07, 0.17, { style: 'rule-box' }),
          mz('fimg', 'heroMedia', 0, half, 0.24, 0.30),
          mz('ft1', 'textFlow', half, c - half, 0.24, 0.30),
          mz('ft2', 'textFlow', 0, c, 0.54, 0.46),
        ];
      case 'vertical-front':
        return [
          mz('fm', 'masthead', 0, c, 0, 0.07),
          mz('fh', 'headline', Math.max(1, c - 2), Math.min(2, c), 0.07, 0.93, { writingMode: 'vertical-rl' }),
          mz('ft1', 'textFlow', 0, Math.max(1, c - 2), 0.07, 0.93, { writingMode: 'vertical-rl', verticalTiers: tiers }),
        ];
      case 'mixed-oriental':
        return [
          mz('fm', 'masthead', 0, c, 0, 0.08),
          mz('fh', 'headline', c - 1, 1, 0.08, 0.52, { writingMode: 'vertical-rl', style: 'accent-top' }),
          mz('fimg', 'heroMedia', 0, Math.max(2, c - 3), 0.08, 0.28),
          mz('ft1', 'textFlow', Math.max(2, c - 3), 2, 0.08, 0.52),
          mz('ft2', 'textFlow', 0, Math.max(2, c - 3), 0.36, 0.24),
          mz('ft3', 'textFlow', 0, c, 0.60, 0.40),
        ];
      case 'poster-heavy':
        return [
          mz('fm', 'masthead', 0, c, 0, 0.065),
          mz('fh', 'headline', 0, c, 0.065, 0.22, { style: 'accent-top' }),
          mz('ft1', 'textFlow', 0, leftWide, 0.285, 0.44),
          mz('fimg', 'heroMedia', leftWide, rightRem, 0.285, 0.44, { style: 'bordered' }),
          mz('ft2', 'textFlow', 0, c, 0.725, 0.275),
        ];
      case 'gallery-center':
        return [
          mz('fm', 'masthead', 0, c, 0, 0.075),
          mz('fh', 'headline', 0, c, 0.075, 0.12),
          mz('fimg', 'heroMedia', 0, c, 0.195, 0.42, { style: 'bordered' }),
          mz('ft1', 'textFlow', 0, leftWide, 0.615, 0.385),
          mz('fq', 'pullQuote', leftWide, rightRem, 0.615, 0.385, { style: 'rule-box' }),
        ];
      case 'multi-module':
        return [
          mz('fm', 'masthead', 0, c, 0, 0.075),
          mz('fh', 'headline', 0, leftWide, 0.075, 0.145),
          mz('faux', 'auxRail', leftWide, rightRem, 0.075, 0.34, { style: 'rule-box' }),
          mz('fimg', 'heroMedia', 0, half, 0.22, 0.26),
          mz('ft1', 'textFlow', half, Math.max(1, leftWide - half), 0.22, 0.26),
          mz('ft2', 'textFlow', leftWide, rightRem, 0.415, 0.585),
          mz('ft3', 'textFlow', 0, leftWide, 0.48, 0.52),
        ];
      case 'classic-lead':
      default:
        return [
          mz('fm', 'masthead', 0, c, 0, 0.095),
          mz('fh', 'headline', 0, c, 0.095, 0.135),
          mz('ft1', 'textFlow', 0, Math.min(2, half), 0.23, 0.38),
          mz('fimg', 'heroMedia', Math.min(2, half), Math.max(2, c - Math.min(2, half) - side), 0.23, 0.30, { style: 'bordered' }),
          mz('faux', 'auxRail', c - side, side, 0.23, 0.38, { style: 'shaded' }),
          mz('ft2', 'textFlow', Math.min(2, half), Math.max(2, c - Math.min(2, half) - side), 0.53, 0.08),
          mz('ft3', 'textFlow', 0, c, 0.61, 0.39),
        ];
    }
  })();

  const bodyZones: ModuleZone[] = (() => {
    switch (opts.bodyVariant) {
      case 'vertical-tiered':
        return [
          mz('bf', 'folioBar', 0, c, 0, 0.04),
          mz('bt1', 'textFlow', 0, c, 0.04, 0.96, { writingMode: 'vertical-rl', verticalTiers: tiers }),
        ];
      case 'pullquote-center':
        return [
          mz('bf', 'folioBar', 0, c, 0, 0.04),
          mz('bt1', 'textFlow', 0, c, 0.04, 0.42),
          mz('bq', 'pullQuote', Math.max(1, half - 1), Math.min(2, c - 1), 0.46, 0.12, { style: 'accent-top' }),
          mz('bt2', 'textFlow', 0, Math.max(1, half - 1), 0.46, 0.12),
          mz('bt3', 'textFlow', Math.max(1, half - 1) + Math.min(2, c - 1), Math.max(1, c - (Math.max(1, half - 1) + Math.min(2, c - 1))), 0.46, 0.12),
          mz('bt4', 'textFlow', 0, c, 0.58, 0.42),
        ].filter(z => z.colSpan > 0 && z.colStart < c);
      case 'aux-right':
        return [
          mz('bf', 'folioBar', 0, c, 0, 0.04),
          mz('bt1', 'textFlow', 0, main, 0.04, 0.96),
          mz('baux', 'auxRail', main, side, 0.04, 0.38, { style: 'shaded' }),
          mz('bt2', 'textFlow', main, side, 0.42, 0.58),
        ];
      case 'aux-left':
        return [
          mz('bf', 'folioBar', 0, c, 0, 0.04),
          mz('baux', 'auxRail', 0, side, 0.04, 0.42, { style: 'rule-box' }),
          mz('bt1', 'textFlow', 0, side, 0.46, 0.54),
          mz('bt2', 'textFlow', side, main, 0.04, 0.96),
        ];
      case 'split-tier':
        return [
          mz('bf', 'folioBar', 0, c, 0, 0.04),
          mz('bt1', 'textFlow', 0, c, 0.04, 0.47),
          mz('bt2', 'textFlow', 0, c, 0.51, 0.49),
        ];
      case 'wide-lead-flow':
        return [
          mz('bf', 'folioBar', 0, c, 0, 0.04),
          mz('bt1', 'textFlow', 0, leftWide, 0.04, 0.50),
          mz('bt2', 'textFlow', leftWide, rightRem, 0.04, 0.50),
          mz('bt3', 'textFlow', 0, c, 0.54, 0.46),
        ];
      case 'offset-quote':
        return [
          mz('bf', 'folioBar', 0, c, 0, 0.04),
          mz('bt1', 'textFlow', 0, leftWide, 0.04, 0.96),
          mz('bq', 'pullQuote', leftWide, rightRem, 0.04, 0.24, { style: 'accent-top' }),
          mz('bt2', 'textFlow', leftWide, rightRem, 0.28, 0.72),
        ];
      case 'uniform':
      default:
        return [
          mz('bf', 'folioBar', 0, c, 0, 0.04),
          mz('bt1', 'textFlow', 0, c, 0.04, 0.96),
        ];
    }
  })();

  const chapterZones: ModuleZone[] = isVert
    ? [
        mz('cf', 'folioBar', 0, c, 0, 0.04),
        mz('ch', 'headline', c - 1, 1, 0.04, 0.96, { writingMode: 'vertical-rl' }),
        mz('ct1', 'textFlow', 0, c - 1, 0.04, 0.96, { writingMode: 'vertical-rl', verticalTiers: tiers }),
      ]
    : [
        mz('cf', 'folioBar', 0, c, 0, 0.04),
        mz('ch', 'headline', 0, leftWide, 0.04, 0.14, { style: 'accent-top' }),
        mz('cq', 'pullQuote', leftWide, rightRem, 0.04, 0.14, { style: 'plain' }),
        mz('ct1', 'textFlow', 0, c, 0.18, 0.82),
      ];

  const photoZones: ModuleZone[] = isVert
    ? [
        mz('pf', 'folioBar', 0, c, 0, 0.04),
        mz('pimg', 'heroMedia', 0, Math.max(2, half), 0.04, 0.42, { style: 'bordered' }),
        mz('pt1', 'textFlow', Math.max(2, half), Math.max(1, c - Math.max(2, half)), 0.04, 0.96, { writingMode: 'vertical-rl', verticalTiers: tiers }),
        mz('pt2', 'textFlow', 0, Math.max(2, half), 0.46, 0.54, { writingMode: 'vertical-rl', verticalTiers: 1 }),
      ]
    : [
        mz('pf', 'folioBar', 0, c, 0, 0.04),
        mz('pimg', 'heroMedia', 0, leftWide, 0.04, 0.40, { style: 'bordered' }),
        mz('pt1', 'textFlow', leftWide, rightRem, 0.04, 0.40),
        mz('pt2', 'textFlow', 0, c, 0.44, 0.56),
      ];

  const closingZones: ModuleZone[] = isVert
    ? [
        mz('ef', 'folioBar', 0, c, 0, 0.04),
        mz('ecol', 'colophon', 0, Math.min(2, side + 1), 0.72, 0.28, { style: 'rule-box', writingMode: 'horizontal-tb' }),
        mz('et1', 'textFlow', 0, Math.min(2, side + 1), 0.04, 0.68, { writingMode: 'vertical-rl', verticalTiers: 1 }),
        mz('et2', 'textFlow', Math.min(2, side + 1), Math.max(1, c - Math.min(2, side + 1)), 0.04, 0.96, { writingMode: 'vertical-rl', verticalTiers: tiers }),
      ]
    : [
        mz('ef', 'folioBar', 0, c, 0, 0.04),
        mz('et1', 'textFlow', 0, c, 0.04, 0.76),
        mz('ecol', 'colophon', 0, c, 0.80, 0.20, { style: 'rule-box' }),
      ];

  return {
    frontPage: { role: 'frontPage', label: '头版构成', zones: frontZones },
    bodyPage: { role: 'bodyPage', label: '普通内版', zones: bodyZones },
    chapterPage: { role: 'chapterPage', label: '章节内版', zones: chapterZones },
    photoPage: { role: 'photoPage', label: '图文内版', zones: photoZones },
    closingPage: { role: 'closingPage', label: '结束版', zones: closingZones },
  };
}
