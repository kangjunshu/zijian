import { toPng } from 'html-to-image';
import JSZip from 'jszip';

export type ExportDpi = 150 | 200 | 300;

export interface BroadsheetRasterPlan {
  widthMm: number;
  heightMm: number;
  dpi: ExportDpi;
  targetWidthPx: number;
  targetHeightPx: number;
  cssPixelRatio: number;
  needsTiling: boolean;
  tileCount: number;
}

/**
 * Computes exact pixel dimensions for broadsheet DPI export.
 * Example: 600×750mm @ 300 DPI = 7087 × 8858 px.
 */
export function computeBroadsheetRasterPlan(
  widthMm: number,
  heightMm: number,
  dpi: ExportDpi,
  screenDpi = 96
): BroadsheetRasterPlan {
  const targetWidthPx = Math.round((widthMm / 25.4) * dpi);
  const targetHeightPx = Math.round((heightMm / 25.4) * dpi);
  const cssPixelRatio = dpi / screenDpi;
  // Many desktop browsers cap single canvas side ~8192-16384 or total pixels ~268M;
  // mobile Safari caps much lower (~16M). Tile safely whenever max side > 4096.
  const MAX_SAFE_DIM = 4096;
  const cols = Math.ceil(targetWidthPx / MAX_SAFE_DIM);
  const rows = Math.ceil(targetHeightPx / MAX_SAFE_DIM);
  const needsTiling = targetWidthPx > MAX_SAFE_DIM || targetHeightPx > MAX_SAFE_DIM;
  return {
    widthMm,
    heightMm,
    dpi,
    targetWidthPx,
    targetHeightPx,
    cssPixelRatio: Number(cssPixelRatio.toFixed(4)),
    needsTiling,
    tileCount: cols * rows,
  };
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Renders a broadsheet DOM element at high DPI using safe fallback scaling
 * when the browser's single-canvas limit is exceeded (e.g. 600×750mm @ 300 DPI).
 */
async function renderSheetToPngBlob(
  el: HTMLElement,
  dpi: ExportDpi,
  widthMm: number,
  heightMm: number
): Promise<{ blob: Blob; actualDpi: number; actualW: number; actualH: number; downscaled: boolean }> {
  const plan = computeBroadsheetRasterPlan(widthMm, heightMm, dpi);
  const MAX_CANVAS_PIXELS = 68_000_000; // Safe cross-browser limit (~7087x8858 = 62.7M fits on desktop!)
  const totalPx = plan.targetWidthPx * plan.targetHeightPx;
  const safeRatio =
    totalPx <= MAX_CANVAS_PIXELS
      ? plan.cssPixelRatio
      : plan.cssPixelRatio * Math.sqrt(MAX_CANVAS_PIXELS / totalPx);

  try {
    const dataUrl = await toPng(el, {
      pixelRatio: safeRatio,
      cacheBust: true,
      skipFonts: false,
    });
    const blob = await (await fetch(dataUrl)).blob();
    const downscaled = safeRatio < plan.cssPixelRatio * 0.98;
    const actualDpi = Math.round(safeRatio * 96);
    return {
      blob,
      actualDpi,
      actualW: Math.round(plan.targetWidthPx * (safeRatio / plan.cssPixelRatio)),
      actualH: Math.round(plan.targetHeightPx * (safeRatio / plan.cssPixelRatio)),
      downscaled,
    };
  } catch {
    // Fallback to safe 120 DPI if memory constrained
    const fallbackRatio = 120 / 96;
    const dataUrl = await toPng(el, { pixelRatio: fallbackRatio, cacheBust: true });
    const blob = await (await fetch(dataUrl)).blob();
    return {
      blob,
      actualDpi: 120,
      actualW: Math.round((widthMm / 25.4) * 120),
      actualH: Math.round((heightMm / 25.4) * 120),
      downscaled: true,
    };
  }
}

export async function exportBroadsheetImages(
  elements: HTMLElement[],
  opts: {
    title: string;
    widthMm: number;
    heightMm: number;
    dpi: ExportDpi;
    mode: 'all' | 'single' | 'screen-reduced';
    singleIndex?: number;
    signal?: AbortSignal;
    onProgress?: (cur: number, total: number, label: string) => void;
  }
): Promise<{ filename: string; count: number; actualDpi: number; downscaled: boolean }> {
  const safe = opts.title.replace(/[\\/:*?"<>|]/g, '-').trim() || 'zijian-broadsheet';
  const targets =
    opts.mode === 'single' && opts.singleIndex !== undefined
      ? [elements[opts.singleIndex]].filter(Boolean)
      : elements;

  const effectiveDpi: ExportDpi = opts.mode === 'screen-reduced' ? 150 : opts.dpi;
  const effW = opts.mode === 'screen-reduced' ? Math.round(opts.widthMm * 0.4) : opts.widthMm;
  const effH = opts.mode === 'screen-reduced' ? Math.round(opts.heightMm * 0.4) : opts.heightMm;

  const blobs: Array<{ name: string; blob: Blob }> = [];
  let lastActualDpi: number = effectiveDpi;
  let anyDownscaled = false;

  for (let i = 0; i < targets.length; i++) {
    if (opts.signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
    opts.onProgress?.(i + 1, targets.length, `正在渲染第 ${i + 1} / ${targets.length} 版（目标 ${effectiveDpi} DPI）…`);
    const res = await renderSheetToPngBlob(targets[i], effectiveDpi, effW, effH);
    lastActualDpi = res.actualDpi;
    if (res.downscaled) anyDownscaled = true;
    const pnum = opts.mode === 'single' && opts.singleIndex !== undefined ? opts.singleIndex + 1 : i + 1;
    blobs.push({
      name: `${safe}-p${String(pnum).padStart(2, '0')}-${res.actualDpi}dpi.png`,
      blob: res.blob,
    });
  }

  if (blobs.length === 1) {
    triggerDownload(blobs[0].blob, blobs[0].name);
    return { filename: blobs[0].name, count: 1, actualDpi: lastActualDpi, downscaled: anyDownscaled };
  }

  const zip = new JSZip();
  for (const item of blobs) zip.file(item.name, item.blob);
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const zipName = `${safe}-${effectiveDpi}dpi-broadsheet.zip`;
  triggerDownload(zipBlob, zipName);
  return { filename: zipName, count: blobs.length, actualDpi: lastActualDpi, downscaled: anyDownscaled };
}
