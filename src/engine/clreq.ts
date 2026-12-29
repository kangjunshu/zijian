/**
 * W3C CLREQ (Requirements for Chinese Text Layout) line-breaking & punctuation utilities.
 * Reference: https://www.w3.org/TR/clreq/
 */

// 避头标点（不允许出现在行首）
export const KINSOKU_NO_START = new Set(
  Array.from('，。、；：？！…—·’”」』】》〉）]｝})>.,;:?!%‰°′″℃')
);

// 避尾标点（不允许出现在行尾）
export const KINSOKU_NO_END = new Set(
  Array.from('‘“「『【《〈（[｛({<¥$£€')
);

/**
 * Adjusts a candidate character split offset within `text` so that:
 * 1. Never breaks an ASCII word/URL token in half when avoidable.
 * 2. Never pushes a CLREQ no-start punctuation mark to the start of the next fragment.
 * 3. Never leaves a CLREQ no-end opening mark dangling at the end of the current fragment.
 * 4. Never breaks a Unicode surrogate pair (e.g., rare CJK Extension B glyphs like `𠮷`).
 */
export function adjustBreakOffset(text: string, rawOffset: number, minOffset = 1): number {
  const len = text.length;
  if (rawOffset >= len) return len;
  let offset = Math.max(minOffset, Math.min(rawOffset, len - 1));

  // Avoid splitting surrogate pairs
  if (offset > 0 && offset < len) {
    const prev = text.charCodeAt(offset - 1);
    const curr = text.charCodeAt(offset);
    if (prev >= 0xd800 && prev <= 0xdbff && curr >= 0xdc00 && curr <= 0xdfff) {
      offset -= 1;
    }
  }

  // Pull back if next character is forbidden at line/page start (避头)
  let guard = 0;
  while (offset > minOffset && offset < len && KINSOKU_NO_START.has(text[offset]) && guard < 6) {
    offset -= 1;
    guard++;
  }

  // Pull back if previous character is forbidden at line/page end (避尾)
  guard = 0;
  while (offset > minOffset && KINSOKU_NO_END.has(text[offset - 1]) && guard < 4) {
    offset -= 1;
    guard++;
  }

  // Avoid cutting inside a footnote reference marker like [^fn1]
  const openRef = text.lastIndexOf('[^', offset - 1);
  if (openRef >= minOffset) {
    const closeRef = text.indexOf(']', openRef);
    if (closeRef >= offset) {
      offset = openRef;
    }
  }

  // Avoid cutting short Latin words inside prose (skip ultra-long URLs > 28 chars)
  const isWordChar = (ch: string) => /[A-Za-z0-9_-]/.test(ch);
  if (offset > minOffset && offset < len && isWordChar(text[offset - 1]) && isWordChar(text[offset])) {
    let start = offset - 1;
    while (start > minOffset && isWordChar(text[start - 1])) start--;
    if (offset - start <= 22 && start > minOffset) {
      offset = start;
    }
  }

  // Ensure surrogate safety after pullbacks
  if (offset > 0 && offset < len) {
    const prev = text.charCodeAt(offset - 1);
    const curr = text.charCodeAt(offset);
    if (prev >= 0xd800 && prev <= 0xdbff && curr >= 0xdc00 && curr <= 0xdfff) {
      offset -= 1;
    }
  }

  return Math.max(minOffset, offset);
}

/**
 * Estimates CJK-aware line count for a string at a given characters-per-line width.
 */
export function estimateLines(text: string, charsPerLine: number): number {
  const cpl = Math.max(8, charsPerLine);
  const paras = text.split('\n');
  let lines = 0;
  for (const p of paras) {
    if (!p.length) {
      lines += 1;
      continue;
    }
    let visualWidth = 0;
    for (const ch of p) {
      visualWidth += ch.charCodeAt(0) > 127 ? 1 : 0.56;
    }
    lines += Math.max(1, Math.ceil(visualWidth / cpl));
  }
  return lines;
}
