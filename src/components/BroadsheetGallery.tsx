import React, { useMemo, useState } from 'react';
import { Search, Star, X } from 'lucide-react';
import { resolvePageBlueprint } from '../engine/broadsheetGrid';
import { NEWSPAPER_SERIES, NEWSPAPER_TEMPLATES } from '../templates/newspaper/registry';
import {
  BROADSHEET_FORMATS,
  type NewspaperSeriesId,
  type NewspaperTemplate,
} from '../templates/newspaperSchema';

export interface BroadsheetGalleryProps {
  currentTemplateId: string;
  favorites: string[];
  onToggleFavorite: (id: string) => void;
  onSelect: (tpl: NewspaperTemplate) => void;
  onClose: () => void;
}

function BlueprintMiniSvg({ template, role }: { template: NewspaperTemplate; role: 'frontPage' | 'bodyPage' }) {
  const sizeBase = BROADSHEET_FORMATS[template.defaultFormat];
  const w = template.defaultOrientation === 'landscape' ? sizeBase.heightMm : sizeBase.widthMm;
  const h = template.defaultOrientation === 'landscape' ? sizeBase.widthMm : sizeBase.heightMm;
  const geo = resolvePageBlueprint(template.blueprints[role], { ...sizeBase, widthMm: w, heightMm: h }, template.grid, {
    side: 'recto',
    hasImage: true,
    hasQuote: true,
    hasAuxContent: true,
    hasColophon: false,
    hasHeadline: role === 'frontPage',
    isVerticalPage: template.writingMode === 'vertical-rl',
  });

  const pal = template.palette;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} style={{ width: 'auto', height: '132px', maxWidth: '104px', boxShadow: '0 2px 8px rgba(0,0,0,0.14)', background: pal.paper, border: `1px solid ${pal.rule}` }}>
      {geo.modules.map(m => {
        if (m.kind === 'masthead') {
          return <rect key={m.id} x={m.xMm} y={m.yMm} width={m.wMm} height={m.hMm} fill={template.mastheadStyle === 'heavy-block' ? pal.ink : pal.surface} stroke={pal.ink} strokeWidth={6} />;
        }
        if (m.kind === 'folioBar') {
          return <line key={m.id} x1={m.xMm} y1={m.yMm + m.hMm * 0.7} x2={m.xMm + m.wMm} y2={m.yMm + m.hMm * 0.7} stroke={pal.ink} strokeWidth={5} />;
        }
        if (m.kind === 'headline') {
          return <rect key={m.id} x={m.xMm} y={m.yMm} width={m.wMm} height={m.hMm} fill={pal.ink} opacity={0.14} stroke={pal.accent} strokeWidth={5} />;
        }
        if (m.kind === 'heroMedia') {
          return <rect key={m.id} x={m.xMm} y={m.yMm} width={m.wMm} height={m.hMm} fill={pal.ink} opacity={0.55} />;
        }
        if (m.kind === 'pullQuote') {
          return <rect key={m.id} x={m.xMm} y={m.yMm} width={m.wMm} height={m.hMm} fill={pal.accent} opacity={0.22} stroke={pal.accent} strokeWidth={4} />;
        }
        if (m.kind === 'auxRail') {
          return <rect key={m.id} x={m.xMm} y={m.yMm} width={m.wMm} height={m.hMm} fill={pal.surface} stroke={pal.rule} strokeWidth={4} />;
        }
        return null;
      })}
      {geo.flowSlots.map(s => (
        <rect key={s.id} x={s.xMm} y={s.yMm} width={s.wMm} height={s.hMm} fill="none" stroke={pal.muted} strokeWidth={2.5} opacity={0.5} />
      ))}
    </svg>
  );
}

export const BroadsheetGallery: React.FC<BroadsheetGalleryProps> = ({
  currentTemplateId,
  favorites,
  onToggleFavorite,
  onSelect,
  onClose,
}) => {
  const [series, setSeries] = useState<NewspaperSeriesId | 'all' | 'fav'>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    return NEWSPAPER_TEMPLATES.filter(t => {
      if (series === 'fav' && !favorites.includes(t.id)) return false;
      if (series !== 'all' && series !== 'fav' && t.series !== series) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        if (!`${t.number} ${t.name} ${t.summary} ${t.seriesLabel} ${t.tags.join(' ')}`.toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [series, query, favorites]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel is-wide" onClick={e => e.stopPropagation()} role="dialog" aria-label="36套报纸版式库">
        <div className="modal-header">
          <h2>大开本报纸版式库（{NEWSPAPER_TEMPLATES.length} 套独立网格 · 每套含五类页面构成）</h2>
          <button type="button" className="ui-btn is-ghost is-icon" onClick={onClose} aria-label="关闭">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="gallery-filters">
            <div className="family-tabs">
              {NEWSPAPER_SERIES.map(s => (
                <button key={s.id} type="button" className={`ui-btn is-sm ${series === s.id ? 'is-active' : ''}`} onClick={() => setSeries(s.id)}>
                  {s.label} {s.count}
                </button>
              ))}
              <button type="button" className={`ui-btn is-sm ${series === 'fav' ? 'is-active' : ''}`} onClick={() => setSeries('fav')}>
                收藏 {favorites.length}
              </button>
            </div>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Search size={13} style={{ position: 'absolute', left: '8px', color: 'var(--ui-subtle)' }} />
              <input
                type="text"
                placeholder="搜索版式…"
                value={query}
                onChange={e => setQuery(e.target.value)}
                style={{ padding: '5px 8px 5px 26px', border: '1px solid var(--ui-rule-strong)', background: '#fff', fontSize: '13px', width: '160px' }}
              />
            </div>
          </div>

          <div className="gallery-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))' }}>
            {filtered.map(t => {
              const isFav = favorites.includes(t.id);
              const isSel = t.id === currentTemplateId;
              return (
                <div
                  key={t.id}
                  className={`tpl-card ${isSel ? 'is-selected' : ''}`}
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    onSelect(t);
                    onClose();
                  }}
                >
                  <div className="tpl-mini-stage" style={{ height: '166px', gap: '10px' }}>
                    <BlueprintMiniSvg template={t} role="frontPage" />
                    <BlueprintMiniSvg template={t} role="bodyPage" />
                  </div>
                  <div className="tpl-card-body">
                    <div className="tpl-card-head">
                      <span className="tpl-card-title">{t.name}</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <span className="tpl-card-num">{t.number}</span>
                        <button
                          type="button"
                          className="ui-btn is-ghost is-sm"
                          style={{ padding: '2px' }}
                          onClick={e => {
                            e.stopPropagation();
                            onToggleFavorite(t.id);
                          }}
                        >
                          <Star size={12} fill={isFav ? 'var(--ui-accent)' : 'none'} color={isFav ? 'var(--ui-accent)' : 'currentColor'} />
                        </button>
                      </div>
                    </div>
                    <p className="tpl-card-summary">{t.summary}</p>
                    <div className="tpl-card-tags">
                      <span className="tpl-tag">{t.grid.columns} 栏</span>
                      <span className="tpl-tag">{t.writingMode === 'vertical-rl' ? '竖排' : t.writingMode === 'mixed' ? '横竖混排' : '横排'}</span>
                      <span className="tpl-tag">{t.defaultOrientation === 'landscape' ? '横向' : '竖向'}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="modal-footer">
          <span style={{ fontSize: '12px', color: 'var(--ui-muted)' }}>
            左侧为头版网格骨架、右侧为普通内版骨架；切换版式绝不改动原文内容。
          </span>
          <button type="button" className="ui-btn" onClick={onClose}>关闭</button>
        </div>
      </div>
    </div>
  );
};
