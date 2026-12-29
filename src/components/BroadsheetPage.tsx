import React from 'react';
import type { BroadsheetPageData } from '../engine/broadsheetPaginator';
import { computeColumnTracks } from '../engine/broadsheetGrid';
import { fontStack } from '../engine/fonts';
import type { RenderedFragment } from '../engine/integrity';
import type { ManuscriptDoc } from '../model/document';
import type { BroadsheetFormatSpec, NewspaperOverrides, NewspaperTemplate } from '../templates/newspaperSchema';

export interface BroadsheetPageProps {
  page: BroadsheetPageData;
  totalPages: number;
  template: NewspaperTemplate;
  size: BroadsheetFormatSpec;
  doc: ManuscriptDoc;
  overrides?: NewspaperOverrides;
  showGuides?: boolean;
}

function renderWithFootnoteRefs(text: string, footnotes: ManuscriptDoc['footnotes']): React.ReactNode {
  const numMap = new Map(footnotes.map(f => [f.id, f.number]));
  const parts: React.ReactNode[] = [];
  const re = /\[\^([^\]]+)\]/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    const num = numMap.get(m[1]) ?? m[1];
    parts.push(<sup className="bs-fn-ref" key={`fn-${k++}`}>[{num}]</sup>);
    last = re.lastIndex;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

function renderFrag(
  f: RenderedFragment,
  template: NewspaperTemplate,
  footnotes: ManuscriptDoc['footnotes'],
  idx: number,
  isFirstLeadPara: boolean
): React.ReactNode {
  const key = `${f.blockId}-${f.startOffset}-${idx}`;

  if (f.kind === 'heading') {
    const lvl = f.level ?? 1;
    if (lvl === 1) return <h2 className="bs-h bs-h1" key={key}>{f.text}</h2>;
    if (lvl === 2) return <h3 className="bs-h bs-h2" key={key}>{f.text}</h3>;
    return <h4 className="bs-h bs-h3" key={key}>{f.text}</h4>;
  }

  if (f.kind === 'blockquote') {
    return (
      <blockquote className="bs-quote" key={key}>
        <div>{renderWithFootnoteRefs(f.text, footnotes)}</div>
        {f.cite && <div className="bs-quote-cite">—— {f.cite}</div>}
      </blockquote>
    );
  }

  if (f.kind === 'poem') {
    return <div className="bs-poem" key={key}>{f.text}</div>;
  }

  if (f.kind === 'divider') {
    return <hr className="bs-divider" key={key} />;
  }

  if (f.kind === 'image') {
    return (
      <figure className="bs-fig" key={key}>
        {f.src && <img src={f.src} alt={f.alt || f.caption || '图版'} />}
        {f.caption && <figcaption>{f.caption}</figcaption>}
      </figure>
    );
  }

  if (f.kind === 'list' && f.items) {
    const Tag = f.ordered ? 'ol' : 'ul';
    return (
      <Tag className="bs-list" key={key}>
        {f.items.map((item, li) => (
          <li key={li}>{renderWithFootnoteRefs(item, footnotes)}</li>
        ))}
      </Tag>
    );
  }

  if (f.kind === 'table' && f.rows) {
    return (
      <table className="bs-table" key={key}>
        <tbody>
          {f.rows.map((r, ri) => (
            <tr key={ri}>
              {r.map((c, ci) => (ri === 0 ? <th key={ci}>{c}</th> : <td key={ci}>{c}</td>))}
            </tr>
          ))}
        </tbody>
      </table>
    );
  }

  const dropCap =
    isFirstLeadPara && !f.isContinuation && template.typography.dropCapLines > 0
      ? `has-dropcap dropcap-${template.typography.dropCapLines}`
      : '';

  return (
    <p className={`bs-p ${f.isContinuation ? 'is-cont' : ''} ${dropCap}`} key={key}>
      {renderWithFootnoteRefs(f.text, footnotes)}
    </p>
  );
}

export const BroadsheetPage: React.FC<BroadsheetPageProps> = ({
  page,
  totalPages,
  template,
  size,
  doc,
  overrides,
  showGuides = false,
}) => {
  const { grid, typography, palette } = template;
  const m = grid.marginsMm;
  const leftMargin = page.side === 'recto' ? m.inner : m.outer;
  const rightMargin = page.side === 'recto' ? m.outer : m.inner;
  const tracks = computeColumnTracks(size.widthMm, leftMargin, rightMargin, grid.trackRatios, grid.gutterMm);

  const nameplate = overrides?.nameplate?.trim() || doc.meta.series || '字间文化报';
  const edition = overrides?.editionLabel?.trim() || doc.meta.issue || `第 ${page.pageNumber} / ${totalPages} 版`;

  const style: React.CSSProperties = {
    width: `${size.widthMm}mm`,
    height: `${size.heightMm}mm`,
    ['--bs-paper' as string]: palette.paper,
    ['--bs-surface' as string]: palette.surface,
    ['--bs-ink' as string]: palette.ink,
    ['--bs-muted' as string]: palette.muted,
    ['--bs-rule' as string]: palette.rule,
    ['--bs-accent' as string]: palette.accent,
    ['--bs-body-font' as string]: fontStack(typography.bodyFontId),
    ['--bs-head-font' as string]: fontStack(typography.headingFontId),
    ['--bs-meta-font' as string]: fontStack(typography.metaFontId),
    ['--bs-body-size' as string]: `${typography.bodySizePt}pt`,
    ['--bs-line-height' as string]: String(typography.lineHeight),
    ['--bs-letter-spacing' as string]: `${typography.letterSpacingEm}em`,
    ['--bs-para-gap' as string]: `${typography.paragraphGapEm}em`,
    ['--bs-indent' as string]: `${typography.indentEm}em`,
    ['--bs-align' as string]: typography.textAlign,
    ['--bs-lead-pt' as string]: `${typography.leadTitlePt}pt`,
    ['--bs-sec-pt' as string]: `${typography.sectionTitlePt}pt`,
    ['--bs-deck-pt' as string]: `${typography.deckPt}pt`,
    ['--bs-quote-pt' as string]: `${typography.pullQuotePt}pt`,
    ['--bs-meta-pt' as string]: `${typography.metaPt}pt`,
    ['--bs-head-weight' as string]: String(typography.headingWeight),
    ['--bs-body-weight' as string]: String(typography.bodyWeight),
    ['--bs-gutter' as string]: `${grid.gutterMm}mm`,
    ['--bs-baseline' as string]: `${grid.baselineMm}mm`,
  };

  let usedDropCapOnPage = false;

  return (
    <article
      className={`bs-sheet ${showGuides ? 'show-grid-guides' : ''}`}
      style={style}
      data-bs-page={page.pageNumber}
      data-bs-role={page.role}
    >
      {/* Optional Grid & Baseline Guide Overlay */}
      {showGuides && (
        <>
          <div className="bs-guide-baseline" aria-hidden="true" />
          {tracks.map(t => (
            <div
              key={`gt-${t.index}`}
              className="bs-guide-track"
              style={{ left: `${t.xMm}mm`, width: `${t.widthMm}mm` }}
              aria-hidden="true"
            />
          ))}
        </>
      )}

      {/* Non-textFlow structural modules */}
      {page.modules.map(mod => {
        if (mod.kind === 'textFlow') return null;

        const posStyle: React.CSSProperties = {
          left: `${mod.xMm}mm`,
          top: `${mod.yMm}mm`,
          width: `${mod.wMm}mm`,
          height: `${mod.hMm}mm`,
        };

        if (mod.kind === 'masthead') {
          return (
            <header
              key={mod.id}
              className={`bs-mod bs-masthead bs-mast-${template.mastheadStyle}`}
              style={posStyle}
            >
              <div className="bs-mast-meta-row">
                <span>{edition}</span>
                <span>{size.widthMm} × {size.heightMm} mm · {grid.columns} 栏</span>
              </div>
              <div className="bs-mast-title">{nameplate}</div>
              <div className="bs-mast-meta-row">
                <span>{doc.meta.date || ''}</span>
                <span>{doc.meta.publisher || '字间大开本排版工作室'}</span>
                <span>第 {page.pageNumber} 版 / 共 {totalPages} 版</span>
              </div>
            </header>
          );
        }

        if (mod.kind === 'folioBar') {
          return (
            <header key={mod.id} className="bs-mod bs-folio-bar" style={posStyle}>
              <span>{nameplate}</span>
              <span className="bs-folio-mid">{page.sectionLabel || doc.meta.title}</span>
              <span className="bs-folio-num">
                {String(page.pageNumber).padStart(2, '0')} / {String(totalPages).padStart(2, '0')}
              </span>
            </header>
          );
        }

        if (mod.kind === 'headline') {
          const isVert = mod.writingMode === 'vertical-rl';
          return (
            <div
              key={mod.id}
              className={`bs-mod bs-headline ht-${template.headlineTreatment} ${mod.style === 'accent-top' ? 'hl-accent-top' : ''} ${page.role === 'chapterPage' ? 'is-chapter' : ''} ${isVert ? 'is-vertical' : ''}`}
              style={posStyle}
            >
              {page.role === 'frontPage' && doc.meta.series && (
                <div className="bs-hl-kicker">{doc.meta.series}</div>
              )}
              <h1 className="bs-hl-title">{page.headlineTitle || page.sectionLabel || doc.meta.title}</h1>
              {page.headlineDeck && <p className="bs-hl-deck">{page.headlineDeck}</p>}
              {page.headlineAuthor && <div className="bs-hl-byline">{page.headlineAuthor}</div>}
            </div>
          );
        }

        if (mod.kind === 'heroMedia' && page.heroImage) {
          return (
            <figure
              key={mod.id}
              className={`bs-mod bs-hero-media ${mod.style ? `mod-${mod.style}` : ''}`}
              style={posStyle}
            >
              <img src={page.heroImage.src} alt={page.heroImage.alt} />
              {page.heroImage.caption && (
                <figcaption className="bs-hero-caption">{page.heroImage.caption}</figcaption>
              )}
            </figure>
          );
        }

        if (mod.kind === 'pullQuote' && page.pullQuote) {
          return (
            <aside
              key={mod.id}
              className={`bs-mod bs-pullquote ${mod.style ? `mod-${mod.style}` : ''}`}
              style={posStyle}
            >
              <div className="bs-pq-text">“{page.pullQuote.text}”</div>
              {page.pullQuote.cite && <div className="bs-pq-cite">—— {page.pullQuote.cite}</div>}
            </aside>
          );
        }

        if (mod.kind === 'auxRail' && page.auxItems.length) {
          return (
            <aside
              key={mod.id}
              className={`bs-mod bs-aux-rail ${mod.style ? `mod-${mod.style}` : ''}`}
              style={posStyle}
            >
              <div className="bs-aux-title">本报导览</div>
              {page.auxItems.slice(0, 12).map((item, idx) => (
                <div className="bs-aux-item" key={idx}>
                  <span>{item.title}</span>
                  {item.pageNumber !== undefined && (
                    <span className="bs-aux-pg">第 {item.pageNumber} 版</span>
                  )}
                </div>
              ))}
            </aside>
          );
        }

        if (mod.kind === 'colophon') {
          return (
            <footer key={mod.id} className="bs-mod bs-colophon" style={posStyle}>
              <div>
                <div><strong>{nameplate} · 版权与编排信息</strong></div>
                <div>{doc.meta.title}{doc.meta.author ? ` · ${doc.meta.author}` : ''}</div>
                <div style={{ whiteSpace: 'pre-wrap' }}>{doc.meta.colophon || ''}</div>
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <div>物理开本：{size.widthMm} × {size.heightMm} mm</div>
                <div>网格：{grid.columns} 栏 · 基线 {grid.baselineMm} mm</div>
                <div>版次：共 {totalPages} 版</div>
              </div>
            </footer>
          );
        }

        return null;
      })}

      {/* Flow Slots + exact gutter rules between adjacent slots */}
      {page.slotAllocations.map((alloc, si) => {
        const { slot } = alloc;
        const nextAlloc = page.slotAllocations[si + 1];
        const drawVerticalGutterRule =
          grid.columnRule !== 'none' &&
          slot.writingMode !== 'vertical-rl' &&
          !slot.isLastInZone &&
          nextAlloc &&
          nextAlloc.slot.parentZoneId === slot.parentZoneId &&
          Math.abs(nextAlloc.slot.yMm - slot.yMm) < 1;

        const drawTierRule =
          slot.writingMode === 'vertical-rl' &&
          !slot.isLastInZone &&
          nextAlloc &&
          nextAlloc.slot.parentZoneId === slot.parentZoneId;

        return (
          <React.Fragment key={slot.id}>
            <div
              className={`bs-slot ${slot.writingMode === 'vertical-rl' ? 'is-vertical' : ''}`}
              style={{
                left: `${slot.xMm}mm`,
                top: `${slot.yMm}mm`,
                width: `${slot.wMm}mm`,
                height: `${slot.hMm}mm`,
              }}
              data-slot-id={slot.id}
            >
              {alloc.fragments.map((frag, fi) => {
                const firstChar = frag.text.trimStart()[0] || '';
                const goodDropChar = firstChar.length > 0 && !/^[一—…“”"‘’'《（\[(\d]/.test(firstChar);
                const allowDropCap =
                  !usedDropCapOnPage &&
                  frag.kind === 'paragraph' &&
                  !frag.isContinuation &&
                  goodDropChar &&
                  si === 0 &&
                  (page.role === 'frontPage' || page.role === 'chapterPage');
                if (allowDropCap) usedDropCapOnPage = true;
                return renderFrag(frag, template, doc.footnotes, fi, allowDropCap);
              })}

              {alloc.footnotes.length > 0 && (
                <div className="bs-slot-footnotes">
                  {alloc.footnotes.map((fn, fi) => (
                    <div key={`${fn.id}-${fn.startOffset}-${fi}`}>
                      [{fn.number}] {fn.isContinuation ? '（接上栏）' : ''}{fn.text}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {drawVerticalGutterRule && (
              <div
                className={`bs-gutter-rule cr-${grid.columnRule}`}
                style={{
                  left: `${slot.xMm + slot.wMm + (nextAlloc.slot.xMm - (slot.xMm + slot.wMm)) / 2}mm`,
                  top: `${slot.yMm}mm`,
                  height: `${slot.hMm}mm`,
                }}
                aria-hidden="true"
              />
            )}

            {drawTierRule && (
              <div
                className="bs-tier-rule"
                style={{
                  left: `${slot.xMm}mm`,
                  width: `${slot.wMm}mm`,
                  top: `${slot.yMm + slot.hMm + (nextAlloc.slot.yMm - (slot.yMm + slot.hMm)) / 2}mm`,
                }}
                aria-hidden="true"
              />
            )}
          </React.Fragment>
        );
      })}

      {/* Authentic broadsheet continuation markers */}
      {page.continuedFromPrev !== undefined && (
        <div className="bs-cont-badge is-top">承第 {page.continuedFromPrev} 版</div>
      )}
      {page.continuesToNext !== undefined && (
        <div className="bs-cont-badge is-bottom">下转第 {page.continuesToNext} 版</div>
      )}
    </article>
  );
};
