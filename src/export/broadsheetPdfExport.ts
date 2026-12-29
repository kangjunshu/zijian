import type { BroadsheetSnapshot } from '../engine/broadsheetPaginator';

export interface PdfExportOptions {
  mode: 'all' | 'single' | 'screen-reduced';
  pageNumber?: number; // 1-based for single mode
}

/**
 * Computes physical PDF dimensions for either native broadsheet output or
 * screen-reduced reading edition (proportional A3-height fit).
 */
export function computePdfPageSize(
  sizeMm: { widthMm: number; heightMm: number },
  mode: PdfExportOptions['mode']
): { widthMm: number; heightMm: number; scale: number } {
  if (mode !== 'screen-reduced') {
    return { widthMm: sizeMm.widthMm, heightMm: sizeMm.heightMm, scale: 1 };
  }
  const maxLongEdge = 420;
  const longest = Math.max(sizeMm.widthMm, sizeMm.heightMm);
  const scale = longest > maxLongEdge ? maxLongEdge / longest : 1;
  return {
    widthMm: Math.round(sizeMm.widthMm * scale),
    heightMm: Math.round(sizeMm.heightMm * scale),
    scale,
  };
}

/**
 * Native searchable vector PDF export matching exact physical dimensions (e.g. 600×750mm).
 */
export function exportBroadsheetPdf(
  snapshot: BroadsheetSnapshot,
  opts: PdfExportOptions = { mode: 'all' }
): { ok: boolean; note: string } {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return { ok: false, note: '仅支持在浏览器环境下导出矢量 PDF。' };
  }

  const target = computePdfPageSize(snapshot.size, opts.mode);
  const styleId = 'zijian-print-page-rule';
  document.getElementById(styleId)?.remove();
  const style = document.createElement('style');
  style.id = styleId;

  const singleFilter =
    opts.mode === 'single' && opts.pageNumber
      ? `body.zijian-printing .zijian-print-portal .bs-sheet:not([data-bs-page="${opts.pageNumber}"]) { display: none !important; }`
      : '';

  const scaleCss =
    target.scale < 0.999
      ? `body.zijian-printing .zijian-print-portal .bs-sheet { transform: scale(${target.scale}); transform-origin: top left; }`
      : '';

  style.textContent = `
    @page {
      size: ${target.widthMm}mm ${target.heightMm}mm;
      margin: 0;
    }
    ${singleFilter}
    ${scaleCss}
  `;
  document.head.appendChild(style);
  document.body.classList.add('zijian-printing');

  const cleanup = () => {
    document.body.classList.remove('zijian-printing');
    document.getElementById(styleId)?.remove();
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  setTimeout(cleanup, 60000);

  window.print();

  const desc =
    opts.mode === 'single'
      ? `第 ${opts.pageNumber} 版独立 PDF（${target.widthMm}×${target.heightMm}mm）`
      : opts.mode === 'screen-reduced'
      ? `屏幕阅读缩小版 PDF（${target.widthMm}×${target.heightMm}mm，缩放 ${Math.round(target.scale * 100)}%）`
      : `全部 ${snapshot.pages.length} 版合并 PDF（原始物理尺寸 ${target.widthMm}×${target.heightMm}mm）`;

  return {
    ok: true,
    note: `已在打印面板锁定 ${desc}。请选择「另存为 PDF」、关闭「页眉和页脚」、开启「背景图形」、边距设为「无」，即可得到可选择可搜索的矢量 PDF。`,
  };
}
