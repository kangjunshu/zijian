export interface FontSpec {
  id: string;
  label: string;
  family: string;
  fallback: string;
  category: 'serif' | 'sans' | 'kai' | 'mono';
  weights: number[];
  license: string;
  source: string;
  stylesheetUrl?: string;
  isLocal?: boolean;
}

export const FONT_CATALOG: FontSpec[] = [
  {
    id: 'noto-serif-sc',
    label: '思源宋体',
    family: '"Noto Serif SC"',
    fallback: '"Songti SC", "STSong", "SimSun", "Source Han Serif SC", serif',
    category: 'serif',
    weights: [400, 500, 600, 700],
    license: 'SIL OFL 1.1',
    source: 'Google Fonts / Fontsource',
    stylesheetUrl: 'https://fonts.googleapis.com/css2?family=Noto+Serif+SC:wght@400;500;600;700&display=swap',
  },
  {
    id: 'noto-sans-sc',
    label: '思源黑体',
    family: '"Noto Sans SC"',
    fallback: '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif',
    category: 'sans',
    weights: [400, 500, 600, 700],
    license: 'SIL OFL 1.1',
    source: 'Google Fonts / Fontsource',
    stylesheetUrl: 'https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400;500;600;700&display=swap',
  },
  {
    id: 'lxgw-wenkai',
    label: '霞鹜文楷',
    family: '"LXGW WenKai"',
    fallback: '"Kaiti SC", "STKaiti", "KaiTi", "Songti SC", serif',
    category: 'kai',
    weights: [400, 700],
    license: 'SIL OFL 1.1',
    source: 'jsDelivr · lxgw-wenkai-webfont',
    stylesheetUrl: 'https://cdn.jsdelivr.net/npm/lxgw-wenkai-webfont@1.7.0/style.css',
  },
  {
    id: 'shippori-mincho',
    label: '志保明朝（日系/东亚）',
    family: '"Shippori Mincho"',
    fallback: '"Noto Serif SC", "Songti SC", "Hiragino Mincho ProN", serif',
    category: 'serif',
    weights: [400, 500, 600],
    license: 'SIL OFL 1.1',
    source: 'Google Fonts',
    stylesheetUrl: 'https://fonts.googleapis.com/css2?family=Shippori+Mincho:wght@400;500;600&display=swap',
  },
  {
    id: 'ibm-plex-mono',
    label: 'IBM Plex 等宽',
    family: '"IBM Plex Mono"',
    fallback: '"SF Mono", "Menlo", monospace',
    category: 'mono',
    weights: [400, 500],
    license: 'SIL OFL 1.1',
    source: 'Google Fonts',
    stylesheetUrl: 'https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&display=swap',
  },
  {
    id: 'system-serif',
    label: '系统宋体',
    family: '"Songti SC", "STSong", "Noto Serif CJK SC", "SimSun"',
    fallback: 'serif',
    category: 'serif',
    weights: [400, 600],
    license: '系统内置',
    source: '操作系统',
  },
  {
    id: 'system-sans',
    label: '系统黑体',
    family: '"PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", "Microsoft YaHei"',
    fallback: 'sans-serif',
    category: 'sans',
    weights: [400, 500, 600],
    license: '系统内置',
    source: '操作系统',
  },
];

const loadedStyles = new Set<string>();
const customFonts: FontSpec[] = [];

export function getFontById(id: string): FontSpec {
  return (
    customFonts.find(f => f.id === id) ||
    FONT_CATALOG.find(f => f.id === id) ||
    FONT_CATALOG[0]
  );
}

export function getAllFonts(): FontSpec[] {
  return [...FONT_CATALOG, ...customFonts];
}

export function fontStack(id: string): string {
  const f = getFontById(id);
  return `${f.family}, ${f.fallback}`;
}

export async function ensureFontLoaded(id: string, timeoutMs = 4500): Promise<boolean> {
  const spec = getFontById(id);
  if (!spec.stylesheetUrl || spec.isLocal) return true;
  if (typeof document === 'undefined') return true;

  if (!loadedStyles.has(spec.id)) {
    loadedStyles.add(spec.id);
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = spec.stylesheetUrl;
    link.dataset.zijianFont = spec.id;
    document.head.appendChild(link);
    await new Promise<void>(resolve => {
      const timer = setTimeout(resolve, timeoutMs);
      link.addEventListener('load', () => { clearTimeout(timer); resolve(); }, { once: true });
      link.addEventListener('error', () => { clearTimeout(timer); resolve(); }, { once: true });
    });
  }

  try {
    await Promise.race([
      document.fonts.ready,
      new Promise(resolve => setTimeout(resolve, 1600)),
    ]);
    return true;
  } catch {
    return false;
  }
}

export async function registerLocalFont(file: File): Promise<FontSpec> {
  const cleanName = file.name.replace(/\.(ttf|otf|woff2?)$/i, '').replace(/[^\w\u4e00-\u9fa5 -]/g, '').trim() || '本地字体';
  const id = `local-${Date.now()}`;
  const familyName = `ZijianLocal_${Date.now()}`;
  const buf = await file.arrayBuffer();
  const face = new FontFace(familyName, buf);
  await face.load();
  document.fonts.add(face);
  const spec: FontSpec = {
    id,
    label: `${cleanName}（本地）`,
    family: `"${familyName}"`,
    fallback: '"Noto Serif SC", "Songti SC", serif',
    category: 'serif',
    weights: [400, 700],
    license: '用户本地授权文件',
    source: file.name,
    isLocal: true,
  };
  customFonts.push(spec);
  return spec;
}
