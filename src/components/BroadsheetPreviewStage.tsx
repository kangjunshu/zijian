import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Dices,
  Grid2x2,
  Maximize2,
  Minimize2,
  ScanSearch,
  Square,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { BroadsheetPageData, BroadsheetSnapshot } from '../engine/broadsheetPaginator';
import type { ManuscriptDoc } from '../model/document';
import type { NewspaperOverrides } from '../templates/newspaperSchema';
import { BroadsheetPage } from './BroadsheetPage';

export type BroadsheetViewMode = 'single' | 'spread' | 'continuous';

export interface BroadsheetPreviewStageProps {
  snapshot: BroadsheetSnapshot | null;
  doc: ManuscriptDoc;
  overrides: NewspaperOverrides;
  zoom: number;
  viewMode: BroadsheetViewMode;
  showGuides: boolean;
  isFullscreen: boolean;
  isPaginating: boolean;
  progressPercent: number;
  progressStage: string;
  hiddenMobile: boolean;
  activePageIndex: number;
  onActivePageChange: (idx: number) => void;
  onZoomChange: (z: number) => void;
  onViewModeChange: (m: BroadsheetViewMode) => void;
  onToggleGuides: () => void;
  onToggleFullscreen: () => void;
  onRerollCurrentPage: (pageIndex: number) => void;
  onCancelPaginate: () => void;
  onInspectIntegrity: () => void;
}

export const BroadsheetPreviewStage: React.FC<BroadsheetPreviewStageProps> = ({
  snapshot,
  doc,
  overrides,
  zoom,
  viewMode,
  showGuides,
  isFullscreen,
  isPaginating,
  progressPercent,
  progressStage,
  hiddenMobile,
  activePageIndex,
  onActivePageChange,
  onZoomChange,
  onViewModeChange,
  onToggleGuides,
  onToggleFullscreen,
  onRerollCurrentPage,
  onCancelPaginate,
  onInspectIntegrity,
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [loupeOn, setLoupeOn] = useState(false);

  const pages = snapshot?.pages ?? [];
  const isRtl = snapshot?.template.pageDirection === 'rtl';
  const pageW = snapshot?.pageWidthPx ?? 2268;
  const pageH = snapshot?.pageHeightPx ?? 2835;

  const rows = useMemo<BroadsheetPageData[][]>(() => {
    if (!pages.length) return [];
    if (viewMode === 'single') {
      const p = pages[Math.min(activePageIndex, pages.length - 1)];
      return p ? [[p]] : [];
    }
    if (viewMode === 'spread') {
      const pairs: BroadsheetPageData[][] = [];
      let i = 0;
      if (pages.length > 1) {
        pairs.push([pages[0]]);
        i = 1;
      }
      while (i < pages.length) {
        if (i + 1 < pages.length) {
          pairs.push([pages[i], pages[i + 1]]);
          i += 2;
        } else {
          pairs.push([pages[i]]);
          i++;
        }
      }
      return pairs;
    }
    return pages.map(p => [p]);
  }, [pages, viewMode, activePageIndex]);

  const handleFit = () => {
    const vp = viewportRef.current;
    if (!vp || !snapshot) return;
    const availW = Math.max(240, vp.clientWidth - 64);
    const availH = Math.max(240, vp.clientHeight - 84);
    const factor = viewMode === 'spread' ? 0.48 : 1;
    const z = Math.min((availW * factor) / pageW, availH / pageH);
    onZoomChange(Math.max(0.12, Math.min(1.5, Number(z.toFixed(3)))));
  };

  const handleViewportClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!loupeOn) return;
    const vp = viewportRef.current;
    if (!vp) return;
    if (zoom < 0.9) {
      onZoomChange(1.0);
      const rect = vp.getBoundingClientRect();
      const relX = (e.clientX - rect.left + vp.scrollLeft) / zoom;
      const relY = (e.clientY - rect.top + vp.scrollTop) / zoom;
      setTimeout(() => {
        vp.scrollTo({
          left: Math.max(0, relX - vp.clientWidth / 2),
          top: Math.max(0, relY - vp.clientHeight / 2),
          behavior: 'smooth',
        });
      }, 40);
    } else {
      handleFit();
    }
  };

  const integrity = snapshot?.integrity;

  return (
    <main className={`preview-stage ${hiddenMobile ? 'mobile-hidden' : ''}`} aria-label="大开本报纸预览台">
      <div className="preview-toolbar">
        <div className="preview-toolbar-group">
          <button type="button" className={`ui-btn is-sm ${viewMode === 'single' ? 'is-active' : ''}`} onClick={() => onViewModeChange('single')} title="单版预览">
            <Square size={14} />
            <span className="hide-mobile">单版</span>
          </button>
          <button type="button" className={`ui-btn is-sm ${viewMode === 'spread' ? 'is-active' : ''}`} onClick={() => onViewModeChange('spread')} title="双版并列预览">
            <BookOpen size={14} />
            <span className="hide-mobile">双版</span>
          </button>
          <button type="button" className={`ui-btn is-sm ${viewMode === 'continuous' ? 'is-active' : ''}`} onClick={() => onViewModeChange('continuous')} title="连续浏览">
            <span style={{ fontSize: '12px' }}>连</span>
          </button>
          <button
            type="button"
            className="ui-btn is-sm is-ghost"
            onClick={() => onRerollCurrentPage(activePageIndex)}
            title="随机重排当前单版构成"
          >
            <Dices size={14} />
            <span className="hide-mobile">单版随机</span>
          </button>
        </div>

        <div className="preview-toolbar-group">
          <button type="button" className="ui-btn is-sm is-ghost is-icon" onClick={() => onZoomChange(Math.max(0.12, Number((zoom - 0.08).toFixed(2))))} title="缩小">
            <ZoomOut size={14} />
          </button>
          <button type="button" className="ui-btn is-sm is-ghost" onClick={handleFit} title="适应窗口">
            <span className="zoom-readout">{Math.round(zoom * 100)}%</span>
          </button>
          <button type="button" className="ui-btn is-sm is-ghost is-icon" onClick={() => onZoomChange(Math.min(1.5, Number((zoom + 0.1).toFixed(2))))} title="放大">
            <ZoomIn size={14} />
          </button>
          <button
            type="button"
            className={`ui-btn is-sm is-ghost ${zoom >= 0.99 ? 'is-active' : ''}`}
            onClick={() => onZoomChange(zoom >= 0.95 ? 0.28 : 1.0)}
            title="切换 100% 物理实寸检视"
          >
            1:1
          </button>
          <button
            type="button"
            className={`ui-btn is-sm is-ghost hide-mobile ${loupeOn ? 'is-active' : ''}`}
            onClick={() => setLoupeOn(v => !v)}
            title="局部放大模式：开启后点击版面任一位置放大至 100% 检视正文与标点"
          >
            <ScanSearch size={14} />
          </button>
          {pages.length > 0 && (
            <>
              <input
                type="number"
                min={1}
                max={pages.length}
                value={activePageIndex + 1}
                aria-label="版次跳转"
                onChange={e => onActivePageChange(Math.max(0, Math.min(pages.length - 1, Number(e.target.value) - 1)))}
                style={{ width: '44px', padding: '3px 4px', border: '1px solid var(--ui-rule)', background: '#fff', fontSize: '12px', textAlign: 'center' }}
              />
              <span className="topbar-status">/ {pages.length} 版</span>
            </>
          )}
        </div>

        <div className="preview-toolbar-group">
          {integrity && (
            <button
              type="button"
              className={`integrity-pill ${integrity.ok ? 'is-ok' : 'is-warn'}`}
              onClick={onInspectIntegrity}
              title="查看完整性与模块碰撞审计"
            >
              {integrity.ok ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
              {integrity.ok ? '完整 · 0碰撞' : `${integrity.missingChars}缺/${integrity.moduleCollisions}撞`}
            </button>
          )}
          <button type="button" className={`ui-btn is-sm is-ghost ${showGuides ? 'is-active' : ''}`} onClick={onToggleGuides} title="显示/隐藏栏网格与基线网格">
            <Grid2x2 size={14} />
          </button>
          <button type="button" className="ui-btn is-sm is-ghost hide-mobile" onClick={onToggleFullscreen} title="全屏阅报">
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>
      </div>

      {isPaginating && (
        <div className="paginate-progress-bar">
          <span>{progressStage || '正在解算模块化报纸网格…'}</span>
          <div className="paginate-track">
            <div className="paginate-fill" style={{ width: `${progressPercent}%` }} />
          </div>
          <button type="button" className="ui-btn is-sm" onClick={onCancelPaginate}>
            取消
          </button>
        </div>
      )}

      <div
        className="preview-viewport"
        ref={viewportRef}
        onClick={handleViewportClick}
        style={{ cursor: loupeOn ? (zoom < 0.9 ? 'zoom-in' : 'zoom-out') : 'default' }}
      >
        {!snapshot || !pages.length ? (
          <div style={{ textAlign: 'center', color: 'var(--ui-muted)', padding: '80px 20px' }}>
            正在准备大开本报纸版面…
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '28px', minWidth: 'fit-content', margin: '0 auto' }}>
            {rows.map((pair, ri) => (
              <div key={ri} className={`preview-row ${isRtl ? 'is-rtl' : ''}`}>
                {pair.map(p => (
                  <div
                    key={p.index}
                    onClick={e => {
                      if (!loupeOn) e.stopPropagation();
                      onActivePageChange(p.index);
                    }}
                  >
                    <div
                      className="page-scale-box"
                      style={{
                        width: `${pageW * zoom}px`,
                        height: `${pageH * zoom}px`,
                      }}
                    >
                      <div className="page-scale-inner" style={{ transform: `scale(${zoom})` }}>
                        <BroadsheetPage
                          page={p}
                          totalPages={pages.length}
                          template={snapshot.template}
                          size={snapshot.size}
                          doc={doc}
                          overrides={overrides}
                          showGuides={showGuides}
                        />
                      </div>
                    </div>
                    <div className="page-cap-label">
                      第 {p.pageNumber} 版 / 共 {pages.length} 版 · {snapshot.size.widthMm}×{snapshot.size.heightMm}mm · {snapshot.template.grid.columns}栏 · {p.role === 'frontPage' ? '头版' : p.role === 'closingPage' ? '结束版' : p.role === 'photoPage' ? '图文内版' : p.role === 'chapterPage' ? '章节内版' : '普通内版'} · 填充 {Math.round(p.fillRatio * 100)}%
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
};
