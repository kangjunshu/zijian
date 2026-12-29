import React, { useMemo, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Grid2x2,
  Maximize2,
  Minimize2,
  PanelLeft,
  Rows3,
  Square,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { LayoutPage } from '../engine/integrity';
import type { LayoutSnapshot } from '../engine/paginator';
import type { ManuscriptDoc } from '../model/document';
import { PageSheet } from './PageSheet';

export type ViewMode = 'single' | 'continuous' | 'spread';

export interface PreviewStageProps {
  snapshot: LayoutSnapshot | null;
  doc: ManuscriptDoc;
  zoom: number;
  viewMode: ViewMode;
  showGuides: boolean;
  isFullscreen: boolean;
  isPaginating: boolean;
  progressPercent: number;
  progressStage: string;
  hiddenMobile: boolean;
  onZoomChange: (z: number) => void;
  onViewModeChange: (m: ViewMode) => void;
  onToggleGuides: () => void;
  onToggleFullscreen: () => void;
  onCancelPaginate: () => void;
  onInspectIntegrity: () => void;
}

export const PreviewStage: React.FC<PreviewStageProps> = ({
  snapshot,
  doc,
  zoom,
  viewMode,
  showGuides,
  isFullscreen,
  isPaginating,
  progressPercent,
  progressStage,
  hiddenMobile,
  onZoomChange,
  onViewModeChange,
  onToggleGuides,
  onToggleFullscreen,
  onCancelPaginate,
  onInspectIntegrity,
}) => {
  const [showThumbs, setShowThumbs] = useState(true);
  const [activePageIdx, setActivePageIdx] = useState(0);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const pages = snapshot?.pages ?? [];
  const isRtl = snapshot?.template.pageDirection === 'rtl';

  const rows = useMemo<LayoutPage[][]>(() => {
    if (!pages.length) return [];
    if (viewMode === 'spread') {
      const paired: LayoutPage[][] = [];
      // First page (cover) alone if cover exists
      let i = 0;
      if (pages[0]?.kind === 'cover') {
        paired.push([pages[0]]);
        i = 1;
      }
      while (i < pages.length) {
        if (i + 1 < pages.length) {
          paired.push([pages[i], pages[i + 1]]);
          i += 2;
        } else {
          paired.push([pages[i]]);
          i += 1;
        }
      }
      return paired;
    }
    if (viewMode === 'single') {
      return [pages[Math.min(activePageIdx, pages.length - 1)] ? [pages[Math.min(activePageIdx, pages.length - 1)]] : []];
    }
    return pages.map(p => [p]);
  }, [pages, viewMode, activePageIdx]);

  const pageW = snapshot?.pageWidthPx ?? 559;
  const pageH = snapshot?.pageHeightPx ?? 794;
  const scaledW = pageW * zoom;
  const scaledH = pageH * zoom;
  const estRowH = scaledH + 54;

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => estRowH,
    overscan: 2,
  });

  const jumpToPage = (pageIndex: number) => {
    const clamped = Math.max(0, Math.min(pages.length - 1, pageIndex));
    setActivePageIdx(clamped);
    if (viewMode === 'single') return;
    const rowIdx = rows.findIndex(r => r.some(p => p.index === clamped));
    if (rowIdx >= 0) {
      virtualizer.scrollToIndex(rowIdx, { align: 'start' });
    }
  };

  const handleTocClick = (pageNumber: number) => {
    const target = pages.find(p => p.folio === pageNumber) || pages[pageNumber - 1];
    if (target) jumpToPage(target.index);
  };

  const integrity = snapshot?.integrity;

  return (
    <main className={`preview-stage ${hiddenMobile ? 'mobile-hidden' : ''}`} aria-label="纸张预览台">
      <div className="preview-toolbar">
        <div className="preview-toolbar-group">
          <button
            type="button"
            className={`ui-btn is-sm is-ghost hide-mobile ${showThumbs ? 'is-active' : ''}`}
            onClick={() => setShowThumbs(v => !v)}
            title="切换缩略图导航"
          >
            <PanelLeft size={14} />
          </button>
          <button
            type="button"
            className={`ui-btn is-sm ${viewMode === 'continuous' ? 'is-active' : ''}`}
            onClick={() => onViewModeChange('continuous')}
            title="连续页"
          >
            <Rows3 size={14} />
            <span className="hide-mobile">连续</span>
          </button>
          <button
            type="button"
            className={`ui-btn is-sm ${viewMode === 'spread' ? 'is-active' : ''}`}
            onClick={() => onViewModeChange('spread')}
            title="双页跨页"
          >
            <BookOpen size={14} />
            <span className="hide-mobile">跨页</span>
          </button>
          <button
            type="button"
            className={`ui-btn is-sm ${viewMode === 'single' ? 'is-active' : ''}`}
            onClick={() => onViewModeChange('single')}
            title="单页"
          >
            <Square size={14} />
            <span className="hide-mobile">单页</span>
          </button>
        </div>

        <div className="preview-toolbar-group">
          <button
            type="button"
            className="ui-btn is-sm is-icon is-ghost"
            onClick={() => onZoomChange(Math.max(0.4, Number((zoom - 0.1).toFixed(2))))}
            title="缩小"
          >
            <ZoomOut size={14} />
          </button>
          <span className="zoom-readout">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            className="ui-btn is-sm is-icon is-ghost"
            onClick={() => onZoomChange(Math.min(1.6, Number((zoom + 0.1).toFixed(2))))}
            title="放大"
          >
            <ZoomIn size={14} />
          </button>

          {pages.length > 0 && (
            <input
              type="number"
              min={1}
              max={pages.length}
              value={activePageIdx + 1}
              aria-label="跳转页码"
              onChange={e => jumpToPage(Number(e.target.value) - 1)}
              style={{
                width: '48px',
                padding: '3px 5px',
                border: '1px solid var(--ui-rule)',
                background: '#fff',
                fontSize: '12px',
                textAlign: 'center',
              }}
            />
          )}
          <span className="topbar-status">/ {pages.length}</span>
        </div>

        <div className="preview-toolbar-group">
          {integrity && (
            <button
              type="button"
              className={`integrity-pill ${integrity.ok ? 'is-ok' : 'is-warn'}`}
              onClick={onInspectIntegrity}
              title="查看完整性核验报告"
            >
              {integrity.ok ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
              {integrity.ok ? '完整性通过' : `${integrity.warnings.length} 项告警`}
            </button>
          )}
          <button
            type="button"
            className={`ui-btn is-sm is-ghost ${showGuides ? 'is-active' : ''}`}
            onClick={onToggleGuides}
            title="显示/隐藏版心参考线"
          >
            <Grid2x2 size={14} />
          </button>
          <button
            type="button"
            className="ui-btn is-sm is-ghost hide-mobile"
            onClick={onToggleFullscreen}
            title={isFullscreen ? '退出全屏阅读' : '全屏阅读'}
          >
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>
      </div>

      {isPaginating && (
        <div className="paginate-progress-bar">
          <span>{progressStage || '正在计算分页…'}</span>
          <div className="paginate-track">
            <div className="paginate-fill" style={{ width: `${progressPercent}%` }} />
          </div>
          <button type="button" className="ui-btn is-sm" onClick={onCancelPaginate}>
            取消
          </button>
        </div>
      )}

      <div className="preview-body">
        {showThumbs && pages.length > 0 && snapshot && (
          <aside className="thumb-rail" aria-label="页面缩略图">
            {pages.map(p => {
              const tScale = 82 / pageW;
              return (
                <button
                  type="button"
                  key={p.index}
                  className={`thumb-item ${activePageIdx === p.index ? 'is-active' : ''}`}
                  onClick={() => jumpToPage(p.index)}
                >
                  <div
                    className="thumb-frame"
                    style={{
                      width: `${82}px`,
                      height: `${Math.min(130, pageH * tScale)}px`,
                    }}
                  >
                    <div
                      style={{
                        transform: `scale(${tScale})`,
                        transformOrigin: 'top left',
                        pointerEvents: 'none',
                      }}
                    >
                      <PageSheet
                        page={p}
                        template={snapshot.template}
                        paper={snapshot.paper}
                        doc={doc}
                      />
                    </div>
                  </div>
                  <span className="thumb-label">
                    {p.kind === 'cover' ? '封面' : p.folio ?? p.index + 1}
                  </span>
                </button>
              );
            })}
          </aside>
        )}

        <div className="preview-viewport" ref={scrollRef}>
          {!snapshot || !pages.length ? (
            <div style={{ textAlign: 'center', color: 'var(--ui-muted)', padding: '80px 20px' }}>
              正在准备纸张预览…
            </div>
          ) : viewMode === 'single' ? (
            <div className="preview-row">
              {rows[0]?.map(p => (
                <div key={p.index}>
                  <div className="page-scale-box" style={{ width: `${scaledW}px`, height: snapshot.template.paginationMode === 'scroll' ? 'auto' : `${scaledH}px` }}>
                    <div className="page-scale-inner" style={{ transform: `scale(${zoom})` }}>
                      <PageSheet
                        page={p}
                        template={snapshot.template}
                        paper={snapshot.paper}
                        doc={doc}
                        showGuides={showGuides}
                        onTocClick={handleTocClick}
                      />
                    </div>
                  </div>
                  <div className="page-cap-label">
                    第 {p.index + 1} 页 / 共 {pages.length} 页 {p.kind === 'cover' ? '· 封面' : p.folio ? `· 页码 ${p.folio}` : ''}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div
              style={{
                height: `${virtualizer.getTotalSize()}px`,
                width: '100%',
                position: 'relative',
              }}
            >
              {virtualizer.getVirtualItems().map(vRow => {
                const pair = rows[vRow.index] || [];
                return (
                  <div
                    key={vRow.key}
                    data-index={vRow.index}
                    ref={virtualizer.measureElement}
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      transform: `translateY(${vRow.start}px)`,
                    }}
                  >
                    <div className={`preview-row ${isRtl ? 'is-rtl' : ''}`}>
                      {pair.map(p => (
                        <div key={p.index} onClick={() => setActivePageIdx(p.index)}>
                          <div
                            className="page-scale-box"
                            style={{
                              width: `${scaledW}px`,
                              height: snapshot.template.paginationMode === 'scroll' ? 'auto' : `${scaledH}px`,
                            }}
                          >
                            <div className="page-scale-inner" style={{ transform: `scale(${zoom})` }}>
                              <PageSheet
                                page={p}
                                template={snapshot.template}
                                paper={snapshot.paper}
                                doc={doc}
                                showGuides={showGuides}
                                onTocClick={handleTocClick}
                              />
                            </div>
                          </div>
                          <div className="page-cap-label">
                            {p.kind === 'cover'
                              ? '封面'
                              : p.kind === 'titlePage'
                              ? '扉页'
                              : p.kind === 'toc'
                              ? '目录'
                              : p.kind === 'colophon'
                              ? '版权页'
                              : `第 ${p.index + 1} 页${p.folio ? ` · p.${p.folio}` : ''}`}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </main>
  );
};
