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
import { EditorPane } from './components/EditorPane';
import { ExportModal } from './components/ExportModal';
import { Inspector, type InspectorTab } from './components/Inspector';
import { PageSheet } from './components/PageSheet';
import { PreviewStage, type ViewMode } from './components/PreviewStage';
import { ProjectModal } from './components/ProjectModal';
import { TemplateGallery } from './components/TemplateGallery';
import { SAMPLE_LIBRARY, createSampleEssay8p } from './data/samples';
import { ensureFontLoaded } from './engine/fonts';
import { paginateManuscript, type LayoutSnapshot } from './engine/paginator';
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
import { getTemplateById } from './templates/registry';
import { resolveTemplate, type DesignOverrides, type TemplateConfig } from './templates/schema';

function makeDefaultProject(): ProjectRecord {
  const now = Date.now();
  const manuscript = createSampleEssay8p();
  return {
    id: 'proj-default-coast-train',
    name: manuscript.meta.title,
    schemaVersion: MANUSCRIPT_SCHEMA_VERSION,
    templateId: 't01-prose',
    overrides: {},
    seed: 'ZJ-INIT01',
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
      setTemplate: (templateId: string, overrides?: DesignOverrides) => void;
      getSnapshot: () => LayoutSnapshot | null;
      getStatus: () => {
        projectId: string;
        templateId: string;
        snapshotTemplateId: string;
        isPaginating: boolean;
        pageCount: number;
        integrityOk: boolean;
      };
      enterPrintMode: () => void;
      exitPrintMode: () => void;
      openGallery: (open: boolean) => void;
      setViewMode: (m: ViewMode) => void;
    };
  }
}

export const App: React.FC = () => {
  const [project, setProject] = useState<ProjectRecord | null>(null);
  const [snapshot, setSnapshot] = useState<LayoutSnapshot | null>(null);
  const [isPaginating, setIsPaginating] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [progressStage, setProgressStage] = useState('');
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'error'>('saved');

  // UI state
  const [editorWidth, setEditorWidth] = useState(410);
  const [showEditor, setShowEditor] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [zoom, setZoom] = useState(() => (typeof window !== 'undefined' && window.innerWidth <= 860 ? 0.62 : 0.86));
  const [viewMode, setViewMode] = useState<ViewMode>(() => (typeof window !== 'undefined' && window.innerWidth <= 860 ? 'single' : 'spread'));
  const [showGuides, setShowGuides] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('layout');
  const [mobilePane, setMobilePane] = useState<'edit' | 'preview'>('preview');
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [modal, setModal] = useState<'none' | 'gallery' | 'projects' | 'export'>('none');
  const [toast, setToast] = useState<string | null>(null);
  const [favTemplates, setFavTemplates] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('zijian-fav-templates') || '[]');
    } catch {
      return [];
    }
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
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  // Load initial project from IndexedDB
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const list = await listProjects();
        let initial: ProjectRecord;
        if (list.length > 0) {
          initial = list[0];
        } else {
          initial = makeDefaultProject();
          await db.projects.put(initial);
        }
        const hist = await db.randomHistory
          .where('projectId')
          .equals(initial.id)
          .reverse()
          .sortBy('createdAt');
        if (alive) {
          setProject(initial);
          setRandomHistory(hist);
        }
      } catch {
        if (alive) setProject(makeDefaultProject());
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  // Auto-save debounced
  const scheduleSave = useCallback(
    (next: ProjectRecord) => {
      setSaveState('saving');
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(async () => {
        const res = await saveProjectSafe(next);
        if (res.ok) {
          setSaveState('saved');
        } else {
          setSaveState('error');
          notify(res.error || '自动保存失败');
        }
      }, 800);
    },
    [notify]
  );

  const updateProject = useCallback(
    (updater: (prev: ProjectRecord) => ProjectRecord) => {
      setProject(prev => {
        if (!prev) return prev;
        const next = updater(prev);
        scheduleSave(next);
        return next;
      });
    },
    [scheduleSave]
  );

  const baseTemplate = useMemo(
    () => getTemplateById(project?.templateId || 't01-prose'),
    [project?.templateId]
  );

  const resolved = useMemo(
    () => resolveTemplate(baseTemplate, project?.overrides),
    [baseTemplate, project?.overrides]
  );

  // Trigger async versioned pagination whenever manuscript / template / overrides change
  useEffect(() => {
    if (!project) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const myVersion = ++runVersionRef.current;

    const timer = window.setTimeout(async () => {
      setIsPaginating(true);
      setProgressPercent(6);
      setProgressStage('加载字体资源…');
      try {
        await Promise.all([
          ensureFontLoaded(resolved.config.typography.bodyFontId),
          ensureFontLoaded(resolved.config.typography.headingFontId),
        ]);
        if (controller.signal.aborted || myVersion !== runVersionRef.current) return;

        const snap = await paginateManuscript(project.manuscript, baseTemplate, {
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
          setIsPaginating(false);
        }
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError' && myVersion === runVersionRef.current) {
          setIsPaginating(false);
          notify(`分页异常：${err instanceof Error ? err.message : String(err)}`);
        }
      }
    }, 110);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [project?.manuscript, project?.templateId, project?.overrides, baseTemplate, resolved.config.typography.bodyFontId, resolved.config.typography.headingFontId, notify]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = async (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (project) {
          await createSnapshot(project, `快捷键快照 · ${new Date().toLocaleTimeString('zh-CN')}`);
          notify('已保存项目快照');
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

  // Resizable editor drag
  useEffect(() => {
    if (!isDragging) return;
    const onMove = (e: MouseEvent) => {
      setEditorWidth(Math.max(280, Math.min(window.innerWidth * 0.55, e.clientX)));
    };
    const onUp = () => setIsDragging(false);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [isDragging]);

  // Expose debug handle for automated Headless Chrome verification
  useEffect(() => {
    window.__ZIJIAN_DEBUG__ = {
      ready: !!project && !!snapshot,
      loadSample: (sampleId: string) => {
        const entry = SAMPLE_LIBRARY.find(s => s.id === sampleId);
        if (!entry) return;
        const doc = entry.create();
        updateProject(prev => ({
          ...prev,
          name: doc.meta.title,
          manuscript: doc,
          updatedAt: Date.now(),
        }));
      },
      setTemplate: (templateId: string, overrides: DesignOverrides = {}) => {
        updateProject(prev => ({
          ...prev,
          templateId,
          overrides,
          updatedAt: Date.now(),
        }));
      },
      getSnapshot: () => snapshot,
      getStatus: () => ({
        projectId: project?.id || '',
        templateId: project?.templateId || '',
        snapshotTemplateId: snapshot?.templateId || '',
        isPaginating,
        pageCount: snapshot?.pages.length ?? 0,
        integrityOk: snapshot?.integrity.ok ?? false,
      }),
      enterPrintMode: () => {
        if (!snapshot) return;
        const styleId = 'zijian-print-page-rule';
        document.getElementById(styleId)?.remove();
        const style = document.createElement('style');
        style.id = styleId;
        style.textContent = `@page { size: ${snapshot.paper.widthMm}mm ${snapshot.paper.heightMm}mm; margin: 0; }`;
        document.head.appendChild(style);
        document.body.classList.add('zijian-printing');
      },
      exitPrintMode: () => {
        document.body.classList.remove('zijian-printing');
        document.getElementById('zijian-print-page-rule')?.remove();
      },
      openGallery: (open: boolean) => setModal(open ? 'gallery' : 'none'),
      setViewMode: (m: ViewMode) => setViewMode(m),
    };
  }, [project, snapshot, isPaginating, updateProject]);

  const handleLoadSample = (sampleId: string) => {
    const entry = SAMPLE_LIBRARY.find(s => s.id === sampleId);
    if (!entry) return;
    const doc = entry.create();
    updateProject(prev => ({
      ...prev,
      name: doc.meta.title,
      manuscript: doc,
      updatedAt: Date.now(),
    }));
    notify(`已载入样稿「${doc.meta.title}」`);
  };

  const handleDocChange = (nextDoc: ManuscriptDoc) => {
    updateProject(prev => ({
      ...prev,
      name: nextDoc.meta.title || prev.name,
      manuscript: nextDoc,
      updatedAt: Date.now(),
    }));
  };

  const handleSelectTemplate = (tpl: TemplateConfig) => {
    updateProject(prev => ({
      ...prev,
      templateId: tpl.id,
      overrides: {},
      updatedAt: Date.now(),
    }));
    notify(`已切换版式：${tpl.number} ${tpl.name}（原文未改动）`);
  };

  const handleApplyCandidate = async (
    templateId: string,
    overrides: DesignOverrides,
    nextSeed: string,
    label: string
  ) => {
    if (!project) return;
    updateProject(prev => ({
      ...prev,
      templateId,
      overrides,
      seed: nextSeed,
      updatedAt: Date.now(),
    }));
    const rec: RandomHistoryRecord = {
      id: `rh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      projectId: project.id,
      seed: nextSeed,
      label,
      templateId,
      overrides,
      favorite: false,
      createdAt: Date.now(),
    };
    await db.randomHistory.put(rec).catch(() => {});
    setRandomHistory(prev => [rec, ...prev.slice(0, 29)]);
  };

  const handleToggleHistoryFav = async (id: string) => {
    setRandomHistory(prev =>
      prev.map(h => (h.id === id ? { ...h, favorite: !h.favorite } : h))
    );
    const existing = await db.randomHistory.get(id);
    if (existing) {
      await db.randomHistory.put({ ...existing, favorite: !existing.favorite });
    }
  };

  const handleToggleFavTemplate = (id: string) => {
    setFavTemplates(prev => {
      const next = prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id];
      try {
        localStorage.setItem('zijian-fav-templates', JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const handleSelectProject = async (p: ProjectRecord) => {
    const updated = { ...p, lastOpenedAt: Date.now() };
    await db.projects.put(updated);
    setProject(updated);
    const hist = await db.randomHistory
      .where('projectId')
      .equals(updated.id)
      .reverse()
      .sortBy('createdAt');
    setRandomHistory(hist);
    notify(`已打开「${p.name}」`);
  };

  const handleCreateProject = async () => {
    const now = Date.now();
    const doc = createSampleEssay8p();
    doc.id = `doc-${now}`;
    doc.meta.title = '未命名稿件';
    doc.blocks = [
      { id: `h-${now}`, kind: 'heading', level: 1, text: '第一章' },
      { id: `p-${now}`, kind: 'paragraph', text: '在这里开始书写你的文字，或点击「导入」导入 Markdown、TXT 或 DOCX 稿件。' },
    ];
    doc.footnotes = [];
    const next: ProjectRecord = {
      id: `proj-${now}`,
      name: '未命名稿件',
      schemaVersion: MANUSCRIPT_SCHEMA_VERSION,
      templateId: 't01-prose',
      overrides: {},
      seed: 'ZJ-NEW01',
      manuscript: doc,
      createdAt: now,
      updatedAt: now,
      lastOpenedAt: now,
    };
    await db.projects.put(next);
    setProject(next);
    setModal('none');
    notify('已新建项目');
  };

  const handleDuplicateProject = async (p: ProjectRecord) => {
    const now = Date.now();
    const copy: ProjectRecord = {
      ...structuredClone(p),
      id: `proj-${now}`,
      name: `${p.name}（副本）`,
      createdAt: now,
      updatedAt: now,
      lastOpenedAt: now,
    };
    await db.projects.put(copy);
    notify(`已复制「${copy.name}」`);
  };

  const handleDeleteProject = async (id: string) => {
    await db.projects.delete(id);
    if (project?.id === id) {
      const rest = await listProjects();
      if (rest.length) setProject(rest[0]);
    }
    notify('已删除项目');
  };

  const handleRenameProject = async (id: string, name: string) => {
    const target = await db.projects.get(id);
    if (!target) return;
    const next = { ...target, name, updatedAt: Date.now() };
    await db.projects.put(next);
    if (project?.id === id) setProject(next);
  };

  const handleToggleProjectFav = async (id: string) => {
    const target = await db.projects.get(id);
    if (!target) return;
    await db.projects.put({ ...target, favorite: !target.favorite });
  };

  const handleRestoreSnapshot = (snap: SnapshotRecord) => {
    updateProject(prev => ({
      ...prev,
      templateId: snap.templateId,
      overrides: structuredClone(snap.overrides),
      seed: snap.seed,
      manuscript: structuredClone(snap.manuscript),
      updatedAt: Date.now(),
    }));
    notify(`已恢复到快照：${snap.label}`);
  };

  if (!project) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', color: 'var(--ui-muted)', fontFamily: 'var(--ui-font-serif)' }}>
        正在打开字间工作室…
      </div>
    );
  }

  const shellClass = [
    'studio-shell',
    isFullscreen ? 'is-fullscreen' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <>
      <div className={shellClass}>
        {/* Top bar */}
        <header className="studio-topbar">
          <div className="topbar-left">
            <div className="brand-mark">
              <span className="brand-seal">字</span>
              <span>字间</span>
            </div>
            <button
              type="button"
              className="topbar-project-btn"
              onClick={() => setModal('projects')}
              title="切换或管理本地项目"
            >
              <FolderOpen size={14} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{project.name}</span>
            </button>
            <span className="topbar-status hide-mobile">
              {saveState === 'saving' ? '正在保存…' : saveState === 'error' ? '保存异常' : '已自动保存'}
            </span>
          </div>

          <div className="topbar-center">
            <button
              type="button"
              className="ui-btn is-sm is-ghost"
              onClick={() => setShowEditor(v => !v)}
              title="折叠/展开编辑区"
            >
              {showEditor ? <PanelLeftClose size={14} /> : <PanelLeftOpen size={14} />}
              {showEditor ? '收起编辑' : '展开编辑'}
            </button>
            <button
              type="button"
              className="ui-btn is-sm"
              onClick={() => setModal('gallery')}
            >
              <LayoutGrid size={14} />
              {baseTemplate.number} {baseTemplate.name}
            </button>
          </div>

          <div className="topbar-right">
            <button
              type="button"
              className="ui-btn is-sm is-primary"
              onClick={() => setModal('export')}
            >
              <Download size={14} />
              <span>导出</span>
            </button>
          </div>
        </header>

        {/* Main 3-pane workspace */}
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
              <div
                className={`pane-resizer ${isDragging ? 'is-dragging' : ''}`}
                onMouseDown={() => setIsDragging(true)}
                aria-hidden="true"
              />
            </>
          )}

          <PreviewStage
            snapshot={snapshot}
            doc={project.manuscript}
            zoom={zoom}
            viewMode={viewMode}
            showGuides={showGuides}
            isFullscreen={isFullscreen}
            isPaginating={isPaginating}
            progressPercent={progressPercent}
            progressStage={progressStage}
            hiddenMobile={mobilePane !== 'preview'}
            onZoomChange={setZoom}
            onViewModeChange={setViewMode}
            onToggleGuides={() => setShowGuides(v => !v)}
            onToggleFullscreen={() => setIsFullscreen(v => !v)}
            onCancelPaginate={() => {
              abortRef.current?.abort();
              setIsPaginating(false);
              notify('已取消本次分页');
            }}
            onInspectIntegrity={() => {
              setInspectorTab('audit');
              setMobileInspectorOpen(true);
            }}
          />

          <div
            className={`mobile-drawer-backdrop ${mobileInspectorOpen ? 'is-open' : ''}`}
            onClick={() => setMobileInspectorOpen(false)}
          />

          <Inspector
            tab={inspectorTab}
            onTabChange={setInspectorTab}
            baseTemplate={baseTemplate}
            resolvedTemplate={resolved.config}
            overrides={project.overrides}
            seed={project.seed}
            snapshot={snapshot}
            doc={project.manuscript}
            randomHistory={randomHistory}
            mobileOpen={mobileInspectorOpen}
            onCloseMobile={() => setMobileInspectorOpen(false)}
            onOpenGallery={() => {
              setMobileInspectorOpen(false);
              setModal('gallery');
            }}
            onOverridesChange={nextOverrides => {
              updateProject(prev => ({
                ...prev,
                overrides: nextOverrides,
                updatedAt: Date.now(),
              }));
            }}
            onApplyCandidate={handleApplyCandidate}
            onToggleHistoryFav={handleToggleHistoryFav}
            onJumpToPage={pageNum => {
              notify(`已定位至第 ${pageNum} 页`);
            }}
            onNotify={notify}
          />
        </div>

        {/* Mobile bottom navigation */}
        <nav className="mobile-bottom-nav" aria-label="移动端导航">
          <button
            type="button"
            className={`mobile-nav-btn ${mobilePane === 'edit' && !mobileInspectorOpen ? 'is-active' : ''}`}
            onClick={() => {
              setMobileInspectorOpen(false);
              setMobilePane('edit');
            }}
          >
            <Edit3 size={18} />
            <span>编辑</span>
          </button>
          <button
            type="button"
            className={`mobile-nav-btn ${mobilePane === 'preview' && !mobileInspectorOpen ? 'is-active' : ''}`}
            onClick={() => {
              setMobileInspectorOpen(false);
              setMobilePane('preview');
            }}
          >
            <Eye size={18} />
            <span>预览</span>
          </button>
          <button
            type="button"
            className={`mobile-nav-btn ${mobileInspectorOpen ? 'is-active' : ''}`}
            onClick={() => setMobileInspectorOpen(v => !v)}
          >
            <SlidersHorizontal size={18} />
            <span>版式</span>
          </button>
          <button
            type="button"
            className="mobile-nav-btn"
            onClick={() => {
              setMobileInspectorOpen(false);
              setModal('export');
            }}
          >
            <Download size={18} />
            <span>导出</span>
          </button>
        </nav>
      </div>

      {/* Modals */}
      {modal === 'gallery' && (
        <TemplateGallery
          currentTemplateId={project.templateId}
          doc={project.manuscript}
          favorites={favTemplates}
          onToggleFavorite={handleToggleFavTemplate}
          onSelect={handleSelectTemplate}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'projects' && (
        <ProjectModal
          currentProject={project}
          onSelectProject={handleSelectProject}
          onCreateProject={handleCreateProject}
          onDuplicateProject={handleDuplicateProject}
          onDeleteProject={handleDeleteProject}
          onRenameProject={handleRenameProject}
          onToggleFavorite={handleToggleProjectFav}
          onRestoreSnapshot={handleRestoreSnapshot}
          onImportProject={p => {
            setProject(p);
            setModal('none');
          }}
          onNotify={notify}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'export' && (
        <ExportModal
          snapshot={snapshot}
          doc={project.manuscript}
          project={project}
          stagingContainerRef={stagingRef}
          onNotify={notify}
          onClose={() => setModal('none')}
        />
      )}

      {/* Off-screen staging for html-to-image export */}
      {snapshot && (
        <div className="zijian-export-staging" ref={stagingRef} aria-hidden="true">
          {snapshot.pages.map(p => (
            <PageSheet
              key={`stg-${p.index}`}
              page={p}
              template={snapshot.template}
              paper={snapshot.paper}
              doc={project.manuscript}
            />
          ))}
        </div>
      )}

      {/* Vector PDF print portal (shown only when body.zijian-printing is set) */}
      {snapshot && (
        <div className="zijian-print-portal" aria-hidden="true">
          {snapshot.pages.map(p => (
            <PageSheet
              key={`prt-${p.index}`}
              page={p}
              template={snapshot.template}
              paper={snapshot.paper}
              doc={project.manuscript}
            />
          ))}
        </div>
      )}

      {toast && (
        <div className="toast-banner" role="status">
          {toast}
        </div>
      )}
    </>
  );
};

export default App;
