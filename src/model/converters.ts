import DOMPurify from 'dompurify';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import mammoth from 'mammoth';
import {
  MANUSCRIPT_SCHEMA_VERSION,
  type DocBlock,
  type FootnoteDef,
  type ManuscriptDoc,
  type TextRun,
  makeBlockId,
} from './document';

type MdNode = {
  type: string;
  value?: string;
  depth?: number;
  url?: string;
  alt?: string;
  title?: string;
  ordered?: boolean;
  lang?: string;
  identifier?: string;
  children?: MdNode[];
};

function flattenMdText(node: MdNode): string {
  if (node.type === 'text' || node.type === 'inlineCode') return node.value || '';
  if (node.type === 'footnoteReference' && node.identifier) return `[^${node.identifier}]`;
  if (node.type === 'break') return '\n';
  if (node.children) return node.children.map(flattenMdText).join('');
  return '';
}

function mdChildrenToRuns(children: MdNode[], parentMarks: TextRun['marks'] = []): TextRun[] {
  const runs: TextRun[] = [];
  for (const child of children) {
    if (child.type === 'text') {
      if (child.value) runs.push({ text: child.value, marks: parentMarks?.length ? [...parentMarks] : undefined });
    } else if (child.type === 'inlineCode') {
      runs.push({ text: child.value || '', marks: [...(parentMarks || []), 'code'] });
    } else if (child.type === 'strong' && child.children) {
      runs.push(...mdChildrenToRuns(child.children, [...(parentMarks || []), 'bold']));
    } else if (child.type === 'emphasis' && child.children) {
      runs.push(...mdChildrenToRuns(child.children, [...(parentMarks || []), 'italic']));
    } else if (child.type === 'link' && child.children) {
      const sub = mdChildrenToRuns(child.children, parentMarks);
      runs.push(...sub.map(r => ({ ...r, href: child.url })));
    } else if (child.type === 'footnoteReference' && child.identifier) {
      runs.push({ text: '', footnoteRef: child.identifier });
    } else if (child.type === 'break') {
      runs.push({ text: '\n' });
    } else if (child.children) {
      runs.push(...mdChildrenToRuns(child.children, parentMarks));
    }
  }
  return runs;
}

export function markdownToManuscript(
  markdown: string,
  baseMeta?: Partial<ManuscriptDoc['meta']>,
  docId = `doc-${Date.now()}`
): ManuscriptDoc {
  const tree = unified().use(remarkParse).use(remarkGfm).parse(markdown) as unknown as MdNode;
  const blocks: DocBlock[] = [];
  const footnotes: FootnoteDef[] = [];
  let title = baseMeta?.title || '未命名文稿';
  let subtitle = baseMeta?.subtitle;
  let author = baseMeta?.author;
  let date = baseMeta?.date;
  let idx = 0;

  const nodes = tree.children || [];
  let consumedFrontH1 = false;

  for (const node of nodes) {
    if (node.type === 'footnoteDefinition' && node.identifier) {
      const text = (node.children || []).map(flattenMdText).join('\n').trim();
      footnotes.push({ id: node.identifier, number: footnotes.length + 1, text });
      continue;
    }

    if (node.type === 'heading') {
      const text = flattenMdText(node).trim();
      const depth = (node.depth || 2) as number;
      if (depth === 1 && !consumedFrontH1 && !baseMeta?.title) {
        title = text;
        consumedFrontH1 = true;
        continue;
      }
      const level = (depth <= 1 ? 1 : depth === 2 ? 2 : 3) as 1 | 2 | 3;
      blocks.push({ id: makeBlockId('h', idx++), kind: 'heading', level, text });
      continue;
    }

    if (node.type === 'thematicBreak') {
      blocks.push({ id: makeBlockId('div', idx++), kind: 'divider', text: '' });
      continue;
    }

    if (node.type === 'code' && (node.lang === 'poem' || node.lang === 'verse')) {
      blocks.push({ id: makeBlockId('poem', idx++), kind: 'poem', text: node.value || '' });
      continue;
    }

    if (node.type === 'code') {
      blocks.push({ id: makeBlockId('p', idx++), kind: 'paragraph', text: node.value || '' });
      continue;
    }

    if (node.type === 'paragraph') {
      const raw = flattenMdText(node).trim();
      if (raw === '---pagebreak---' || raw === '<!-- pagebreak -->' || raw === '[分页]') {
        blocks.push({ id: makeBlockId('pb', idx++), kind: 'pageBreak', text: '' });
        continue;
      }
      if (node.children && node.children.length === 1 && node.children[0].type === 'image') {
        const img = node.children[0];
        blocks.push({
          id: makeBlockId('img', idx++),
          kind: 'image',
          src: img.url || '',
          alt: img.alt || '',
          caption: img.title || img.alt || '',
          text: img.title || img.alt || '',
        });
        continue;
      }
      const runs = node.children ? mdChildrenToRuns(node.children) : undefined;
      blocks.push({
        id: makeBlockId('p', idx++),
        kind: 'paragraph',
        text: raw,
        runs,
      });
      continue;
    }

    if (node.type === 'blockquote') {
      const text = (node.children || []).map(flattenMdText).join('\n').trim();
      blocks.push({ id: makeBlockId('q', idx++), kind: 'blockquote', text });
      continue;
    }

    if (node.type === 'list') {
      const items = (node.children || []).map(item => flattenMdText(item).trim());
      blocks.push({
        id: makeBlockId('li', idx++),
        kind: 'list',
        ordered: !!node.ordered,
        items,
        text: items.join('\n'),
      });
      continue;
    }

    if (node.type === 'table') {
      const rows = (node.children || []).map(row =>
        (row.children || []).map(cell => flattenMdText(cell).trim())
      );
      blocks.push({
        id: makeBlockId('tbl', idx++),
        kind: 'table',
        rows,
        text: rows.map(r => r.join('\t')).join('\n'),
      });
      continue;
    }
  }

  // Re-number footnotes in order of appearance if present
  const refOrder: string[] = [];
  for (const b of blocks) {
    const matches = b.text.matchAll(/\[\^([^\]]+)\]/g);
    for (const m of matches) {
      if (!refOrder.includes(m[1])) refOrder.push(m[1]);
    }
  }
  const normalizedFootnotes = footnotes.map((fn, i) => {
    const ord = refOrder.indexOf(fn.id);
    return { ...fn, number: ord >= 0 ? ord + 1 : i + 1 };
  });

  return {
    schemaVersion: MANUSCRIPT_SCHEMA_VERSION,
    id: docId,
    meta: { ...baseMeta, title, subtitle, author, date },
    blocks,
    footnotes: normalizedFootnotes,
    updatedAt: Date.now(),
  };
}

export function plainTextToManuscript(
  rawText: string,
  baseMeta?: Partial<ManuscriptDoc['meta']>,
  docId = `doc-${Date.now()}`
): ManuscriptDoc {
  const lines = rawText.replace(/\r\n?/g, '\n').split('\n');
  const blocks: DocBlock[] = [];
  let idx = 0;
  let buffer: string[] = [];

  const flush = () => {
    if (!buffer.length) return;
    const joined = buffer.join('\n').trim();
    if (joined) {
      blocks.push({ id: makeBlockId('p', idx++), kind: 'paragraph', text: joined });
    }
    buffer = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      flush();
      continue;
    }
    if (trimmed === '---pagebreak---' || trimmed === '[分页]') {
      flush();
      blocks.push({ id: makeBlockId('pb', idx++), kind: 'pageBreak', text: '' });
      continue;
    }
    if (/^第[一二三四五六七八九十百零\d]+[章节回篇卷]/.test(trimmed) && trimmed.length <= 36) {
      flush();
      blocks.push({ id: makeBlockId('h', idx++), kind: 'heading', level: 1, text: trimmed });
      continue;
    }
    buffer.push(line);
  }
  flush();

  return {
    schemaVersion: MANUSCRIPT_SCHEMA_VERSION,
    id: docId,
    meta: { title: baseMeta?.title || '未命名稿件', ...baseMeta },
    blocks,
    footnotes: [],
    updatedAt: Date.now(),
  };
}

export function htmlToManuscriptBlocks(dirtyHtml: string): { blocks: DocBlock[]; warnings: string[] } {
  const clean = DOMPurify.sanitize(dirtyHtml, {
    ALLOWED_TAGS: ['h1', 'h2', 'h3', 'h4', 'p', 'blockquote', 'ul', 'ol', 'li', 'img', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'hr', 'br', 'strong', 'em', 'code', 'a'],
    ALLOWED_ATTR: ['src', 'alt', 'title', 'href'],
  });
  const parser = new DOMParser();
  const doc = parser.parseFromString(clean, 'text/html');
  const blocks: DocBlock[] = [];
  const warnings: string[] = [];
  let idx = 0;

  for (const el of Array.from(doc.body.children)) {
    const tag = el.tagName.toLowerCase();
    const text = (el.textContent || '').trim();
    if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4') {
      if (!text) continue;
      const level = (tag === 'h1' ? 1 : tag === 'h2' ? 2 : 3) as 1 | 2 | 3;
      blocks.push({ id: makeBlockId('h', idx++), kind: 'heading', level, text });
    } else if (tag === 'blockquote') {
      if (!text) continue;
      blocks.push({ id: makeBlockId('q', idx++), kind: 'blockquote', text });
    } else if (tag === 'ul' || tag === 'ol') {
      const items = Array.from(el.querySelectorAll(':scope > li'))
        .map(li => (li.textContent || '').trim())
        .filter(Boolean);
      if (items.length) {
        blocks.push({
          id: makeBlockId('li', idx++),
          kind: 'list',
          ordered: tag === 'ol',
          items,
          text: items.join('\n'),
        });
      }
    } else if (tag === 'table') {
      const rows = Array.from(el.querySelectorAll('tr'))
        .map(tr => Array.from(tr.querySelectorAll('th,td')).map(c => (c.textContent || '').trim()))
        .filter(r => r.length > 0);
      if (rows.length) {
        blocks.push({
          id: makeBlockId('tbl', idx++),
          kind: 'table',
          rows,
          text: rows.map(r => r.join('\t')).join('\n'),
        });
      }
    } else if (tag === 'hr') {
      blocks.push({ id: makeBlockId('div', idx++), kind: 'divider', text: '' });
    } else if (tag === 'img') {
      const src = el.getAttribute('src') || '';
      const alt = el.getAttribute('alt') || '';
      blocks.push({ id: makeBlockId('img', idx++), kind: 'image', src, alt, caption: alt, text: alt });
    } else if (tag === 'p') {
      const innerImg = el.querySelector('img');
      if (innerImg && !text) {
        const src = innerImg.getAttribute('src') || '';
        const alt = innerImg.getAttribute('alt') || '';
        blocks.push({ id: makeBlockId('img', idx++), kind: 'image', src, alt, caption: alt, text: alt });
      } else if (text) {
        blocks.push({ id: makeBlockId('p', idx++), kind: 'paragraph', text });
      }
    } else if (text) {
      blocks.push({ id: makeBlockId('p', idx++), kind: 'paragraph', text });
    }
  }

  return { blocks, warnings };
}

export async function docxToManuscript(
  file: File,
  docId = `doc-${Date.now()}`
): Promise<{ doc: ManuscriptDoc; warnings: string[] }> {
  const buf = await file.arrayBuffer();
  const result = await mammoth.convertToHtml({ arrayBuffer: buf });
  const { blocks, warnings } = htmlToManuscriptBlocks(result.value);
  const msgWarnings = result.messages.map(m => m.message);
  const title = file.name.replace(/\.docx$/i, '').trim() || '导入的 Word 文档';
  return {
    doc: {
      schemaVersion: MANUSCRIPT_SCHEMA_VERSION,
      id: docId,
      meta: { title },
      blocks,
      footnotes: [],
      updatedAt: Date.now(),
    },
    warnings: [
      ...warnings,
      ...msgWarnings.slice(0, 6),
      'DOCX 导入保留标题、段落、列表、引用、表格及内嵌图片；复杂文本框与批注建议在导入后复核。',
    ],
  };
}

export function manuscriptToHtml(doc: ManuscriptDoc): string {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  return doc.blocks
    .map(b => {
      if (b.kind === 'heading') {
        const tag = b.level === 1 ? 'h1' : b.level === 2 ? 'h2' : 'h3';
        return `<${tag} data-bid="${esc(b.id)}">${esc(b.text)}</${tag}>`;
      }
      if (b.kind === 'blockquote') {
        return `<blockquote data-bid="${esc(b.id)}"><p>${esc(b.text)}</p></blockquote>`;
      }
      if (b.kind === 'poem') {
        return `<pre data-bid="${esc(b.id)}" data-kind="poem">${esc(b.text)}</pre>`;
      }
      if (b.kind === 'list' && b.items) {
        const tag = b.ordered ? 'ol' : 'ul';
        return `<${tag} data-bid="${esc(b.id)}">${b.items.map(it => `<li>${esc(it)}</li>`).join('')}</${tag}>`;
      }
      if (b.kind === 'image' && b.src) {
        return `<img src="${esc(b.src)}" alt="${esc(b.caption || b.alt || '')}" data-bid="${esc(b.id)}" />`;
      }
      if (b.kind === 'divider') return '<hr />';
      if (b.kind === 'pageBreak') return '<p data-kind="pagebreak">---pagebreak---</p>';
      if (b.kind === 'table' && b.rows) {
        return `<table data-bid="${esc(b.id)}">${b.rows
          .map(
            (r, ri) =>
              `<tr>${r
                .map(c => (ri === 0 ? `<th>${esc(c)}</th>` : `<td>${esc(c)}</td>`))
                .join('')}</tr>`
          )
          .join('')}</table>`;
      }
      return `<p data-bid="${esc(b.id)}">${esc(b.text)}</p>`;
    })
    .join('\n');
}

export function manuscriptToPlainMarkdown(doc: ManuscriptDoc): string {
  const parts: string[] = [];
  for (const b of doc.blocks) {
    if (b.kind === 'heading') parts.push(`${'#'.repeat(b.level || 1)} ${b.text}`);
    else if (b.kind === 'blockquote') parts.push(`> ${b.text.replace(/\n/g, '\n> ')}`);
    else if (b.kind === 'poem') parts.push(`\`\`\`poem\n${b.text}\n\`\`\``);
    else if (b.kind === 'list' && b.items) {
      parts.push(b.items.map((it, i) => (b.ordered ? `${i + 1}. ${it}` : `- ${it}`)).join('\n'));
    } else if (b.kind === 'image') {
      parts.push(`![${b.alt || b.caption || ''}](${b.src || ''} "${b.caption || ''}")`);
    } else if (b.kind === 'divider') parts.push('---');
    else if (b.kind === 'pageBreak') parts.push('---pagebreak---');
    else if (b.kind === 'table' && b.rows) {
      if (b.rows.length) {
        const hdr = `| ${b.rows[0].join(' | ')} |`;
        const sep = `| ${b.rows[0].map(() => '---').join(' | ')} |`;
        const body = b.rows.slice(1).map(r => `| ${r.join(' | ')} |`).join('\n');
        parts.push([hdr, sep, body].filter(Boolean).join('\n'));
      }
    } else parts.push(b.text);
  }
  if (doc.footnotes.length) {
    parts.push(doc.footnotes.map(f => `[^${f.id}]: ${f.text}`).join('\n'));
  }
  return parts.join('\n\n');
}
