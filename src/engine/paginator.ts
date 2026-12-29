import {
  extractFootnoteRefs,
  getBlockCanonicalText,
  stripFootnoteMarkers,
  type DocBlock,
  type FootnoteDef,
  type ManuscriptDoc,
} from '../model/document';
import type { DesignOverrides, PaperSize, TemplateConfig } from '../templates/schema';
import { resolveTemplate } from '../templates/schema';
import { adjustBreakOffset, estimateLines } from './clreq';
import { fontStack } from './fonts';
import {
  auditLayoutIntegrity,
  type IntegrityReport,
  type LayoutPage,
  type RenderedFootnote,
  type RenderedFragment,
  type TocEntry,
} from './integrity';

export const MM_TO_PX = 96 / 25.4; // ~3.7795 px/mm
export const PT_TO_PX = 96 / 72; // 1.3333 px/pt

export interface LayoutSnapshot {
  id: string;
  runVersion: number;
  createdAt: number;
  docId: string;
  docTitle: string;
  templateId: string;
  templateVersion: number;
  template: TemplateConfig;
  paper: PaperSize;
  pageWidthPx: number;
  pageHeightPx: number;
  pages: LayoutPage[];
  toc: TocEntry[];
  integrity: IntegrityReport;
  durationMs: number;
  usedDomMeasurement: boolean;
}

export interface PaginateOptions {
  runVersion?: number;
  signal?: AbortSignal;
  onProgress?: (percent: number, stage: string) => void;
  useDom?: boolean;
  overrides?: DesignOverrides;
}

interface PendingFootnote {
  def: FootnoteDef;
  offset: number;
  splits: number;
}

function getUsableBoxPx(config: TemplateConfig, paper: PaperSize, side: 'recto' | 'verso') {
  const w = paper.widthMm * MM_TO_PX;
  const h = paper.heightMm * MM_TO_PX;
  const m = config.margins;
  const topPx = m.top * MM_TO_PX;
  const bottomPx = m.bottom * MM_TO_PX;
  const innerPx = (m.inner + m.gutterExtra) * MM_TO_PX;
  const outerPx = m.outer * MM_TO_PX;
  const leftPx = config.mirroredMargins ? (side === 'recto' ? innerPx : outerPx) : innerPx;
  const rightPx = config.mirroredMargins ? (side === 'recto' ? outerPx : innerPx) : outerPx;

  const headerReserve = config.runningHeader !== 'none' ? 24 : 8;
  const footerReserve = config.folioStyle !== 'hidden' ? 26 : 10;
  const sidenoteReserve = config.gridMode === 'sidenote' ? Math.max(108, w * 0.25) : 0;
  const frameInset = config.gridMode === 'classical-frame' ? 22 : 0;

  const usableWidth = Math.max(120, w - leftPx - rightPx - sidenoteReserve - frameInset * 2);
  const usableHeight = Math.max(120, h - topPx - bottomPx - headerReserve - footerReserve - frameInset * 2);
  const colGapPx = config.columns === 2 ? config.columnGapMm * MM_TO_PX : 0;
  const columnWidth = config.columns === 2 ? (usableWidth - colGapPx) / 2 : usableWidth;

  return { w, h, usableWidth, usableHeight, columnWidth, colGapPx, headerReserve, footerReserve };
}

class DomMeasurer {
  private host: HTMLDivElement | null = null;
  private active = false;

  constructor(private config: TemplateConfig, widthPx: number, enable: boolean) {
    if (enable && typeof document !== 'undefined' && document.body) {
      const div = document.createElement('div');
      div.setAttribute('aria-hidden', 'true');
      div.style.cssText = [
        'position:fixed',
        'left:-99999px',
        'top:0',
        `width:${widthPx}px`,
        'visibility:hidden',
        'pointer-events:none',
        `font-family:${fontStack(config.typography.bodyFontId)}`,
        `font-size:${config.typography.bodySizePt * PT_TO_PX}px`,
        `line-height:${config.typography.lineHeight}`,
        `letter-spacing:${config.typography.letterSpacingEm}em`,
        'box-sizing:border-box',
        'overflow-wrap:anywhere',
        'word-break:normal',
        'line-break:strict',
        `text-align:${config.typography.textAlign}`,
      ].join(';');
      document.body.appendChild(div);
      // Verify layout engine actually computes non-zero heights (jsdom returns 0)
      div.textContent = '测';
      const probe = div.getBoundingClientRect().height;
      if (probe > 2) {
        this.host = div;
        this.active = true;
      } else {
        div.remove();
      }
    }
  }

  get isActive(): boolean {
    return this.active;
  }

  setWidth(widthPx: number) {
    if (this.host) this.host.style.width = `${widthPx}px`;
  }

  measureTextBlock(
    text: string,
    opts: {
      fontFamily?: string;
      fontSizePx: number;
      lineHeight: number;
      fontWeight?: number;
      letterSpacingEm?: number;
      indentEm?: number;
      marginBottomPx?: number;
      marginTopPx?: number;
      whiteSpace?: 'normal' | 'pre-wrap';
      vertical?: boolean;
      maxHeightPx?: number;
      paddingLeftPx?: number;
    }
  ): number {
    if (this.host && this.active && !opts.vertical) {
      const el = document.createElement('div');
      el.style.fontFamily = opts.fontFamily || fontStack(this.config.typography.bodyFontId);
      el.style.fontSize = `${opts.fontSizePx}px`;
      el.style.lineHeight = String(opts.lineHeight);
      el.style.fontWeight = String(opts.fontWeight ?? this.config.typography.bodyWeight);
      el.style.letterSpacing = `${opts.letterSpacingEm ?? this.config.typography.letterSpacingEm}em`;
      el.style.textIndent = opts.indentEm ? `${opts.indentEm}em` : '0';
      el.style.marginTop = `${opts.marginTopPx ?? 0}px`;
      el.style.marginBottom = `${opts.marginBottomPx ?? 0}px`;
      el.style.paddingLeft = `${opts.paddingLeftPx ?? 0}px`;
      el.style.whiteSpace = opts.whiteSpace || 'normal';
      el.textContent = text || ' ';
      this.host.replaceChildren(el);
      const h = el.getBoundingClientRect().height;
      return h + (opts.marginTopPx ?? 0) + (opts.marginBottomPx ?? 0);
    }

    // Deterministic CJK metric estimation (used in jsdom tests or vertical-rl axis calculation)
    const widthPx = parseFloat(this.host?.style.width || '420') - (opts.paddingLeftPx ?? 0);
    const charStep = opts.fontSizePx * (1 + (opts.letterSpacingEm ?? this.config.typography.letterSpacingEm));
    const usable = opts.vertical ? Math.max(120, opts.maxHeightPx ?? 520) : Math.max(80, widthPx);
    const cpl = Math.max(6, Math.floor(usable / charStep));
    const firstIndent = opts.indentEm ? Math.round(opts.indentEm) : 0;
    const adjustedText = firstIndent > 0 ? '　'.repeat(firstIndent) + text : text;
    const lines = estimateLines(adjustedText, cpl);
    return lines * opts.fontSizePx * opts.lineHeight + (opts.marginTopPx ?? 0) + (opts.marginBottomPx ?? 0);
  }

  destroy() {
    this.host?.remove();
    this.host = null;
    this.active = false;
  }
}

function makeFragmentFromBlock(
  block: DocBlock,
  startOffset: number,
  endOffset: number,
  text: string,
  isContinuation = false
): RenderedFragment {
  return {
    blockId: block.id,
    kind: block.kind,
    startOffset,
    endOffset,
    text,
    level: block.level,
    isContinuation,
    ordered: block.ordered,
    items: block.items,
    rows: block.rows,
    src: block.src,
    alt: block.alt,
    caption: block.caption,
    cite: block.cite,
    role: block.role,
    speaker: block.speaker,
    note: block.override?.note,
    override: block.override,
    date: block.date,
    salutation: block.salutation,
    signature: block.signature,
  };
}

function countLinesEstimate(text: string, widthPx: number, fontSizePx: number, letterSpacingEm: number): number {
  const cpl = Math.max(6, Math.floor(widthPx / (fontSizePx * (1 + letterSpacingEm))));
  return estimateLines(text, cpl);
}

export async function paginateManuscript(
  doc: ManuscriptDoc,
  baseTemplate: TemplateConfig,
  options: PaginateOptions = {}
): Promise<LayoutSnapshot> {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const { config, paper } = resolveTemplate(baseTemplate, options.overrides);
  const runVersion = options.runVersion ?? 1;
  const signal = options.signal;
  const onProgress = options.onProgress;

  const checkAbort = () => {
    if (signal?.aborted) {
      throw new DOMException('Pagination cancelled', 'AbortError');
    }
  };

  onProgress?.(5, '准备版心与字体度量…');
  const rectoBox = getUsableBoxPx(config, paper, 'recto');
  const isVertical = config.writingMode === 'vertical-rl';
  const bodySizePx = config.typography.bodySizePt * PT_TO_PX;
  const bodyLinePx = bodySizePx * config.typography.lineHeight;
  const paraGapPx = bodySizePx * config.typography.paragraphGapEm;
  const footnoteMap = new Map<string, FootnoteDef>(doc.footnotes.map(f => [f.id, f]));

  // Fast path: continuous scroll mode (WeChat / Indie Blog / Long-image / Column)
  if (config.paginationMode === 'scroll') {
    const pages: LayoutPage[] = [];
    let runningChapter = '';
    const toc: TocEntry[] = [];
    const fragments: RenderedFragment[] = [];
    const footnotes: RenderedFootnote[] = [];
    const seenFn = new Set<string>();

    for (const b of doc.blocks) {
      if (b.kind === 'pageBreak') continue;
      if (b.kind === 'heading' && (b.level === 1 || b.level === 2)) {
        if (b.level === 1) runningChapter = b.text;
        toc.push({ blockId: b.id, title: b.text, level: b.level, pageNumber: 1 });
      }
      const txt = getBlockCanonicalText(b);
      fragments.push(makeFragmentFromBlock(b, 0, txt.length, txt));
      for (const ref of extractFootnoteRefs(txt)) {
        if (!seenFn.has(ref) && footnoteMap.has(ref)) {
          seenFn.add(ref);
          const fn = footnoteMap.get(ref)!;
          footnotes.push({ id: fn.id, number: fn.number, text: fn.text, startOffset: 0, endOffset: fn.text.length });
        }
      }
    }

    if (config.frontMatter.cover) {
      pages.push({
        index: 0,
        folio: null,
        side: 'recto',
        kind: 'cover',
        runningChapter: '',
        fragments: [],
        footnotes: [],
      });
    }
    pages.push({
      index: pages.length,
      folio: 1,
      side: 'recto',
      kind: 'body',
      runningChapter: runningChapter || doc.meta.title,
      fragments,
      footnotes,
      tocEntries: config.frontMatter.toc && toc.length ? toc : undefined,
    });
    if (config.frontMatter.colophon && doc.meta.colophon) {
      pages.push({
        index: pages.length,
        folio: null,
        side: 'verso',
        kind: 'colophon',
        runningChapter: '',
        fragments: [],
        footnotes: [],
      });
    }

    const integrity = auditLayoutIntegrity(doc, pages);
    onProgress?.(100, '排版完成');
    return {
      id: `snap-${doc.id}-${runVersion}`,
      runVersion,
      createdAt: Date.now(),
      docId: doc.id,
      docTitle: doc.meta.title,
      templateId: baseTemplate.id,
      templateVersion: baseTemplate.schemaVersion,
      template: config,
      paper,
      pageWidthPx: rectoBox.w,
      pageHeightPx: rectoBox.h,
      pages,
      toc,
      integrity,
      durationMs: Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0),
      usedDomMeasurement: false,
    };
  }

  const measurer = new DomMeasurer(config, rectoBox.columnWidth, options.useDom ?? true);

  try {
    const runPass = async (tocInput?: TocEntry[]): Promise<{ pages: LayoutPage[]; toc: TocEntry[] }> => {
      const pages: LayoutPage[] = [];
      let currentPage: LayoutPage | null = null;
      let cursor = 0; // vertical px used (or horizontal column width used in vertical-rl)
      let currentCol = 0;
      let runningChapter = doc.meta.title;
      const tocEntries: TocEntry[] = [];
      const pendingFootnotes: PendingFootnote[] = [];
      const emittedFootnoteIds = new Set<string>();

      const getBox = () => getUsableBoxPx(config, paper, (pages.length % 2 === 0 ? 'recto' : 'verso'));
      const capacity = () => {
        const b = getBox();
        return isVertical ? b.usableWidth : b.usableHeight;
      };
      const measureWidth = () => getBox().columnWidth;

      const pushPage = (kind: LayoutPage['kind'], overrideChapter?: string): LayoutPage => {
        const index = pages.length;
        const side: 'recto' | 'verso' = index % 2 === 0 ? 'recto' : 'verso';
        const numberedStart = config.frontMatter.coverCountsInFolio ? 1 : (config.frontMatter.cover ? 0 : 1);
        let folio: number | null = null;
        if (kind === 'cover' || kind === 'titlePage' || kind === 'colophon') {
          folio = config.frontMatter.coverCountsInFolio && kind === 'cover' ? 1 : null;
        } else {
          folio = index + numberedStart;
          if (folio < 1) folio = 1;
        }
        const page: LayoutPage = {
          index,
          folio,
          side,
          kind,
          runningChapter: overrideChapter ?? runningChapter,
          fragments: [],
          footnotes: [],
        };
        pages.push(page);
        currentPage = page;
        cursor = 0;
        currentCol = 0;
        measurer.setWidth(getBox().columnWidth);
        return page;
      };

      const flushFootnotesForPage = (page: LayoutPage, maxFootHeight: number) => {
        if (!pendingFootnotes.length) return;
        let used = 12; // divider rule margin
        const fnSizePx = Math.max(9.5, bodySizePx * 0.78);
        const fnLine = 1.55;
        let idx = 0;
        while (idx < pendingFootnotes.length && used < maxFootHeight) {
          const item = pendingFootnotes[idx];
          const remaining = item.def.text.slice(item.offset);
          const fullH = measurer.measureTextBlock(`[${item.def.number}] ${remaining}`, {
            fontSizePx: fnSizePx,
            lineHeight: fnLine,
            marginBottomPx: 4,
          });
          if (used + fullH <= maxFootHeight || item.splits >= 8) {
            page.footnotes.push({
              id: item.def.id,
              number: item.def.number,
              text: remaining,
              isContinuation: item.offset > 0,
              startOffset: item.offset,
              endOffset: item.def.text.length,
            });
            used += fullH;
            pendingFootnotes.splice(idx, 1);
          } else {
            const avail = maxFootHeight - used - 4;
            if (avail < fnSizePx * fnLine * 1.4) break;
            // Binary search safe split offset
            let lo = 1;
            let hi = remaining.length;
            let best = 1;
            while (lo <= hi) {
              const mid = (lo + hi) >> 1;
              const h = measurer.measureTextBlock(`[${item.def.number}] ${remaining.slice(0, mid)}`, {
                fontSizePx: fnSizePx,
                lineHeight: fnLine,
              });
              if (h <= avail) {
                best = mid;
                lo = mid + 1;
              } else {
                hi = mid - 1;
              }
            }
            const split = adjustBreakOffset(remaining, best, Math.min(8, remaining.length));
            page.footnotes.push({
              id: item.def.id,
              number: item.def.number,
              text: remaining.slice(0, split),
              isContinuation: item.offset > 0,
              startOffset: item.offset,
              endOffset: item.offset + split,
            });
            item.offset += split;
            item.splits++;
            break;
          }
        }
      };

      const closePage = () => {
        if (!currentPage) return;
        const maxFnH = Math.max(84, capacity() * 0.34);
        flushFootnotesForPage(currentPage, maxFnH);
      };

      const ensureBodyPage = () => {
        if (!currentPage || ['cover', 'titlePage', 'preface', 'toc', 'afterword', 'colophon'].includes(currentPage.kind)) {
          pushPage('body');
        }
        return currentPage!;
      };

      const advanceColumnOrPage = () => {
        if (config.columns === 2 && !isVertical && currentCol === 0 && currentPage) {
          currentCol = 1;
          cursor = 0;
          return;
        }
        closePage();
        pushPage('body');
      };

      const queueFootnotesInText = (text: string) => {
        for (const ref of extractFootnoteRefs(text)) {
          if (emittedFootnoteIds.has(ref)) continue;
          const def = footnoteMap.get(ref);
          if (def) {
            emittedFootnoteIds.add(ref);
            pendingFootnotes.push({ def, offset: 0, splits: 0 });
          }
        }
      };

      // Front matter
      if (config.frontMatter.cover) pushPage('cover', '');
      if (config.frontMatter.titlePage) pushPage('titlePage', '');
      if (config.frontMatter.preface && doc.meta.preface) pushPage('preface', '序言');
      if (config.frontMatter.toc && doc.blocks.some(b => b.kind === 'heading' && (b.level === 1 || b.level === 2))) {
        const tp = pushPage('toc', '目录');
        tp.tocEntries = tocInput ? [...tocInput] : doc.blocks
          .filter(b => b.kind === 'heading' && (b.level === 1 || b.level === 2))
          .map(b => ({ blockId: b.id, title: b.text, level: b.level || 1, pageNumber: 1 }));
      }

      // Main body blocks
      const total = doc.blocks.length;
      const colMax = () => capacity();
      const totalColsCap = () => (config.columns === 2 && !isVertical ? capacity() * 2 : capacity());

      for (let bi = 0; bi < total; bi++) {
        if (bi % 12 === 0) {
          checkAbort();
          onProgress?.(10 + Math.round((bi / Math.max(1, total)) * 80), `正在排版第 ${bi + 1} / ${total} 段…`);
          // Cooperative yield on large manuscripts so UI stays responsive
          if (total > 80) {
            await new Promise<void>(r => setTimeout(r, 0));
          }
        }

        const block = doc.blocks[bi];
        const nextBlock = doc.blocks[bi + 1];

        if (block.kind === 'pageBreak') {
          const cur = currentPage as LayoutPage | null;
          if (cur && cur.fragments.length > 0) {
            closePage();
            pushPage('body');
          }
          continue;
        }

        if (block.kind === 'divider') {
          const p = ensureBodyPage();
          const h = 24;
          if (cursor + h > colMax() && p.fragments.length > 0) advanceColumnOrPage();
          p.fragments.push(makeFragmentFromBlock(block, 0, 0, ''));
          cursor += h;
          continue;
        }

        {
          const curBefore = currentPage as LayoutPage | null;
          if (block.override?.breakBeforePage && curBefore && curBefore.fragments.length > 0) {
            closePage();
            pushPage('body');
          }
        }

        // Heading with keep-with-next protection
        if (block.kind === 'heading') {
          const isH1 = (block.level ?? 1) === 1;
          if (isH1) runningChapter = block.text;

          const curH = currentPage as LayoutPage | null;
          if (isH1 && config.frontMatter.chapterStartsNewPage && curH && (curH.fragments.length > 0 || curH.kind === 'toc')) {
            closePage();
            pushPage(config.chapterOpener === 'full-page-title' ? 'chapterStart' : 'body', block.text);
          } else {
            ensureBodyPage();
          }

          if (currentPage) (currentPage as LayoutPage).runningChapter = runningChapter;
          const hSize = bodySizePx * (isH1 ? config.typography.headingScale : block.level === 2 ? Math.max(1.16, config.typography.headingScale * 0.78) : 1.08);
          const hTop = isH1 && cursor > 0 ? bodySizePx * 1.4 : isH1 ? (config.chapterOpener === 'sink-top' ? bodySizePx * 2.2 : 0) : bodySizePx * 1.0;
          const hBottom = bodySizePx * 0.55;
          const headingH = measurer.measureTextBlock(block.text, {
            fontFamily: fontStack(config.typography.headingFontId),
            fontSizePx: hSize,
            lineHeight: 1.38,
            fontWeight: config.typography.headingWeight,
            marginTopPx: hTop,
            marginBottomPx: hBottom,
            vertical: isVertical,
            maxHeightPx: getBox().usableHeight,
          });
          // Reserve space for at least 2 lines of the following block (prevents orphan heading!)
          const minFollowH = nextBlock && nextBlock.kind !== 'pageBreak' ? bodyLinePx * 2.2 : 0;

          if (cursor + headingH + minFollowH > colMax() && cursor > 0) {
            advanceColumnOrPage();
            if (currentPage) (currentPage as LayoutPage).runningChapter = runningChapter;
          }

          // Recompute if heading landed at top of a new page
          const landedH = measurer.measureTextBlock(block.text, {
            fontFamily: fontStack(config.typography.headingFontId),
            fontSizePx: hSize,
            lineHeight: 1.38,
            fontWeight: config.typography.headingWeight,
            marginTopPx: cursor === 0 && isH1 && config.chapterOpener === 'sink-top' ? bodySizePx * 1.8 : 0,
            marginBottomPx: hBottom,
            vertical: isVertical,
            maxHeightPx: getBox().usableHeight,
          });

          const targetPage = currentPage!;
          targetPage.fragments.push(makeFragmentFromBlock(block, 0, block.text.length, block.text));
          if (block.level === 1 || block.level === 2) {
            tocEntries.push({
              blockId: block.id,
              title: block.text,
              level: block.level,
              pageNumber: targetPage.folio ?? targetPage.index + 1,
            });
          }
          cursor += Math.min(landedH, colMax());

          if (isH1 && config.chapterOpener === 'full-page-title') {
            closePage();
            pushPage('body', block.text);
          }
          continue;
        }

        // Image (atomic figure + caption, proportional downscaling)
        if (block.kind === 'image') {
          ensureBodyPage();
          const capText = block.caption || '';
          const capH = capText ? 26 : 0;
          const baseImgH = config.imageStyle === 'cinema-235'
            ? Math.round(measureWidth() / 2.35)
            : config.imageStyle === 'gallery-plate'
            ? Math.min(getBox().usableHeight * 0.64, measureWidth() * 0.85)
            : Math.min(getBox().usableHeight * 0.46, measureWidth() * 0.62);
          const totalImgH = Math.min(colMax() * 0.92, baseImgH + capH + 18);

          if (cursor + totalImgH > colMax() && cursor > 0) {
            advanceColumnOrPage();
          }
          currentPage!.fragments.push(makeFragmentFromBlock(block, 0, capText.length, capText));
          cursor += totalImgH;
          continue;
        }

        // List / Table (atomic if fits on fresh page, else safe row/item split)
        if (block.kind === 'list' && block.items) {
          ensureBodyPage();
          const joined = block.items.join('\n');
          const listH = measurer.measureTextBlock(joined, {
            fontSizePx: bodySizePx * 0.96,
            lineHeight: config.typography.lineHeight,
            marginBottomPx: paraGapPx + 10,
            paddingLeftPx: 18,
            vertical: isVertical,
            maxHeightPx: getBox().usableHeight,
          });
          if (cursor + listH <= colMax() || cursor === 0) {
            currentPage!.fragments.push(makeFragmentFromBlock(block, 0, joined.length, joined));
            queueFootnotesInText(joined);
            cursor += listH;
          } else {
            advanceColumnOrPage();
            currentPage!.fragments.push(makeFragmentFromBlock(block, 0, joined.length, joined));
            queueFootnotesInText(joined);
            cursor += Math.min(listH, colMax());
          }
          continue;
        }

        if (block.kind === 'table' && block.rows) {
          ensureBodyPage();
          const joined = block.rows.map(r => r.join('\t')).join('\n');
          const tableH = Math.max(48, block.rows.length * (bodySizePx * 2.1 + 6) + 18);
          if (cursor + tableH > colMax() && cursor > 0) {
            advanceColumnOrPage();
          }
          currentPage!.fragments.push(makeFragmentFromBlock(block, 0, joined.length, joined));
          cursor += Math.min(tableH, colMax());
          continue;
        }

        // Poetry: preserve line breaks, split ONLY between verse lines
        if (block.kind === 'poem') {
          ensureBodyPage();
          const full = block.text;
          const lines = full.split('\n');
          let lineIdx = 0;
          let charOffset = 0;

          while (lineIdx < lines.length) {
            const avail = colMax() - cursor;
            const poemLineH = bodySizePx * Math.max(1.9, config.typography.lineHeight);
            const padTop = lineIdx === 0 ? 10 : 0;
            const maxLines = Math.floor((avail - padTop - 10) / poemLineH);

            if (maxLines < 2 && cursor > 0) {
              advanceColumnOrPage();
              continue;
            }
            const take = Math.max(1, Math.min(lines.length - lineIdx, maxLines > 0 ? maxLines : lines.length));
            const sliceLines = lines.slice(lineIdx, lineIdx + take);
            const isLast = lineIdx + take >= lines.length;
            const sliceText = sliceLines.join('\n') + (isLast ? '' : '\n');
            const start = charOffset;
            const end = Math.min(full.length, start + sliceText.length);
            currentPage!.fragments.push(
              makeFragmentFromBlock(block, start, end, full.slice(start, end), lineIdx > 0)
            );
            cursor += take * poemLineH + padTop + (isLast ? 14 : 0);
            charOffset = end;
            lineIdx += take;
            if (!isLast) advanceColumnOrPage();
          }
          continue;
        }

        // Paragraph / Blockquote / LetterMeta / QA — real height measurement + CLREQ safe split + orphan/widow guard
        const fullText = block.text;
        if (!fullText.length) continue;

        const isQuote = block.kind === 'blockquote';
        const fSize = bodySizePx * (isQuote ? 0.94 : 1) * (block.override?.fontScale ?? 1);
        const lHeight = block.override?.lineHeight ?? (isQuote ? Math.max(1.65, config.typography.lineHeight - 0.08) : config.typography.lineHeight);
        const indent = isQuote ? 0 : (block.override?.indentEm ?? config.typography.indentEm);
        const padLeft = isQuote ? 18 : 0;
        const gapAfter = (isQuote ? paraGapPx + 14 : paraGapPx);
        const reservedForPendingFn = pendingFootnotes.length ? Math.min(capacity() * 0.24, pendingFootnotes.length * 36) : 0;
        const effectiveCap = () => Math.max(bodyLinePx * 3, colMax() - reservedForPendingFn);

        let offset = 0;
        let splitGuard = 0;
        while (offset < fullText.length && splitGuard < 40) {
          splitGuard++;
          ensureBodyPage();
          const remaining = fullText.slice(offset);
          const displayRem = stripFootnoteMarkers(remaining);
          const curIndent = offset === 0 ? indent : 0;
          const fullH = measurer.measureTextBlock(displayRem, {
            fontSizePx: fSize,
            lineHeight: lHeight,
            indentEm: curIndent,
            marginBottomPx: gapAfter,
            paddingLeftPx: padLeft,
            vertical: isVertical,
            maxHeightPx: getBox().usableHeight,
          });

          const avail = effectiveCap() - cursor;

          if (fullH <= avail) {
            currentPage!.fragments.push(makeFragmentFromBlock(block, offset, fullText.length, remaining, offset > 0));
            queueFootnotesInText(remaining);
            cursor += fullH;
            offset = fullText.length;
            break;
          }

          // Check total lines: keep short paragraphs (<= 3 lines) together on next page
          const totalLines = countLinesEstimate(displayRem, measureWidth() - padLeft, fSize, config.typography.letterSpacingEm);
          if (totalLines <= 3 && cursor > 0) {
            advanceColumnOrPage();
            continue;
          }

          // If less than 2 lines remain on this page/column, push cleanly to next (orphan control)
          if (avail < fSize * lHeight * 2.15 && cursor > 0) {
            advanceColumnOrPage();
            continue;
          }

          // Binary search maximum fitting character count
          let lo = 1;
          let hi = remaining.length;
          let best = 1;
          while (lo <= hi) {
            const mid = (lo + hi) >> 1;
            const probe = stripFootnoteMarkers(remaining.slice(0, mid));
            const h = measurer.measureTextBlock(probe, {
              fontSizePx: fSize,
              lineHeight: lHeight,
              indentEm: curIndent,
              paddingLeftPx: padLeft,
              vertical: isVertical,
              maxHeightPx: getBox().usableHeight,
            });
            if (h <= avail) {
              best = mid;
              lo = mid + 1;
            } else {
              hi = mid - 1;
            }
          }

          // Ensure split doesn't leave a single orphan line at bottom or a single widow line at top
          let splitAt = adjustBreakOffset(remaining, best, Math.min(12, remaining.length));
          const leftLines = countLinesEstimate(remaining.slice(0, splitAt), measureWidth() - padLeft, fSize, config.typography.letterSpacingEm);
          const rightLines = countLinesEstimate(remaining.slice(splitAt), measureWidth() - padLeft, fSize, config.typography.letterSpacingEm);
          if (leftLines < 2 && cursor > 0) {
            advanceColumnOrPage();
            continue;
          }
          if (rightLines < 2 && totalLines >= 4 && splitAt > 20) {
            // Pull back ~1 line so next page gets at least 2 lines (widow control)
            const cpl = Math.max(10, Math.floor((measureWidth() - padLeft) / (fSize * (1 + config.typography.letterSpacingEm))));
            splitAt = adjustBreakOffset(remaining, Math.max(12, splitAt - cpl), 12);
          }

          // Guarantee forward progress
          if (splitAt <= 0 || splitAt >= remaining.length) {
            if (cursor > 0) {
              advanceColumnOrPage();
              continue;
            }
            splitAt = remaining.length;
          }

          const slice = remaining.slice(0, splitAt);
          currentPage!.fragments.push(
            makeFragmentFromBlock(block, offset, offset + splitAt, slice, offset > 0)
          );
          queueFootnotesInText(slice);
          offset += splitAt;
          if (offset < fullText.length) {
            advanceColumnOrPage();
          } else {
            cursor += Math.min(fullH, totalColsCap());
          }
        }
      }

      // Close last body page & flush any lingering split footnotes
      closePage();
      let flushGuard = 0;
      while (pendingFootnotes.length && flushGuard < 8) {
        flushGuard++;
        const overflowPage = pushPage('body', runningChapter);
        flushFootnotesForPage(overflowPage, capacity() * 0.9);
      }

      // Back matter
      if (config.frontMatter.afterword && doc.meta.afterword) {
        pushPage('afterword', '后记');
      }
      if (config.frontMatter.colophon && doc.meta.colophon) {
        pushPage('colophon', '');
      }

      return { pages, toc: tocEntries };
    };

    // Pass 1
    const pass1 = await runPass();
    checkAbort();

    // Pass 2: refresh TOC page numbers if enabled and changed
    let finalResult = pass1;
    if (config.frontMatter.toc && pass1.toc.length > 0) {
      onProgress?.(92, '正在回填精确目录页码…');
      finalResult = await runPass(pass1.toc);
    }

    const integrity = auditLayoutIntegrity(doc, finalResult.pages);
    onProgress?.(100, '排版完成');

    return {
      id: `snap-${doc.id}-${runVersion}`,
      runVersion,
      createdAt: Date.now(),
      docId: doc.id,
      docTitle: doc.meta.title,
      templateId: baseTemplate.id,
      templateVersion: baseTemplate.schemaVersion,
      template: config,
      paper,
      pageWidthPx: rectoBox.w,
      pageHeightPx: rectoBox.h,
      pages: finalResult.pages,
      toc: finalResult.toc,
      integrity,
      durationMs: Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0),
      usedDomMeasurement: measurer.isActive,
    };
  } finally {
    measurer.destroy();
  }
}
