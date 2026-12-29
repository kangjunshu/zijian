import React, { useRef, useState } from 'react';
import {
  Dices,
  LayoutGrid,
  Lock,
  Star,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import { getAllFonts, registerLocalFont } from '../engine/fonts';
import type { LayoutSnapshot } from '../engine/paginator';
import {
  generateBatchCandidates,
  generateSeed,
  sampleDesign,
  type RandomCandidate,
  type RandomLocks,
  type RandomScope,
} from '../engine/randomizer';
import type { ManuscriptDoc } from '../model/document';
import type { RandomHistoryRecord } from '../storage/db';
import {
  PAPER_PRESETS,
  SHARED_PALETTES,
  type DesignOverrides,
  type PaperPresetId,
  type TemplateConfig,
} from '../templates/schema';

export type InspectorTab = 'layout' | 'type' | 'random' | 'audit';

export interface InspectorProps {
  tab: InspectorTab;
  onTabChange: (t: InspectorTab) => void;
  baseTemplate: TemplateConfig;
  resolvedTemplate: TemplateConfig;
  overrides: DesignOverrides;
  seed: string;
  snapshot: LayoutSnapshot | null;
  doc: ManuscriptDoc;
  randomHistory: RandomHistoryRecord[];
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenGallery: () => void;
  onOverridesChange: (next: DesignOverrides) => void;
  onApplyCandidate: (templateId: string, overrides: DesignOverrides, seed: string, label: string) => void;
  onToggleHistoryFav: (id: string) => void;
  onJumpToPage: (pageNumber: number) => void;
  onNotify: (msg: string) => void;
}

export const Inspector: React.FC<InspectorProps> = ({
  tab,
  onTabChange,
  baseTemplate,
  resolvedTemplate,
  overrides,
  seed,
  snapshot,
  doc,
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
  const [scope, setScope] = useState<RandomScope>('all');
  const [locks, setLocks] = useState<RandomLocks>({});
  const [seedDraft, setSeedDraft] = useState(seed);
  const [batchCount, setBatchCount] = useState<4 | 6 | 9 | 12>(6);
  const [batchCandidates, setBatchCandidates] = useState<RandomCandidate[] | null>(null);
  const [requireLongForm, setRequireLongForm] = useState(true);
  const fontInputRef = useRef<HTMLInputElement | null>(null);

  const fonts = getAllFonts();

  const patchTypography = (patch: Partial<TemplateConfig['typography']>) => {
    onOverridesChange({
      ...overrides,
      typography: { ...(overrides.typography || {}), ...patch },
    });
  };

  const patchMargins = (patch: Partial<TemplateConfig['margins']>) => {
    onOverridesChange({
      ...overrides,
      margins: { ...(overrides.margins || {}), ...patch },
    });
  };

  const patchFrontMatter = (patch: Partial<TemplateConfig['frontMatter']>) => {
    onOverridesChange({
      ...overrides,
      frontMatter: { ...(overrides.frontMatter || {}), ...patch },
    });
  };

  const handleLocalFont = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const spec = await registerLocalFont(file);
      patchTypography({ bodyFontId: spec.id });
      onNotify(`已加载本地字体「${spec.label}」（仅保存在当前浏览器会话）`);
    } catch (err) {
      onNotify(`字体加载失败：${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const toggleLock = (key: keyof RandomLocks) => {
    setLocks(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSingleRandom = () => {
    const nextSeed = generateSeed();
    setSeedDraft(nextSeed);
    const cand = sampleDesign({
      seed: nextSeed,
      currentTemplate: baseTemplate,
      currentOverrides: overrides,
      scope,
      locks,
      requireLongForm,
    });
    onApplyCandidate(cand.template.id, cand.overrides, nextSeed, cand.label);
    onNotify(`已生成方案：${cand.label}（对比度 ${cand.contrastRatio}:1）`);
  };

  const handleReplaySeed = () => {
    const s = seedDraft.trim() || generateSeed();
    const cand = sampleDesign({
      seed: s,
      currentTemplate: baseTemplate,
      currentOverrides: overrides,
      scope,
      locks,
      requireLongForm,
    });
    onApplyCandidate(cand.template.id, cand.overrides, s, cand.label);
    onNotify(`已按种子 ${s} 复现方案`);
  };

  const handleBatchGenerate = () => {
    const base = generateSeed();
    const list = generateBatchCandidates({
      baseSeed: base,
      count: batchCount,
      currentTemplate: baseTemplate,
      currentOverrides: overrides,
      scope,
      locks,
      requireLongForm,
    });
    setBatchCandidates(list);
  };

  const integrity = snapshot?.integrity;
  const snippetTitle = doc.meta.title.slice(0, 12);
  const snippetText = (doc.blocks.find(b => b.kind === 'paragraph')?.text || '').slice(0, 54);

  return (
    <aside className={`inspector-pane ${mobileOpen ? 'is-mobile-open' : ''}`} aria-label="排版属性面板">
      <div className="inspector-tabs">
        <button type="button" className={`inspector-tab ${tab === 'layout' ? 'is-active' : ''}`} onClick={() => onTabChange('layout')}>
          版式
        </button>
        <button type="button" className={`inspector-tab ${tab === 'type' ? 'is-active' : ''}`} onClick={() => onTabChange('type')}>
          排版
        </button>
        <button type="button" className={`inspector-tab ${tab === 'random' ? 'is-active' : ''}`} onClick={() => onTabChange('random')}>
          随机
        </button>
        <button type="button" className={`inspector-tab ${tab === 'audit' ? 'is-active' : ''}`} onClick={() => onTabChange('audit')}>
          目录检查
        </button>
      </div>

      <div className="inspector-scroll">
        {/* ─── TAB 1: LAYOUT ─── */}
        {tab === 'layout' && (
          <>
            <div className="insp-section">
              <div className="insp-title">
                <span>当前模板</span>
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
                <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                  <span className="tpl-tag">{baseTemplate.familyLabel}</span>
                  <span className="tpl-tag">{baseTemplate.writingMode === 'vertical-rl' ? '竖排' : '横排'}</span>
                  {baseTemplate.capabilities.longForm && <span className="tpl-tag">多页长文</span>}
                </div>
              </div>
            </div>

            <div className="insp-section">
              <div className="insp-title">开本与纸张</div>
              <div className="insp-field">
                <select
                  aria-label="开本预设"
                  value={overrides.paperPreset ?? baseTemplate.paperPreset}
                  onChange={e => onOverridesChange({ ...overrides, paperPreset: e.target.value as PaperPresetId })}
                >
                  {Object.values(PAPER_PRESETS).map(p => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                  <option value="custom">自定义尺寸（mm）</option>
                </select>
              </div>
              {(overrides.paperPreset ?? baseTemplate.paperPreset) === 'custom' && (
                <div className="insp-grid-2">
                  <div className="insp-field">
                    <label>宽 mm</label>
                    <input
                      type="number"
                      min={80}
                      max={420}
                      value={overrides.customWidthMm ?? 148}
                      onChange={e => onOverridesChange({ ...overrides, customWidthMm: Number(e.target.value) })}
                    />
                  </div>
                  <div className="insp-field">
                    <label>高 mm</label>
                    <input
                      type="number"
                      min={100}
                      max={600}
                      value={overrides.customHeightMm ?? 210}
                      onChange={e => onOverridesChange({ ...overrides, customHeightMm: Number(e.target.value) })}
                    />
                  </div>
                </div>
              )}
              <div className="insp-row">
                <label>分栏数</label>
                <div style={{ display: 'flex', gap: '4px' }}>
                  <button
                    type="button"
                    className={`ui-btn is-sm ${resolvedTemplate.columns === 1 ? 'is-active' : ''}`}
                    onClick={() => onOverridesChange({ ...overrides, columns: 1 })}
                  >
                    单栏
                  </button>
                  <button
                    type="button"
                    className={`ui-btn is-sm ${resolvedTemplate.columns === 2 ? 'is-active' : ''}`}
                    onClick={() => onOverridesChange({ ...overrides, columns: 2 })}
                  >
                    双栏
                  </button>
                </div>
              </div>
            </div>

            <div className="insp-section">
              <div className="insp-title">页边距与装订线（mm）</div>
              <div className="insp-grid-2">
                <div className="insp-field">
                  <label>天头（上）</label>
                  <input type="number" min={6} max={60} value={resolvedTemplate.margins.top} onChange={e => patchMargins({ top: Number(e.target.value) })} />
                </div>
                <div className="insp-field">
                  <label>地脚（下）</label>
                  <input type="number" min={6} max={60} value={resolvedTemplate.margins.bottom} onChange={e => patchMargins({ bottom: Number(e.target.value) })} />
                </div>
                <div className="insp-field">
                  <label>订口（内）</label>
                  <input type="number" min={6} max={60} value={resolvedTemplate.margins.inner} onChange={e => patchMargins({ inner: Number(e.target.value) })} />
                </div>
                <div className="insp-field">
                  <label>切口（外）</label>
                  <input type="number" min={6} max={60} value={resolvedTemplate.margins.outer} onChange={e => patchMargins({ outer: Number(e.target.value) })} />
                </div>
              </div>
              <div className="insp-field">
                <label>额外装订线（mm）</label>
                <input type="number" min={0} max={20} value={resolvedTemplate.margins.gutterExtra} onChange={e => patchMargins({ gutterExtra: Number(e.target.value) })} />
              </div>
              <label className="insp-check">
                <input
                  type="checkbox"
                  checked={resolvedTemplate.mirroredMargins}
                  onChange={e => onOverridesChange({ ...overrides, mirroredMargins: e.target.checked })}
                />
                左右页镜像边距
              </label>
            </div>

            <div className="insp-section">
              <div className="insp-title">书籍前后页构成</div>
              <label className="insp-check">
                <input type="checkbox" checked={resolvedTemplate.frontMatter.cover} onChange={e => patchFrontMatter({ cover: e.target.checked })} />
                包含封面
              </label>
              <label className="insp-check">
                <input type="checkbox" checked={resolvedTemplate.frontMatter.titlePage} onChange={e => patchFrontMatter({ titlePage: e.target.checked })} />
                包含扉页
              </label>
              <label className="insp-check">
                <input type="checkbox" checked={resolvedTemplate.frontMatter.preface} onChange={e => patchFrontMatter({ preface: e.target.checked })} />
                包含自序
              </label>
              <label className="insp-check">
                <input type="checkbox" checked={resolvedTemplate.frontMatter.toc} onChange={e => patchFrontMatter({ toc: e.target.checked })} />
                自动生成目录（两遍分页）
              </label>
              <label className="insp-check">
                <input type="checkbox" checked={resolvedTemplate.frontMatter.afterword} onChange={e => patchFrontMatter({ afterword: e.target.checked })} />
                包含后记
              </label>
              <label className="insp-check">
                <input type="checkbox" checked={resolvedTemplate.frontMatter.colophon} onChange={e => patchFrontMatter({ colophon: e.target.checked })} />
                包含版权页
              </label>
              <label className="insp-check">
                <input type="checkbox" checked={resolvedTemplate.frontMatter.coverCountsInFolio} onChange={e => patchFrontMatter({ coverCountsInFolio: e.target.checked })} />
                封面计入页码
              </label>
              <label className="insp-check">
                <input type="checkbox" checked={resolvedTemplate.frontMatter.chapterStartsNewPage} onChange={e => patchFrontMatter({ chapterStartsNewPage: e.target.checked })} />
                一级章节新起一页
              </label>
            </div>
          </>
        )}

        {/* ─── TAB 2: TYPOGRAPHY ─── */}
        {tab === 'type' && (
          <>
            <div className="insp-section">
              <div className="insp-title">
                <span>字体组合</span>
                <button type="button" className="ui-btn is-sm is-ghost" onClick={() => fontInputRef.current?.click()}>
                  <Upload size={12} />
                  本地字体
                </button>
                <input ref={fontInputRef} type="file" accept=".ttf,.otf,.woff,.woff2" hidden onChange={handleLocalFont} />
              </div>
              <div className="insp-field">
                <label>正文字体</label>
                <select value={resolvedTemplate.typography.bodyFontId} onChange={e => patchTypography({ bodyFontId: e.target.value })}>
                  {fonts.map(f => (
                    <option key={f.id} value={f.id}>
                      {f.label}（{f.license}）
                    </option>
                  ))}
                </select>
              </div>
              <div className="insp-field">
                <label>标题字体</label>
                <select value={resolvedTemplate.typography.headingFontId} onChange={e => patchTypography({ headingFontId: e.target.value })}>
                  {fonts.map(f => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="insp-section">
              <div className="insp-title">字号与节奏</div>
              <div className="insp-range-row">
                <div className="insp-range-head">
                  <span>正文字号</span>
                  <span>{resolvedTemplate.typography.bodySizePt.toFixed(1)} pt</span>
                </div>
                <input
                  type="range"
                  min={7.5}
                  max={14}
                  step={0.1}
                  value={resolvedTemplate.typography.bodySizePt}
                  onChange={e => patchTypography({ bodySizePt: Number(e.target.value) })}
                />
              </div>
              <div className="insp-range-row">
                <div className="insp-range-head">
                  <span>行高</span>
                  <span>{resolvedTemplate.typography.lineHeight.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={1.35}
                  max={2.4}
                  step={0.02}
                  value={resolvedTemplate.typography.lineHeight}
                  onChange={e => patchTypography({ lineHeight: Number(e.target.value) })}
                />
              </div>
              <div className="insp-range-row">
                <div className="insp-range-head">
                  <span>字间距</span>
                  <span>{resolvedTemplate.typography.letterSpacingEm.toFixed(3)} em</span>
                </div>
                <input
                  type="range"
                  min={-0.02}
                  max={0.12}
                  step={0.005}
                  value={resolvedTemplate.typography.letterSpacingEm}
                  onChange={e => patchTypography({ letterSpacingEm: Number(e.target.value) })}
                />
              </div>
              <div className="insp-range-row">
                <div className="insp-range-head">
                  <span>首行缩进</span>
                  <span>{resolvedTemplate.typography.indentEm} em</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={2}
                  step={1}
                  value={resolvedTemplate.typography.indentEm}
                  onChange={e => patchTypography({ indentEm: Number(e.target.value) })}
                />
              </div>
              <div className="insp-range-row">
                <div className="insp-range-head">
                  <span>段间距</span>
                  <span>{resolvedTemplate.typography.paragraphGapEm.toFixed(2)} em</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1.4}
                  step={0.05}
                  value={resolvedTemplate.typography.paragraphGapEm}
                  onChange={e => patchTypography({ paragraphGapEm: Number(e.target.value) })}
                />
              </div>
              <div className="insp-row">
                <label>正文对齐</label>
                <div style={{ display: 'flex', gap: '4px' }}>
                  <button
                    type="button"
                    className={`ui-btn is-sm ${resolvedTemplate.typography.textAlign === 'justify' ? 'is-active' : ''}`}
                    onClick={() => patchTypography({ textAlign: 'justify' })}
                  >
                    两端对齐
                  </button>
                  <button
                    type="button"
                    className={`ui-btn is-sm ${resolvedTemplate.typography.textAlign === 'left' ? 'is-active' : ''}`}
                    onClick={() => patchTypography({ textAlign: 'left' })}
                  >
                    左对齐
                  </button>
                </div>
              </div>
            </div>

            <div className="insp-section">
              <div className="insp-title">纸色与墨色</div>
              <div className="palette-grid">
                {SHARED_PALETTES.map(pal => (
                  <button
                    type="button"
                    key={pal.id}
                    className={`palette-chip ${resolvedTemplate.palette.id === pal.id ? 'is-active' : ''}`}
                    onClick={() => onOverridesChange({ ...overrides, palette: pal })}
                  >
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

        {/* ─── TAB 3: RANDOMIZER ─── */}
        {tab === 'random' && (
          <>
            <div className="insp-section">
              <div className="insp-title">可复现约束式随机</div>
              <div className="insp-field">
                <label>随机范围</label>
                <select value={scope} onChange={e => setScope(e.target.value as RandomScope)}>
                  <option value="all">整体随机（切换版式与系统）</option>
                  <option value="same-family">同风格随机（保持家族）</option>
                  <option value="palette">仅纸色墨色</option>
                  <option value="typography">仅字体与字号节奏</option>
                  <option value="margins">仅版心与边距</option>
                  <option value="cover">仅封面与章节构成</option>
                </select>
              </div>
              <label className="insp-check">
                <input
                  type="checkbox"
                  checked={requireLongForm}
                  onChange={e => setRequireLongForm(e.target.checked)}
                />
                仅在多页长文模板中随机
              </label>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button type="button" className="ui-btn is-primary" style={{ flex: 1 }} onClick={handleSingleRandom}>
                  <Dices size={14} />
                  随机一版
                </button>
                <button type="button" className="ui-btn" onClick={handleBatchGenerate}>
                  批量生成
                </button>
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
              <div className="insp-title">随机种子</div>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  type="text"
                  value={seedDraft}
                  onChange={e => setSeedDraft(e.target.value)}
                  style={{ flex: 1, padding: '5px 8px', border: '1px solid var(--ui-rule-strong)', background: '#fff', fontFamily: 'var(--ui-font-mono)', fontSize: '12px' }}
                />
                <button type="button" className="ui-btn is-sm" onClick={handleReplaySeed}>
                  复现
                </button>
              </div>
            </div>

            <div className="insp-section">
              <div className="insp-title">锁定满意属性</div>
              <div className="lock-grid">
                {(
                  [
                    ['template', '模板'],
                    ['family', '家族'],
                    ['typography', '字体'],
                    ['palette', '色彩'],
                    ['margins', '版心'],
                    ['titleStyle', '标题样式'],
                  ] as Array<[keyof RandomLocks, string]>
                ).map(([k, lbl]) => (
                  <button
                    type="button"
                    key={k}
                    className={`lock-btn ${locks[k] ? 'is-locked' : ''}`}
                    onClick={() => toggleLock(k)}
                  >
                    <span>{lbl}</span>
                    {locks[k] ? <Lock size={12} /> : <Unlock size={12} />}
                  </button>
                ))}
              </div>
            </div>

            {randomHistory.length > 0 && (
              <div className="insp-section">
                <div className="insp-title">随机历史（{randomHistory.length}）</div>
                <div className="history-list">
                  {randomHistory.slice(0, 10).map(h => (
                    <div className="history-item" key={h.id}>
                      <button
                        type="button"
                        style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                        onClick={() => onApplyCandidate(h.templateId, h.overrides as unknown as DesignOverrides, h.seed, h.label)}
                        title={h.label}
                      >
                        {h.label}
                      </button>
                      <button
                        type="button"
                        className="ui-btn is-ghost is-sm"
                        style={{ padding: '2px 4px' }}
                        onClick={() => onToggleHistoryFav(h.id)}
                        title="收藏"
                      >
                        <Star size={12} fill={h.favorite ? 'var(--ui-accent)' : 'none'} color={h.favorite ? 'var(--ui-accent)' : 'currentColor'} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* ─── TAB 4: TOC & INTEGRITY ─── */}
        {tab === 'audit' && (
          <>
            <div className="insp-section">
              <div className="insp-title">内容完整性核验</div>
              {integrity ? (
                <>
                  <div className="integrity-stats-grid">
                    <div className="integrity-stat">
                      <div className="lbl">源文字符</div>
                      <div className="val">{integrity.totalSourceChars.toLocaleString()}</div>
                    </div>
                    <div className="integrity-stat">
                      <div className="lbl">渲染字符</div>
                      <div className="val">{integrity.totalRenderedChars.toLocaleString()}</div>
                    </div>
                    <div className="integrity-stat">
                      <div className="lbl">缺失 / 重复</div>
                      <div className={`val ${integrity.missingChars || integrity.duplicateChars ? 'is-bad' : ''}`}>
                        {integrity.missingChars} / {integrity.duplicateChars}
                      </div>
                    </div>
                    <div className="integrity-stat">
                      <div className="lbl">乱序 / 遗漏</div>
                      <div className={`val ${integrity.outOfOrderCount || integrity.droppedImages || integrity.droppedFootnotes ? 'is-bad' : ''}`}>
                        {integrity.outOfOrderCount} / {integrity.droppedImages + integrity.droppedFootnotes}
                      </div>
                    </div>
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--ui-muted)' }}>
                    耗时 {snapshot?.durationMs ?? 0} ms · {snapshot?.usedDomMeasurement ? '真实 DOM 测量' : '字符度量估算'} · 共 {snapshot?.pages.length ?? 0} 页
                  </div>
                  {integrity.warnings.length > 0 ? (
                    <div className="warn-list">
                      {integrity.warnings.map((w, i) => (
                        <div className="warn-item" key={i}>
                          {w.message}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ fontSize: '12.5px', color: 'var(--ui-ok)', padding: '6px 0' }}>
                      正文、图片、脚注顺序完整，未发现溢出与丢字。
                    </div>
                  )}
                </>
              ) : (
                <div style={{ fontSize: '12.5px', color: 'var(--ui-muted)' }}>等待分页完成…</div>
              )}
            </div>

            <div className="insp-section">
              <div className="insp-title">实时目录（{snapshot?.toc.length ?? 0}）</div>
              {snapshot?.toc.length ? (
                <div className="toc-list">
                  {snapshot.toc.map((entry, idx) => (
                    <button
                      type="button"
                      key={`${entry.blockId}-${idx}`}
                      className={`toc-row lvl-${entry.level}`}
                      onClick={() => onJumpToPage(entry.pageNumber)}
                    >
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{entry.title}</span>
                      <span className="toc-pg">{entry.pageNumber}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <div style={{ fontSize: '12.5px', color: 'var(--ui-muted)' }}>稿件中暂无章节标题。</div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Mobile drawer close header */}
      {mobileOpen && (
        <div style={{ borderTop: '1px solid var(--ui-rule)', padding: '8px 12px', background: 'var(--ui-panel-alt)', display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" className="ui-btn is-sm" onClick={onCloseMobile}>
            <X size={14} />
            收起面板
          </button>
        </div>
      )}

      {/* Batch candidates modal */}
      {batchCandidates && (
        <div className="modal-backdrop" onClick={() => setBatchCandidates(null)}>
          <div className="modal-panel is-wide" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>批量候选方案（{batchCandidates.length} 套）</h2>
              <button type="button" className="ui-btn is-ghost is-icon" onClick={() => setBatchCandidates(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="modal-body">
              <div className="batch-grid">
                {batchCandidates.map(c => {
                  const pal = c.overrides.palette ?? c.template.palette;
                  const isVert = c.template.writingMode === 'vertical-rl';
                  return (
                    <button
                      type="button"
                      className="batch-card"
                      key={c.id}
                      onClick={() => {
                        onApplyCandidate(c.template.id, c.overrides, c.seed, c.label);
                        setSeedDraft(c.seed);
                        setBatchCandidates(null);
                        onNotify(`已应用候选方案：${c.label}`);
                      }}
                    >
                      <div className="tpl-mini-stage" style={{ height: '160px' }}>
                        <div
                          className={`tpl-mini-page ${isVert ? 'is-vertical' : ''}`}
                          style={{
                            background: pal.paper,
                            color: pal.ink,
                            border: `1px solid ${pal.rule}`,
                          }}
                        >
                          <div style={{ fontWeight: 600, fontSize: '7.5px', borderLeft: !isVert ? `2px solid ${pal.accent}` : 'none', paddingLeft: !isVert ? '4px' : 0 }}>
                            {snippetTitle}
                          </div>
                          <div style={{ opacity: 0.72, fontSize: '5.5px', marginTop: '4px' }}>
                            {snippetText}
                          </div>
                        </div>
                      </div>
                      <div className="batch-card-meta">
                        <strong style={{ fontFamily: 'var(--ui-font-serif)' }}>{c.label}</strong>
                        <span style={{ color: 'var(--ui-muted)', fontSize: '11.5px', fontFamily: 'var(--ui-font-mono)' }}>
                          {c.seed} · 对比度 {c.contrastRatio}:1
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="modal-footer">
              <span style={{ fontSize: '12px', color: 'var(--ui-muted)' }}>
                所有候选均通过 WCAG 对比度（≥ 7:1）检查；选中后执行完整稿件分页。
              </span>
              <button type="button" className="ui-btn" onClick={handleBatchGenerate}>
                换一批
              </button>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
