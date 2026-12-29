import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Copy,
  Download,
  FolderPlus,
  RotateCcw,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { exportProjectPackage, importProjectPackage } from '../export/projectPackage';
import {
  createSnapshot,
  db,
  getStorageUsage,
  listProjects,
  type ProjectRecord,
  type SnapshotRecord,
} from '../storage/db';
import { countChars } from '../model/document';

export interface ProjectModalProps {
  currentProject: ProjectRecord;
  onSelectProject: (p: ProjectRecord) => void;
  onCreateProject: () => void;
  onDuplicateProject: (p: ProjectRecord) => void;
  onDeleteProject: (id: string) => void;
  onRenameProject: (id: string, name: string) => void;
  onToggleFavorite: (id: string) => void;
  onRestoreSnapshot: (snap: SnapshotRecord) => void;
  onImportProject: (p: ProjectRecord) => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

export const ProjectModal: React.FC<ProjectModalProps> = ({
  currentProject,
  onSelectProject,
  onCreateProject,
  onDuplicateProject,
  onDeleteProject,
  onRenameProject,
  onToggleFavorite,
  onRestoreSnapshot,
  onImportProject,
  onNotify,
  onClose,
}) => {
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [snapshots, setSnapshots] = useState<SnapshotRecord[]>([]);
  const [query, setQuery] = useState('');
  const [quota, setQuota] = useState<{ usedMb: number; quotaMb: number; percent: number } | null>(null);
  const [tab, setTab] = useState<'projects' | 'snapshots'>('projects');
  const importRef = useRef<HTMLInputElement | null>(null);

  const refresh = async () => {
    const [list, snaps, q] = await Promise.all([
      listProjects(),
      db.snapshots.where('projectId').equals(currentProject.id).reverse().sortBy('createdAt'),
      getStorageUsage(),
    ]);
    setProjects(list);
    setSnapshots(snaps);
    setQuota(q);
  };

  useEffect(() => {
    void refresh();
  }, [currentProject.id]);

  const handleExportPkg = async (p: ProjectRecord) => {
    try {
      const { blob, filename } = await exportProjectPackage(p);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      onNotify(`已导出项目包：${filename}`);
    } catch (err) {
      onNotify(`导出失败：${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleImportPkg = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const { project, warning } = await importProjectPackage(file);
      await db.projects.put(project);
      onImportProject(project);
      onNotify(warning ? `已导入「${project.name}」（提示：${warning}）` : `已导入项目「${project.name}」`);
      await refresh();
    } catch (err) {
      onNotify(`导入失败：${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleSaveSnap = async () => {
    await createSnapshot(currentProject, `手动快照 · ${new Date().toLocaleString('zh-CN')}`);
    onNotify('已保存当前项目快照');
    await refresh();
  };

  const filtered = projects.filter(p => {
    if (!query.trim()) return true;
    return `${p.name} ${p.manuscript.meta.author || ''}`.toLowerCase().includes(query.trim().toLowerCase());
  });

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={e => e.stopPropagation()} role="dialog" aria-label="项目管理">
        <div className="modal-header">
          <h2>本地项目与快照</h2>
          <button type="button" className="ui-btn is-ghost is-icon" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="quota-notice">
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
              <span>所有稿件均仅保存在当前浏览器 IndexedDB，不会上传至任何第三方服务器。</span>
              {quota && (
                <span style={{ fontFamily: 'var(--ui-font-mono)' }}>
                  已用 {quota.usedMb} MB / {quota.quotaMb} MB（{quota.percent}%）
                </span>
              )}
            </div>
            {quota && (
              <div className="quota-bar">
                <div className="quota-bar-fill" style={{ width: `${Math.max(2, quota.percent)}%` }} />
              </div>
            )}
            <span>清理浏览器缓存可能导致本地项目丢失，请重要书稿定期导出 <code>.zijian.zip</code> 备份。</span>
          </div>

          <div className="export-tabs">
            <button type="button" className={`export-tab ${tab === 'projects' ? 'is-active' : ''}`} onClick={() => setTab('projects')}>
              全部项目（{projects.length}）
            </button>
            <button type="button" className={`export-tab ${tab === 'snapshots' ? 'is-active' : ''}`} onClick={() => setTab('snapshots')}>
              当前项目快照（{snapshots.length}）
            </button>
          </div>

          {tab === 'projects' && (
            <>
              <div style={{ display: 'flex', gap: '8px', marginBottom: '12px', flexWrap: 'wrap' }}>
                <input
                  type="text"
                  placeholder="搜索项目…"
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  style={{ flex: 1, minWidth: '160px', padding: '6px 10px', border: '1px solid var(--ui-rule-strong)', background: '#fff' }}
                />
                <button type="button" className="ui-btn is-primary" onClick={onCreateProject}>
                  <FolderPlus size={14} />
                  新建项目
                </button>
                <button type="button" className="ui-btn" onClick={() => importRef.current?.click()}>
                  <Upload size={14} />
                  导入 .zijian.zip
                </button>
                <input ref={importRef} type="file" accept=".zip" hidden onChange={handleImportPkg} />
              </div>

              <div className="proj-list">
                {filtered.map(p => (
                  <div className={`proj-row ${p.id === currentProject.id ? 'is-current' : ''}`} key={p.id}>
                    <div
                      className="proj-info"
                      style={{ cursor: 'pointer' }}
                      onClick={() => {
                        onSelectProject(p);
                        onClose();
                      }}
                    >
                      <div className="proj-name">{p.name}</div>
                      <div className="proj-meta">
                        {countChars(p.manuscript).toLocaleString()} 字 · 更新于 {new Date(p.updatedAt).toLocaleString('zh-CN')}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="ui-btn is-sm is-ghost"
                        title="收藏"
                        onClick={async () => {
                          onToggleFavorite(p.id);
                          setTimeout(() => void refresh(), 80);
                        }}
                      >
                        <Star size={13} fill={p.favorite ? 'var(--ui-accent)' : 'none'} color={p.favorite ? 'var(--ui-accent)' : 'currentColor'} />
                      </button>
                      <button
                        type="button"
                        className="ui-btn is-sm is-ghost"
                        title="重命名"
                        onClick={async () => {
                          const name = window.prompt('新项目名称', p.name);
                          if (name?.trim()) {
                            onRenameProject(p.id, name.trim());
                            setTimeout(() => void refresh(), 80);
                          }
                        }}
                      >
                        改名
                      </button>
                      <button
                        type="button"
                        className="ui-btn is-sm is-ghost"
                        title="复制项目"
                        onClick={async () => {
                          onDuplicateProject(p);
                          setTimeout(() => void refresh(), 120);
                        }}
                      >
                        <Copy size={13} />
                      </button>
                      <button
                        type="button"
                        className="ui-btn is-sm is-ghost"
                        title="导出项目包"
                        onClick={() => void handleExportPkg(p)}
                      >
                        <Download size={13} />
                      </button>
                      {projects.length > 1 && (
                        <button
                          type="button"
                          className="ui-btn is-sm is-ghost"
                          title="删除项目"
                          onClick={async () => {
                            if (window.confirm(`确认删除项目「${p.name}」吗？此操作无法撤销。`)) {
                              onDeleteProject(p.id);
                              setTimeout(() => void refresh(), 120);
                            }
                          }}
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'snapshots' && (
            <>
              <div style={{ marginBottom: '12px' }}>
                <button type="button" className="ui-btn is-primary" onClick={handleSaveSnap}>
                  <Camera size={14} />
                  创建当前状态快照
                </button>
              </div>
              {snapshots.length === 0 ? (
                <div style={{ color: 'var(--ui-muted)', fontSize: '13px', padding: '18px 0' }}>
                  尚无手动快照。按 Ctrl/Cmd + S 或点击上方按钮随时保存版本。
                </div>
              ) : (
                <div className="proj-list">
                  {snapshots.map(s => (
                    <div className="proj-row" key={s.id}>
                      <div className="proj-info">
                        <div className="proj-name">{s.label}</div>
                        <div className="proj-meta">
                          {countChars(s.manuscript).toLocaleString()} 字 · {s.templateId} · 种子 {s.seed}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="ui-btn is-sm"
                        onClick={() => {
                          if (window.confirm('确认恢复到此快照？当前未保存的变动将被替换。')) {
                            onRestoreSnapshot(s);
                            onClose();
                          }
                        }}
                      >
                        <RotateCcw size={13} />
                        恢复
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="ui-btn" onClick={() => void handleExportPkg(currentProject)}>
            <Download size={14} />
            导出当前项目包 (.zijian.zip)
          </button>
          <button type="button" className="ui-btn" onClick={onClose}>
            关闭
          </button>
        </div>
      </div>
    </div>
  );
};
