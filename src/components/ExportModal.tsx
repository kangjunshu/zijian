import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookDown,
  Check,
  Copy,
  Download,
  FileImage,
  FileText,
  Printer,
  X,
} from 'lucide-react';
import type { LayoutSnapshot } from '../engine/paginator';
import { buildEpubBlob } from '../export/epubExport';
import { exportPagesAsImages } from '../export/imageExport';
import { exportVectorPdf } from '../export/pdfExport';
import { exportProjectPackage } from '../export/projectPackage';
import { buildWechatHtml, copyWechatRichText } from '../export/wechatExport';
import type { ManuscriptDoc } from '../model/document';
import type { ProjectRecord } from '../storage/db';

export interface ExportModalProps {
  snapshot: LayoutSnapshot | null;
  doc: ManuscriptDoc;
  project: ProjectRecord;
  stagingContainerRef: React.RefObject<HTMLDivElement | null>;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

type ExportTab = 'pdf' | 'image' | 'wechat' | 'epub';

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export const ExportModal: React.FC<ExportModalProps> = ({
  snapshot,
  doc,
  project,
  stagingContainerRef,
  onNotify,
  onClose,
}) => {
  const [tab, setTab] = useState<ExportTab>('pdf');
  const [imgFormat, setImgFormat] = useState<'png' | 'jpeg'>('png');
  const [imgScale, setImgScale] = useState<1 | 2 | 3>(2);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [copiedWechat, setCopiedWechat] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const wechatHtml = useMemo(() => {
    if (!snapshot) return '';
    return buildWechatHtml(doc, snapshot.template);
  }, [doc, snapshot]);

  if (!snapshot) {
    return (
      <div className="modal-backdrop" onClick={onClose}>
        <div className="modal-panel is-narrow" onClick={e => e.stopPropagation()}>
          <div className="modal-header">
            <h2>导出作品</h2>
            <button type="button" className="ui-btn is-ghost is-icon" onClick={onClose}>
              <X size={18} />
            </button>
          </div>
          <div className="modal-body">正在等待分页完成，请稍候再试。</div>
        </div>
      </div>
    );
  }

  const handlePrintPdf = () => {
    const res = exportVectorPdf(snapshot);
    onNotify(res.note);
  };

  const handleExportImages = async () => {
    const container = stagingContainerRef.current;
    if (!container) {
      onNotify('离线渲染容器尚未就绪，请重试。');
      return;
    }
    const pageEls = Array.from(container.querySelectorAll<HTMLElement>('.page-sheet'));
    if (!pageEls.length) {
      onNotify('没有可导出的页面。');
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    try {
      const res = await exportPagesAsImages(pageEls, {
        format: imgFormat,
        scale: imgScale,
        title: doc.meta.title || 'zijian',
        signal: controller.signal,
        onProgress: (_cur, _tot, label) => setProgress(label),
      });
      onNotify(
        res.segmented
          ? `已导出 ${res.fileCount} 张分段高清图片（${res.filename}）`
          : `已导出 ${res.fileCount} 张高清图片（${res.filename}）`
      );
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        onNotify('已取消图片导出');
      } else {
        onNotify(`图片导出失败：${err instanceof Error ? err.message : String(err)}`);
      }
    } finally {
      setBusy(false);
      setProgress('');
      abortRef.current = null;
    }
  };

  const handleCopyWechat = async () => {
    try {
      const plain = doc.blocks.map(b => b.text).filter(Boolean).join('\n\n');
      await copyWechatRichText(wechatHtml, plain);
      setCopiedWechat(true);
      onNotify('已复制富文本，可直接粘贴至微信公众号后台');
      setTimeout(() => setCopiedWechat(false), 2400);
    } catch {
      onNotify('复制失败，请尝试下载 .html 文件后全选复制。');
    }
  };

  const handleDownloadWechat = () => {
    const htmlDoc = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>${doc.meta.title}</title></head><body style="margin:0;background:#f5f5f5;">${wechatHtml}</body></html>`;
    const blob = new Blob([htmlDoc], { type: 'text/html;charset=utf-8' });
    downloadBlob(blob, `${doc.meta.title || 'wechat'}-wechat.html`);
    onNotify('已下载微信公众号 HTML 文件');
  };

  const handleExportEpub = async () => {
    setBusy(true);
    try {
      const { blob, filename, chapterCount } = await buildEpubBlob(doc, snapshot.template);
      downloadBlob(blob, filename);
      onNotify(`已导出 EPUB 3.0（${chapterCount} 章）：${filename}`);
    } catch (err) {
      onNotify(`EPUB 导出失败：${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleExportPackage = async () => {
    const { blob, filename } = await exportProjectPackage(project);
    downloadBlob(blob, filename);
    onNotify(`已导出完整项目包：${filename}`);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={e => e.stopPropagation()} role="dialog" aria-label="导出出版物">
        <div className="modal-header">
          <h2>导出作品（已锁定当前快照 · {snapshot.pages.length} 页）</h2>
          <button type="button" className="ui-btn is-ghost is-icon" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {!snapshot.integrity.ok && (
            <div className="export-note" style={{ borderLeftColor: 'var(--ui-warn)', background: 'var(--ui-warn-soft)' }}>
              <AlertTriangle size={14} style={{ verticalAlign: '-2px', marginRight: '6px' }} />
              当前排版存在 {snapshot.integrity.warnings.length} 项完整性告警，建议导出前先在「目录检查」面板核实。
            </div>
          )}

          <div className="export-tabs">
            <button type="button" className={`export-tab ${tab === 'pdf' ? 'is-active' : ''}`} onClick={() => setTab('pdf')}>
              <Printer size={14} style={{ verticalAlign: '-2px', marginRight: '5px' }} />
              矢量 PDF
            </button>
            <button type="button" className={`export-tab ${tab === 'image' ? 'is-active' : ''}`} onClick={() => setTab('image')}>
              <FileImage size={14} style={{ verticalAlign: '-2px', marginRight: '5px' }} />
              高清图片
            </button>
            <button type="button" className={`export-tab ${tab === 'wechat' ? 'is-active' : ''}`} onClick={() => setTab('wechat')}>
              <FileText size={14} style={{ verticalAlign: '-2px', marginRight: '5px' }} />
              微信公众号
            </button>
            <button type="button" className={`export-tab ${tab === 'epub' ? 'is-active' : ''}`} onClick={() => setTab('epub')}>
              <BookDown size={14} style={{ verticalAlign: '-2px', marginRight: '5px' }} />
              EPUB 3.0
            </button>
          </div>

          {tab === 'pdf' && (
            <div>
              <div className="export-note">
                使用浏览器原生矢量排版引擎按精确物理开本 <strong>{snapshot.paper.widthMm} × {snapshot.paper.heightMm} mm</strong> 输出，导出结果为<strong>可选择、可搜索的矢量文本 PDF</strong>（非截图）。<br />
                请在系统打印面板中选择「另存为 PDF」、关闭「页眉和页脚」、开启「背景图形」，并将边距设为「无」。
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                <button type="button" className="ui-btn is-primary" onClick={handlePrintPdf}>
                  <Printer size={15} />
                  打开矢量 PDF 打印导出
                </button>
                <span style={{ fontSize: '12.5px', color: 'var(--ui-muted)' }}>
                  模板：{snapshot.template.number} {snapshot.template.name} · 共 {snapshot.pages.length} 页
                </span>
              </div>
            </div>
          )}

          {tab === 'image' && (
            <div>
              <div className="export-note">
                基于已锁定的同一份布局快照逐页渲染导出。多页自动打包为 ZIP；超高长图（超过 8192px）会自动安全分段避免浏览器内存崩溃。
              </div>
              <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', marginBottom: '16px' }}>
                <div className="insp-field" style={{ minWidth: '140px' }}>
                  <label>图片格式</label>
                  <select value={imgFormat} onChange={e => setImgFormat(e.target.value as 'png' | 'jpeg')}>
                    <option value="png">PNG（无损清晰）</option>
                    <option value="jpeg">JPEG（体积更小）</option>
                  </select>
                </div>
                <div className="insp-field" style={{ minWidth: '160px' }}>
                  <label>清晰度倍率</label>
                  <select value={imgScale} onChange={e => setImgScale(Number(e.target.value) as 1 | 2 | 3)}>
                    <option value={1}>1×（屏幕预览）</option>
                    <option value={2}>2×（推荐高清）</option>
                    <option value={3}>3×（打印级超清）</option>
                  </select>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <button type="button" className="ui-btn is-primary" onClick={handleExportImages} disabled={busy}>
                  <Download size={15} />
                  {busy ? '正在导出…' : `导出全部 ${snapshot.pages.length} 页`}
                </button>
                {busy && (
                  <button type="button" className="ui-btn" onClick={() => abortRef.current?.abort()}>
                    取消
                  </button>
                )}
                {progress && <span style={{ fontSize: '12.5px', color: 'var(--ui-muted)' }}>{progress}</span>}
              </div>
            </div>
          )}

          {tab === 'wechat' && (
            <div>
              <div className="export-note">
                已生成纯内联样式的安全 HTML（不含脚本、外链 CSS 或固定定位）。下方为 375px 手机模拟预览；图片在粘贴至公众号后台后可能需要平台二次上传处理。
              </div>
              <div style={{ display: 'flex', gap: '8px', marginBottom: '14px', flexWrap: 'wrap' }}>
                <button type="button" className="ui-btn is-primary" onClick={handleCopyWechat}>
                  {copiedWechat ? <Check size={14} /> : <Copy size={14} />}
                  {copiedWechat ? '已复制富文本' : '一键复制公众号富文本'}
                </button>
                <button type="button" className="ui-btn" onClick={handleDownloadWechat}>
                  <Download size={14} />
                  下载独立 HTML
                </button>
              </div>
              <div className="wechat-phone-frame" dangerouslySetInnerHTML={{ __html: wechatHtml }} />
            </div>
          )}

          {tab === 'epub' && (
            <div>
              <div className="export-note">
                生成符合 EPUB 3.0 规范的可重排电子书（未压缩 <code>mimetype</code> 首项、<code>container.xml</code>、<code>content.opf</code>、<code>nav.xhtml</code> 导航文档与语义化章节 XHTML）。可重排格式不承诺与固定纸页像素级一致；本机已内置基础结构校验，正式发行建议配合官方 EPUBCheck 二次复检。
              </div>
              <button type="button" className="ui-btn is-primary" onClick={handleExportEpub} disabled={busy}>
                <BookDown size={15} />
                {busy ? '正在打包…' : '下载 EPUB 3.0 电子书'}
              </button>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="ui-btn" onClick={handleExportPackage}>
            <Download size={14} />
            导出可编辑项目包 (.zijian.zip)
          </button>
          <button type="button" className="ui-btn" onClick={onClose}>
            关闭
          </button>
        </div>
      </div>
    </div>
  );
};
