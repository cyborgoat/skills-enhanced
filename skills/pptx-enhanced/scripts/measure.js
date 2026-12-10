// Proportional text measurement for PowerPoint (Calibri / sans-serif + CJK).
// Used for shrink-only overflow protection and accurate vertical flow.

const NARROW = new Set('ijlI1.,;:\'"!|()[]` ');
const WIDE = new Set('mwMW@#%&QOGD');
const CJK_RE = /[\u3000-\u9FFF\uAC00-\uD7AF\uFF00-\uFFEF]/;

/** Strip **bold** markdown markers for width estimation. */
function plainText(str) {
  return String(str ?? '').replace(/\*\*(.+?)\*\*/g, '$1');
}

/** Estimate width of a single character in em units. */
function charEm(ch) {
  if (CJK_RE.test(ch)) return 1.0;
  if (NARROW.has(ch)) return 0.30;
  if (WIDE.has(ch)) return 0.78;
  if (ch >= 'A' && ch <= 'Z') return 0.62;
  return 0.50;
}

/** Estimate single-line text width in inches. */
function measureLineWidth(text, fontSizePt, bold = false) {
  const s = plainText(text);
  let ems = 0;
  for (let i = 0; i < s.length; i++) ems += charEm(s[i]);
  const boldFactor = bold ? 1.07 : 1.0;
  return (ems * fontSizePt * boldFactor) / 72;
}

/** Estimate wrapped line count for a string inside widthIn inches. */
function countLines(text, widthIn, fontSizePt, bold = false) {
  const safeW = Math.max(0.25, widthIn);
  const paragraphs = plainText(text).split('\n');
  let total = 0;
  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      total += 1;
      continue;
    }
    const words = trimmed.split(/\s+/);
    let lineW = 0;
    let lines = 1;
    const spaceW = (0.28 * fontSizePt) / 72;
    for (const word of words) {
      const ww = measureLineWidth(word, fontSizePt, bold);
      if (lineW === 0) {
        if (ww > safeW) {
          lines += Math.floor(ww / safeW);
          lineW = ww % safeW;
        } else {
          lineW = ww;
        }
      } else if (lineW + spaceW + ww <= safeW) {
        lineW += spaceW + ww;
      } else {
        lines += 1;
        if (ww > safeW) {
          lines += Math.floor(ww / safeW);
          lineW = ww % safeW;
        } else {
          lineW = ww;
        }
      }
    }
    total += lines;
  }
  return Math.max(1, total);
}

/** Estimate total height in inches for a list of paragraphs / bullets. */
function measureBlockHeight(items, widthIn, fontSizePt, opts = {}) {
  const lineHeight = opts.lineHeight ?? 1.32;
  const gapPt = opts.gapPt ?? 5;
  const bold = !!opts.bold;
  const list = Array.isArray(items) ? items : [items];
  if (list.length === 0) return 0;

  let totalIn = 0;
  for (let i = 0; i < list.length; i++) {
    const lines = countLines(list[i], widthIn, fontSizePt, bold);
    totalIn += (lines * fontSizePt * lineHeight) / 72;
    if (i < list.length - 1) totalIn += gapPt / 72;
  }
  return totalIn;
}

/**
 * Shrink-only font fitter. Starts at targetSize and steps down by 0.5pt only
 * if the block would exceed heightIn. Never inflates above targetSize.
 */
function fitShrinkOnly(items, widthIn, heightIn, targetSize, minSize, opts = {}) {
  let size = targetSize;
  while (size > minSize && measureBlockHeight(items, widthIn, size, opts) > heightIn) {
    size = Math.round((size - 0.5) * 10) / 10;
  }
  return Math.max(minSize, size);
}

/** Parse **bold** inline markup into PptxGenJS text run objects. */
function parseRichRuns(text, baseOpts = {}) {
  const str = String(text ?? '');
  const parts = str.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
  if (parts.length === 0) return [{ text: '', options: { ...baseOpts } }];
  return parts.map((part) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return { text: part.slice(2, -2), options: { ...baseOpts, bold: true } };
    }
    return { text: part, options: { ...baseOpts } };
  });
}

module.exports = {
  plainText,
  measureLineWidth,
  countLines,
  measureBlockHeight,
  fitShrinkOnly,
  parseRichRuns,
};
