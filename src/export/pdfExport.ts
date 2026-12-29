import type { LayoutSnapshot } from '../engine/paginator';

/**
 * Triggers native browser vector print PDF export using the exact physical
 * page dimensions and margins from the frozen `LayoutSnapshot`.
 * Injects a temporary `@page` rule and cleans it up right after print dialog exits.
 */
export function exportVectorPdf(snapshot: LayoutSnapshot): { ok: boolean; note: string } {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return { ok: false, note: '仅支持在浏览器环境中导出矢量 PDF。' };
  }
  const styleId = 'zijian-print-page-rule';
  document.getElementById(styleId)?.remove();
  const style = document.createElement('style');
  style.id = styleId;
  style.textContent = `
    @page {
      size: ${snapshot.paper.widthMm}mm ${snapshot.paper.heightMm}mm;
      margin: 0;
    }
  `;
  document.head.appendChild(style);
  document.body.classList.add('zijian-printing');

  const cleanup = () => {
    document.body.classList.remove('zijian-printing');
    document.getElementById(styleId)?.remove();
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  // Safety fallback cleanup
  setTimeout(cleanup, 60000);

  window.print();
  return {
    ok: true,
    note: `已在打印面板锁定 ${snapshot.paper.widthMm}×${snapshot.paper.heightMm}mm 物理开本；请选择「另存为 PDF」、关闭「页眉和页脚」、开启「背景图形」，即可得到可选择、可搜索的矢量 PDF。`,
  };
}
