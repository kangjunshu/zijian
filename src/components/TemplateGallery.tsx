import React, { useMemo, useState } from 'react';
import { Search, Star, X } from 'lucide-react';
import type { ManuscriptDoc } from '../model/document';
import { TEMPLATES, TEMPLATE_FAMILIES } from '../templates/registry';
import type { TemplateConfig, TemplateFamilyId } from '../templates/schema';

export interface TemplateGalleryProps {
  currentTemplateId: string;
  doc: ManuscriptDoc;
  favorites: string[];
  onToggleFavorite: (id: string) => void;
  onSelect: (tpl: TemplateConfig) => void;
  onClose: () => void;
}

export const TemplateGallery: React.FC<TemplateGalleryProps> = ({
  currentTemplateId,
  doc,
  favorites,
  onToggleFavorite,
  onSelect,
  onClose,
}) => {
  const [family, setFamily] = useState<TemplateFamilyId | 'all' | 'fav'>('all');
  const [query, setQuery] = useState('');
  const [onlyLongForm, setOnlyLongForm] = useState(false);

  const filtered = useMemo(() => {
    return TEMPLATES.filter(t => {
      if (family === 'fav' && !favorites.includes(t.id)) return false;
      if (family !== 'all' && family !== 'fav' && t.family !== family) return false;
      if (onlyLongForm && !t.capabilities.longForm) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        const hay = `${t.number} ${t.name} ${t.summary} ${t.familyLabel} ${t.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [family, query, onlyLongForm, favorites]);

  const titleSample = doc.meta.title.slice(0, 10) || '沿海慢车';
  const bodySample = (doc.blocks.find(b => b.kind === 'paragraph')?.text || '六月的雨停得很突然，风从南面的防波堤吹过来。').slice(0, 42);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel is-wide" onClick={e => e.stopPropagation()} role="dialog" aria-label="版式库">
        <div className="modal-header">
          <h2>版式库（共 {TEMPLATES.length} 套独立模板）</h2>
          <button type="button" className="ui-btn is-ghost is-icon" onClick={onClose} aria-label="关闭">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="gallery-filters">
            <div className="family-tabs">
              {TEMPLATE_FAMILIES.map(f => (
                <button
                  type="button"
                  key={f.id}
                  className={`ui-btn is-sm ${family === f.id ? 'is-active' : ''}`}
                  onClick={() => setFamily(f.id)}
                >
                  {f.label} {f.count}
                </button>
              ))}
              <button
                type="button"
                className={`ui-btn is-sm ${family === 'fav' ? 'is-active' : ''}`}
                onClick={() => setFamily('fav')}
              >
                收藏 {favorites.length}
              </button>
            </div>

            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
              <label className="insp-check" style={{ fontSize: '12.5px' }}>
                <input
                  type="checkbox"
                  checked={onlyLongForm}
                  onChange={e => setOnlyLongForm(e.target.checked)}
                />
                仅多页长文
              </label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <Search size={13} style={{ position: 'absolute', left: '8px', color: 'var(--ui-subtle)' }} />
                <input
                  type="text"
                  placeholder="搜索版式…"
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  style={{
                    padding: '5px 8px 5px 26px',
                    border: '1px solid var(--ui-rule-strong)',
                    background: '#fff',
                    fontSize: '13px',
                    width: '160px',
                  }}
                />
              </div>
            </div>
          </div>

          <div className="gallery-grid">
            {filtered.map(t => {
              const isVert = t.writingMode === 'vertical-rl';
              const isFav = favorites.includes(t.id);
              const isSel = currentTemplateId === t.id;
              return (
                <div
                  className={`tpl-card ${isSel ? 'is-selected' : ''}`}
                  key={t.id}
                  onClick={() => {
                    onSelect(t);
                    onClose();
                  }}
                  style={{ cursor: 'pointer' }}
                >
                  <div className="tpl-mini-stage">
                    <div
                      className={`tpl-mini-page ${isVert ? 'is-vertical' : ''}`}
                      style={{
                        background: t.palette.paper,
                        color: t.palette.ink,
                        border:
                          t.gridMode === 'classical-frame'
                            ? `2px double ${t.palette.ink}`
                            : `1px solid ${t.palette.rule}`,
                        borderTop:
                          t.gridMode === 'bauhaus'
                            ? `6px solid ${t.palette.accent}`
                            : undefined,
                        borderLeft:
                          t.gridMode === 'swiss-grid'
                            ? `2px solid ${t.palette.accent}`
                            : undefined,
                      }}
                    >
                      <div
                        style={{
                          fontWeight: t.typography.headingWeight,
                          fontSize: '7.5px',
                          lineHeight: 1.35,
                          color: t.palette.ink,
                          textAlign: t.titleStyle === 'centered-classic' ? 'center' : 'left',
                          borderBottom:
                            !isVert && (t.titleStyle === 'spanning-rule' || t.titleStyle === 'underline-minimal')
                              ? `1px solid ${t.palette.accent}`
                              : undefined,
                          paddingBottom: !isVert ? '3px' : 0,
                          marginBottom: !isVert ? '4px' : 0,
                        }}
                      >
                        {titleSample}
                      </div>

                      {t.gridMode === 'cinema' && (
                        <div style={{ background: '#171614', height: '30px', marginBottom: '5px' }} />
                      )}

                      {t.gridMode === 'gallery' && (
                        <div style={{ background: t.palette.surface, border: `1px solid ${t.palette.rule}`, height: '52px', marginBottom: '5px' }} />
                      )}

                      <div className={`tpl-mini-lines ${t.columns === 2 ? 'cols-2' : ''}`}>
                        {t.gridMode === 'sidenote' ? (
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 22%', gap: '4px' }}>
                            <div style={{ fontSize: '5px', opacity: 0.72 }}>{bodySample}</div>
                            <div style={{ borderLeft: `1px solid ${t.palette.rule}`, paddingLeft: '2px', fontSize: '4.5px', opacity: 0.5 }}>边注</div>
                          </div>
                        ) : (
                          <>
                            <div style={{ fontSize: '5px', opacity: 0.78, lineHeight: 1.65 }}>
                              {bodySample.slice(0, t.columns === 2 ? 22 : 42)}
                            </div>
                            {t.columns === 2 && (
                              <div style={{ fontSize: '5px', opacity: 0.65, lineHeight: 1.65 }}>
                                {bodySample.slice(18, 40)}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    </div>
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
                          aria-label="收藏模板"
                        >
                          <Star size={12} fill={isFav ? 'var(--ui-accent)' : 'none'} color={isFav ? 'var(--ui-accent)' : 'currentColor'} />
                        </button>
                      </div>
                    </div>
                    <p className="tpl-card-summary">{t.summary}</p>
                    <div className="tpl-card-tags">
                      <span className="tpl-tag">{t.recommendedLength}</span>
                      {t.capabilities.longForm && <span className="tpl-tag">长文多页</span>}
                      {t.capabilities.vertical && <span className="tpl-tag">竖排</span>}
                      {t.capabilities.wechat && <span className="tpl-tag">微信</span>}
                      {t.capabilities.epub && <span className="tpl-tag">EPUB</span>}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="modal-footer">
          <span style={{ fontSize: '12px', color: 'var(--ui-muted)' }}>
            切换模板不会改动原文内容；已筛选出 {filtered.length} 套版式。
          </span>
          <button type="button" className="ui-btn" onClick={onClose}>
            完成
          </button>
        </div>
      </div>
    </div>
  );
};
