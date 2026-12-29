import { describe, expect, it } from 'vitest';
import {
  htmlToManuscriptBlocks,
  manuscriptToPlainMarkdown,
  markdownToManuscript,
  plainTextToManuscript,
} from '../model/converters';

describe('Document Converters & Sanitization', () => {
  it('parses markdown headings, poem, blockquote, table, footnotes, and pagebreak', () => {
    const md = [
      '# 标题一',
      '',
      '正文包含脚注[^f1]。',
      '',
      '> 这是一段引用',
      '',
      '```poem',
      '第一行诗',
      '第二行诗',
      '```',
      '',
      '| 甲 | 乙 |',
      '| --- | --- |',
      '| 1 | 2 |',
      '',
      '---pagebreak---',
      '',
      '尾段内容。',
      '',
      '[^f1]: 这是脚注说明。',
    ].join('\n');

    const doc = markdownToManuscript(md, { title: '测试' });
    const kinds = doc.blocks.map(b => b.kind);
    expect(kinds).toContain('heading');
    expect(kinds).toContain('blockquote');
    expect(kinds).toContain('poem');
    expect(kinds).toContain('table');
    expect(kinds).toContain('pageBreak');
    expect(doc.footnotes.length).toBe(1);
    expect(doc.footnotes[0].text).toBe('这是脚注说明。');

    const roundtrip = manuscriptToPlainMarkdown(doc);
    expect(roundtrip).toContain('正文包含脚注');
    expect(roundtrip).toContain('第一行诗');
    expect(roundtrip).toContain('尾段内容');
  });

  it('converts plain text paragraphs cleanly', () => {
    const doc = plainTextToManuscript('第一段。\n\n第二段。', { title: '纯文本' });
    expect(doc.blocks.length).toBe(2);
    expect(doc.blocks[0].text).toBe('第一段。');
    expect(doc.blocks[1].text).toBe('第二段。');
  });

  it('strips dangerous HTML tags and event handlers', () => {
    const dirty = '<p>安全文本<script>alert(1)</script><img src="x" onerror="alert(2)"/></p>';
    const { blocks } = htmlToManuscriptBlocks(dirty);
    const joined = blocks.map(b => b.text).join('');
    expect(joined).toContain('安全文本');
    expect(joined).not.toContain('alert(1)');
    expect(joined).not.toContain('onerror');
  });
});
