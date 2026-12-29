import React from 'react';
import { fontStack } from '../engine/fonts';
import type { LayoutPage, RenderedFragment } from '../engine/integrity';
import { MM_TO_PX } from '../engine/paginator';
import type { ManuscriptDoc } from '../model/document';
import type { PaperSize, TemplateConfig } from '../templates/schema';

export interface PageSheetProps {
  page: LayoutPage;
  template: TemplateConfig;
  paper: PaperSize;
  doc: ManuscriptDoc;
  showGuides?: boolean;
  onTocClick?: (pageNumber: number) => void;
}

function renderInlineFootnotes(text: string, footnotes: ManuscriptDoc['footnotes']): React.ReactNode {
  const fnNumById = new Map(footnotes.map(f => [f.id, f.number]));
  const parts: React.ReactNode[] = [];
  const re = /\[\^([^\]]+)\]/g;
  let lastIdx = 0;
  let m: RegExpExecArray | null;
  let key = 0;
  while ((m = re.exec(text)) !== null) {
    if (m.index > lastIdx) {
      parts.push(text.slice(lastIdx, m.index));
    }
    const num = fnNumById.get(m[1]) ?? m[1];
    parts.push(
      <sup className="fn-ref" key={`fn-${key++}`}>
        {num}
      </sup>
    );
    lastIdx = re.lastIndex;
  }
  if (lastIdx < text.length) {
    parts.push(text.slice(lastIdx));
  }
  return parts;
}

function renderFragment(
  frag: RenderedFragment,
  template: TemplateConfig,
  footnotes: ManuscriptDoc['footnotes'],
  idx: number
): React.ReactNode {
  const key = `${frag.blockId}-${frag.startOffset}-${idx}`;

  if (frag.kind === 'heading') {
    const lvl = frag.level || 1;
    const cls = `pf-heading pf-heading-l${lvl} ts-${template.titleStyle}`;
    if (lvl === 1) return <h1 className={cls} key={key}>{frag.text}</h1>;
    if (lvl === 2) return <h2 className={cls} key={key}>{frag.text}</h2>;
    return <h3 className={cls} key={key}>{frag.text}</h3>;
  }

  if (frag.kind === 'blockquote') {
    return (
      <blockquote className="pf-blockquote" key={key}>
        <div>{renderInlineFootnotes(frag.text, footnotes)}</div>
        {frag.cite && <div className="pf-blockquote-cite">—— {frag.cite}</div>}
      </blockquote>
    );
  }

  if (frag.kind === 'poem') {
    return (
      <div className="pf-poem" key={key}>
        {frag.text}
      </div>
    );
  }

  if (frag.kind === 'divider') {
    return <hr className="pf-divider" key={key} />;
  }

  if (frag.kind === 'list' && frag.items) {
    const Tag = frag.ordered ? 'ol' : 'ul';
    return (
      <Tag className="pf-list" key={key}>
        {frag.items.map((item, li) => (
          <li key={li}>{renderInlineFootnotes(item, footnotes)}</li>
        ))}
      </Tag>
    );
  }

  if (frag.kind === 'table' && frag.rows) {
    return (
      <div className="pf-table-wrap" key={key}>
        <table className="pf-table">
          <tbody>
            {frag.rows.map((row, ri) => (
              <tr key={ri}>
                {row.map((cell, ci) =>
                  ri === 0 ? <th key={ci}>{cell}</th> : <td key={ci}>{cell}</td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (frag.kind === 'image') {
    return (
      <figure className={`pf-figure img-${template.imageStyle}`} key={key}>
        {frag.src && <img src={frag.src} alt={frag.alt || frag.caption || '插图'} />}
        {frag.caption && <figcaption className="pf-figcaption">{frag.caption}</figcaption>}
      </figure>
    );
  }

  if (frag.kind === 'letterMeta') {
    return (
      <div className="pf-letter-meta" key={key}>
        {frag.date && <div>{frag.date}</div>}
        {frag.salutation && <div className="pf-letter-salutation">{frag.salutation}</div>}
        {frag.text && !frag.salutation && <div>{frag.text}</div>}
      </div>
    );
  }

  if (frag.kind === 'qa') {
    return (
      <p className={`pf-qa ${frag.role === 'q' ? 'is-q' : 'is-a'}`} key={key}>
        {frag.speaker && <span className="pf-qa-speaker">{frag.speaker}</span>}
        {renderInlineFootnotes(frag.text, footnotes)}
      </p>
    );
  }

  return (
    <p
      className={`pf-para ${frag.isContinuation ? 'is-continuation' : ''}`}
      key={key}
      style={frag.override?.align ? { textAlign: frag.override.align } : undefined}
    >
      {renderInlineFootnotes(frag.text, footnotes)}
    </p>
  );
}

export const PageSheet: React.FC<PageSheetProps> = ({
  page,
  template,
  paper,
  doc,
  showGuides = false,
  onTocClick,
}) => {
  const isVertical = template.writingMode === 'vertical-rl';
  const isScroll = template.paginationMode === 'scroll';
  const m = template.margins;
  const innerMm = m.inner + m.gutterExtra;
  const outerMm = m.outer;
  const padLeftMm = template.mirroredMargins ? (page.side === 'recto' ? innerMm : outerMm) : innerMm;
  const padRightMm = template.mirroredMargins ? (page.side === 'recto' ? outerMm : innerMm) : outerMm;

  const widthPx = paper.widthMm * MM_TO_PX;
  const heightPx = paper.heightMm * MM_TO_PX;

  const style: React.CSSProperties = {
    width: `${widthPx}px`,
    height: isScroll ? 'auto' : `${heightPx}px`,
    ['--p-paper' as string]: template.palette.paper,
    ['--p-surface' as string]: template.palette.surface,
    ['--p-ink' as string]: template.palette.ink,
    ['--p-muted' as string]: template.palette.muted,
    ['--p-rule' as string]: template.palette.rule,
    ['--p-accent' as string]: template.palette.accent,
    ['--p-body-font' as string]: fontStack(template.typography.bodyFontId),
    ['--p-head-font' as string]: fontStack(template.typography.headingFontId),
    ['--p-meta-font' as string]: fontStack(template.typography.metaFontId),
    ['--p-body-size' as string]: `${template.typography.bodySizePt}pt`,
    ['--p-line-height' as string]: String(template.typography.lineHeight),
    ['--p-letter-spacing' as string]: `${template.typography.letterSpacingEm}em`,
    ['--p-para-gap' as string]: `${template.typography.paragraphGapEm}em`,
    ['--p-indent' as string]: `${template.typography.indentEm}em`,
    ['--p-align' as string]: template.typography.textAlign,
    ['--p-head-scale' as string]: String(template.typography.headingScale),
    ['--p-head-weight' as string]: String(template.typography.headingWeight),
    ['--p-body-weight' as string]: String(template.typography.bodyWeight),
    ['--p-pad-top' as string]: `${m.top}mm`,
    ['--p-pad-bottom' as string]: `${m.bottom}mm`,
    ['--p-pad-left' as string]: `${padLeftMm}mm`,
    ['--p-pad-right' as string]: `${padRightMm}mm`,
    ['--p-col-gap' as string]: `${template.columnGapMm}mm`,
  };

  const classes = [
    'page-sheet',
    `grid-${template.gridMode}`,
    `kind-${page.kind}`,
    `opener-${template.chapterOpener}`,
    `side-${page.side}`,
    isVertical ? 'is-vertical' : 'is-horizontal',
    isScroll ? 'is-scroll' : '',
    template.columns === 2 && page.kind === 'body' ? 'cols-2' : '',
    showGuides ? 'show-guides' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const isSpecialUnheaded = page.kind === 'cover' || page.kind === 'titlePage' || page.kind === 'colophon';
  const showRunningHeader = !isSpecialUnheaded && !isScroll && template.runningHeader !== 'none';
  const showFolio = page.folio !== null && !isScroll && template.folioStyle !== 'hidden';

  const sidenotes =
    template.gridMode === 'sidenote'
      ? page.fragments
          .filter(f => f.note || (f.kind === 'image' && f.caption))
          .map((f, i) => ({ key: `${f.blockId}-${i}`, text: f.note || f.caption || '' }))
      : [];

  return (
    <article
      className={classes}
      style={style}
      data-page-index={page.index}
      data-page-kind={page.kind}
      data-folio={page.folio ?? ''}
    >
      {/* Classical woodblock double frame & fishtail */}
      {template.gridMode === 'classical-frame' && !isSpecialUnheaded && (
        <>
          <div className="page-classical-border" aria-hidden="true" />
          <div
            className={`page-classical-fishtail ${page.side === 'recto' ? 'side-right' : 'side-left'}`}
            aria-hidden="true"
          >
            {doc.meta.title.slice(0, 6)}
          </div>
        </>
      )}

      {/* Bauhaus top geometric bar */}
      {template.gridMode === 'bauhaus' && (
        <div className="page-bauhaus-accent" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
      )}

      {/* Swiss grid left index rule */}
      {template.gridMode === 'swiss-grid' && !isSpecialUnheaded && (
        <div className="page-swiss-rule" aria-hidden="true" />
      )}

      {/* Overflow badge */}
      {page.overflowWarning && (
        <div className="page-overflow-flag" title={page.overflowWarning}>
          溢出提示
        </div>
      )}

      {/* Running header */}
      {showRunningHeader && (
        <header className={`page-running-header rh-${template.runningHeader} side-${page.side}`}>
          {template.runningHeader === 'split-rule' ? (
            <>
              <span>{page.side === 'verso' ? doc.meta.title : page.runningChapter || doc.meta.series || ''}</span>
              <span>{page.side === 'verso' ? doc.meta.author || '' : doc.meta.title}</span>
            </>
          ) : template.runningHeader === 'index-tag' ? (
            <>
              <span>{doc.meta.series || template.name}</span>
              <span>{page.runningChapter || doc.meta.title}</span>
            </>
          ) : (
            <span>{page.runningChapter || doc.meta.title}</span>
          )}
        </header>
      )}

      {/* ── COVER ── */}
      {page.kind === 'cover' && (
        <div className={`page-cover cover-ts-${template.titleStyle}`}>
          <div className="cover-top-meta">
            <span>{doc.meta.series || template.familyLabel}</span>
            <span>{doc.meta.issue || doc.meta.date || template.number}</span>
          </div>
          <div className="cover-center">
            <h1 className="cover-title">{doc.meta.title}</h1>
            {doc.meta.subtitle && <p className="cover-subtitle">{doc.meta.subtitle}</p>}
            {doc.meta.coverImage && (
              <div className="cover-plate">
                <img src={doc.meta.coverImage} alt={doc.meta.coverCaption || doc.meta.title} />
              </div>
            )}
            {doc.meta.epigraph && (
              <div className="cover-epigraph">
                <div>{doc.meta.epigraph}</div>
                {doc.meta.epigraphCite && <div style={{ marginTop: '2mm', opacity: 0.8 }}>—— {doc.meta.epigraphCite}</div>}
              </div>
            )}
          </div>
          <div className="cover-footer">
            <span>{doc.meta.author || '佚名'}</span>
            <span>{doc.meta.publisher || '字间排版工作室'}</span>
          </div>
        </div>
      )}

      {/* ── TITLE PAGE ── */}
      {page.kind === 'titlePage' && (
        <div className="page-titlepage">
          <h1>{doc.meta.title}</h1>
          {doc.meta.subtitle && <div className="tp-sub">{doc.meta.subtitle}</div>}
          {doc.meta.author && <div className="tp-author">{doc.meta.author} 著</div>}
          <div className="tp-pub">
            {[doc.meta.publisher || '字间出版工作室', doc.meta.date].filter(Boolean).join(' · ')}
          </div>
        </div>
      )}

      {/* ── PREFACE ── */}
      {page.kind === 'preface' && (
        <div className="page-matter-block">
          <h2 className="page-matter-label">自序</h2>
          <div className="page-matter-text">{doc.meta.preface}</div>
        </div>
      )}

      {/* ── TOC ── */}
      {page.kind === 'toc' && (
        <div className="page-toc">
          <h2 className="page-toc-title">目 录</h2>
          <div className="page-toc-list">
            {(page.tocEntries || []).map((entry, ti) => (
              <button
                type="button"
                className={`page-toc-item lvl-${entry.level}`}
                key={`${entry.blockId}-${ti}`}
                onClick={() => onTocClick?.(entry.pageNumber)}
              >
                <span>{entry.title}</span>
                {!isVertical && <span className="page-toc-leader" />}
                <span className="page-toc-pnum">{entry.pageNumber}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── BODY / CHAPTER START ── */}
      {(page.kind === 'body' || page.kind === 'chapterStart' || page.kind === 'plate') && (
        <div className="page-content-area">
          {template.gridMode === 'card' ? (
            <div className="page-card-frame">
              <div className="page-main-column">
                {page.fragments.map((f, idx) => renderFragment(f, template, doc.footnotes, idx))}
              </div>
            </div>
          ) : (
            <div className="page-main-column">
              {page.fragments.map((f, idx) => renderFragment(f, template, doc.footnotes, idx))}
            </div>
          )}

          {template.gridMode === 'sidenote' && (
            <aside className="page-sidenote-rail">
              {sidenotes.map(s => (
                <div className="page-sidenote-item" key={s.key}>
                  {s.text}
                </div>
              ))}
            </aside>
          )}

          {page.footnotes.length > 0 && (
            <footer className="page-footnotes">
              {page.footnotes.map((fn, fi) => (
                <div className="page-footnote-item" key={`${fn.id}-${fn.startOffset}-${fi}`}>
                  <span className="page-footnote-num">[{fn.number}]</span>
                  <span>
                    {fn.isContinuation && <em className="page-footnote-cont">（接上页）</em>}
                    {fn.text}
                  </span>
                </div>
              ))}
            </footer>
          )}
        </div>
      )}

      {/* ── AFTERWORD ── */}
      {page.kind === 'afterword' && (
        <div className="page-matter-block">
          <h2 className="page-matter-label">后记</h2>
          <div className="page-matter-text">{doc.meta.afterword}</div>
        </div>
      )}

      {/* ── COLOPHON ── */}
      {page.kind === 'colophon' && (
        <div className="page-colophon">
          <div className="page-colophon-box">
            <div className="page-colophon-title">版权页</div>
            <div>{doc.meta.title}</div>
            {doc.meta.author && <div>作者：{doc.meta.author}</div>}
            <div style={{ marginTop: '3mm' }}>{doc.meta.colophon}</div>
          </div>
        </div>
      )}

      {/* Folio */}
      {showFolio && (
        <footer className={`page-folio folio-${template.folioStyle} side-${page.side}`}>
          {template.folioStyle === 'bottom-rule-pair' ? (
            <>
              <span>{page.side === 'verso' ? page.folio : doc.meta.title}</span>
              <span>{page.side === 'verso' ? doc.meta.author || '' : page.folio}</span>
            </>
          ) : (
            <span>{page.folio}</span>
          )}
        </footer>
      )}
    </article>
  );
};
