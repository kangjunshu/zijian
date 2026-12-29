import type { ManuscriptDoc } from '../model/document';
import type { TemplateConfig } from '../templates/schema';
import { fontStack } from '../engine/fonts';

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderInlineText(text: string): string {
  return esc(text).replace(/\[\^([^\]]+)\]/g, (_, id) => `<sup style="font-size:11px;color:#666;">[${esc(id)}]</sup>`);
}

/**
 * Generates safe, self-contained inline-styled HTML suitable for pasting into
 * WeChat Official Accounts (微信公众号).
 * Strictly forbids external CSS, <script>, position:fixed/absolute, and complex grids.
 */
export function buildWechatHtml(doc: ManuscriptDoc, template: TemplateConfig): string {
  const { palette, typography } = template;
  const bodyFont = fontStack(typography.bodyFontId).replace(/"/g, "'");
  const headFont = fontStack(typography.headingFontId).replace(/"/g, "'");
  const bodyPx = Math.max(15, Math.min(18, Math.round(typography.bodySizePt * 1.55)));
  const parts: string[] = [];

  parts.push(
    `<section style="max-width:677px;margin:0 auto;padding:24px 18px;background:${palette.paper};color:${palette.ink};font-family:${bodyFont};font-size:${bodyPx}px;line-height:${typography.lineHeight};letter-spacing:${typography.letterSpacingEm}em;word-break:break-word;">`
  );

  // Title block
  parts.push(
    `<section style="margin:0 0 28px;padding-bottom:18px;border-bottom:1px solid ${palette.rule};">` +
      `<h1 style="margin:0 0 8px;font-family:${headFont};font-size:${Math.round(bodyPx * 1.52)}px;line-height:1.4;font-weight:${typography.headingWeight};color:${palette.ink};">${esc(doc.meta.title)}</h1>` +
      (doc.meta.subtitle
        ? `<p style="margin:0 0 8px;font-size:${bodyPx - 1}px;line-height:1.6;color:${palette.muted};">${esc(doc.meta.subtitle)}</p>`
        : '') +
      (doc.meta.author || doc.meta.date
        ? `<p style="margin:0;font-size:13px;color:${palette.muted};">${[doc.meta.author, doc.meta.date].filter((x): x is string => Boolean(x)).map(esc).join(' · ')}</p>`
        : '') +
    `</section>`
  );

  for (const b of doc.blocks) {
    if (b.kind === 'pageBreak') continue;
    if (b.kind === 'divider') {
      parts.push(`<hr style="border:0;border-top:1px solid ${palette.rule};margin:28px auto;width:42%;" />`);
      continue;
    }
    if (b.kind === 'heading') {
      const sz = b.level === 1 ? Math.round(bodyPx * 1.32) : b.level === 2 ? Math.round(bodyPx * 1.16) : bodyPx + 1;
      const border = b.level === 1 ? `border-left:3px solid ${palette.accent};padding-left:10px;` : '';
      parts.push(
        `<h${b.level || 2} style="margin:30px 0 14px;font-family:${headFont};font-size:${sz}px;line-height:1.45;font-weight:${typography.headingWeight};color:${palette.ink};${border}">${esc(b.text)}</h${b.level || 2}>`
      );
      continue;
    }
    if (b.kind === 'blockquote') {
      parts.push(
        `<blockquote style="margin:20px 0;padding:12px 16px;border-left:2px solid ${palette.rule};background:${palette.surface};color:${palette.ink};font-size:${bodyPx - 1}px;line-height:1.8;">${renderInlineText(b.text).replace(/\n/g, '<br/>')}</blockquote>`
      );
      continue;
    }
    if (b.kind === 'poem') {
      parts.push(
        `<section style="margin:22px 0;padding:10px 18px;font-size:${bodyPx}px;line-height:2.1;color:${palette.ink};">${esc(b.text).replace(/\n/g, '<br/>')}</section>`
      );
      continue;
    }
    if (b.kind === 'image') {
      parts.push(
        `<section style="margin:22px 0;text-align:center;">` +
          (b.src ? `<img src="${esc(b.src)}" alt="${esc(b.caption || b.alt || '')}" style="max-width:100%;height:auto;display:block;margin:0 auto;" />` : '') +
          (b.caption ? `<p style="margin:8px 0 0;font-size:13px;line-height:1.5;color:${palette.muted};">${esc(b.caption)}</p>` : '') +
        `</section>`
      );
      continue;
    }
    if (b.kind === 'list' && b.items) {
      const tag = b.ordered ? 'ol' : 'ul';
      parts.push(
        `<${tag} style="margin:14px 0 18px;padding-left:22px;line-height:${typography.lineHeight};">` +
          b.items.map(it => `<li style="margin:6px 0;">${renderInlineText(it)}</li>`).join('') +
        `</${tag}>`
      );
      continue;
    }
    if (b.kind === 'table' && b.rows) {
      parts.push(
        `<table style="width:100%;border-collapse:collapse;margin:20px 0;font-size:${bodyPx - 2}px;line-height:1.55;">` +
          b.rows
            .map(
              (r, ri) =>
                `<tr>${r
                  .map(c =>
                    ri === 0
                      ? `<th style="border:1px solid ${palette.rule};padding:7px 8px;background:${palette.surface};text-align:left;font-weight:600;">${esc(c)}</th>`
                      : `<td style="border:1px solid ${palette.rule};padding:7px 8px;">${esc(c)}</td>`
                  )
                  .join('')}</tr>`
            )
            .join('') +
        `</table>`
      );
      continue;
    }
    const indent = typography.indentEm > 0 ? `text-indent:${typography.indentEm}em;` : '';
    parts.push(
      `<p style="margin:0 0 ${Math.round(bodyPx * Math.max(0.65, typography.paragraphGapEm + 0.35))}px;${indent}text-align:${typography.textAlign};">${renderInlineText(b.text).replace(/\n/g, '<br/>')}</p>`
    );
  }

  if (doc.footnotes.length) {
    parts.push(
      `<section style="margin:32px 0 0;padding-top:14px;border-top:1px solid ${palette.rule};font-size:13px;line-height:1.7;color:${palette.muted};">` +
        doc.footnotes.map(f => `<p style="margin:0 0 6px;">[${f.number}] ${esc(f.text)}</p>`).join('') +
      `</section>`
    );
  }

  parts.push(`</section>`);
  return parts.join('\n');
}

export async function copyWechatRichText(html: string, plainText: string): Promise<{ ok: boolean; note: string }> {
  try {
    if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
      const item = new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([plainText], { type: 'text/plain' }),
      });
      await navigator.clipboard.write([item]);
      return { ok: true, note: '已复制富文本 HTML，可直接粘贴到微信公众号编辑器（图片若为本地数据，建议在后台按需重新上传）。' };
    }
    await navigator.clipboard.writeText(html);
    return { ok: true, note: '当前浏览器不支持富文本剪贴板，已复制 HTML 源代码。' };
  } catch {
    return { ok: false, note: '剪贴板权限受限，请直接点击「下载 HTML」或手动全选下方源码。' };
  }
}
