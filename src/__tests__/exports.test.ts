import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { createSampleEssay8p } from '../data/samples';
import { buildEpubBlob } from '../export/epubExport';
import { exportProjectPackage, importProjectPackage } from '../export/projectPackage';
import { buildWechatHtml } from '../export/wechatExport';
import { MANUSCRIPT_SCHEMA_VERSION } from '../model/document';
import type { ProjectRecord } from '../storage/db';
import { getTemplateById } from '../templates/registry';

function blobToArrayBuffer(blob: Blob): Promise<ArrayBuffer> {
  if (typeof blob.arrayBuffer === 'function') return blob.arrayBuffer();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });
}

describe('Exporters & Project Package Round-trip', () => {
  const doc = createSampleEssay8p();
  const tpl = getTemplateById('t01-prose');

  it('builds safe inline-styled WeChat HTML without scripts or fixed positioning', () => {
    const html = buildWechatHtml(doc, tpl);
    expect(html).not.toMatch(/<script/i);
    expect(html).not.toMatch(/position\s*:\s*fixed/i);
    expect(html).not.toMatch(/<link[^>]+stylesheet/i);
    expect(html).toContain('沿海慢车');
    expect(html).toContain('style=');
  });

  it('builds valid EPUB 3.0 archive structure with uncompressed mimetype first', async () => {
    const { blob, filename, chapterCount } = await buildEpubBlob(doc, tpl);
    expect(filename.endsWith('.epub')).toBe(true);
    expect(chapterCount).toBeGreaterThanOrEqual(1);

    const buf = await blobToArrayBuffer(blob);
    const zip = await JSZip.loadAsync(buf);
    const names = Object.keys(zip.files);
    expect(names).toContain('mimetype');
    expect(names).toContain('META-INF/container.xml');
    expect(names).toContain('OEBPS/content.opf');
    expect(names).toContain('OEBPS/nav.xhtml');
    expect(await zip.file('mimetype')!.async('text')).toBe('application/epub+zip');

    // Verify raw header bytes have mimetype stored uncompressed first
    const head = new TextDecoder().decode(new Uint8Array(buf.slice(0, 64)));
    expect(head).toContain('mimetypeapplication/epub+zip');

    const ch1 = await zip.file('OEBPS/ch-1.xhtml')!.async('text');
    expect(ch1).toContain('站台上的咸风');
  });

  it('round-trips .zijian.zip project package and rejects corrupt ZIPs', async () => {
    const proj: ProjectRecord = {
      id: 'proj-test',
      name: '沿海慢车测试',
      schemaVersion: MANUSCRIPT_SCHEMA_VERSION,
      templateId: tpl.id,
      overrides: {},
      seed: 'ZJ-TEST',
      manuscript: doc,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      lastOpenedAt: Date.now(),
    };

    const { blob, filename } = await exportProjectPackage(proj);
    expect(filename.endsWith('.zijian.zip')).toBe(true);
    const { project } = await importProjectPackage(await blobToArrayBuffer(blob));
    expect(project.name).toBe(proj.name);
    expect(project.manuscript.blocks.length).toBe(doc.blocks.length);

    await expect(
      importProjectPackage(new TextEncoder().encode('not a zip file').buffer)
    ).rejects.toThrow();
  });
});
