import React, { useMemo, useRef, useState } from 'react';
import { AlertTriangle, Download, FileImage, Printer, X } from 'lucide-react';
import type { BroadsheetSnapshot } from '../engine/broadsheetPaginator';
import {
  computeBroadsheetRasterPlan,
  exportBroadsheetImages,
  type ExportDpi,
} from '../export/broadsheetImageExport';
import { computePdfPageSize, exportBroadsheetPdf } from '../export/broadsheetPdfExport';
import { exportProjectPackage } from '../export/projectPackage';
import type { ProjectRecord } from '../storage/db';

export interface BroadsheetExportModalProps {
  snapshot: BroadsheetSnapshot | null;
  project: ProjectRecord;
  activePageIndex: number;
  stagingRef: React.RefObject<HTMLDivElement | null>;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

export const BroadsheetExportModal: React.FC<BroadsheetExportModalProps> = ({
  snapshot,
  project,
  activePageIndex,
  stagingRef,
  onNotify,
  onClose,
}) => {
  const [tab, setTab] = useState<'pdf' | 'image'>('pdf');
  const [pdfMode, setPdfMode] = useState<'all' | 'single' | 'screen-reduced'>('all');
  const [imgMode, setImgMode] = useState<'all' | 'single' | 'screen-reduced'>('single');
  const [dpi, setDpi] = useState<ExportDpi>(150);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  const rasterPlan = useMemo(() => {
    if (!snapshot) return null;
    const w = imgMode === 'screen-reduced' ? Math.round(snapshot.size.widthMm * 0.4) : snapshot.size.widthMm;
    const h = imgMode === 'screen-reduced' ? Math.round(snapshot.size.heightMm * 0.4) : snapshot.size.heightMm;
    return computeBroadsheetRasterPlan(w, h, imgMode === 'screen-reduced' ? 150 : dpi);
  }, [snapshot, dpi, imgMode]);

  if (!snapshot) return null;

  const pdfSize = computePdfPageSize(snapshot.size, pdfMode);

  const handleExportPdf = () => {
    const res = exportBroadsheetPdf(snapshot, { mode: pdfMode, pageNumber: activePageIndex + 1 });
    onNotify(res.note);
  };

  const handleExportImg = async () => {
    const host = stagingRef.current;
    if (!host) return;
    const els = Array.from(host.querySelectorAll<HTMLElement>('.bs-sheet'));
    if (!els.length) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    try {
      const res = await exportBroadsheetImages(els, {
        title: project.name,
        widthMm: snapshot.size.widthMm,
        heightMm: snapshot.size.heightMm,
        dpi,
        mode: imgMode,
        singleIndex: activePageIndex,
        signal: controller.signal,
        onProgress: (_c, _t, label) => setProgress(label),
      });
      onNotify(
        res.downscaled
          ? `已导出 ${res.count} 张 PNG（受浏览器画布内存限制，实际按约 ${res.actualDpi} DPI 输出）：${res.filename}`
          : `已导出 ${res.count} 张高清 PNG（${res.actualDpi} DPI）：${res.filename}`
      );
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') onNotify('已取消图片导出');
      else onNotify(`导出失败：${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
      setProgress('');
      abortRef.current = null;
    }
  };

  const handleExportPkg = async () => {
    const { blob, filename } = await exportProjectPackage(project);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    onNotify(`已导出项目源文件包：${filename}`);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={e => e.stopPropagation()} role="dialog" aria-label="导出大开本报纸">
        <div className="modal-header">
          <h2>导出报纸（{snapshot.size.widthMm} × {snapshot.size.heightMm} mm · 共 {snapshot.pages.length} 版）</h2>
          <button type="button" className="ui-btn is-ghost is-icon" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {!snapshot.integrity.ok && (
            <div className="export-note" style={{ borderLeftColor: 'var(--ui-warn)', background: 'var(--ui-warn-soft)' }}>
              <AlertTriangle size={14} style={{ verticalAlign: '-2px', marginRight: '6px' }} />
              当前版面存在完整性或碰撞告警（缺失 {snapshot.integrity.missingChars} 字，碰撞 {snapshot.integrity.moduleCollisions} 处），建议导出前核查。
            </div>
          )}

          <div className="export-tabs">
            <button type="button" className={`export-tab ${tab === 'pdf' ? 'is-active' : ''}`} onClick={() => setTab('pdf')}>
              <Printer size={14} style={{ verticalAlign: '-2px', marginRight: '5px' }} />
              原生矢量 PDF
            </button>
            <button type="button" className={`export-tab ${tab === 'image' ? 'is-active' : ''}`} onClick={() => setTab('image')}>
              <FileImage size={14} style={{ verticalAlign: '-2px', marginRight: '5px' }} />
              高清图片 PNG / ZIP
            </button>
          </div>

          {tab === 'pdf' && (
            <div>
              <div className="export-note">
                使用浏览器原生矢量排版管线输出<strong>可选择、可搜索文字</strong>的 PDF，预览与导出结果一致。打印面板请选择「另存为 PDF」、关闭「页眉和页脚」、开启「背景图形」、边距「无」。
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '16px' }}>
                <label className="insp-check">
                  <input type="radio" checked={pdfMode === 'all'} onChange={() => setPdfMode('all')} />
                  多版合并 PDF — 原始物理尺寸 {snapshot.size.widthMm} × {snapshot.size.heightMm} mm（全部 {snapshot.pages.length} 版）
                </label>
                <label className="insp-check">
                  <input type="radio" checked={pdfMode === 'single'} onChange={() => setPdfMode('single')} />
                  单版独立 PDF — 仅导出当前第 {activePageIndex + 1} 版（{snapshot.size.widthMm} × {snapshot.size.heightMm} mm）
                </label>
                <label className="insp-check">
                  <input type="radio" checked={pdfMode === 'screen-reduced'} onChange={() => setPdfMode('screen-reduced')} />
                  屏幕阅读缩小版 PDF — 等比缩放至 {pdfSize.widthMm} × {pdfSize.heightMm} mm，便于平板/屏幕快速浏览
                </label>
              </div>
              <button type="button" className="ui-btn is-primary" onClick={handleExportPdf}>
                <Printer size={15} />
                打开矢量 PDF 导出
              </button>
            </div>
          )}

          {tab === 'image' && rasterPlan && (
            <div>
              <div className="export-note">
                目标输出像素：<strong>{rasterPlan.targetWidthPx} × {rasterPlan.targetHeightPx} px</strong>（{rasterPlan.dpi} DPI）。
                {rasterPlan.needsTiling ? ' 检测到超大像素尺寸，已启用浏览器内存安全限制检测，超限时将自动按安全最高分辨率输出并提示。' : ''}
              </div>
              <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', marginBottom: '14px' }}>
                <div className="insp-field" style={{ minWidth: '160px' }}>
                  <label>导出范围</label>
                  <select value={imgMode} onChange={e => setImgMode(e.target.value as typeof imgMode)}>
                    <option value="single">单版 PNG（当前第 {activePageIndex + 1} 版）</option>
                    <option value="all">全部版面批量 ZIP（{snapshot.pages.length} 版）</option>
                    <option value="screen-reduced">屏幕阅读缩小版</option>
                  </select>
                </div>
                {imgMode !== 'screen-reduced' && (
                  <div className="insp-field" style={{ minWidth: '150px' }}>
                    <label>目标 DPI</label>
                    <select value={dpi} onChange={e => setDpi(Number(e.target.value) as ExportDpi)}>
                      <option value={150}>150 DPI（清晰推荐）</option>
                      <option value={200}>200 DPI（高精印刷）</option>
                      <option value={300}>300 DPI（出版级超清）</option>
                    </select>
                  </div>
                )}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <button type="button" className="ui-btn is-primary" onClick={handleExportImg} disabled={busy}>
                  <Download size={15} />
                  {busy ? '正在渲染…' : imgMode === 'all' ? '批量导出 ZIP' : '导出 PNG'}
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
        </div>

        <div className="modal-footer">
          <button type="button" className="ui-btn" onClick={handleExportPkg}>
            <Download size={14} />
            导出项目源文件包 (.zijian.zip)
          </button>
          <button type="button" className="ui-btn" onClick={onClose}>关闭</button>
        </div>
      </div>
    </div>
  );
};
