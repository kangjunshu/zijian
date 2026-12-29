import {
  extractFootnoteRefs,
  getBlockCanonicalText,
  stripFootnoteMarkers,
  type DocBlock,
  type FootnoteDef,
  type ManuscriptDoc,
} from '../model/document';
import {
  resolveNewspaperTemplate,
  type BroadsheetFormatSpec,
  type NewspaperOverrides,
  type NewspaperTemplate,
  type PageRole,
} from '../templates/newspaperSchema';
import {
  resolvePageBlueprint,
  type CollisionIssue,
  type FlowSlot,
  type PlacedModule,
} from './broadsheetGrid';
import { adjustBreakOffset, estimateLines } from './clreq';
import { fontStack } from './fonts';
import { auditLayoutIntegrity, type IntegrityReport, type RenderedFootnote, type RenderedFragment, type TocEntry } from './integrity';

export const MM_TO_PX = 96 / 25.4;
export const PT_TO_PX = 96 / 72;

export interface SlotAllocation {
  slot: FlowSlot;
  fragments: RenderedFragment[];
  footnotes: RenderedFootnote[];
  overflowed: boolean;
  usedRatio: number; // 0..1
}

export interface BroadsheetPageData {
  index: number; // 0-based
  pageNumber: number; // 1-based physical版次
  side: 'recto' | 'verso';
  role: PageRole;
  sectionLabel: string;
  headlineTitle?: string;
  headlineDeck?: string;
  headlineAuthor?: string;
  heroImage?: { src: string; alt: string; caption?: string };
  pullQuote?: { text: string; cite?: string };
  auxItems: Array<{ title: string; pageNumber?: number }>;
  modules: PlacedModule[];
  slotAllocations: SlotAllocation[];
  allFragments: RenderedFragment[];
  allFootnotes: RenderedFootnote[];
  continuedFromPrev?: number;
  continuesToNext?: number;
  collisions: CollisionIssue[];
  fillRatio: number;
}

export interface BroadsheetIntegrityReport extends IntegrityReport {
  moduleCollisions: number;
  overflowSlots: number;
  lastPageFillRatio: number;
  collisionDetails: CollisionIssue[];
}

export interface BroadsheetSnapshot {
  id: string;
  runVersion: number;
  createdAt: number;
  docId: string;
  docTitle: string;
  templateId: string;
  template: NewspaperTemplate;
  size: BroadsheetFormatSpec;
  pageWidthPx: number;
  pageHeightPx: number;
  pages: BroadsheetPageData[];
  toc: TocEntry[];
  integrity: BroadsheetIntegrityReport;
  durationMs: number;
  usedDomMeasurement: boolean;
  targetPagesRequested?: number | null;
  targetFeedback?: string;
}

export interface BroadsheetPaginateOptions {
  runVersion?: number;
  signal?: AbortSignal;
  overrides?: NewspaperOverrides;
  useDom?: boolean;
  onProgress?: (percent: number, stage: string) => void;
}

class SlotMeasurer {
  private host: HTMLDivElement | null = null;
  public isActive = false;

  constructor(private config: NewspaperTemplate, enable: boolean) {
    if (enable && typeof document !== 'undefined' && document.body) {
      const div = document.createElement('div');
      div.setAttribute('aria-hidden', 'true');
      div.style.cssText = [
        'position:fixed',
        'left:-99999px',
        'top:0',
        'visibility:hidden',
        'pointer-events:none',
        'box-sizing:border-box',
        'overflow-wrap:anywhere',
        'word-break:normal',
        'line-break:strict',
        'font-synthesis:none',
      ].join(';');
      document.body.appendChild(div);
      div.style.width = '300px';
      div.textContent = '测';
      if (div.getBoundingClientRect().height > 2) {
        this.host = div;
        this.isActive = true;
      } else {
        div.remove();
      }
    }
  }

  measureText(
    text: string,
    slotWpx: number,
    slotHpx: number,
    opts: {
      fontFamily?: string;
      fontSizePx: number;
      lineHeight: number;
      fontWeight?: number;
      letterSpacingEm?: number;
      indentEm?: number;
      marginTopPx?: number;
      marginBottomPx?: number;
      whiteSpace?: 'normal' | 'pre-wrap';
      vertical?: boolean;
      textAlign?: string;
    }
  ): number {
    if (this.host && this.isActive && !opts.vertical) {
      this.host.style.width = `${Math.max(40, slotWpx)}px`;
      const el = document.createElement('div');
      el.style.fontFamily = opts.fontFamily || fontStack(this.config.typography.bodyFontId);
      el.style.fontSize = `${opts.fontSizePx}px`;
      el.style.lineHeight = String(opts.lineHeight);
      el.style.fontWeight = String(opts.fontWeight ?? this.config.typography.bodyWeight);
      el.style.letterSpacing = `${opts.letterSpacingEm ?? this.config.typography.letterSpacingEm}em`;
      el.style.textIndent = opts.indentEm ? `${opts.indentEm}em` : '0';
      el.style.textAlign = opts.textAlign || this.config.typography.textAlign;
      el.style.whiteSpace = opts.whiteSpace || 'normal';
      el.textContent = text || ' ';
      this.host.replaceChildren(el);
      const h = el.getBoundingClientRect().height;
      return h + (opts.marginTopPx ?? 0) + (opts.marginBottomPx ?? 0);
    }

    // Deterministic CJK estimation (jsdom or vertical-rl axis length)
    const charStep = opts.fontSizePx * (1 + (opts.letterSpacingEm ?? this.config.typography.letterSpacingEm));
    const axisSpan = opts.vertical ? Math.max(80, slotHpx) : Math.max(60, slotWpx);
    const charsPerLine = Math.max(4, Math.floor(axisSpan / charStep));
    const indent = opts.indentEm ? Math.round(opts.indentEm) : 0;
    const adjusted = indent > 0 ? '　'.repeat(indent) + text : text;
    const lines = estimateLines(adjusted, charsPerLine);
    return lines * opts.fontSizePx * opts.lineHeight + (opts.marginTopPx ?? 0) + (opts.marginBottomPx ?? 0);
  }

  destroy() {
    this.host?.remove();
    this.host = null;
    this.isActive = false;
  }
}

function makeFragment(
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
    override: block.override,
    date: block.date,
    salutation: block.salutation,
    signature: block.signature,
  };
}

interface PendingFootnote {
  def: FootnoteDef;
  offset: number;
  splits: number;
}

async function runSingleLayout(
  doc: ManuscriptDoc,
  config: NewspaperTemplate,
  size: BroadsheetFormatSpec,
  overrides: NewspaperOverrides | undefined,
  measurer: SlotMeasurer,
  signal?: AbortSignal,
  onProgress?: (pct: number, stage: string) => void
): Promise<{ pages: BroadsheetPageData[]; toc: TocEntry[] }> {
  const checkAbort = () => {
    if (signal?.aborted) throw new DOMException('Pagination aborted', 'AbortError');
  };

  const bodySizePx = config.typography.bodySizePt * PT_TO_PX;
  const linePx = bodySizePx * config.typography.lineHeight;
  const paraGapPx = bodySizePx * config.typography.paragraphGapEm;
  const headFont = fontStack(config.typography.headingFontId);
  const bodyFont = fontStack(config.typography.bodyFontId);

  // Extract chapter index for auxRail (only real headings from user manuscript!)
  const realHeadings = doc.blocks
    .filter(b => b.kind === 'heading' && (b.level ?? 1) === 1)
    .map(b => ({ blockId: b.id, title: b.text, level: (b.level ?? 1) as 1 | 2 | 3 }));

  const firstImageBlock = doc.blocks.find(b => b.kind === 'image' && b.src);
  const firstQuoteBlock = doc.blocks.find(b => b.kind === 'blockquote');

  const fnById = new Map<string, FootnoteDef>(doc.footnotes.map(f => [f.id, f]));
  const queuedFnIds = new Set<string>();
  const pendingFootnotes: PendingFootnote[] = [];

  const pages: BroadsheetPageData[] = [];
  const tocEntries: TocEntry[] = [];
  const tocPageMap = new Map<string, number>();

  // Peek ahead to determine which blueprint role suits the upcoming page
  const choosePageRole = (pageIndex: number, upcomingBlockIdx: number, remainingBlocks: number): PageRole => {
    if (pageIndex === 0) return 'frontPage';
    if (remainingBlocks <= 4 && pages.length >= 2) return 'closingPage';
    const nextB = doc.blocks[upcomingBlockIdx];
    const nextTwo = doc.blocks.slice(upcomingBlockIdx, upcomingBlockIdx + 3);
    if (nextTwo.some(b => b.kind === 'image' && b.src)) return 'photoPage';
    if (nextB?.kind === 'heading' && (nextB.level ?? 1) === 1) return 'chapterPage';
    return 'bodyPage';
  };

  let runningSection = realHeadings[0]?.title || doc.meta.series || '';
  let heroUsedInFront = false;
  let quoteUsedInFront = false;

  const createPage = (role: PageRole, upcomingIdx: number): BroadsheetPageData => {
    const pageIndex = pages.length;
    const pageNumber = pageIndex + 1;
    const side: 'recto' | 'verso' = pageNumber % 2 === 1 ? 'recto' : 'verso';
    const variant = overrides?.pageVariantOverrides?.[pageIndex] ?? 0;

    const hasFrontHero = role === 'frontPage' && Boolean(doc.meta.coverImage || firstImageBlock?.src);
    const hasPhotoHero = role === 'photoPage' && doc.blocks.slice(upcomingIdx, upcomingIdx + 4).some(b => b.kind === 'image' && b.src);
    const hasImage = hasFrontHero || hasPhotoHero;
    const hasQuote = (role === 'frontPage' && Boolean(doc.meta.epigraph || firstQuoteBlock)) ||
      (role !== 'frontPage' && Boolean(firstQuoteBlock));
    const hasAux = realHeadings.length >= 2;
    const hasColophon = role === 'closingPage' && Boolean(doc.meta.colophon || doc.meta.publisher);
    const hasHeadline = role === 'frontPage' || role === 'chapterPage';

    const geo = resolvePageBlueprint(config.blueprints[role], size, config.grid, {
      side,
      hasImage,
      hasQuote,
      hasAuxContent: hasAux,
      hasColophon,
      hasHeadline,
      isVerticalPage: config.writingMode === 'vertical-rl',
      variant,
    });

    const page: BroadsheetPageData = {
      index: pageIndex,
      pageNumber,
      side,
      role,
      sectionLabel: runningSection,
      headlineTitle: role === 'frontPage' ? doc.meta.title : undefined,
      headlineDeck: role === 'frontPage' ? doc.meta.subtitle : undefined,
      headlineAuthor: role === 'frontPage' ? [doc.meta.author, doc.meta.date].filter(Boolean).join(' · ') : undefined,
      heroImage:
        role === 'frontPage' && doc.meta.coverImage
          ? { src: doc.meta.coverImage, alt: doc.meta.title, caption: doc.meta.coverCaption }
          : undefined,
      pullQuote:
        hasQuote && (role === 'frontPage' ? doc.meta.epigraph : firstQuoteBlock?.text)
          ? {
              text: role === 'frontPage' && doc.meta.epigraph ? doc.meta.epigraph : firstQuoteBlock!.text,
              cite: role === 'frontPage' && doc.meta.epigraph ? doc.meta.epigraphCite : firstQuoteBlock?.cite,
            }
          : undefined,
      auxItems: realHeadings.map(h => ({ title: h.title, pageNumber: tocPageMap.get(h.blockId) })),
      modules: geo.modules,
      slotAllocations: geo.flowSlots.map(slot => ({
        slot,
        fragments: [],
        footnotes: [],
        overflowed: false,
        usedRatio: 0,
      })),
      allFragments: [],
      allFootnotes: [],
      collisions: geo.collisions,
      fillRatio: 0,
    };

    if (role === 'frontPage' && doc.meta.coverImage) heroUsedInFront = true;
    if (role === 'frontPage' && doc.meta.epigraph) quoteUsedInFront = true;
    void heroUsedInFront;
    void quoteUsedInFront;

    pages.push(page);
    return page;
  };

  let curPage: BroadsheetPageData = createPage('frontPage', 0);
  let curSlotIdx = 0;
  let slotCursorPx = 0;

  const currentAlloc = () => curPage.slotAllocations[curSlotIdx];
  const slotAxisCapPx = (slot: FlowSlot) =>
    (slot.writingMode === 'vertical-rl' ? slot.wMm : slot.hMm) * MM_TO_PX;
  const slotWidthPx = (slot: FlowSlot) => slot.wMm * MM_TO_PX;
  const slotHeightPx = (slot: FlowSlot) => slot.hMm * MM_TO_PX;

  const finalizeSlot = () => {
    const alloc = currentAlloc();
    if (!alloc) return;
    const cap = Math.max(1, slotAxisCapPx(alloc.slot));
    alloc.usedRatio = Math.min(1, slotCursorPx / cap);
    if (slotCursorPx > cap + linePx * 0.8) {
      alloc.overflowed = true;
    }
  };

  const flushFootnotesIntoSlot = (alloc: SlotAllocation, maxPx: number): number => {
    if (!pendingFootnotes.length || maxPx < bodySizePx * 2.2) return 0;
    const fnSizePx = Math.max(9.5, bodySizePx * 0.78);
    const fnLinePx = fnSizePx * 1.48;
    let used = 10;
    while (pendingFootnotes.length && used + fnLinePx < maxPx) {
      const pf = pendingFootnotes[0];
      const rem = pf.def.text.slice(pf.offset);
      const h = measurer.measureText(`[${pf.def.number}] ${rem}`, slotWidthPx(alloc.slot), slotHeightPx(alloc.slot), {
        fontFamily: fontStack(config.typography.metaFontId),
        fontSizePx: fnSizePx,
        lineHeight: 1.48,
        vertical: alloc.slot.writingMode === 'vertical-rl',
      });
      if (used + h <= maxPx) {
        const rendered: RenderedFootnote = {
          id: pf.def.id,
          number: pf.def.number,
          text: rem,
          isContinuation: pf.offset > 0,
          startOffset: pf.offset,
          endOffset: pf.def.text.length,
        };
        alloc.footnotes.push(rendered);
        curPage.allFootnotes.push(rendered);
        used += h + 3;
        pendingFootnotes.shift();
      } else if (pf.splits < 8) {
        const linesFit = Math.max(1, Math.floor((maxPx - used) / fnLinePx));
        const charStep = fnSizePx * 1.02;
        const axis = alloc.slot.writingMode === 'vertical-rl' ? slotHeightPx(alloc.slot) : slotWidthPx(alloc.slot);
        const approx = Math.max(1, Math.floor(axis / charStep) * linesFit);
        const cut = adjustBreakOffset(rem, approx, Math.max(1, rem.length - 1));
        if (cut <= 0) break;
        const part = rem.slice(0, cut);
        const rendered: RenderedFootnote = {
          id: pf.def.id,
          number: pf.def.number,
          text: part,
          isContinuation: pf.offset > 0,
          startOffset: pf.offset,
          endOffset: pf.offset + part.length,
        };
        alloc.footnotes.push(rendered);
        curPage.allFootnotes.push(rendered);
        pf.offset += cut;
        pf.splits++;
        used = maxPx;
        break;
      } else {
        // Hard loop guard: flush remainder cleanly
        const rendered: RenderedFootnote = {
          id: pf.def.id,
          number: pf.def.number,
          text: rem,
          isContinuation: pf.offset > 0,
          startOffset: pf.offset,
          endOffset: pf.def.text.length,
        };
        alloc.footnotes.push(rendered);
        curPage.allFootnotes.push(rendered);
        pendingFootnotes.shift();
        break;
      }
    }
    return used;
  };

  const finalizePage = () => {
    finalizeSlot();
    const alloc = currentAlloc();
    if (alloc && pendingFootnotes.length) {
      const rem = Math.max(0, slotAxisCapPx(alloc.slot) - slotCursorPx);
      flushFootnotesIntoSlot(alloc, Math.min(rem, slotAxisCapPx(alloc.slot) * 0.4));
    }
    const ratios = curPage.slotAllocations.map(a => a.usedRatio);
    curPage.fillRatio = ratios.length ? ratios.reduce((s, r) => s + r, 0) / ratios.length : 0;
  };

  const advanceSlotOrPage = (upcomingIdx: number) => {
    finalizeSlot();
    if (curSlotIdx + 1 < curPage.slotAllocations.length) {
      curSlotIdx++;
      slotCursorPx = 0;
      return;
    }
    const prevPage = curPage;
    finalizePage();
    const role = choosePageRole(pages.length, upcomingIdx, Math.max(0, doc.blocks.length - upcomingIdx));
    const nextPage = createPage(role, upcomingIdx);
    prevPage.continuesToNext = nextPage.pageNumber;
    nextPage.continuedFromPrev = prevPage.pageNumber;
    curPage = nextPage;
    curSlotIdx = 0;
    slotCursorPx = 0;
  };

  const queueFootnotesForText = (text: string) => {
    for (const refId of extractFootnoteRefs(text)) {
      if (queuedFnIds.has(refId)) continue;
      const def = fnById.get(refId);
      if (def) {
        queuedFnIds.add(refId);
        pendingFootnotes.push({ def, offset: 0, splits: 0 });
      }
    }
  };

  const total = doc.blocks.length;
  for (let bi = 0; bi < total; bi++) {
    if (bi % 16 === 0) {
      checkAbort();
      onProgress?.(8 + Math.round((bi / Math.max(1, total)) * 84), `正在排版第 ${bi + 1} / ${total} 块…`);
      if (total > 90) await new Promise<void>(r => setTimeout(r, 0));
    }

    const block = doc.blocks[bi];
    const nextBlock = doc.blocks[bi + 1];

    if (block.kind === 'pageBreak') {
      if (curPage.allFragments.length > 0) {
        const prev = curPage;
        finalizePage();
        const role = choosePageRole(pages.length, bi + 1, Math.max(0, total - bi - 1));
        curPage = createPage(role, bi + 1);
        prev.continuesToNext = curPage.pageNumber;
        curPage.continuedFromPrev = prev.pageNumber;
        curSlotIdx = 0;
        slotCursorPx = 0;
      }
      continue;
    }

    if (block.kind === 'divider') {
      const alloc = currentAlloc();
      if (!alloc) {
        advanceSlotOrPage(bi);
      }
      const h = 18;
      if (slotCursorPx + h > slotAxisCapPx(currentAlloc().slot)) advanceSlotOrPage(bi);
      const frag = makeFragment(block, 0, 0, '');
      currentAlloc().fragments.push(frag);
      curPage.allFragments.push(frag);
      slotCursorPx += h;
      continue;
    }

    // Ensure current page actually has at least one flow slot
    if (!curPage.slotAllocations.length) {
      advanceSlotOrPage(bi);
    }

    if (block.kind === 'heading') {
      const isH1 = (block.level ?? 1) === 1;
      if (isH1) {
        runningSection = block.text;
        curPage.sectionLabel = runningSection;
        tocPageMap.set(block.id, curPage.pageNumber);
        tocEntries.push({
          blockId: block.id,
          title: block.text,
          level: (block.level ?? 1) as 1 | 2 | 3,
          pageNumber: curPage.pageNumber,
        });
        if (!curPage.headlineTitle && curPage.role === 'chapterPage') {
          curPage.headlineTitle = block.text;
        }
      }

      const alloc = currentAlloc();
      const cap = slotAxisCapPx(alloc.slot);
      const hSize = isH1 ? Math.min(config.typography.sectionTitlePt * PT_TO_PX, bodySizePx * 2.15) : bodySizePx * (block.level === 2 ? 1.32 : 1.12);
      const hTop = slotCursorPx > 0 ? bodySizePx * (isH1 ? 1.3 : 0.9) : 0;
      const hBot = bodySizePx * 0.45;
      const headingH = measurer.measureText(block.text, slotWidthPx(alloc.slot), slotHeightPx(alloc.slot), {
        fontFamily: headFont,
        fontSizePx: hSize,
        lineHeight: 1.32,
        fontWeight: config.typography.headingWeight,
        marginTopPx: hTop,
        marginBottomPx: hBot,
        vertical: alloc.slot.writingMode === 'vertical-rl',
      });
      const keepWithNext = nextBlock && nextBlock.kind !== 'pageBreak' ? linePx * 2.2 : 0;

      if (slotCursorPx > 0 && slotCursorPx + headingH + keepWithNext > cap) {
        advanceSlotOrPage(bi);
        if (isH1) {
          tocPageMap.set(block.id, curPage.pageNumber);
          const lastToc = tocEntries[tocEntries.length - 1];
          if (lastToc?.blockId === block.id) lastToc.pageNumber = curPage.pageNumber;
          curPage.sectionLabel = runningSection;
        }
      }

      const targetAlloc = currentAlloc();
      const frag = makeFragment(block, 0, block.text.length, block.text);
      targetAlloc.fragments.push(frag);
      curPage.allFragments.push(frag);
      slotCursorPx += Math.min(headingH, slotAxisCapPx(targetAlloc.slot) * 0.75);
      continue;
    }

    if (block.kind === 'image') {
      const alloc = currentAlloc();
      const cap = slotAxisCapPx(alloc.slot);
      const sw = slotWidthPx(alloc.slot);
      const imgH = Math.min(cap * 0.85, Math.max(96, sw * 0.62)) + (block.caption ? 26 : 0) + 12;
      if (slotCursorPx > 0 && slotCursorPx + imgH > cap) {
        advanceSlotOrPage(bi);
      }
      const targetAlloc = currentAlloc();
      const caption = block.caption || '';
      const frag = makeFragment(block, 0, caption.length, caption);
      targetAlloc.fragments.push(frag);
      curPage.allFragments.push(frag);
      slotCursorPx += Math.min(imgH, slotAxisCapPx(targetAlloc.slot));
      continue;
    }

    if (block.kind === 'list' && block.items) {
      const fullText = getBlockCanonicalText(block);
      const alloc = currentAlloc();
      const h = measurer.measureText(fullText, slotWidthPx(alloc.slot), slotHeightPx(alloc.slot), {
        fontFamily: bodyFont,
        fontSizePx: bodySizePx,
        lineHeight: config.typography.lineHeight,
        vertical: alloc.slot.writingMode === 'vertical-rl',
        whiteSpace: 'pre-wrap',
        marginBottomPx: paraGapPx + 4,
      });
      if (slotCursorPx > 0 && slotCursorPx + h > slotAxisCapPx(alloc.slot)) {
        advanceSlotOrPage(bi);
      }
      const targetAlloc = currentAlloc();
      const frag = makeFragment(block, 0, fullText.length, fullText);
      targetAlloc.fragments.push(frag);
      curPage.allFragments.push(frag);
      slotCursorPx += Math.min(h, slotAxisCapPx(targetAlloc.slot));
      continue;
    }

    if (block.kind === 'table' && block.rows) {
      const fullText = getBlockCanonicalText(block);
      const rowH = bodySizePx * 1.9 + 6;
      const h = block.rows.length * rowH + 14;
      if (slotCursorPx > 0 && slotCursorPx + h > slotAxisCapPx(currentAlloc().slot)) {
        advanceSlotOrPage(bi);
      }
      const targetAlloc = currentAlloc();
      const frag = makeFragment(block, 0, fullText.length, fullText);
      targetAlloc.fragments.push(frag);
      curPage.allFragments.push(frag);
      slotCursorPx += Math.min(h, slotAxisCapPx(targetAlloc.slot));
      continue;
    }

    // Splittable text blocks: paragraph, blockquote, poem, qa, letterMeta
    const fullText = getBlockCanonicalText(block);
    if (!fullText.length) continue;

    let offset = 0;
    let guard = 0;
    while (offset < fullText.length && guard < 240) {
      guard++;
      const alloc = currentAlloc();
      const cap = slotAxisCapPx(alloc.slot);
      // Reserve 8px safety bottom padding inside slot so line half-leading never clips
      const remSpace = Math.max(0, cap - slotCursorPx - 8);
      const remText = fullText.slice(offset);
      const isVertical = alloc.slot.writingMode === 'vertical-rl';
      const isPoem = block.kind === 'poem';
      const indent = offset === 0 && block.kind === 'paragraph' ? config.typography.indentEm : 0;

      const fullH = measurer.measureText(stripFootnoteMarkers(remText), slotWidthPx(alloc.slot), slotHeightPx(alloc.slot), {
        fontFamily: bodyFont,
        fontSizePx: bodySizePx,
        lineHeight: isPoem ? config.typography.lineHeight * 1.15 : config.typography.lineHeight,
        indentEm: indent,
        marginBottomPx: paraGapPx,
        whiteSpace: isPoem ? 'pre-wrap' : 'normal',
        vertical: isVertical,
      });

      if (fullH <= remSpace) {
        const frag = makeFragment(block, offset, fullText.length, remText, offset > 0);
        alloc.fragments.push(frag);
        curPage.allFragments.push(frag);
        queueFootnotesForText(remText);
        slotCursorPx += fullH;
        offset = fullText.length;
        break;
      }

      // Need at least 2 lines (orphan/widow guard) to start splitting inside current slot
      const minFit = linePx * 2.0;
      if (remSpace < minFit && slotCursorPx > 0) {
        advanceSlotOrPage(bi);
        continue;
      }

      const linesFit = Math.max(1, Math.floor(Math.max(linePx, remSpace - paraGapPx) / linePx));
      const charStep = bodySizePx * (1 + config.typography.letterSpacingEm);
      const axisSpan = isVertical ? slotHeightPx(alloc.slot) : slotWidthPx(alloc.slot);
      const cpl = Math.max(5, Math.floor(axisSpan / charStep));
      const approx = Math.max(1, Math.floor(linesFit * cpl * 0.94));
      let cut = Math.min(remText.length, approx);

      // Protect poem line breaks where possible
      if (isPoem) {
        const lastNl = remText.lastIndexOf('\n', cut);
        if (lastNl > 0) cut = lastNl + 1;
      } else if (cut < remText.length) {
        cut = adjustBreakOffset(remText, cut, remText.length);
      }
      if (cut <= 0) cut = Math.min(1, remText.length);

      // Tighten only if DOM measurement confirms overshoot
      let chunk = remText.slice(0, cut);
      if (measurer.isActive && !isVertical && chunk.length > 4) {
        let mh = measurer.measureText(stripFootnoteMarkers(chunk), slotWidthPx(alloc.slot), slotHeightPx(alloc.slot), {
          fontFamily: bodyFont,
          fontSizePx: bodySizePx,
          lineHeight: isPoem ? config.typography.lineHeight * 1.15 : config.typography.lineHeight,
          indentEm: indent,
          whiteSpace: isPoem ? 'pre-wrap' : 'normal',
        });
        let shrink = 0;
        while (mh > remSpace && cut > 2 && shrink < 6) {
          shrink++;
          const ratio = Math.max(0.55, remSpace / mh);
          cut = adjustBreakOffset(remText, Math.max(1, Math.floor(cut * ratio * 0.96)), remText.length);
          chunk = remText.slice(0, cut);
          mh = measurer.measureText(stripFootnoteMarkers(chunk), slotWidthPx(alloc.slot), slotHeightPx(alloc.slot), {
            fontFamily: bodyFont,
            fontSizePx: bodySizePx,
            lineHeight: isPoem ? config.typography.lineHeight * 1.15 : config.typography.lineHeight,
            indentEm: indent,
            whiteSpace: isPoem ? 'pre-wrap' : 'normal',
          });
        }
      }

      const frag = makeFragment(block, offset, offset + cut, chunk, offset > 0);
      alloc.fragments.push(frag);
      curPage.allFragments.push(frag);
      queueFootnotesForText(chunk);
      offset += cut;
      slotCursorPx = cap;

      if (offset < fullText.length) {
        advanceSlotOrPage(bi);
      }
    }
  }

  // Close last page & flush any lingering split footnotes
  finalizePage();
  let flushGuard = 0;
  while (pendingFootnotes.length && flushGuard < 8) {
    flushGuard++;
    const prev = curPage;
    curPage = createPage('closingPage', total);
    prev.continuesToNext = curPage.pageNumber;
    curPage.continuedFromPrev = prev.pageNumber;
    curSlotIdx = 0;
    slotCursorPx = 0;
    const alloc = currentAlloc();
    if (alloc) flushFootnotesIntoSlot(alloc, slotAxisCapPx(alloc.slot) * 0.9);
    finalizePage();
  }

  // Backfill actual page numbers into auxRail across pages
  for (const p of pages) {
    p.auxItems = realHeadings.map(h => ({ title: h.title, pageNumber: tocPageMap.get(h.blockId) }));
  }

  return { pages, toc: tocEntries };
}

/**
 * Full multi-zone broadsheet pagination engine with:
 * - Natural flow pagination (with gentle closing-page widow prevention)
 * - Target page count adaptation (bounded readable font/line-height search; refuses crushing text)
 * - 100% character integrity + AABB module collision audit
 */
export async function paginateBroadsheet(
  doc: ManuscriptDoc,
  baseTemplate: NewspaperTemplate,
  opts: BroadsheetPaginateOptions = {}
): Promise<BroadsheetSnapshot> {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const runVersion = opts.runVersion ?? 1;
  const { config: initialConfig, size } = resolveNewspaperTemplate(baseTemplate, opts.overrides);

  let activeConfig = initialConfig;
  let targetFeedback: string | undefined;
  const requestedTarget = opts.overrides?.targetPages ?? null;

  const measurer = new SlotMeasurer(activeConfig, opts.useDom !== false);
  try {
    let result = await runSingleLayout(doc, activeConfig, size, opts.overrides, measurer, opts.signal, opts.onProgress);

    // Target page count adaptation within STRICT readable physical bounds (never crush text!)
    if (requestedTarget && requestedTarget >= 1 && result.pages.length !== requestedTarget) {
      const [minPt, maxPt] = [Math.max(8.2, baseTemplate.randomBounds.bodySizePt[0] - 0.8), Math.min(13.5, baseTemplate.randomBounds.bodySizePt[1] + 1.8)];
      const [minLh, maxLh] = [1.46, 2.02];
      let best = result;
      let bestConfig = activeConfig;
      let bestDiff = Math.abs(result.pages.length - requestedTarget);

      // Binary-like search over density scale
      const scales = result.pages.length > requestedTarget
        ? [0.94, 0.89, 0.84, 0.8]
        : [1.06, 1.12, 1.18, 1.25, 1.32];

      for (const s of scales) {
        const candPt = Math.max(minPt, Math.min(maxPt, Number((initialConfig.typography.bodySizePt * s).toFixed(2))));
        const candLh = Math.max(minLh, Math.min(maxLh, Number((initialConfig.typography.lineHeight * (s < 1 ? 0.96 : 1.04)).toFixed(2))));
        const candConfig: NewspaperTemplate = {
          ...initialConfig,
          typography: { ...initialConfig.typography, bodySizePt: candPt, lineHeight: candLh },
        };
        const attempt = await runSingleLayout(doc, candConfig, size, opts.overrides, measurer, opts.signal);
        const diff = Math.abs(attempt.pages.length - requestedTarget);
        if (diff < bestDiff) {
          best = attempt;
          bestConfig = candConfig;
          bestDiff = diff;
        }
        if (diff === 0) break;
      }

      result = best;
      activeConfig = bestConfig;
      targetFeedback =
        best.pages.length === requestedTarget
          ? `已适配至目标 ${requestedTarget} 版（正文字号 ${activeConfig.typography.bodySizePt}pt，行距 ${activeConfig.typography.lineHeight}）。`
          : `在保持清晰可读字号范围（${minPt.toFixed(1)}–${maxPt.toFixed(1)}pt）内无法精确凑满 ${requestedTarget} 版，已自动选取最接近的 ${best.pages.length} 版（未强行缩小文字）。`;
    }

    // Run 100% character integrity check by mapping broadsheet pages into LayoutPage view
    const compatPages = result.pages.map(p => ({
      index: p.index,
      folio: p.pageNumber,
      side: p.side,
      kind: 'body' as const,
      runningChapter: p.sectionLabel,
      fragments: p.allFragments,
      footnotes: p.allFootnotes,
    }));
    const baseIntegrity = auditLayoutIntegrity(doc, compatPages);
    const collisionDetails = result.pages.flatMap(p => p.collisions);
    const overflowSlots = result.pages.reduce(
      (sum, p) => sum + p.slotAllocations.filter(a => a.overflowed).length,
      0
    );
    const lastPageFillRatio = result.pages.length ? result.pages[result.pages.length - 1].fillRatio : 0;

    const integrity: BroadsheetIntegrityReport = {
      ...baseIntegrity,
      moduleCollisions: collisionDetails.length,
      overflowSlots,
      lastPageFillRatio: Number(lastPageFillRatio.toFixed(2)),
      collisionDetails,
      ok:
        baseIntegrity.missingChars === 0 &&
        baseIntegrity.duplicateChars === 0 &&
        baseIntegrity.outOfOrderCount === 0 &&
        baseIntegrity.droppedImages === 0 &&
        baseIntegrity.droppedFootnotes === 0 &&
        collisionDetails.length === 0 &&
        overflowSlots === 0,
    };

    opts.onProgress?.(100, '排版完成');

    return {
      id: `bs-${doc.id}-${runVersion}`,
      runVersion,
      createdAt: Date.now(),
      docId: doc.id,
      docTitle: doc.meta.title,
      templateId: baseTemplate.id,
      template: activeConfig,
      size,
      pageWidthPx: size.widthMm * MM_TO_PX,
      pageHeightPx: size.heightMm * MM_TO_PX,
      pages: result.pages,
      toc: result.toc,
      integrity,
      durationMs: Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0),
      usedDomMeasurement: measurer.isActive,
      targetPagesRequested: requestedTarget,
      targetFeedback,
    };
  } finally {
    measurer.destroy();
  }
}
