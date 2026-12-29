import { getBlockCanonicalText, type ManuscriptDoc } from '../model/document';

export type PageKind =
  | 'cover'
  | 'titlePage'
  | 'preface'
  | 'toc'
  | 'chapterStart'
  | 'body'
  | 'plate'
  | 'afterword'
  | 'colophon';

export interface RenderedFragment {
  blockId: string;
  kind: ManuscriptDoc['blocks'][number]['kind'];
  startOffset: number;
  endOffset: number;
  text: string;
  level?: 1 | 2 | 3;
  isContinuation?: boolean;
  ordered?: boolean;
  items?: string[];
  rows?: string[][];
  src?: string;
  alt?: string;
  caption?: string;
  cite?: string;
  role?: 'q' | 'a';
  speaker?: string;
  note?: string;
  override?: ManuscriptDoc['blocks'][number]['override'];
  date?: string;
  salutation?: string;
  signature?: string;
}

export interface RenderedFootnote {
  id: string;
  number: number;
  text: string;
  isContinuation?: boolean;
  startOffset: number;
  endOffset: number;
}

export interface TocEntry {
  blockId: string;
  title: string;
  level: 1 | 2 | 3;
  pageNumber: number; // 1-based folio or physical page
}

export interface LayoutPage {
  index: number; // 0-based physical index
  folio: number | null; // Displayed page number (null for unnumbered cover/colophon)
  side: 'recto' | 'verso';
  kind: PageKind;
  runningChapter: string;
  fragments: RenderedFragment[];
  footnotes: RenderedFootnote[];
  tocEntries?: TocEntry[];
  overflowWarning?: string;
}

export interface IntegrityWarning {
  code:
    | 'missing_chars'
    | 'duplicate_chars'
    | 'out_of_order'
    | 'dropped_image'
    | 'dropped_footnote'
    | 'orphan_heading'
    | 'overflow'
    | 'image_scaled';
  message: string;
  blockId?: string;
  pageIndex?: number;
}

export interface IntegrityReport {
  ok: boolean;
  totalSourceChars: number;
  totalRenderedChars: number;
  missingChars: number;
  duplicateChars: number;
  outOfOrderCount: number;
  droppedImages: number;
  droppedFootnotes: number;
  orphanHeadings: number;
  overflowPages: number;
  warnings: IntegrityWarning[];
}

export function auditLayoutIntegrity(doc: ManuscriptDoc, pages: LayoutPage[]): IntegrityReport {
  const blockIndex = new Map<string, number>();
  doc.blocks.forEach((b, i) => blockIndex.set(b.id, i));

  const intervalsByBlock = new Map<string, Array<[number, number]>>();
  const seenImages = new Set<string>();
  const seenFootnotes = new Map<string, Array<[number, number]>>();
  const warnings: IntegrityWarning[] = [];

  let lastOrderKey = -1;
  let lastOffset = -1;
  let outOfOrderCount = 0;
  let orphanHeadings = 0;
  let overflowPages = 0;

  for (const page of pages) {
    if (page.overflowWarning) {
      overflowPages++;
      warnings.push({
        code: 'overflow',
        pageIndex: page.index,
        message: `第 ${page.index + 1} 页：${page.overflowWarning}`,
      });
    }

    for (let fi = 0; fi < page.fragments.length; fi++) {
      const f = page.fragments[fi];
      const bOrder = blockIndex.get(f.blockId);
      if (bOrder === undefined) continue;

      if (bOrder < lastOrderKey || (bOrder === lastOrderKey && f.startOffset < lastOffset)) {
        outOfOrderCount++;
        warnings.push({
          code: 'out_of_order',
          blockId: f.blockId,
          pageIndex: page.index,
          message: `第 ${page.index + 1} 页片段顺序异常（${f.blockId}）`,
        });
      }
      lastOrderKey = bOrder;
      lastOffset = f.startOffset;

      if (f.kind === 'image') {
        seenImages.add(f.blockId);
      }

      const list = intervalsByBlock.get(f.blockId) || [];
      list.push([f.startOffset, f.endOffset]);
      intervalsByBlock.set(f.blockId, list);

      if (f.kind === 'heading' && fi === page.fragments.length - 1 && page.kind !== 'chapterStart') {
        // Heading at very bottom with nothing following on the same page
        orphanHeadings++;
        warnings.push({
          code: 'orphan_heading',
          blockId: f.blockId,
          pageIndex: page.index,
          message: `第 ${page.index + 1} 页末尾出现孤立标题：「${f.text.slice(0, 18)}」`,
        });
      }
    }

    for (const fn of page.footnotes) {
      const list = seenFootnotes.get(fn.id) || [];
      list.push([fn.startOffset, fn.endOffset]);
      seenFootnotes.set(fn.id, list);
    }
  }

  let totalSourceChars = 0;
  let totalRenderedChars = 0;
  let missingChars = 0;
  let duplicateChars = 0;
  let droppedImages = 0;

  for (const b of doc.blocks) {
    if (b.kind === 'pageBreak' || b.kind === 'divider') continue;
    if (b.kind === 'image') {
      if (!seenImages.has(b.id)) {
        droppedImages++;
        warnings.push({
          code: 'dropped_image',
          blockId: b.id,
          message: `图片「${b.caption || b.alt || b.id}」未出现在分页结果中`,
        });
      }
    }
    const srcText = getBlockCanonicalText(b);
    const len = srcText.length;
    totalSourceChars += len;
    if (len === 0) continue;

    const covered = new Uint16Array(len);
    const ivs = intervalsByBlock.get(b.id) || [];
    for (const [s, e] of ivs) {
      const start = Math.max(0, Math.min(len, s));
      const end = Math.max(start, Math.min(len, e));
      totalRenderedChars += end - start;
      for (let i = start; i < end; i++) covered[i]++;
    }

    let bMissing = 0;
    let bDup = 0;
    for (let i = 0; i < len; i++) {
      if (covered[i] === 0) bMissing++;
      else if (covered[i] > 1) bDup += covered[i] - 1;
    }
    if (bMissing > 0) {
      missingChars += bMissing;
      warnings.push({
        code: 'missing_chars',
        blockId: b.id,
        message: `块 ${b.id} 缺失 ${bMissing} 个字符`,
      });
    }
    if (bDup > 0) {
      duplicateChars += bDup;
      warnings.push({
        code: 'duplicate_chars',
        blockId: b.id,
        message: `块 ${b.id} 重复 ${bDup} 个字符`,
      });
    }
  }

  let droppedFootnotes = 0;
  for (const fn of doc.footnotes) {
    const ivs = seenFootnotes.get(fn.id) || [];
    const referenced = doc.blocks.some(b => b.text.includes(`[^${fn.id}]`));
    if (referenced && !ivs.length) {
      droppedFootnotes++;
      warnings.push({
        code: 'dropped_footnote',
        message: `脚注 [^${fn.id}] 未渲染`,
      });
    }
  }

  const ok =
    missingChars === 0 &&
    duplicateChars === 0 &&
    outOfOrderCount === 0 &&
    droppedImages === 0 &&
    droppedFootnotes === 0 &&
    overflowPages === 0;

  return {
    ok,
    totalSourceChars,
    totalRenderedChars,
    missingChars,
    duplicateChars,
    outOfOrderCount,
    droppedImages,
    droppedFootnotes,
    orphanHeadings,
    overflowPages,
    warnings,
  };
}
