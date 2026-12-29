import JSZip from 'jszip';
import type { ManuscriptDoc } from '../model/document';
import type { TemplateConfig } from '../templates/schema';

function escXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function dataUrlToBytes(dataUrl: string): { mime: string; ext: string; bytes: Uint8Array } | null {
  const m = /^data:([^;,]+)(;base64)?,(.*)$/s.exec(dataUrl);
  if (!m) return null;
  const mime = m[1];
  const isBase64 = !!m[2];
  const payload = m[3];
  const ext = mime.includes('svg') ? 'svg' : mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg';
  if (isBase64) {
    const bin = atob(payload);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return { mime, ext, bytes };
  }
  const text = decodeURIComponent(payload);
  return { mime, ext, bytes: new TextEncoder().encode(text) };
}

/**
 * Generates a valid, reflowable EPUB 3.0 archive with:
 * - Uncompressed `mimetype` as the very first ZIP entry
 * - `META-INF/container.xml`
 * - `OEBPS/content.opf`
 * - `OEBPS/nav.xhtml` (EPUB 3 Navigation Document)
 * - Semantic XHTML chapters + embedded images + clean CSS
 */
export async function buildEpubBlob(doc: ManuscriptDoc, template: TemplateConfig): Promise<{ blob: Blob; filename: string; chapterCount: number }> {
  const zip = new JSZip();
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });

  zip.file(
    'META-INF/container.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`
  );

  // Extract inline/data images as packaged resources
  const assetManifest: Array<{ id: string; href: string; mime: string }> = [];
  const srcToHref = new Map<string, string>();
  let assetIdx = 0;

  for (const b of doc.blocks) {
    if (b.kind === 'image' && b.src && b.src.startsWith('data:') && !srcToHref.has(b.src)) {
      const parsed = dataUrlToBytes(b.src);
      if (parsed) {
        assetIdx++;
        const id = `img-${assetIdx}`;
        const href = `images/asset-${assetIdx}.${parsed.ext}`;
        zip.file(`OEBPS/${href}`, parsed.bytes);
        assetManifest.push({ id, href, mime: parsed.mime });
        srcToHref.set(b.src, href);
      }
    }
  }

  // Group blocks into chapters at level-1 headings
  const chapters: Array<{ id: string; title: string; blocks: ManuscriptDoc['blocks'] }> = [];
  let cur: { id: string; title: string; blocks: ManuscriptDoc['blocks'] } | null = null;
  for (const b of doc.blocks) {
    if (b.kind === 'pageBreak') continue;
    if (b.kind === 'heading' && b.level === 1) {
      cur = { id: `ch-${chapters.length + 1}`, title: b.text, blocks: [b] };
      chapters.push(cur);
    } else {
      if (!cur) {
        cur = { id: `ch-${chapters.length + 1}`, title: doc.meta.title, blocks: [] };
        chapters.push(cur);
      }
      cur.blocks.push(b);
    }
  }
  if (!chapters.length) {
    chapters.push({ id: 'ch-1', title: doc.meta.title, blocks: [] });
  }

  // Stylesheet
  const writingCss = template.writingMode === 'vertical-rl' ? 'writing-mode: vertical-rl;' : '';
  zip.file(
    'OEBPS/style.css',
    `body { margin: 1.4em 1.2em; line-height: ${template.typography.lineHeight}; color: ${template.palette.ink}; background: ${template.palette.paper}; font-family: "Noto Serif SC", "Songti SC", serif; ${writingCss} }
h1, h2, h3 { line-height: 1.4; margin: 1.6em 0 0.7em; font-weight: 600; }
p { margin: 0 0 ${template.typography.paragraphGapEm}em; text-indent: ${template.typography.indentEm}em; text-align: ${template.typography.textAlign}; }
blockquote { margin: 1.2em 0; padding: 0.5em 1em; border-left: 2px solid ${template.palette.rule}; color: ${template.palette.muted}; }
pre.poem { white-space: pre-wrap; font-family: inherit; line-height: 2.05; margin: 1.2em 0; }
figure { margin: 1.4em 0; text-align: center; }
figure img { max-width: 100%; height: auto; }
figcaption { font-size: 0.85em; color: ${template.palette.muted}; margin-top: 0.4em; }
table { width: 100%; border-collapse: collapse; margin: 1.2em 0; font-size: 0.9em; }
th, td { border: 1px solid ${template.palette.rule}; padding: 0.4em 0.5em; }
.footnotes { margin-top: 2em; padding-top: 0.8em; border-top: 1px solid ${template.palette.rule}; font-size: 0.85em; color: ${template.palette.muted}; }
`
  );

  // Chapter XHTMLs
  const fnMap = new Map(doc.footnotes.map(f => [f.id, f]));
  for (const ch of chapters) {
    const chFns: typeof doc.footnotes = [];
    const bodyParts = ch.blocks.map(b => {
      if (b.kind === 'heading') {
        const tag = b.level === 1 ? 'h1' : b.level === 2 ? 'h2' : 'h3';
        return `<${tag}>${escXml(b.text)}</${tag}>`;
      }
      if (b.kind === 'blockquote') return `<blockquote><p>${escXml(b.text).replace(/\n/g, '<br/>')}</p></blockquote>`;
      if (b.kind === 'poem') return `<pre class="poem">${escXml(b.text)}</pre>`;
      if (b.kind === 'divider') return `<hr/>`;
      if (b.kind === 'image') {
        const src = (b.src && srcToHref.get(b.src)) || b.src || '';
        return `<figure>${src ? `<img src="${escXml(src)}" alt="${escXml(b.alt || b.caption || '')}"/>` : ''}${b.caption ? `<figcaption>${escXml(b.caption)}</figcaption>` : ''}</figure>`;
      }
      if (b.kind === 'list' && b.items) {
        const tag = b.ordered ? 'ol' : 'ul';
        return `<${tag}>${b.items.map(it => `<li>${escXml(it)}</li>`).join('')}</${tag}>`;
      }
      if (b.kind === 'table' && b.rows) {
        return `<table>${b.rows
          .map((r, ri) => `<tr>${r.map(c => (ri === 0 ? `<th>${escXml(c)}</th>` : `<td>${escXml(c)}</td>`)).join('')}</tr>`)
          .join('')}</table>`;
      }
      const txt = escXml(b.text).replace(/\[\^([^\]]+)\]/g, (_, id) => {
        const fn = fnMap.get(id);
        if (fn && !chFns.some(x => x.id === fn.id)) chFns.push(fn);
        return `<sup><a href="#fn-${escXml(id)}">[${fn ? fn.number : escXml(id)}]</a></sup>`;
      });
      return `<p>${txt.replace(/\n/g, '<br/>')}</p>`;
    });

    if (chFns.length) {
      bodyParts.push(
        `<section class="footnotes">${chFns
          .map(f => `<p id="fn-${escXml(f.id)}">[${f.number}] ${escXml(f.text)}</p>`)
          .join('')}</section>`
      );
    }

    zip.file(
      `OEBPS/${ch.id}.xhtml`,
      `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="zh-CN" lang="zh-CN">
<head>
  <meta charset="UTF-8"/>
  <title>${escXml(ch.title)}</title>
  <link rel="stylesheet" type="text/css" href="style.css"/>
</head>
<body>
${bodyParts.join('\n')}
</body>
</html>`
    );
  }

  // nav.xhtml
  zip.file(
    'OEBPS/nav.xhtml',
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="zh-CN" lang="zh-CN">
<head><meta charset="UTF-8"/><title>目录</title><link rel="stylesheet" href="style.css"/></head>
<body>
  <nav epub:type="toc" id="toc">
    <h1>目录</h1>
    <ol>
      ${chapters.map(ch => `<li><a href="${ch.id}.xhtml">${escXml(ch.title)}</a></li>`).join('\n      ')}
    </ol>
  </nav>
</body>
</html>`
  );

  // content.opf
  const modified = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  const manifestItems = [
    `<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>`,
    `<item id="css" href="style.css" media-type="text/css"/>`,
    ...chapters.map(ch => `<item id="${ch.id}" href="${ch.id}.xhtml" media-type="application/xhtml+xml"/>`),
    ...assetManifest.map(a => `<item id="${a.id}" href="${a.href}" media-type="${a.mime}"/>`),
  ];

  const direction = template.pageDirection === 'rtl' ? ' page-progression-direction="rtl"' : '';
  zip.file(
    'OEBPS/content.opf',
    `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="bookid" version="3.0" xml:lang="zh-CN">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="bookid">urn:uuid:${escXml(doc.id)}</dc:identifier>
    <dc:title>${escXml(doc.meta.title)}</dc:title>
    <dc:language>zh-CN</dc:language>
    ${doc.meta.author ? `<dc:creator>${escXml(doc.meta.author)}</dc:creator>` : ''}
    ${doc.meta.publisher ? `<dc:publisher>${escXml(doc.meta.publisher)}</dc:publisher>` : ''}
    <meta property="dcterms:modified">${modified}</meta>
  </metadata>
  <manifest>
    ${manifestItems.join('\n    ')}
  </manifest>
  <spine${direction}>
    ${chapters.map(ch => `<itemref idref="${ch.id}"/>`).join('\n    ')}
  </spine>
</package>`
  );

  const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/epub+zip' });
  const safeName = doc.meta.title.replace(/[\\/:*?"<>|]/g, '-').trim() || 'zijian-book';
  return { blob, filename: `${safeName}.epub`, chapterCount: chapters.length };
}
