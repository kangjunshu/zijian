import type {
  BroadsheetFormatSpec,
  BroadsheetGridSpec,
  ModuleZone,
  PageBlueprint,
} from '../templates/newspaperSchema';

export interface ColumnTrack {
  index: number;
  xMm: number;
  widthMm: number;
}

export interface PlacedModule {
  id: string;
  kind: ModuleZone['kind'];
  colStart: number;
  colSpan: number;
  xMm: number;
  yMm: number;
  wMm: number;
  hMm: number;
  subCols: number;
  writingMode: 'horizontal-tb' | 'vertical-rl';
  verticalTiers?: number;
  style?: ModuleZone['style'];
}

export interface FlowSlot {
  id: string;
  parentZoneId: string;
  xMm: number;
  yMm: number;
  wMm: number;
  hMm: number;
  colSpan: number;
  writingMode: 'horizontal-tb' | 'vertical-rl';
  isLastInZone: boolean;
}

export interface CollisionIssue {
  aId: string;
  bId: string;
  kind: 'overlap' | 'out-of-bounds';
  message: string;
}

export interface ResolvedPageGeometry {
  usableX: number;
  usableY: number;
  usableW: number;
  usableH: number;
  tracks: ColumnTrack[];
  modules: PlacedModule[];
  flowSlots: FlowSlot[];
  collisions: CollisionIssue[];
}

export function snapToBaseline(valueMm: number, baselineMm: number): number {
  if (!baselineMm || baselineMm <= 0) return valueMm;
  return Math.round(valueMm / baselineMm) * baselineMm;
}

/**
 * Computes exact physical x-offset & width (mm) for every column track,
 * supporting both equal and asymmetric track ratios (e.g. [1.4, 1, 1, 1, 0.8]).
 */
export function computeColumnTracks(
  pageWidthMm: number,
  innerMarginMm: number,
  outerMarginMm: number,
  trackRatios: number[],
  gutterMm: number
): ColumnTrack[] {
  const usableW = Math.max(40, pageWidthMm - innerMarginMm - outerMarginMm);
  const count = Math.max(1, trackRatios.length);
  const totalGutter = Math.max(0, count - 1) * gutterMm;
  const available = Math.max(20, usableW - totalGutter);
  const ratioSum = trackRatios.reduce((s, r) => s + (r > 0 ? r : 1), 0);

  const tracks: ColumnTrack[] = [];
  let cursor = innerMarginMm;
  for (let i = 0; i < count; i++) {
    const r = trackRatios[i] > 0 ? trackRatios[i] : 1;
    const widthMm = (available * r) / ratioSum;
    tracks.push({ index: i, xMm: cursor, widthMm });
    cursor += widthMm + gutterMm;
  }
  return tracks;
}

export function spanBounds(
  tracks: ColumnTrack[],
  colStart: number,
  colSpan: number
): { xMm: number; wMm: number } {
  const start = Math.max(0, Math.min(tracks.length - 1, colStart));
  const end = Math.max(start, Math.min(tracks.length - 1, start + colSpan - 1));
  const xMm = tracks[start].xMm;
  const rightEdge = tracks[end].xMm + tracks[end].widthMm;
  return { xMm, wMm: Math.max(12, rightEdge - xMm) };
}

/**
 * Strict AABB collision & out-of-bounds detector across placed modules.
 * Ignores tiny floating-point rounding tolerances (<= 0.5mm).
 */
export function detectModuleCollisions(
  modules: PlacedModule[],
  pageW: number,
  pageH: number
): CollisionIssue[] {
  const EPS = 0.6;
  const issues: CollisionIssue[] = [];

  for (let i = 0; i < modules.length; i++) {
    const a = modules[i];
    if (
      a.xMm < -EPS ||
      a.yMm < -EPS ||
      a.xMm + a.wMm > pageW + EPS ||
      a.yMm + a.hMm > pageH + EPS
    ) {
      issues.push({
        aId: a.id,
        bId: 'PAGE',
        kind: 'out-of-bounds',
        message: `模块 ${a.id} 越出版面边界`,
      });
    }
    for (let j = i + 1; j < modules.length; j++) {
      const b = modules[j];
      const ox = Math.min(a.xMm + a.wMm, b.xMm + b.wMm) - Math.max(a.xMm, b.xMm);
      const oy = Math.min(a.yMm + a.hMm, b.yMm + b.hMm) - Math.max(a.yMm, b.yMm);
      if (ox > EPS && oy > EPS) {
        issues.push({
          aId: a.id,
          bId: b.id,
          kind: 'overlap',
          message: `模块 ${a.id} 与 ${b.id} 发生碰撞重叠（${ox.toFixed(1)}×${oy.toFixed(1)}mm）`,
        });
      }
    }
  }
  return issues;
}

export interface ResolveBlueprintContext {
  side: 'recto' | 'verso';
  hasImage: boolean;
  hasQuote: boolean;
  hasAuxContent: boolean;
  hasColophon: boolean;
  hasHeadline: boolean;
  isVerticalPage: boolean;
  /** Optional variation index (0 = base blueprint, >=1 = deterministic structural remap) */
  variant?: number;
}

/**
 * Resolves a logical PageBlueprint into exact physical mm coordinates aligned to
 * the newspaper's column tracks & baseline grid.
 *
 * Truthful Content Reclamation:
 * - If a page has no real image, `heroMedia` zones are converted into `textFlow` (never empty boxes!).
 * - If a page has no real pull quote, `pullQuote` zones are converted into `textFlow`.
 * - If a page has no real aux/index content, `auxRail` is converted into `textFlow`.
 */
export function resolvePageBlueprint(
  blueprint: PageBlueprint,
  size: BroadsheetFormatSpec,
  grid: BroadsheetGridSpec,
  ctx: ResolveBlueprintContext
): ResolvedPageGeometry {
  const m = grid.marginsMm;
  const leftMargin = ctx.side === 'recto' ? m.inner : m.outer;
  const rightMargin = ctx.side === 'recto' ? m.outer : m.inner;
  const usableX = leftMargin;
  const usableY = m.top;
  const usableW = Math.max(80, size.widthMm - leftMargin - rightMargin);
  const usableH = Math.max(100, size.heightMm - m.top - m.bottom);

  const tracks = computeColumnTracks(size.widthMm, leftMargin, rightMargin, grid.trackRatios, grid.gutterMm);
  const gapY = Math.max(3.5, Math.min(8, grid.gutterMm * 1.1));
  const v = ctx.variant ?? 0;

  // Optionally mirror non-bar module horizontally for single-page variation
  const mirrorCols = v % 2 === 1;

  const modules: PlacedModule[] = [];
  for (const raw of blueprint.zones) {
    let kind = raw.kind;

    // Reclaim empty media / quote / aux slots so we NEVER render fake filler boxes
    if (kind === 'heroMedia' && !ctx.hasImage) kind = 'textFlow';
    if (kind === 'pullQuote' && !ctx.hasQuote) kind = 'textFlow';
    if (kind === 'auxRail' && !ctx.hasAuxContent) kind = 'textFlow';
    if (kind === 'colophon' && !ctx.hasColophon) kind = 'textFlow';
    if (kind === 'headline' && !ctx.hasHeadline) kind = 'textFlow';

    const colSpan = Math.max(1, Math.min(grid.columns, raw.colSpan));
    let colStart = Math.max(0, Math.min(grid.columns - colSpan, raw.colStart));
    if (mirrorCols && kind !== 'masthead' && kind !== 'folioBar' && colSpan < grid.columns) {
      colStart = grid.columns - colStart - colSpan;
    }

    const { xMm, wMm } = spanBounds(tracks, colStart, colSpan);
    const yStartRaw = usableY + raw.yStart * usableH;
    const yEndRaw = usableY + Math.min(1, raw.yStart + raw.ySpan) * usableH;
    const yMm = yStartRaw;
    const isBottomEdge = raw.yStart + raw.ySpan >= 0.995;
    const hMm = Math.max(
      8,
      yEndRaw - yStartRaw - (isBottomEdge ? 0 : gapY * 0.65)
    );

    modules.push({
      id: raw.id,
      kind,
      colStart,
      colSpan,
      xMm,
      yMm,
      wMm,
      hMm,
      subCols: raw.subCols ?? (kind === 'textFlow' ? colSpan : 1),
      writingMode: raw.writingMode ?? (ctx.isVerticalPage ? 'vertical-rl' : 'horizontal-tb'),
      verticalTiers: raw.verticalTiers,
      style: raw.style,
    });
  }

  // Decompose every `textFlow` module into ordered single-column / tiered FlowSlots
  const flowSlots: FlowSlot[] = [];
  const textZones = modules.filter(m => m.kind === 'textFlow');

  for (const z of textZones) {
    if (z.writingMode === 'vertical-rl') {
      const tiers = Math.max(1, z.verticalTiers ?? 1);
      const tierGap = tiers > 1 ? Math.max(4, grid.gutterMm) : 0;
      const tierH = (z.hMm - tierGap * (tiers - 1)) / tiers;
      for (let t = 0; t < tiers; t++) {
        flowSlots.push({
          id: `${z.id}-tier-${t}`,
          parentZoneId: z.id,
          xMm: z.xMm,
          yMm: z.yMm + t * (tierH + tierGap),
          wMm: z.wMm,
          hMm: Math.max(30, tierH),
          colSpan: z.colSpan,
          writingMode: 'vertical-rl',
          isLastInZone: t === tiers - 1,
        });
      }
    } else {
      const sub = Math.max(1, Math.min(z.subCols || z.colSpan, 12));
      const useOwnTracks = sub !== z.colSpan;
      if (!useOwnTracks) {
        for (let c = 0; c < z.colSpan; c++) {
          const track = tracks[Math.min(tracks.length - 1, z.colStart + c)];
          flowSlots.push({
            id: `${z.id}-c${c}`,
            parentZoneId: z.id,
            xMm: track.xMm,
            yMm: z.yMm,
            wMm: track.widthMm,
            hMm: z.hMm,
            colSpan: 1,
            writingMode: 'horizontal-tb',
            isLastInZone: c === z.colSpan - 1,
          });
        }
      } else {
        const subGap = grid.gutterMm;
        const subW = (z.wMm - subGap * (sub - 1)) / sub;
        for (let c = 0; c < sub; c++) {
          flowSlots.push({
            id: `${z.id}-sc${c}`,
            parentZoneId: z.id,
            xMm: z.xMm + c * (subW + subGap),
            yMm: z.yMm,
            wMm: Math.max(16, subW),
            hMm: z.hMm,
            colSpan: 1,
            writingMode: 'horizontal-tb',
            isLastInZone: c === sub - 1,
          });
        }
      }
    }
  }

  const collisions = detectModuleCollisions(modules, size.widthMm, size.heightMm);

  return {
    usableX,
    usableY,
    usableW,
    usableH,
    tracks,
    modules,
    flowSlots,
    collisions,
  };
}
