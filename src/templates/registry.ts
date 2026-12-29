import { LITERARY_TEMPLATES } from './families/literary';
import { MAGAZINE_TEMPLATES } from './families/magazine';
import { ORIENTAL_TEMPLATES } from './families/oriental';
import { MODERN_TEMPLATES } from './families/modern';
import { DIGITAL_TEMPLATES } from './families/digital';
import { VISUAL_TEMPLATES } from './families/visual';
import type { TemplateConfig, TemplateFamilyId } from './schema';

export const TEMPLATES: TemplateConfig[] = [
  ...LITERARY_TEMPLATES,
  ...MAGAZINE_TEMPLATES,
  ...ORIENTAL_TEMPLATES,
  ...MODERN_TEMPLATES,
  ...DIGITAL_TEMPLATES,
  ...VISUAL_TEMPLATES,
];

export const TEMPLATE_FAMILIES: Array<{ id: TemplateFamilyId | 'all'; label: string; count: number }> = [
  { id: 'all', label: '全部版式', count: TEMPLATES.length },
  { id: 'literary', label: '文学与书籍', count: LITERARY_TEMPLATES.length },
  { id: 'magazine', label: '杂志与期刊', count: MAGAZINE_TEMPLATES.length },
  { id: 'oriental', label: '东方与竖排', count: ORIENTAL_TEMPLATES.length },
  { id: 'modern', label: '现代与极简', count: MODERN_TEMPLATES.length },
  { id: 'digital', label: '数字与传播', count: DIGITAL_TEMPLATES.length },
  { id: 'visual', label: '影像与专题', count: VISUAL_TEMPLATES.length },
];

export function getTemplateById(id: string): TemplateConfig {
  return TEMPLATES.find(t => t.id === id) || TEMPLATES[0];
}

export function getLongFormTemplates(): TemplateConfig[] {
  return TEMPLATES.filter(t => t.capabilities.longForm);
}

/**
 * Computes a structural fingerprint (excluding palette) to verify templates are not
 * mere color-swapped clones.
 */
export function structuralSignature(t: TemplateConfig): string {
  return [
    t.gridMode,
    t.writingMode,
    t.paginationMode,
    t.paperPreset,
    t.columns,
    t.titleStyle,
    t.chapterOpener,
    t.runningHeader,
    t.folioStyle,
    t.imageStyle,
    t.typography.bodyFontId,
    t.typography.headingFontId,
    t.typography.indentEm > 0 ? 'indent' : 'gap',
    t.typography.textAlign,
  ].join('|');
}
