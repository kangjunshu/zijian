import JSZip from 'jszip';
import { MANUSCRIPT_SCHEMA_VERSION } from '../model/document';
import type { ProjectRecord } from '../storage/db';

export const PACKAGE_FORMAT_VERSION = 1 as const;

export interface ZijianManifest {
  format: 'zijian-project-package';
  packageVersion: number;
  manuscriptSchemaVersion: number;
  exportedAt: string;
  projectId: string;
  projectName: string;
  templateId: string;
  seed: string;
}

export async function exportProjectPackage(project: ProjectRecord): Promise<{ blob: Blob; filename: string }> {
  const zip = new JSZip();
  const manifest: ZijianManifest = {
    format: 'zijian-project-package',
    packageVersion: PACKAGE_FORMAT_VERSION,
    manuscriptSchemaVersion: project.manuscript.schemaVersion || MANUSCRIPT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    projectId: project.id,
    projectName: project.name,
    templateId: project.templateId,
    seed: project.seed,
  };
  zip.file('manifest.json', JSON.stringify(manifest, null, 2));
  zip.file('project.json', JSON.stringify(project, null, 2));
  const blob = await zip.generateAsync({ type: 'blob' });
  const safe = project.name.replace(/[\\/:*?"<>|]/g, '-').trim() || 'project';
  return { blob, filename: `${safe}.zijian.zip` };
}

export async function importProjectPackage(
  file: Blob | ArrayBuffer
): Promise<{ project: ProjectRecord; warning?: string }> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(file);
  } catch {
    throw new Error('项目包文件已损坏或不是有效的 ZIP 压缩包。');
  }

  const manifestFile = zip.file('manifest.json');
  const projectFile = zip.file('project.json');
  if (!manifestFile || !projectFile) {
    throw new Error('项目包缺少 manifest.json 或 project.json，无法安全导入。');
  }

  let manifest: Partial<ZijianManifest>;
  let project: Partial<ProjectRecord>;
  try {
    manifest = JSON.parse(await manifestFile.async('text'));
    project = JSON.parse(await projectFile.async('text'));
  } catch {
    throw new Error('项目包内部 JSON 已损坏，已取消导入以保护现有数据。');
  }

  if (manifest.format !== 'zijian-project-package') {
    throw new Error('未知的项目包格式标识，无法导入。');
  }
  if (!project.manuscript || !Array.isArray(project.manuscript.blocks)) {
    throw new Error('项目包缺少有效稿件正文结构。');
  }

  const now = Date.now();
  const imported: ProjectRecord = {
    id: `proj-${now}-${Math.random().toString(36).slice(2, 6)}`,
    name: `${project.name || manifest.projectName || '导入项目'}`,
    schemaVersion: MANUSCRIPT_SCHEMA_VERSION,
    templateId: project.templateId || manifest.templateId || 't01-prose',
    overrides: project.overrides || {},
    seed: project.seed || manifest.seed || 'ZJ-IMPORT',
    manuscript: {
      ...project.manuscript,
      id: `doc-${now}`,
      schemaVersion: MANUSCRIPT_SCHEMA_VERSION,
      updatedAt: now,
    },
    createdAt: now,
    updatedAt: now,
    lastOpenedAt: now,
  };

  const warning =
    (manifest.packageVersion ?? 1) > PACKAGE_FORMAT_VERSION
      ? '此项目包由更新版本导出，部分新增字段已忽略并保留原文。'
      : undefined;

  return { project: imported, warning };
}
