import { toJpeg, toPng } from 'html-to-image';
import JSZip from 'jszip';

export interface ImageExportOptions {
  format: 'png' | 'jpeg';
  scale: 1 | 2 | 3;
  quality?: number;
  title: string;
  signal?: AbortSignal;
  onProgress?: (current: number, total: number, label: string) => void;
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
 * Exports all rendered page elements (from a frozen LayoutSnapshot DOM container)
 * as high-resolution PNG/JPEG files bundled into a ZIP (or single download for 1 page).
 * Automatically slices ultra-tall scroll sheets (> 8192px) into safe overlapping-free bands.
 */
export async function exportPagesAsImages(
  elements: HTMLElement[],
  opts: ImageExportOptions
): Promise<{ fileCount: number; filename: string; segmented: boolean }> {
  const safeName = opts.title.replace(/[\\/:*?"<>|]/g, '-').trim() || 'zijian-export';
  const ext = opts.format === 'jpeg' ? 'jpg' : 'png';
  const MAX_CANVAS_H = 8192;
  const blobs: Array<{ name: string; blob: Blob }> = [];
  let segmented = false;

  for (let i = 0; i < elements.length; i++) {
    if (opts.signal?.aborted) throw new DOMException('Export cancelled', 'AbortError');
    const el = elements[i];
    opts.onProgress?.(i + 1, elements.length, `正在渲染第 ${i + 1} / ${elements.length} 页…`);

    const rect = el.getBoundingClientRect();
    const targetH = Math.ceil(rect.height * opts.scale);

    const dataUrl =
      opts.format === 'jpeg'
        ? await toJpeg(el, {
            pixelRatio: opts.scale,
            quality: opts.quality ?? 0.92,
            cacheBust: true,
            backgroundColor: '#ffffff',
          })
        : await toPng(el, {
            pixelRatio: opts.scale,
            cacheBust: true,
          });

    if (targetH <= MAX_CANVAS_H) {
      const blob = await (await fetch(dataUrl)).blob();
      blobs.push({ name: `${safeName}-p${String(i + 1).padStart(2, '0')}.${ext}`, blob });
    } else {
      // Safe auto-segmentation for extra-tall long-scroll outputs
      segmented = true;
      const img = new Image();
      img.src = dataUrl;
      await img.decode();
      const bandH = Math.min(4800, MAX_CANVAS_H);
      const bands = Math.ceil(img.height / bandH);
      for (let b = 0; b < bands; b++) {
        const sy = b * bandH;
        const sh = Math.min(bandH, img.height - sy);
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = sh;
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;
        ctx.drawImage(img, 0, sy, img.width, sh, 0, 0, img.width, sh);
        const blob = await new Promise<Blob>((resolve, reject) =>
          canvas.toBlob(
            bl => (bl ? resolve(bl) : reject(new Error('Canvas encode failed'))),
            opts.format === 'jpeg' ? 'image/jpeg' : 'image/png',
            opts.quality ?? 0.92
          )
        );
        blobs.push({
          name: `${safeName}-p${String(i + 1).padStart(2, '0')}-part${b + 1}.${ext}`,
          blob,
        });
      }
    }
  }

  if (blobs.length === 1) {
    triggerDownload(blobs[0].blob, blobs[0].name);
    return { fileCount: 1, filename: blobs[0].name, segmented };
  }

  const zip = new JSZip();
  for (const item of blobs) {
    zip.file(item.name, item.blob);
  }
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const zipName = `${safeName}-${opts.scale}x-images.zip`;
  triggerDownload(zipBlob, zipName);
  return { fileCount: blobs.length, filename: zipName, segmented };
}
