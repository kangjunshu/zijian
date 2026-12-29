export const MANUSCRIPT_SCHEMA_VERSION = 1 as const;

export type BlockKind =
  | 'heading'
  | 'paragraph'
  | 'blockquote'
  | 'poem'
  | 'image'
  | 'list'
  | 'table'
  | 'divider'
  | 'pageBreak'
  | 'letterMeta'
  | 'qa';

export type InlineStyleMark = 'bold' | 'italic' | 'code' | 'underline' | 'sup' | 'sub';

export interface TextRun {
  text: string;
  marks?: InlineStyleMark[];
  href?: string;
  footnoteRef?: string; // Footnote ID referenced after/at this run
}

export interface BlockOverride {
  align?: 'left' | 'justify' | 'center' | 'right';
  fontScale?: number;
  lineHeight?: number;
  indentEm?: number;
  spaceBeforeEm?: number;
  spaceAfterEm?: number;
  breakBeforePage?: boolean;
  fullBleed?: boolean;
  note?: string; // Sidenote / margin note for humanist observation layouts
}

export interface DocBlock {
  id: string;
  kind: BlockKind;
  level?: 1 | 2 | 3; // For heading
  text: string; // Canonical plain text (source of truth for integrity check)
  runs?: TextRun[]; // Rich inline spans; when omitted, `text` is rendered directly
  // Optional block-specific metadata
  ordered?: boolean; // For list
  items?: string[]; // For list items
  rows?: string[][]; // For table (row 0 = header)
  src?: string; // For image (data URL or HTTPS URL)
  alt?: string; // For image
  caption?: string; // For image or quote source
  cite?: string; // Attribution for blockquote / poem
  role?: 'q' | 'a'; // For interview Q&A
  speaker?: string; // For interview Q&A
  date?: string; // For letter metadata
  salutation?: string; // For letter metadata
  signature?: string; // For letter metadata
  override?: BlockOverride;
}

export interface FootnoteDef {
  id: string;
  number: number;
  text: string;
}

export interface ManuscriptMeta {
  title: string;
  subtitle?: string;
  author?: string;
  date?: string;
  series?: string;
  issue?: string;
  publisher?: string;
  preface?: string;
  afterword?: string;
  colophon?: string;
  coverImage?: string;
  coverCaption?: string;
  epigraph?: string;
  epigraphCite?: string;
}

export interface ManuscriptDoc {
  schemaVersion: number;
  id: string;
  meta: ManuscriptMeta;
  blocks: DocBlock[];
  footnotes: FootnoteDef[];
  updatedAt: number;
}

export function makeBlockId(prefix = 'b', index = 0): string {
  return `${prefix}-${index}-${Math.random().toString(36).slice(2, 7)}`;
}

export function countChars(doc: ManuscriptDoc): number {
  let total = 0;
  for (const b of doc.blocks) {
    if (b.kind === 'pageBreak' || b.kind === 'divider') continue;
    if (b.kind === 'list' && b.items) {
      total += b.items.join('').replace(/\s+/g, '').length;
    } else if (b.kind === 'table' && b.rows) {
      total += b.rows.flat().join('').replace(/\s+/g, '').length;
    } else if (b.kind === 'image') {
      total += (b.caption || '').replace(/\s+/g, '').length;
    } else {
      total += b.text.replace(/\s+/g, '').length;
    }
  }
  return total;
}

export function getBlockCanonicalText(block: DocBlock): string {
  if (block.kind === 'pageBreak' || block.kind === 'divider') return '';
  if (block.kind === 'list' && block.items) return block.items.join('\n');
  if (block.kind === 'table' && block.rows) return block.rows.map(r => r.join('\t')).join('\n');
  if (block.kind === 'image') return block.caption || '';
  return block.text;
}

export function extractFootnoteRefs(text: string): string[] {
  const refs: string[] = [];
  const re = /\[\^([^\]]+)\]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    refs.push(m[1]);
  }
  return refs;
}

export function stripFootnoteMarkers(text: string): string {
  return text.replace(/\[\^[^\]]+\]/g, '');
}
