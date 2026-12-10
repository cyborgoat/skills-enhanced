// Deterministic inch-based grid and box geometry helpers for 16:9 slides (10" x 5.625").

const { countLines } = require('./measure');

/** Return full safe live area inside margins. */
function liveArea(T) {
  const m = T.mode;
  return {
    x: m.marginX,
    y: m.marginTop,
    w: T.slide.width - 2 * m.marginX,
    h: T.slide.height - m.marginTop - m.marginBottom,
  };
}

/** Compute header height (inches) for a standard content slide. */
function headerHeight(T, data) {
  const live = liveArea(T);
  let h = 0;
  if (data.kicker) h += Math.max(0.22, (T.t.kicker * 1.45) / 72 + 0.06) + 0.02;
  if (data.title) {
    const lines = Math.min(2, countLines(data.title, live.w, T.t.title, true));
    h += (lines * T.t.title * 1.25) / 72 + 0.08;
  }
  if (data.subtitle) {
    h += 0.03 + Math.max(0.24, (T.t.subtitle * 1.4) / 72 + 0.06);
  }
  return h > 0 ? h + 0.14 : 0; // clean breathing room below header
}

/** Return the main body rect below the header and above the footer. */
function bodyArea(T, data) {
  const live = liveArea(T);
  const hh = headerHeight(T, data);
  const footerReserve = 0.24; // always reserve space for subtle slide # / source
  return {
    x: live.x,
    y: live.y + hh,
    w: live.w,
    h: Math.max(1.0, live.h - hh - footerReserve),
  };
}

/** Split a rect horizontally by relative weights with fixed gutter. */
function splitH(box, weights, gutter = 0.22) {
  const total = weights.reduce((a, b) => a + b, 0);
  const availW = box.w - gutter * (weights.length - 1);
  let curX = box.x;
  return weights.map((wt) => {
    const w = (availW * wt) / total;
    const rect = { x: curX, y: box.y, w, h: box.h };
    curX += w + gutter;
    return rect;
  });
}

/** Split a rect vertically by relative weights with fixed gutter. */
function splitV(box, weights, gutter = 0.18) {
  const total = weights.reduce((a, b) => a + b, 0);
  const availH = box.h - gutter * (weights.length - 1);
  let curY = box.y;
  return weights.map((wt) => {
    const h = (availH * wt) / total;
    const rect = { x: box.x, y: curY, w: box.w, h };
    curY += h + gutter;
    return rect;
  });
}

/** Slice a fixed height off the top of a rect, returning [top, rest]. */
function sliceTop(box, topH, gutter = 0.18) {
  const h = Math.min(topH, box.h - gutter - 0.5);
  return [
    { x: box.x, y: box.y, w: box.w, h },
    { x: box.x, y: box.y + h + gutter, w: box.w, h: box.h - h - gutter },
  ];
}

/** Slice a fixed height off the bottom of a rect, returning [rest, bottom]. */
function sliceBottom(box, bottomH, gutter = 0.14) {
  const h = Math.min(bottomH, box.h - gutter - 0.5);
  return [
    { x: box.x, y: box.y, w: box.w, h: box.h - h - gutter },
    { x: box.x, y: box.y + box.h - h, w: box.w, h },
  ];
}

/** Inset a rect by horizontal and vertical padding. */
function inset(box, padX, padY = padX) {
  return {
    x: box.x + padX,
    y: box.y + padY,
    w: Math.max(0.1, box.w - 2 * padX),
    h: Math.max(0.1, box.h - 2 * padY),
  };
}

/** Parse a ratio string like "40/60" or array [40, 60] into numeric weights. */
function parseRatio(ratio, fallback = [50, 50]) {
  if (Array.isArray(ratio) && ratio.length >= 2) return ratio.map(Number);
  if (typeof ratio === 'string' && ratio.includes('/')) {
    const parts = ratio.split('/').map((v) => parseFloat(v.trim())).filter((n) => n > 0);
    if (parts.length >= 2) return parts;
  }
  return fallback;
}

module.exports = {
  liveArea,
  headerHeight,
  bodyArea,
  splitH,
  splitV,
  sliceTop,
  sliceBottom,
  inset,
  parseRatio,
};
