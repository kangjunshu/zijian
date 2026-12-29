import { CLASSIC_NEWSPAPERS } from './classic';
import { HUMANITIES_NEWSPAPERS } from './humanities';
import { SWISS_NEWSPAPERS } from './swiss';
import { ORIENTAL_NEWSPAPERS } from './oriental';
import { VISUAL_NEWSPAPERS } from './visual';
import { EXPERIMENTAL_NEWSPAPERS } from './experimental';
import type { NewspaperSeriesId, NewspaperTemplate } from '../newspaperSchema';

export const NEWSPAPER_TEMPLATES: NewspaperTemplate[] = [
  ...CLASSIC_NEWSPAPERS,
  ...HUMANITIES_NEWSPAPERS,
  ...SWISS_NEWSPAPERS,
  ...ORIENTAL_NEWSPAPERS,
  ...VISUAL_NEWSPAPERS,
  ...EXPERIMENTAL_NEWSPAPERS,
];

export const NEWSPAPER_SERIES: Array<{ id: NewspaperSeriesId | 'all'; label: string; count: number }> = [
  { id: 'all', label: '全部版式', count: NEWSPAPER_TEMPLATES.length },
  { id: 'classic', label: '经典大报', count: CLASSIC_NEWSPAPERS.length },
  { id: 'humanities', label: '当代人文', count: HUMANITIES_NEWSPAPERS.length },
  { id: 'swiss', label: '瑞士网格', count: SWISS_NEWSPAPERS.length },
  { id: 'oriental', label: '东方报刊', count: ORIENTAL_NEWSPAPERS.length },
  { id: 'visual', label: '影像报刊', count: VISUAL_NEWSPAPERS.length },
  { id: 'experimental', label: '实验性报刊', count: EXPERIMENTAL_NEWSPAPERS.length },
];

export function getNewspaperTemplateById(id: string): NewspaperTemplate {
  return NEWSPAPER_TEMPLATES.find(t => t.id === id) || NEWSPAPER_TEMPLATES[0];
}

/**
 * Computes a strict structural fingerprint (excluding palette!) so tests verify
 * all 36 newspaper templates are genuinely distinct in grid, proportions,
 * module topology, masthead, headline treatment, and reading flow.
 */
export function newspaperStructuralSignature(t: NewspaperTemplate): string {
  const bpSig = (['frontPage', 'bodyPage', 'chapterPage', 'photoPage', 'closingPage'] as const)
    .map(r => t.blueprints[r].zones.map(z => `${z.kind}:${z.colStart}+${z.colSpan}@${z.yStart.toFixed(2)}`).join(','))
    .join(';');

  return [
    t.defaultOrientation,
    t.writingMode,
    t.grid.columns,
    t.grid.trackRatios.join(':'),
    t.grid.columnRule,
    t.grid.sectionRule,
    t.mastheadStyle,
    t.headlineTreatment,
    t.typography.bodyFontId,
    t.typography.headingFontId,
    t.typography.textAlign,
    t.typography.indentEm > 0 ? 'indent' : 'gap',
    bpSig,
  ].join('|');
}
