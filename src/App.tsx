import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Edit3,
  Eye,
  FolderOpen,
  LayoutGrid,
  PanelLeftClose,
  PanelLeftOpen,
  SlidersHorizontal,
} from 'lucide-react';
import { BroadsheetExportModal } from './components/BroadsheetExportModal';
import { BroadsheetGallery } from './components/BroadsheetGallery';
import { BroadsheetInspector, type BroadsheetInspectorTab } from './components/BroadsheetInspector';
import { BroadsheetPage } from './components/BroadsheetPage';
import { BroadsheetPreviewStage, type BroadsheetViewMode } from './components/BroadsheetPreviewStage';
import { EditorPane } from './components/EditorPane';
import { ProjectModal } from './components/ProjectModal';
import {
  createSample10kHumanities,
  createSample5kLiterary,
  createSample8PagesBroadsheet,
  createSamplePhotoCulture,
} from './data/broadsheetSamples';
import { SAMPLE_LIBRARY } from './data/samples';
import { paginateBroadsheet, type BroadsheetSnapshot } from './engine/broadsheetPaginator';
import { generateSeed, sampleBroadsheetDesign } from './engine/broadsheetRandomizer';
import { ensureFontLoaded } from './engine/fonts';
import { MANUSCRIPT_SCHEMA_VERSION, type ManuscriptDoc } from './model/document';
import {
  createSnapshot,
  db,
  listProjects,
  saveProjectSafe,
  type ProjectRecord,
  type RandomHistoryRecord,
  type SnapshotRecord,
} from './storage/db';
import { getNewspaperTemplateById } from './templates/newspaper/registry';
import {
  resolveNewspaperTemplate,
  type NewspaperOverrides,
  type NewspaperTemplate,
} from './templates/newspaperSchema';

const ALL_SAMPLES = [
  { id: 'bs-8pages', create: createSample8PagesBroadsheet },
  { id: 'bs-5k-lit', create: createSample5kLiterary },
  { id: 'bs-10k-hum', create: createSample10kHumanities },
  { id: 'bs-photo', create: createSamplePhotoCulture },
  ...SAMPLE_LIBRARY,
];

function makeDefaultBroadsheetProject(): ProjectRecord {
  const now = Date.now();
  const manuscript = createSample10kHumanities();
  return {
    id: 'proj-broadsheet-default',
    name: manuscript.meta.title,
    schemaVersion: MANUSCRIPT_SCHEMA_VERSION,
    templateId: 'n01-classic-6col',
    overrides: {
      formatId: 'oversize-600x750',
      orientation: 'portrait',
    },
    seed: 'BZ-INIT01',
    manuscript,
    favorite: false,
    createdAt: now,
    updatedAt: now,
    lastOpenedAt: now,
  };
}

declare global {
  interface Window {
    __ZIJIAN_DEBUG__?: {
      ready: boolean;
      loadSample: (sampleId: string) => void;
      setTemplate: (templateId: string, overrides?: NewspaperOverrides) => void;
      getSnapshot: () => BroadsheetSnapshot | null;
      getStatus: () => {
        projectId: string;
        templateId: string;
        snapshotTemplateId: string;
        docId: string;
        isPaginating: boolean;
        pageCount: number;
        integrityOk: boolean;
        moduleCollisions: number;
        missingChars: number;
      };
      enterPrintMode: () => void;
      exitPrintMode: () => void;
      setViewMode: (m: BroadsheetViewMode) => void;
      setZoom: (z: number) => void;
    };
  }
}

export const App: React.FC = () => {
  const [project, setProject] = useState<ProjectRecord | null>(null);
  const [snapshot, setSnapshot] = useState<BroadsheetSnapshot | null>(null);
  const [isPaginating, setIsPaginating] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [progressStage, setProgressStage] = useState('');
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'error'>('saved');

  const [editorWidth, setEditorWidth] = useState(340);
  const [showEditor, setShowEditor] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [zoom, setZoom] = useState(() => (typeof window !== 'undefined' && window.innerWidth <= 860 ? 0.16 : 0.28));
  const [viewMode, setViewMode] = useState<BroadsheetViewMode>(() => (typeof window !== 'undefined' && window.innerWidth <= 860 ? 'single' : 'spread'));
  const [activePageIndex, setActivePageIndex] = useState(0);
  const [showGuides, setShowGuides] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [inspectorTab, setInspectorTab] = useState<BroadsheetInspectorTab>('grid');
  const [mobilePane, setMobilePane] = useState<'edit' | 'preview'>('preview');
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [modal, setModal] = useState<'none' | 'gallery' | 'projects' | 'export'>('none');
  const [toast, setToast] = useState<string | null>(null);
  const [favTemplates, setFavTemplates] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('zijian-bs-favs') || '[]'); } catch { return []; }
  });
  const [randomHistory, setRandomHistory] = useState<RandomHistoryRecord[]>([]);

  const runVersionRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const stagingRef = useRef<HTMLDivElement | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3400);
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const list = await listProjects();
        // Migrate old non-newspaper v1 default seamlessly by using our new broadsheet project if template isn't n*
        let initial = list.find(p => p.templateId.startsWith('n'));
        if (!initial) {
          initial = makeDefaultBroadsheetProject();
          await db.projects.put(initial);
        }
        const hist = await db.randomHistory.where('projectId').equals(initial.id).reverse().sortBy('createdAt');
        if (alive) {
          setProject(initial);
          setRandomHistory(hist);
        }
      } catch {
        if (alive) setProject(makeDefaultBroadsheetProject());
      }
    })();
    return () => { alive = false; };
  }, []);

  const scheduleSave = useCallback((next: ProjectRecord) => {
    setSaveState('saving');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      const res = await saveProjectSafe(next);
      setSaveState(res.ok ? 'saved' : 'error');
      if (!res.ok) notify(res.error || '自动保存失败');
    }, 800);
  }, [notify]);

  const updateProject = useCallback((updater: (prev: ProjectRecord) => ProjectRecord) => {
    setProject(prev => {
      if (!prev) return prev;
      const next = updater(prev);
      scheduleSave(next);
      return next;
    });
  }, [scheduleSave]);

  const baseTemplate = useMemo(
    () => getNewspaperTemplateById(project?.templateId || 'n01-classic-6col'),
    [project?.templateId]
  );
  const resolved = useMemo(
    () => resolveNewspaperTemplate(baseTemplate, project?.overrides),
    [baseTemplate, project?.overrides]
  );

  // Versioned async broadsheet pagination
  useEffect(() => {
    if (!project) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const myVersion = ++runVersionRef.current;

    const timer = window.setTimeout(async () => {
      setIsPaginating(true);
      setProgressPercent(6);
      setProgressStage('加载字体与网格…');
      try {
        await Promise.all([
          ensureFontLoaded(resolved.config.typography.bodyFontId),
          ensureFontLoaded(resolved.config.typography.headingFontId),
        ]);
        if (controller.signal.aborted || myVersion !== runVersionRef.current) return;

        const snap = await paginateBroadsheet(project.manuscript, baseTemplate, {
          runVersion: myVersion,
          signal: controller.signal,
          overrides: project.overrides,
          useDom: true,
          onProgress: (pct, stage) => {
            if (myVersion === runVersionRef.current) {
              setProgressPercent(pct);
              setProgressStage(stage);
            }
          },
        });
        if (myVersion === runVersionRef.current && !controller.signal.aborted) {
          setSnapshot(snap);
          setActivePageIndex(prev => Math.min(prev, Math.max(0, snap.pages.length - 1)));
          setIsPaginating(false);
        }
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError' && myVersion === runVersionRef.current) {
          setIsPaginating(false);
          notify(`排版异常：${err instanceof Error ? err.message : String(err)}`);
        }
      }
    }, 100);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [project?.manuscript, project?.templateId, project?.overrides, baseTemplate, resolved.config.typography.bodyFontId, resolved.config.typography.headingFontId, notify]);

  // Drag resize editor
  useEffect(() => {
    if (!isDragging) return;
    const onMove = (e: MouseEvent) => setEditorWidth(Math.max(260, Math.min(window.innerWidth * 0.5, e.clientX)));
    const onUp = () => setIsDragging(false);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
  }, [isDragging]);

  // Debug handle for Headless Chrome verification
  useEffect(() => {
    window.__ZIJIAN_DEBUG__ = {
      ready: !!project && !!snapshot,
      loadSample: (sampleId: string) => {
        const entry = ALL_SAMPLES.find(s => s.id === sampleId);
        if (!entry) return;
        const doc = entry.create();
        updateProject(prev => ({ ...prev, name: doc.meta.title, manuscript: doc, updatedAt: Date.now() }));
      },
      setTemplate: (templateId: string, overrides: NewspaperOverrides = {}) => {
        updateProject(prev => ({
          ...prev,
          templateId,
          overrides: { formatId: 'oversize-600x750', ...overrides } as Record<string, unknown>,
          updatedAt: Date.now(),
        }));
      },
      getSnapshot: () => snapshot,
      getStatus: () => ({
        projectId: project?.id || '',
        templateId: project?.templateId || '',
        snapshotTemplateId: snapshot?.templateId || '',
        docId: snapshot?.docId || '',
        isPaginating,
        pageCount: snapshot?.pages.length ?? 0,
        integrityOk: snapshot?.integrity.ok ?? false,
        moduleCollisions: snapshot?.integrity.moduleCollisions ?? -1,
        missingChars: snapshot?.integrity.missingChars ?? -1,
      }),
      enterPrintMode: () => {
        if (!snapshot) return;
        const id = 'zijian-print-page-rule';
        document.getElementById(id)?.remove();
        const st = document.createElement('style');
        st.id = id;
        st.textContent = `@page { size: ${snapshot.size.widthMm}mm ${snapshot.size.heightMm}mm; margin: 0; }`;
        document.head.appendChild(st);
        document.body.classList.add('zijian-printing');
      },
      exitPrintMode: () => {
        document.body.classList.remove('zijian-printing');
        document.getElementById('zijian-print-page-rule')?.remove();
      },
      setViewMode: m => setViewMode(m),
      setZoom: z => setZoom(z),
    };
  }, [project, snapshot, isPaginating, updateProject]);

  const handleLoadSample = (sampleId: string) => {
    const entry = ALL_SAMPLES.find(s => s.id === sampleId);
    if (!entry) return;
    const doc = entry.create();
    updateProject(prev => ({ ...prev, name: doc.meta.title, manuscript: doc, updatedAt: Date.now() }));
    notify(`已载入样报「${doc.meta.title}」`);
  };

  const handleDocChange = (nextDoc: ManuscriptDoc) => {
    updateProject(prev => ({ ...prev, name: nextDoc.meta.title || prev.name, manuscript: nextDoc, updatedAt: Date.now() }));
  };

  const handleSelectTemplate = (tpl: NewspaperTemplate) => {
    updateProject(prev => ({
      ...prev,
      templateId: tpl.id,
      overrides: { formatId: prev.overrides.formatId ?? 'oversize-600x750', orientation: tpl.defaultOrientation } as Record<string, unknown>,
      updatedAt: Date.now(),
    }));
    notify(`已切换报纸版式：${tpl.number} ${tpl.name}`);
  };

  const handleApplyCandidate = async (
    templateId: string,
    overrides: NewspaperOverrides,
    nextSeed: string,
    label: string
  ) => {
    if (!project) return;
    updateProject(prev => ({
      ...prev,
      templateId,
      overrides: overrides as Record<string, unknown>,
      seed: nextSeed,
      updatedAt: Date.now(),
    }));
    const rec: RandomHistoryRecord = {
      id: `rh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      projectId: project.id,
      seed: nextSeed,
      label,
      templateId,
      overrides: overrides as Record<string, unknown>,
      favorite: false,
      createdAt: Date.now(),
    };
    await db.randomHistory.put(rec).catch(() => {});
    setRandomHistory(prev => [rec, ...prev.slice(0, 29)]);
  };

  const handleRerollCurrentPage = (pageIdx: number) => {
    const nextSeed = generateSeed();
    const cand = sampleBroadsheetDesign({
      seed: nextSeed,
      currentTemplate: baseTemplate,
      currentOverrides: project?.overrides || {},
      scope: 'single-page',
      locks: {},
      targetPageIndex: pageIdx,
    });
    void handleApplyCandidate(cand.template.id, cand.overrides, nextSeed, cand.label);
    notify(`已重排第 ${pageIdx + 1} 版模块构成`);
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = async (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (project) {
          await createSnapshot(project, `快照 · ${new Date().toLocaleTimeString('zh-CN')}`);
          notify('已保存快照');
        }
      }
      if (mod && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setModal('export');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [project, notify]);

  if (!project) {
    return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', color: 'var(--ui-muted)', fontFamily: 'var(--ui-font-serif)' }}>正在打开字间大开本报纸工作室…</div>;
  }

  return (
    <>
      <div className={`studio-shell ${isFullscreen ? 'is-fullscreen' : ''}`}>
        <header className="studio-topbar">
          <div className="topbar-left">
            <div className="brand-mark">
              <span className="brand-seal">字</span>
              <span>字间</span>
            </div>
            <button type="button" className="topbar-project-btn" onClick={() => setModal('projects')}>
              <FolderOpen size={14} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{project.name}</span>
            </button>
            <span className="topbar-status hide-mobile">
              {saveState === 'saving' ? '正在保存…' : saveState === 'error' ? '保存异常' : `${resolved.size.widthMm}×${resolved.size.heightMm}mm · 已保存`}
            </span>
          </div>

          <div className="topbar-center">
            <button type="button" className="ui-btn is-sm is-ghost" onClick={() => setShowEditor(v => !v)}>
              {showEditor ? <PanelLeftClose size={14} /> : <PanelLeftOpen size={14} />}
              {showEditor ? '收起稿件' : '编辑稿件'}
            </button>
            <button type="button" className="ui-btn is-sm" onClick={() => setModal('gallery')}>
              <LayoutGrid size={14} />
              {baseTemplate.number} {baseTemplate.name}
            </button>
          </div>

          <div className="topbar-right">
            <button type="button" className="ui-btn is-sm is-primary" onClick={() => setModal('export')}>
              <Download size={14} />
              <span>导出</span>
            </button>
          </div>
        </header>

        <div className="studio-workspace">
          {showEditor && !isFullscreen && (
            <>
              <EditorPane
                doc={project.manuscript}
                pageCount={snapshot?.pages.length ?? 0}
                widthPx={editorWidth}
                hiddenMobile={mobilePane !== 'edit'}
                onDocChange={handleDocChange}
                onLoadSample={handleLoadSample}
                onNotify={notify}
              />
              <div className={`pane-resizer ${isDragging ? 'is-dragging' : ''}`} onMouseDown={() => setIsDragging(true)} />
            </>
          )}

          <BroadsheetPreviewStage
            snapshot={snapshot}
            doc={project.manuscript}
            overrides={project.overrides}
            zoom={zoom}
            viewMode={viewMode}
            showGuides={showGuides}
            isFullscreen={isFullscreen}
            isPaginating={isPaginating}
            progressPercent={progressPercent}
            progressStage={progressStage}
            hiddenMobile={mobilePane !== 'preview'}
            activePageIndex={activePageIndex}
            onActivePageChange={setActivePageIndex}
            onZoomChange={setZoom}
            onViewModeChange={setViewMode}
            onToggleGuides={() => setShowGuides(v => !v)}
            onToggleFullscreen={() => setIsFullscreen(v => !v)}
            onRerollCurrentPage={handleRerollCurrentPage}
            onCancelPaginate={() => { abortRef.current?.abort(); setIsPaginating(false); }}
            onInspectIntegrity={() => { setInspectorTab('audit'); setMobileInspectorOpen(true); }}
          />

          <div className={`mobile-drawer-backdrop ${mobileInspectorOpen ? 'is-open' : ''}`} onClick={() => setMobileInspectorOpen(false)} />

          <BroadsheetInspector
            tab={inspectorTab}
            onTabChange={setInspectorTab}
            baseTemplate={baseTemplate}
            resolvedTemplate={resolved.config}
            overrides={project.overrides}
            seed={project.seed}
            activePageIndex={activePageIndex}
            snapshot={snapshot}
            randomHistory={randomHistory}
            mobileOpen={mobileInspectorOpen}
            onCloseMobile={() => setMobileInspectorOpen(false)}
            onOpenGallery={() => { setMobileInspectorOpen(false); setModal('gallery'); }}
            onOverridesChange={nextOv => updateProject(prev => ({ ...prev, overrides: nextOv as Record<string, unknown>, updatedAt: Date.now() }))}
            onApplyCandidate={handleApplyCandidate}
            onToggleHistoryFav={async id => {
              setRandomHistory(prev => prev.map(h => (h.id === id ? { ...h, favorite: !h.favorite } : h)));
              const existing = await db.randomHistory.get(id);
              if (existing) await db.randomHistory.put({ ...existing, favorite: !existing.favorite });
            }}
            onJumpToPage={pg => setActivePageIndex(Math.max(0, pg - 1))}
            onNotify={notify}
          />
        </div>

        <nav className="mobile-bottom-nav" aria-label="移动端导航">
          <button type="button" className={`mobile-nav-btn ${mobilePane === 'edit' && !mobileInspectorOpen ? 'is-active' : ''}`} onClick={() => { setShowEditor(true); setMobileInspectorOpen(false); setMobilePane('edit'); }}>
            <Edit3 size={18} /><span>编辑</span>
          </button>
          <button type="button" className={`mobile-nav-btn ${mobilePane === 'preview' && !mobileInspectorOpen ? 'is-active' : ''}`} onClick={() => { setMobileInspectorOpen(false); setMobilePane('preview'); }}>
            <Eye size={18} /><span>看报</span>
          </button>
          <button type="button" className={`mobile-nav-btn ${mobileInspectorOpen ? 'is-active' : ''}`} onClick={() => setMobileInspectorOpen(v => !v)}>
            <SlidersHorizontal size={18} /><span>网格</span>
          </button>
          <button type="button" className="mobile-nav-btn" onClick={() => { setMobileInspectorOpen(false); setModal('export'); }}>
            <Download size={18} /><span>导出</span>
          </button>
        </nav>
      </div>

      {modal === 'gallery' && (
        <BroadsheetGallery
          currentTemplateId={project.templateId}
          favorites={favTemplates}
          onToggleFavorite={id => {
            setFavTemplates(prev => {
              const next = prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id];
              try { localStorage.setItem('zijian-bs-favs', JSON.stringify(next)); } catch {}
              return next;
            });
          }}
          onSelect={handleSelectTemplate}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'projects' && (
        <ProjectModal
          currentProject={project}
          onSelectProject={async p => {
            const up = { ...p, lastOpenedAt: Date.now() };
            await db.projects.put(up);
            setProject(up);
          }}
          onCreateProject={async () => {
            const next = makeDefaultBroadsheetProject();
            next.id = `proj-${Date.now()}`;
            next.name = '新建报纸项目';
            await db.projects.put(next);
            setProject(next);
            setModal('none');
          }}
          onDuplicateProject={async p => {
            const copy = { ...structuredClone(p), id: `proj-${Date.now()}`, name: `${p.name}（副本）`, updatedAt: Date.now(), lastOpenedAt: Date.now() };
            await db.projects.put(copy);
          }}
          onDeleteProject={async id => {
            await db.projects.delete(id);
            const rest = await listProjects();
            if (rest.length) setProject(rest[0]);
          }}
          onRenameProject={async (id, name) => {
            const t = await db.projects.get(id);
            if (!t) return;
            const n = { ...t, name, updatedAt: Date.now() };
            await db.projects.put(n);
            if (project.id === id) setProject(n);
          }}
          onToggleFavorite={async id => {
            const t = await db.projects.get(id);
            if (t) await db.projects.put({ ...t, favorite: !t.favorite });
          }}
          onRestoreSnapshot={(snap: SnapshotRecord) => {
            updateProject(prev => ({
              ...prev,
              templateId: snap.templateId,
              overrides: structuredClone(snap.overrides),
              seed: snap.seed,
              manuscript: structuredClone(snap.manuscript),
              updatedAt: Date.now(),
            }));
          }}
          onImportProject={p => { setProject(p); setModal('none'); }}
          onNotify={notify}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'export' && (
        <BroadsheetExportModal
          snapshot={snapshot}
          project={project}
          activePageIndex={activePageIndex}
          stagingRef={stagingRef}
          onNotify={notify}
          onClose={() => setModal('none')}
        />
      )}

      {snapshot && (
        <div className="zijian-export-staging" ref={stagingRef} aria-hidden="true">
          {snapshot.pages.map(p => (
            <BroadsheetPage
              key={`stg-${p.index}`}
              page={p}
              totalPages={snapshot.pages.length}
              template={snapshot.template}
              size={snapshot.size}
              doc={project.manuscript}
              overrides={project.overrides}
            />
          ))}
        </div>
      )}

      {snapshot && (
        <div className="zijian-print-portal" aria-hidden="true">
          {snapshot.pages.map(p => (
            <BroadsheetPage
              key={`prt-${p.index}`}
              page={p}
              totalPages={snapshot.pages.length}
              template={snapshot.template}
              size={snapshot.size}
              doc={project.manuscript}
              overrides={project.overrides}
            />
          ))}
        </div>
      )}

      {toast && <div className="toast-banner" role="status">{toast}</div>}
    </>
  );
};

export default App;
