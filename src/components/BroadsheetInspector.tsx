import React, { useRef, useState } from 'react';
import { Dices, LayoutGrid, Lock, Star, Unlock, Upload, X } from 'lucide-react';
import type { BroadsheetSnapshot } from '../engine/broadsheetPaginator';
import {
  generateBroadsheetBatch,
  generateSeed,
  sampleBroadsheetDesign,
  type BroadsheetCandidate,
  type BroadsheetRandomLocks,
  type BroadsheetRandomScope,
} from '../engine/broadsheetRandomizer';
import { getAllFonts, registerLocalFont } from '../engine/fonts';
import type { RandomHistoryRecord } from '../storage/db';
import {
  BROADSHEET_FORMATS,
  BROADSHEET_FORMAT_DISCLAIMER,
  NEWSPAPER_PALETTES,
  type BroadsheetFormatId,
  type NewspaperColumnCount,
  type NewspaperOverrides,
  type NewspaperTemplate,
} from '../templates/newspaperSchema';
import { resolvePageBlueprint } from '../engine/broadsheetGrid';

export type BroadsheetInspectorTab = 'grid' | 'type' | 'random' | 'audit';

export interface BroadsheetInspectorProps {
  tab: BroadsheetInspectorTab;
  onTabChange: (t: BroadsheetInspectorTab) => void;
  baseTemplate: NewspaperTemplate;
  resolvedTemplate: NewspaperTemplate;
  overrides: NewspaperOverrides;
  seed: string;
  activePageIndex: number;
  snapshot: BroadsheetSnapshot | null;
  randomHistory: RandomHistoryRecord[];
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenGallery: () => void;
  onOverridesChange: (next: NewspaperOverrides) => void;
  onApplyCandidate: (templateId: string, overrides: NewspaperOverrides, seed: string, label: string) => void;
  onToggleHistoryFav: (id: string) => void;
  onJumpToPage: (pageNumber: number) => void;
  onNotify: (msg: string) => void;
}

const COL_OPTIONS: NewspaperColumnCount[] = [4, 5, 6, 7, 8, 10, 12];

export const BroadsheetInspector: React.FC<BroadsheetInspectorProps> = ({
  tab,
  onTabChange,
  baseTemplate,
  resolvedTemplate,
  overrides,
  seed,
  activePageIndex,
  snapshot,
  randomHistory,
  mobileOpen,
  onCloseMobile,
  onOpenGallery,
  onOverridesChange,
  onApplyCandidate,
  onToggleHistoryFav,
  onJumpToPage,
  onNotify,
}) => {
  const [scope, setScope] = useState<BroadsheetRandomScope>('all');
  const [locks, setLocks] = useState<BroadsheetRandomLocks>({});
  const [seedDraft, setSeedDraft] = useState(seed);
  const [batchCount, setBatchCount] = useState<4 | 6 | 9 | 12>(12);
  const [batchList, setBatchList] = useState<BroadsheetCandidate[] | null>(null);
  const [targetInput, setTargetInput] = useState<string>(overrides.targetPages ? String(overrides.targetPages) : '');
  const fontInputRef = useRef<HTMLInputElement | null>(null);

  const fonts = getAllFonts();

  const patchType = (patch: Partial<NewspaperTemplate['typography']>) => {
    onOverridesChange({ ...overrides, typography: { ...(overrides.typography || {}), ...patch } });
  };

  const patchMargins = (patch: Partial<NewspaperTemplate['grid']['marginsMm']>) => {
    onOverridesChange({ ...overrides, marginsMm: { ...(overrides.marginsMm || {}), ...patch } });
  };

  const handleLocalFont = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const spec = await registerLocalFont(file);
      patchType({ bodyFontId: spec.id });
      onNotify(`已加载本地字体「${spec.label}」`);
    } catch (err) {
      onNotify(`字体加载失败：${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const toggleLock = (k: keyof BroadsheetRandomLocks) => setLocks(p => ({ ...p, [k]: !p[k] }));

  const handleRandomOne = () => {
    const nextSeed = generateSeed();
    setSeedDraft(nextSeed);
    const cand = sampleBroadsheetDesign({
      seed: nextSeed,
      currentTemplate: baseTemplate,
      currentOverrides: overrides,
      scope,
      locks,
      targetPageIndex: activePageIndex,
    });
    onApplyCandidate(cand.template.id, cand.overrides, nextSeed, cand.label);
    onNotify(`已生成方案：${cand.label}（0碰撞 · 对比度 ${cand.contrastRatio}:1）`);
  };

  const handleReplay = () => {
    const s = seedDraft.trim() || generateSeed();
    const cand = sampleBroadsheetDesign({
      seed: s,
      currentTemplate: baseTemplate,
      currentOverrides: overrides,
      scope,
      locks,
      targetPageIndex: activePageIndex,
    });
    onApplyCandidate(cand.template.id, cand.overrides, s, cand.label);
    onNotify(`已按种子 ${s} 复现方案`);
  };

  const handleBatch = () => {
    const list = generateBroadsheetBatch({
      baseSeed: generateSeed(),
      count: batchCount,
      currentTemplate: baseTemplate,
      currentOverrides: overrides,
      scope: scope === 'single-page' ? 'all' : scope,
      locks,
    });
    setBatchList(list);
  };

  const integrity = snapshot?.integrity;

  return (
    <aside className={`inspector-pane ${mobileOpen ? 'is-mobile-open' : ''}`} aria-label="报纸参数与检查器">
      <div className="inspector-tabs">
        <button type="button" className={`inspector-tab ${tab === 'grid' ? 'is-active' : ''}`} onClick={() => onTabChange('grid')}>开本网格</button>
        <button type="button" className={`inspector-tab ${tab === 'type' ? 'is-active' : ''}`} onClick={() => onTabChange('type')}>字体色彩</button>
        <button type="button" className={`inspector-tab ${tab === 'random' ? 'is-active' : ''}`} onClick={() => onTabChange('random')}>随机引擎</button>
        <button type="button" className={`inspector-tab ${tab === 'audit' ? 'is-active' : ''}`} onClick={() => onTabChange('audit')}>版次检查</button>
      </div>

      <div className="inspector-scroll">
        {tab === 'grid' && (
          <>
            <div className="insp-section">
              <div className="insp-title">
                <span>当前报纸版式</span>
                <button type="button" className="ui-btn is-sm is-ghost" onClick={onOpenGallery}>
                  <LayoutGrid size={13} />
                  36 套库
                </button>
              </div>
              <div className="current-tpl-card">
                <div className="current-tpl-head">
                  <span className="current-tpl-name">{baseTemplate.name}</span>
                  <span className="current-tpl-num">#{baseTemplate.number}</span>
                </div>
                <p className="current-tpl-desc">{baseTemplate.summary}</p>
              </div>
            </div>

            <div className="insp-section">
              <div className="insp-title">物理开本与方向</div>
              <div className="insp-field">
                <select
                  value={overrides.formatId ?? baseTemplate.defaultFormat}
                  onChange={e => onOverridesChange({ ...overrides, formatId: e.target.value as BroadsheetFormatId })}
                >
                  {Object.values(BROADSHEET_FORMATS).map(f => (
                    <option key={f.id} value={f.id}>{f.label}</option>
                  ))}
                  <option value="custom">自定义尺寸（mm）</option>
                </select>
              </div>
              {(overrides.formatId ?? baseTemplate.defaultFormat) === 'custom' && (
                <div className="insp-grid-2">
                  <div className="insp-field">
                    <label>宽 mm</label>
                    <input type="number" min={200} max={1200} value={overrides.customWidthMm ?? 600} onChange={e => onOverridesChange({ ...overrides, customWidthMm: Number(e.target.value) })} />
                  </div>
                  <div className="insp-field">
                    <label>高 mm</label>
                    <input type="number" min={260} max={1500} value={overrides.customHeightMm ?? 750} onChange={e => onOverridesChange({ ...overrides, customHeightMm: Number(e.target.value) })} />
                  </div>
                </div>
              )}
              <div className="insp-row">
                <label>版面方向</label>
                <div style={{ display: 'flex', gap: '4px' }}>
                  <button type="button" className={`ui-btn is-sm ${(overrides.orientation ?? baseTemplate.defaultOrientation) === 'portrait' ? 'is-active' : ''}`} onClick={() => onOverridesChange({ ...overrides, orientation: 'portrait' })}>竖向</button>
                  <button type="button" className={`ui-btn is-sm ${(overrides.orientation ?? baseTemplate.defaultOrientation) === 'landscape' ? 'is-active' : ''}`} onClick={() => onOverridesChange({ ...overrides, orientation: 'landscape' })}>横向</button>
                </div>
              </div>
              <div style={{ fontSize: '11.5px', color: 'var(--ui-subtle)', lineHeight: 1.5 }}>
                {BROADSHEET_FORMAT_DISCLAIMER}
              </div>
            </div>

            <div className="insp-section">
              <div className="insp-title">分页模式（自然 vs 目标版数）</div>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  type="number"
                  min={1}
                  max={64}
                  placeholder="自然分页（留空）"
                  value={targetInput}
                  onChange={e => setTargetInput(e.target.value)}
                  style={{ flex: 1, padding: '5px 8px', border: '1px solid var(--ui-rule-strong)', background: '#fff', fontSize: '13px' }}
                />
                <button
                  type="button"
                  className="ui-btn is-sm"
                  onClick={() => {
                    const n = parseInt(targetInput, 10);
                    onOverridesChange({ ...overrides, targetPages: Number.isFinite(n) && n >= 1 ? n : null });
                  }}
                >
                  应用
                </button>
              </div>
              {snapshot?.targetFeedback && (
                <div style={{ fontSize: '12px', color: 'var(--ui-warn)', lineHeight: 1.5 }}>
                  {snapshot.targetFeedback}
                </div>
              )}
            </div>

            <div className="insp-section">
              <div className="insp-title">模块化网格与栏线</div>
              <div className="insp-field">
                <label>主网格栏数（{resolvedTemplate.grid.columns} 栏）</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                  {COL_OPTIONS.map(c => (
                    <button key={c} type="button" className={`ui-btn is-sm ${resolvedTemplate.grid.columns === c ? 'is-active' : ''}`} onClick={() => onOverridesChange({ ...overrides, columns: c })}>
                      {c}
                    </button>
                  ))}
                </div>
              </div>
              <div className="insp-field">
                <label>栏线样式</label>
                <select value={resolvedTemplate.grid.columnRule} onChange={e => onOverridesChange({ ...overrides, columnRule: e.target.value as NewspaperTemplate['grid']['columnRule'] })}>
                  <option value="hairline">细单线</option>
                  <option value="double">双细线</option>
                  <option value="dotted">点虚线</option>
                  <option value="accent">强调色细线</option>
                  <option value="none">无栏线</option>
                </select>
              </div>
              <div className="insp-grid-2">
                <div className="insp-field">
                  <label>栏间距 mm</label>
                  <input type="number" min={3} max={16} step={0.5} value={resolvedTemplate.grid.gutterMm} onChange={e => onOverridesChange({ ...overrides, gutterMm: Number(e.target.value) })} />
                </div>
                <div className="insp-field">
                  <label>页边距 mm</label>
                  <input type="number" min={10} max={50} value={resolvedTemplate.grid.marginsMm.top} onChange={e => { const v = Number(e.target.value); patchMargins({ top: v, bottom: v, inner: v, outer: v }); }} />
                </div>
              </div>
            </div>

            <div className="insp-section">
              <div className="insp-title">报头文字（可选覆写）</div>
              <div className="insp-field">
                <input placeholder="报头刊名（留空使用稿件系列名）" value={overrides.nameplate || ''} onChange={e => onOverridesChange({ ...overrides, nameplate: e.target.value })} />
              </div>
            </div>
          </>
        )}

        {tab === 'type' && (
          <>
            <div className="insp-section">
              <div className="insp-title">
                <span>中文字体系统（禁用伪粗体）</span>
                <button type="button" className="ui-btn is-sm is-ghost" onClick={() => fontInputRef.current?.click()}>
                  <Upload size={12} />
                  导入
                </button>
                <input ref={fontInputRef} type="file" accept=".ttf,.otf,.woff,.woff2" hidden onChange={handleLocalFont} />
              </div>
              <div className="insp-field">
                <label>正文字体</label>
                <select value={resolvedTemplate.typography.bodyFontId} onChange={e => patchType({ bodyFontId: e.target.value })}>
                  {fonts.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
                </select>
              </div>
              <div className="insp-field">
                <label>标题字体</label>
                <select value={resolvedTemplate.typography.headingFontId} onChange={e => patchType({ headingFontId: e.target.value })}>
                  {fonts.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
                </select>
              </div>
            </div>

            <div className="insp-section">
              <div className="insp-title">物理字号与层级（pt）</div>
              <div className="insp-range-row">
                <div className="insp-range-head"><span>正文字号</span><span>{resolvedTemplate.typography.bodySizePt.toFixed(1)} pt</span></div>
                <input type="range" min={8.2} max={14} step={0.1} value={resolvedTemplate.typography.bodySizePt} onChange={e => patchType({ bodySizePt: Number(e.target.value) })} />
              </div>
              <div className="insp-range-row">
                <div className="insp-range-head"><span>行距倍率</span><span>{resolvedTemplate.typography.lineHeight.toFixed(2)}</span></div>
                <input type="range" min={1.42} max={2.1} step={0.02} value={resolvedTemplate.typography.lineHeight} onChange={e => patchType({ lineHeight: Number(e.target.value) })} />
              </div>
              <div className="insp-range-row">
                <div className="insp-range-head"><span>头版主标</span><span>{resolvedTemplate.typography.leadTitlePt} pt</span></div>
                <input type="range" min={36} max={96} step={1} value={resolvedTemplate.typography.leadTitlePt} onChange={e => patchType({ leadTitlePt: Number(e.target.value) })} />
              </div>
              <div className="insp-row">
                <label>首字下沉</label>
                <select value={resolvedTemplate.typography.dropCapLines} onChange={e => patchType({ dropCapLines: Number(e.target.value) as 0 | 2 | 3 })}>
                  <option value={0}>关闭</option>
                  <option value={2}>两行</option>
                  <option value={3}>三行</option>
                </select>
              </div>
              <div className="insp-row">
                <label>对齐方式</label>
                <div style={{ display: 'flex', gap: '4px' }}>
                  <button type="button" className={`ui-btn is-sm ${resolvedTemplate.typography.textAlign === 'justify' ? 'is-active' : ''}`} onClick={() => patchType({ textAlign: 'justify' })}>两端</button>
                  <button type="button" className={`ui-btn is-sm ${resolvedTemplate.typography.textAlign === 'left' ? 'is-active' : ''}`} onClick={() => patchType({ textAlign: 'left' })}>左齐</button>
                </div>
              </div>
            </div>

            <div className="insp-section">
              <div className="insp-title">纸色与墨色</div>
              <div className="palette-grid">
                {NEWSPAPER_PALETTES.map(pal => (
                  <button type="button" key={pal.id} className={`palette-chip ${resolvedTemplate.palette.id === pal.id ? 'is-active' : ''}`} onClick={() => onOverridesChange({ ...overrides, palette: pal })}>
                    <span className="palette-swatch">
                      <span style={{ background: pal.paper }} />
                      <span style={{ background: pal.ink }} />
                      <span style={{ background: pal.accent }} />
                    </span>
                    <span>{pal.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {tab === 'random' && (
          <>
            <div className="insp-section">
              <div className="insp-title">约束式随机报纸生成引擎</div>
              <div className="insp-field">
                <label>随机范围</label>
                <select value={scope} onChange={e => setScope(e.target.value as BroadsheetRandomScope)}>
                  <option value="all">整份报纸随机</option>
                  <option value="same-series">同系列随机</option>
                  <option value="single-page">仅重排当前第 {activePageIndex + 1} 版</option>
                  <option value="grid">仅栏数与网格</option>
                  <option value="typography">仅字体与字号</option>
                  <option value="palette">仅纸色墨色</option>
                </select>
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button type="button" className="ui-btn is-primary" style={{ flex: 1 }} onClick={handleRandomOne}>
                  <Dices size={14} />
                  随机一版
                </button>
                <button type="button" className="ui-btn" onClick={handleBatch}>批量方案</button>
              </div>
              <div className="insp-row">
                <label>批量数量</label>
                <select value={batchCount} onChange={e => setBatchCount(Number(e.target.value) as 4 | 6 | 9 | 12)}>
                  <option value={4}>4 套</option>
                  <option value={6}>6 套</option>
                  <option value={9}>9 套</option>
                  <option value={12}>12 套</option>
                </select>
              </div>
            </div>

            <div className="insp-section">
              <div className="insp-title">种子复现</div>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input value={seedDraft} onChange={e => setSeedDraft(e.target.value)} style={{ flex: 1, padding: '5px 8px', border: '1px solid var(--ui-rule-strong)', background: '#fff', fontFamily: 'var(--ui-font-mono)', fontSize: '12px' }} />
                <button type="button" className="ui-btn is-sm" onClick={handleReplay}>复现</button>
              </div>
            </div>

            <div className="insp-section">
              <div className="insp-title">锁定属性</div>
              <div className="lock-grid">
                {([
                  ['template', '模板'],
                  ['series', '系列'],
                  ['columns', '栏数'],
                  ['typography', '字体'],
                  ['palette', '纸色'],
                  ['margins', '边距'],
                  ['masthead', '报头'],
                ] as Array<[keyof BroadsheetRandomLocks, string]>).map(([k, lbl]) => (
                  <button key={k} type="button" className={`lock-btn ${locks[k] ? 'is-locked' : ''}`} onClick={() => toggleLock(k)}>
                    <span>{lbl}</span>
                    {locks[k] ? <Lock size={12} /> : <Unlock size={12} />}
                  </button>
                ))}
              </div>
            </div>

            {randomHistory.length > 0 && (
              <div className="insp-section">
                <div className="insp-title">历史与收藏（{randomHistory.length}）</div>
                <div className="history-list">
                  {randomHistory.slice(0, 12).map(h => (
                    <div className="history-item" key={h.id}>
                      <button
                        type="button"
                        style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                        onClick={() => onApplyCandidate(h.templateId, h.overrides, h.seed, h.label)}
                      >
                        {h.label}
                      </button>
                      <button type="button" className="ui-btn is-ghost is-sm" style={{ padding: '2px 4px' }} onClick={() => onToggleHistoryFav(h.id)}>
                        <Star size={12} fill={h.favorite ? 'var(--ui-accent)' : 'none'} color={h.favorite ? 'var(--ui-accent)' : 'currentColor'} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {tab === 'audit' && (
          <>
            <div className="insp-section">
              <div className="insp-title">完整性与碰撞审计</div>
              {integrity ? (
                <>
                  <div className="integrity-stats-grid">
                    <div className="integrity-stat"><div className="lbl">源文字符</div><div className="val">{integrity.totalSourceChars.toLocaleString()}</div></div>
                    <div className="integrity-stat"><div className="lbl">渲染字符</div><div className="val">{integrity.totalRenderedChars.toLocaleString()}</div></div>
                    <div className="integrity-stat"><div className="lbl">缺失 / 重复</div><div className={`val ${integrity.missingChars || integrity.duplicateChars ? 'is-bad' : ''}`}>{integrity.missingChars} / {integrity.duplicateChars}</div></div>
                    <div className="integrity-stat"><div className="lbl">碰撞 / 溢出槽</div><div className={`val ${integrity.moduleCollisions || integrity.overflowSlots ? 'is-bad' : ''}`}>{integrity.moduleCollisions} / {integrity.overflowSlots}</div></div>
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--ui-muted)' }}>
                    共 {snapshot?.pages.length ?? 0} 版 · 末版填充 {Math.round((integrity.lastPageFillRatio || 0) * 100)}% · 耗时 {snapshot?.durationMs ?? 0} ms
                  </div>
                  {integrity.ok ? (
                    <div style={{ fontSize: '12.5px', color: 'var(--ui-ok)' }}>正文 100% 完整，无模块碰撞，无溢出。</div>
                  ) : (
                    <div className="warn-list">
                      {integrity.warnings.map((w, i) => <div className="warn-item" key={i}>{w.message}</div>)}
                      {integrity.collisionDetails.map((c, i) => <div className="warn-item" key={`col-${i}`}>{c.message}</div>)}
                    </div>
                  )}
                </>
              ) : (
                <div style={{ fontSize: '12.5px', color: 'var(--ui-muted)' }}>等待排版完成…</div>
              )}
            </div>

            <div className="insp-section">
              <div className="insp-title">版次与章节索引（{snapshot?.toc.length ?? 0}）</div>
              {snapshot?.toc.length ? (
                <div className="toc-list">
                  {snapshot.toc.map((entry, idx) => (
                    <button key={`${entry.blockId}-${idx}`} type="button" className="toc-row" onClick={() => onJumpToPage(entry.pageNumber)}>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{entry.title}</span>
                      <span className="toc-pg">第 {entry.pageNumber} 版</span>
                    </button>
                  ))}
                </div>
              ) : (
                <div style={{ fontSize: '12.5px', color: 'var(--ui-muted)' }}>当前稿件暂无一级章节标题。</div>
              )}
            </div>
          </>
        )}
      </div>

      {mobileOpen && (
        <div style={{ borderTop: '1px solid var(--ui-rule)', padding: '8px 12px', background: 'var(--ui-panel-alt)', display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" className="ui-btn is-sm" onClick={onCloseMobile}><X size={14} />收起</button>
        </div>
      )}

      {batchList && (
        <div className="modal-backdrop" onClick={() => setBatchList(null)}>
          <div className="modal-panel is-wide" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>随机方案批量预览（{batchList.length} 套 · 全部通过碰撞与对比度检测）</h2>
              <button type="button" className="ui-btn is-ghost is-icon" onClick={() => setBatchList(null)}><X size={16} /></button>
            </div>
            <div className="modal-body">
              <div className="batch-grid">
                {batchList.map(c => {
                  const pal = c.overrides.palette ?? c.template.palette;
                  const cols = c.overrides.columns ?? c.template.grid.columns;
                  const geo = resolvePageBlueprint(c.template.blueprints.frontPage, { id: 'oversize-600x750', label: '', widthMm: 600, heightMm: 750, note: '' }, { ...c.template.grid, columns: cols, trackRatios: Array.from({ length: cols }, () => 1) }, {
                    side: 'recto',
                    hasImage: true,
                    hasQuote: true,
                    hasAuxContent: true,
                    hasColophon: false,
                    hasHeadline: true,
                    isVerticalPage: c.template.writingMode === 'vertical-rl',
                  });
                  return (
                    <button
                      type="button"
                      key={c.id}
                      className="batch-card"
                      onClick={() => {
                        onApplyCandidate(c.template.id, c.overrides, c.seed, c.label);
                        setSeedDraft(c.seed);
                        setBatchList(null);
                        onNotify(`已应用随机方案：${c.label}`);
                      }}
                    >
                      <div className="tpl-mini-stage" style={{ height: '164px' }}>
                        <svg viewBox="0 0 600 750" style={{ height: '138px', background: pal.paper, border: `1px solid ${pal.rule}` }}>
                          {geo.modules.map(m => (
                            <rect
                              key={m.id}
                              x={m.xMm}
                              y={m.yMm}
                              width={m.wMm}
                              height={m.hMm}
                              fill={m.kind === 'heroMedia' ? pal.ink : m.kind === 'headline' ? pal.accent : m.kind === 'masthead' ? pal.surface : 'none'}
                              fillOpacity={m.kind === 'headline' ? 0.2 : m.kind === 'heroMedia' ? 0.55 : 0.9}
                              stroke={m.kind === 'textFlow' ? pal.muted : pal.ink}
                              strokeWidth={m.kind === 'textFlow' ? 2 : 5}
                            />
                          ))}
                        </svg>
                      </div>
                      <div className="batch-card-meta">
                        <strong style={{ fontFamily: 'var(--ui-font-serif)' }}>{c.label}</strong>
                        <span style={{ color: 'var(--ui-muted)', fontSize: '11.5px', fontFamily: 'var(--ui-font-mono)' }}>{c.seed} · 对比度 {c.contrastRatio}:1 · 0碰撞</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="modal-footer">
              <span style={{ fontSize: '12px', color: 'var(--ui-muted)' }}>每套方案均经 AABB 模块碰撞检测与 WCAG 对比度（≥ 7:1）筛选。</span>
              <button type="button" className="ui-btn" onClick={handleBatch}>换一批</button>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
