import Dexie, { type Table } from 'dexie';
import type { ManuscriptDoc } from '../model/document';
import type { NewspaperOverrides } from '../templates/newspaperSchema';

export interface ProjectRecord {
  id: string;
  name: string;
  schemaVersion: number;
  templateId: string;
  overrides: NewspaperOverrides & Record<string, unknown>;
  seed: string;
  manuscript: ManuscriptDoc;
  favorite?: boolean;
  createdAt: number;
  updatedAt: number;
  lastOpenedAt: number;
}

export interface SnapshotRecord {
  id: string;
  projectId: string;
  label: string;
  createdAt: number;
  templateId: string;
  overrides: NewspaperOverrides & Record<string, unknown>;
  seed: string;
  manuscript: ManuscriptDoc;
}

export interface RandomHistoryRecord {
  id: string;
  projectId: string;
  seed: string;
  label: string;
  templateId: string;
  overrides: NewspaperOverrides & Record<string, unknown>;
  favorite?: boolean;
  createdAt: number;
}

class ZijianDatabase extends Dexie {
  projects!: Table<ProjectRecord, string>;
  snapshots!: Table<SnapshotRecord, string>;
  randomHistory!: Table<RandomHistoryRecord, string>;

  constructor() {
    super('zijian-studio-db');
    this.version(1).stores({
      projects: 'id, name, updatedAt, lastOpenedAt, favorite',
      snapshots: 'id, projectId, createdAt',
      randomHistory: 'id, projectId, createdAt, favorite',
    });
  }
}

export const db = new ZijianDatabase();

export async function getStorageUsage(): Promise<{ usedMb: number; quotaMb: number; percent: number } | null> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return null;
  try {
    const est = await navigator.storage.estimate();
    const usedMb = (est.usage ?? 0) / (1024 * 1024);
    const quotaMb = (est.quota ?? 1) / (1024 * 1024);
    return {
      usedMb: Number(usedMb.toFixed(2)),
      quotaMb: Number(quotaMb.toFixed(0)),
      percent: Math.min(100, Math.round((usedMb / Math.max(1, quotaMb)) * 100)),
    };
  } catch {
    return null;
  }
}

export async function saveProjectSafe(project: ProjectRecord): Promise<{ ok: boolean; error?: string }> {
  try {
    await db.projects.put({ ...project, updatedAt: Date.now() });
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/quota/i.test(msg)) {
      return { ok: false, error: '浏览器本地存储空间不足，请先导出项目包备份并清理旧项目或压缩大图。' };
    }
    return { ok: false, error: `自动保存失败：${msg}` };
  }
}

export async function listProjects(): Promise<ProjectRecord[]> {
  return db.projects.orderBy('lastOpenedAt').reverse().toArray();
}

export async function createSnapshot(project: ProjectRecord, label: string): Promise<SnapshotRecord> {
  const snap: SnapshotRecord = {
    id: `snap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    projectId: project.id,
    label,
    createdAt: Date.now(),
    templateId: project.templateId,
    overrides: structuredClone(project.overrides),
    seed: project.seed,
    manuscript: structuredClone(project.manuscript),
  };
  await db.snapshots.put(snap);
  return snap;
}
