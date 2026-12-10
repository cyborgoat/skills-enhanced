// Reusable native PptxGenJS components for v3 monochrome-editorial slides.
// All coordinates are in inches. Colors are always passed through hex().

const { hex } = require('./theme');
const { countLines, fitShrinkOnly, parseRichRuns, measureLineWidth } = require('./measure');
const { liveArea, splitH, splitV, inset } = require('./layout');

const arr = (v) => (Array.isArray(v) ? v : v == null ? [] : [v]);

/** Create a slide with the resolved background color. */
function initSlide(pptx, T, bgColor) {
  const slide = pptx.addSlide();
  slide.background = { color: hex(bgColor || T.c.canvas) };
  return slide;
}

/** Add a crisp monochrome action-title header (no divider line, no takeaway banner). */
function addHeader(slide, T, data) {
  const live = liveArea(T);
  let y = live.y;

  if (data.kicker) {
    const h = Math.max(0.22, (T.t.kicker * 1.45) / 72 + 0.06);
    slide.addText(String(data.kicker).toUpperCase(), {
      x: live.x, y, w: live.w, h,
      fontFace: T.font, fontSize: T.t.kicker, bold: true,
      color: hex(T.c.accent), charSpacing: 1.2, margin: 0, valign: 'top',
    });
    y += h + 0.02;
  }

  if (data.title) {
    const lines = Math.min(2, countLines(data.title, live.w, T.t.title, true));
    const h = (lines * T.t.title * 1.25) / 72 + 0.08;
    slide.addText(String(data.title), {
      x: live.x, y, w: live.w, h,
      fontFace: T.font, fontSize: T.t.title, bold: true,
      color: hex(T.c.ink), margin: 0, valign: 'top',
    });
    y += h;
  }

  if (data.subtitle) {
    y += 0.03;
    const h = Math.max(0.24, (T.t.subtitle * 1.4) / 72 + 0.06);
    slide.addText(String(data.subtitle), {
      x: live.x, y, w: live.w, h,
      fontFace: T.font, fontSize: T.t.subtitle,
      color: hex(T.c.inkMuted), margin: 0, valign: 'top',
    });
  }
}

/** Add a quiet bottom footer with optional source and slide number. */
function addFooter(slide, T, data, slideNum, totalSlides, opts = {}) {
  const live = liveArea(T);
  const y = T.slide.height - 0.30;
  const h = 0.20;
  const color = hex(opts.onDark ? T.c.onDarkMuted : T.c.inkSubtle);

  if (data.source) {
    slide.addText(String(data.source), {
      x: live.x, y, w: live.w - 0.8, h,
      fontFace: T.font, fontSize: T.t.footer, color,
      align: 'left', valign: 'middle', margin: 0,
    });
  }

  if (slideNum != null && !opts.hideNumber) {
    const label = totalSlides ? `${slideNum} / ${totalSlides}` : String(slideNum);
    slide.addText(label, {
      x: live.x + live.w - 0.75, y, w: 0.75, h,
      fontFace: T.font, fontSize: T.t.footer, color,
      align: 'right', valign: 'middle', margin: 0,
    });
  }
}

/** Draw an optional bold zone heading and return the remaining rect below it. */
function addZoneHeading(slide, T, box, title, opts = {}) {
  if (!title) return box;
  const fs = opts.fontSize || T.t.heading;
  const h = Math.max(0.26, (fs * 1.4) / 72 + 0.07);
  slide.addText(String(title), {
    x: box.x, y: box.y, w: box.w, h,
    fontFace: T.font, fontSize: fs, bold: true,
    color: hex(opts.color || T.c.ink), margin: 0, valign: 'top',
  });
  const gap = opts.gap ?? 0.06;
  return { x: box.x, y: box.y + h + gap, w: box.w, h: Math.max(0.3, box.h - h - gap) };
}

/** Draw a subtle card container (used only for KPI tiles & discrete cards, never charts/tables). */
function addCardBg(slide, pptx, T, box, opts = {}) {
  const r = Math.min(opts.radius ?? 0.05, Math.min(box.w, box.h) / 2);
  slide.addShape(pptx.ShapeType.roundRect, {
    x: box.x, y: box.y, w: box.w, h: box.h,
    rectRadius: r,
    fill: { color: hex(opts.fill || T.c.surface) },
    line: { color: hex(opts.border || T.c.border), width: opts.borderWidth ?? 0.6 },
  });
}

/** Draw a thin hairline rule (horizontal or vertical). */
function addRule(slide, pptx, x1, y1, x2, y2, color, width = 0.6) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  if (Math.abs(dx) < 1e-4 && Math.abs(dy) < 1e-4) return;
  slide.addShape(pptx.ShapeType.line, {
    x: Math.min(x1, x2), y: Math.min(y1, y2),
    w: Math.abs(dx), h: Math.abs(dy),
    flipH: dx < 0, flipV: dy < 0,
    line: { color: hex(color), width },
  });
}

/** Shrink-only bullet list with **bold** inline support. */
function addBullets(slide, T, box, items, opts = {}) {
  const list = arr(items).map(String).filter((s) => s.trim().length > 0);
  if (list.length === 0) return;

  const target = opts.fontSize || T.t.body;
  const min = opts.minFontSize || T.t.bodyMin;
  const lh = T.mode.lineHeight;
  const gapPt = opts.gapPt ?? T.mode.bulletGapPt;
  const fs = fitShrinkOnly(list, box.w - 0.18, box.h, target, min, { lineHeight: lh, gapPt });

  const color = hex(opts.color || T.c.ink);
  const runs = [];
  list.forEach((item, idx) => {
    const parts = parseRichRuns(item, { fontFace: T.font, fontSize: fs, color });
    parts.forEach((p, pi) => {
      const o = { ...p.options };
      if (pi === 0) {
        o.bullet = opts.numbered ? { type: 'number' } : { code: '2022', indent: 10 };
        o.paraSpaceAfter = idx < list.length - 1 ? gapPt : 0;
        o.lineSpacingMultiple = lh;
      }
      if (pi === parts.length - 1 && idx < list.length - 1) {
        o.breakLine = true;
      }
      runs.push({ text: p.text, options: o });
    });
  });

  slide.addText(runs, {
    x: box.x, y: box.y, w: box.w, h: box.h,
    valign: opts.valign || 'top', margin: 0,
  });
}

/** Shrink-only paragraphs with **bold** inline support. */
function addParagraphs(slide, T, box, text, opts = {}) {
  const paras = arr(text).map(String).filter((s) => s.trim().length > 0);
  if (paras.length === 0) return;

  const target = opts.fontSize || T.t.body;
  const min = opts.minFontSize || T.t.bodyMin;
  const lh = T.mode.lineHeight;
  const gapPt = opts.gapPt ?? (T.mode.bulletGapPt + 2);
  const fs = fitShrinkOnly(paras, box.w, box.h, target, min, { lineHeight: lh, gapPt });

  const color = hex(opts.color || T.c.ink);
  const runs = [];
  paras.forEach((para, idx) => {
    const parts = parseRichRuns(para, { fontFace: T.font, fontSize: fs, color });
    parts.forEach((p, pi) => {
      const o = { ...p.options };
      if (pi === 0) {
        o.paraSpaceAfter = idx < paras.length - 1 ? gapPt : 0;
        o.lineSpacingMultiple = lh;
      }
      if (pi === parts.length - 1 && idx < paras.length - 1) {
        o.breakLine = true;
      }
      runs.push({ text: p.text, options: o });
    });
  });

  slide.addText(runs, {
    x: box.x, y: box.y, w: box.w, h: box.h,
    valign: opts.valign || 'top', margin: 0,
  });
}

/** Resolve semantic delta tone color. */
function deltaColor(T, stat) {
  if (stat.tone === 'positive') return T.c.positive;
  if (stat.tone === 'negative') return T.c.negative;
  if (stat.tone === 'caution') return T.c.caution;
  const d = String(stat.delta || '').trim();
  if (d.startsWith('+')) return T.c.positive;
  if (d.startsWith('-')) return T.c.negative;
  return T.c.inkMuted;
}

/** Compact monochrome KPI tile with subtle hairline border. */
function addKpiTile(slide, pptx, T, box, stat, opts = {}) {
  addCardBg(slide, pptx, T, box, {
    fill: opts.highlight ? T.c.accentSoft : T.c.surface,
    border: opts.highlight ? T.c.accent : T.c.border,
    borderWidth: opts.highlight ? 0.9 : 0.6,
  });

  const inner = inset(box, 0.14, 0.10);
  const labelH = 0.18;
  const deltaH = stat.delta ? 0.18 : 0;
  const valH = Math.max(0.28, inner.h - labelH - deltaH);

  slide.addText(String(stat.label || '').toUpperCase(), {
    x: inner.x, y: inner.y, w: inner.w, h: labelH,
    fontFace: T.font, fontSize: T.t.kpiLabel, bold: true,
    color: hex(T.c.inkMuted), charSpacing: 0.6, margin: 0, valign: 'top',
  });

  // Shrink KPI value only if it's wider than tile
  let valFs = opts.valueSize || T.t.kpi;
  while (valFs > 14 && measureLineWidth(String(stat.value ?? ''), valFs, true) > inner.w) {
    valFs -= 1;
  }
  slide.addText(String(stat.value ?? ''), {
    x: inner.x, y: inner.y + labelH, w: inner.w, h: valH,
    fontFace: T.font, fontSize: valFs, bold: true,
    color: hex(opts.highlight ? T.c.accent : T.c.ink), margin: 0, valign: 'middle',
  });

  if (stat.delta) {
    slide.addText(String(stat.delta), {
      x: inner.x, y: inner.y + inner.h - deltaH, w: inner.w, h: deltaH,
      fontFace: T.font, fontSize: T.t.caption, bold: true,
      color: hex(deltaColor(T, stat)), margin: 0, valign: 'bottom',
    });
  }
}

/** Understated callout bar: soft neutral surface + thin left accent stripe. */
function addCallout(slide, pptx, T, box, spec) {
  slide.addShape(pptx.ShapeType.rect, {
    x: box.x, y: box.y, w: box.w, h: box.h,
    fill: { color: hex(T.c.surface) },
    line: { color: hex(T.c.border), width: 0.5 },
  });
  slide.addShape(pptx.ShapeType.rect, {
    x: box.x, y: box.y, w: 0.045, h: box.h,
    fill: { color: hex(T.c.accent) },
    line: { type: 'none' },
  });

  const inner = { x: box.x + 0.14, y: box.y + 0.05, w: box.w - 0.24, h: box.h - 0.10 };
  const runs = [];
  if (spec.label) {
    runs.push({
      text: `${String(spec.label).toUpperCase()}   `,
      options: { fontFace: T.font, fontSize: T.t.caption, bold: true, color: hex(T.c.accent) },
    });
  }
  const textParts = parseRichRuns(spec.text || '', {
    fontFace: T.font, fontSize: T.t.body - 1, color: hex(T.c.ink),
  });
  runs.push(...textParts);

  slide.addText(runs, {
    x: inner.x, y: inner.y, w: inner.w, h: inner.h,
    valign: 'middle', margin: 0,
  });
}

/** Swiss-minimalist native table: horizontal hairlines only, light neutral header. */
function addTable(slide, pptx, T, box, spec) {
  const headers = spec.columns || spec.header || [];
  const rawRows = spec.rows || [];
  if (headers.length === 0) return;

  const nCols = headers.length;
  const align = spec.align || headers.map((_, i) => (i === 0 ? 'left' : 'right'));
  const hl = spec.highlightCol;

  const weights = spec.colW || headers.map((_, i) => (i === 0 ? 1.8 : 1));
  const wSum = weights.reduce((a, b) => a + b, 0);
  const colW = weights.map((w) => (w / wSum) * box.w);

  const toneMap = {
    positive: { fill: T.c.positiveSoft, color: T.c.positive },
    caution: { fill: T.c.cautionSoft, color: T.c.caution },
    negative: { fill: T.c.negativeSoft, color: T.c.negative },
    accent: { fill: T.c.accentSoft, color: T.c.accent },
  };

  const borderLight = { type: 'solid', pt: 0.5, color: hex(T.c.border) };
  const borderHead = { type: 'solid', pt: 1.0, color: hex(T.c.borderStrong) };
  const borderNone = { type: 'none' };

  const headRow = headers.map((h, ci) => ({
    text: String(h),
    options: {
      bold: true,
      align: align[ci] || 'left',
      color: hex(ci === hl ? T.c.accent : T.c.ink),
      fill: { color: hex(ci === hl ? T.c.accentSoft : T.c.surfaceAlt) },
      border: [borderNone, borderNone, borderHead, borderNone],
    },
  }));

  const bodyRows = rawRows.map((r) => {
    if (r && !Array.isArray(r) && r.group) {
      return [{
        text: String(r.group).toUpperCase(),
        options: {
          colspan: nCols, bold: true, align: 'left',
          color: hex(T.c.inkMuted),
          fill: { color: hex(T.c.surface) },
          border: [borderLight, borderNone, borderLight, borderNone],
        },
      }];
    }
    return r.map((cellVal, ci) => {
      const o = {
        align: align[ci] || 'left',
        bold: ci === 0 && spec.firstColBold !== false,
        color: hex(T.c.ink),
        border: [borderNone, borderNone, borderLight, borderNone],
      };
      if (ci === hl) o.fill = { color: hex(T.c.accentSoft) };

      let text = cellVal;
      if (cellVal && typeof cellVal === 'object') {
        text = cellVal.text;
        if (cellVal.tone && toneMap[cellVal.tone]) {
          o.fill = { color: hex(toneMap[cellVal.tone].fill) };
          o.color = hex(toneMap[cellVal.tone].color);
          o.bold = cellVal.bold ?? true;
        }
        if (cellVal.fill) o.fill = { color: hex(cellVal.fill) };
        if (cellVal.color) o.color = hex(cellVal.color);
        if (cellVal.bold != null) o.bold = cellVal.bold;
      }
      if (text === true) {
        text = '●';
        o.color = hex(T.c.accent);
        o.bold = false;
      } else if (text === false || text === '-') {
        text = '–';
        o.color = hex(T.c.inkSubtle);
        o.bold = false;
      }
      return { text: String(text ?? ''), options: o };
    });
  });

  const allRows = [headRow, ...bodyRows];

  // Shrink-only font sizing so the table stays comfortably inside box.h
  const targetFs = spec.fontSize || T.t.table;
  const minFs = T.t.tableMin;
  const calcRowHeights = (fs) => {
    const minRowH = Math.min(0.34, Math.max(0.22, (fs * 1.65) / 72 + 0.08));
    return allRows.map((row, ri) => {
      if (row[0] && row[0].options && row[0].options.colspan) {
        return Math.max(0.22, (fs * 1.5) / 72 + 0.06);
      }
      let maxLines = 1;
      row.forEach((cell, ci) => {
        const w = Math.max(0.25, colW[ci] - 0.14);
        const lines = countLines(cell.text, w, fs, !!cell.options.bold);
        if (lines > maxLines) maxLines = lines;
      });
      const needed = (maxLines * fs * 1.24) / 72 + (ri === 0 ? 0.11 : 0.09);
      return Math.max(minRowH, needed);
    });
  };

  let fs = targetFs;
  let rowH = calcRowHeights(fs);
  while (rowH.reduce((a, b) => a + b, 0) > box.h && fs > minFs) {
    fs = Math.round((fs - 0.5) * 10) / 10;
    rowH = calcRowHeights(fs);
  }

  // If total height is still slightly taller than box.h, cap row heights proportionally
  const totalH = rowH.reduce((a, b) => a + b, 0);
  if (totalH > box.h) {
    const scale = box.h / totalH;
    rowH = rowH.map((h) => Math.max(0.18, h * scale));
  }

  slide.addTable(allRows, {
    x: box.x, y: box.y, w: box.w,
    colW, rowH,
    fontFace: T.font, fontSize: fs,
    valign: 'middle',
    margin: [0.02, 0.06, 0.02, 0.06],
  });
}

/** Borderless native PptxGenJS chart with monochrome-first palette. */
function addChart(slide, pptx, T, box, spec) {
  const typeMap = {
    bar: 'BAR', hbar: 'BAR', line: 'LINE', area: 'AREA',
    pie: 'PIE', doughnut: 'DOUGHNUT', radar: 'RADAR',
  };
  const type = spec.type || 'bar';
  const chartType = pptx.charts[typeMap[type]];
  if (!chartType) throw new Error(`Unknown chart type "${type}"`);

  const series = (spec.series || []).map((s) => ({
    name: s.name || '',
    labels: spec.labels || [],
    values: s.values || [],
  }));
  const multi = series.length > 1;
  const round = type === 'pie' || type === 'doughnut';
  const fs = T.t.chart;
  const palette = T.c.chart.map(hex);

  const opts = {
    x: box.x, y: box.y, w: box.w, h: box.h,
    chartColors: round ? palette.slice(0, (spec.labels || []).length) : palette.slice(0, series.length),
    catAxisLabelFontSize: fs,
    valAxisLabelFontSize: fs,
    catAxisLabelFontFace: T.font,
    valAxisLabelFontFace: T.font,
    catAxisLabelColor: hex(T.c.inkMuted),
    valAxisLabelColor: hex(T.c.inkMuted),
    catAxisLineColor: hex(T.c.borderStrong),
    valAxisLineShow: false,
    valGridLine: { color: hex(T.c.border), size: 0.5 },
    catGridLine: { style: 'none' },
    showLegend: spec.showLegend ?? (multi || round),
    legendPos: round ? 'r' : 't',
    legendFontSize: fs,
    legendFontFace: T.font,
    legendColor: hex(T.c.inkMuted),
    dataLabelFontSize: fs,
    dataLabelFontFace: T.font,
    dataLabelColor: hex(T.c.ink),
    showTitle: !!spec.title,
    title: spec.title || '',
    titleFontSize: fs + 1.5,
    titleColor: hex(T.c.ink),
    titleFontFace: T.font,
  };

  if (type === 'bar' || type === 'hbar') {
    opts.barDir = type === 'hbar' ? 'bar' : 'col';
    opts.barGapWidthPct = 65;
  }
  if (type === 'line') {
    opts.lineSize = 2.0;
    opts.lineDataSymbolSize = 5;
  }
  if (type === 'radar') {
    opts.radarStyle = 'marker';
    opts.catGridLine = { color: hex(T.c.border), size: 0.5 };
    opts.showValue = false;
  }
  if (round) {
    opts.showPercent = true;
    opts.showValue = false;
    opts.dataLabelColor = hex(T.c.onDark);
    opts.dataLabelFontBold = true;
  } else if (!multi && type !== 'radar' && spec.dataLabels !== false) {
    opts.showValue = true;
    opts.dataLabelPosition = type === 'line' ? 't' : 'outEnd';
  }

  if (spec.xTitle) {
    opts.showCatAxisTitle = true;
    opts.catAxisTitle = spec.xTitle;
    opts.catAxisTitleFontSize = fs;
    opts.catAxisTitleColor = hex(T.c.inkMuted);
  }
  if (spec.yTitle) {
    opts.showValAxisTitle = true;
    opts.valAxisTitle = spec.yTitle;
    opts.valAxisTitleFontSize = fs;
    opts.valAxisTitleColor = hex(T.c.inkMuted);
  }
  if (spec.min != null) opts.valAxisMinVal = spec.min;
  if (spec.max != null) opts.valAxisMaxVal = spec.max;

  slide.addChart(chartType, series, opts);
}

/** Matte dark code block with monospace typography. */
function addCode(slide, pptx, T, box, code) {
  const lines = Array.isArray(code) ? code : String(code ?? '').split('\n');
  const r = Math.min(0.06, Math.min(box.w, box.h) / 2);
  slide.addShape(pptx.ShapeType.roundRect, {
    x: box.x, y: box.y, w: box.w, h: box.h,
    rectRadius: r,
    fill: { color: hex(T.c.darkBg) },
    line: { color: hex(T.c.darkBg), width: 0 },
  });

  const inner = inset(box, 0.16, 0.14);
  let fs = T.t.code;
  while (fs > 7.5 && (lines.length * fs * 1.35) / 72 > inner.h) {
    fs = Math.round((fs - 0.5) * 10) / 10;
  }

  slide.addText(lines.join('\n'), {
    x: inner.x, y: inner.y, w: inner.w, h: inner.h,
    fontFace: T.monoFont, fontSize: fs,
    color: hex(T.c.onDark), valign: 'top', margin: 0,
    lineSpacingMultiple: 1.32,
  });
}

/** Clean horizontal bar scorecard (native shapes). */
function addScorecard(slide, pptx, T, box, spec) {
  const items = spec.items || [];
  if (items.length === 0) return;
  const max = spec.max || 5;
  const rowH = Math.min(0.38, box.h / items.length);
  const totalH = rowH * items.length;
  const startY = box.y + (box.h - totalH) / 2;

  const labelW = box.w * 0.40;
  const valW = 0.45;
  const barW = Math.max(0.4, box.w - labelW - valW - 0.16);
  const fs = Math.min(T.t.body - 1, 10);

  items.forEach((it, idx) => {
    const y = startY + idx * rowH;
    const bh = Math.min(0.11, rowH * 0.36);
    const ratio = Math.max(0, Math.min(1, Number(it.score || 0) / Number(it.max || max)));
    const barColor = it.highlight ? T.c.accent : T.c.ink;

    slide.addText(String(it.name || ''), {
      x: box.x, y, w: labelW, h: rowH,
      fontFace: T.font, fontSize: fs, color: hex(T.c.ink),
      align: 'left', valign: 'middle', margin: 0,
    });

    slide.addShape(pptx.ShapeType.rect, {
      x: box.x + labelW + 0.08, y: y + (rowH - bh) / 2, w: barW, h: bh,
      fill: { color: hex(T.c.surfaceAlt) }, line: { type: 'none' },
    });

    if (ratio > 0) {
      slide.addShape(pptx.ShapeType.rect, {
        x: box.x + labelW + 0.08, y: y + (rowH - bh) / 2, w: Math.max(0.03, barW * ratio), h: bh,
        fill: { color: hex(barColor) }, line: { type: 'none' },
      });
    }

    slide.addText(String(it.score ?? ''), {
      x: box.x + box.w - valW, y, w: valW, h: rowH,
      fontFace: T.font, fontSize: fs, bold: true, color: hex(T.c.ink),
      align: 'right', valign: 'middle', margin: 0,
    });
  });
}

/** Simple native diagram renderer: layered architecture or linear flow. */
function addSimpleDiagram(slide, pptx, T, box, spec) {
  const kind = spec.kind || 'architecture';

  if (kind === 'architecture') {
    const layers = spec.layers || [];
    if (layers.length === 0) return;
    const layerRects = splitV(box, layers.map(() => 1), 0.12);

    layers.forEach((layer, li) => {
      const lr = layerRects[li];
      addCardBg(slide, pptx, T, lr, { fill: T.c.surface, border: T.c.border, radius: 0.04 });
      const labelW = Math.min(1.45, lr.w * 0.22);
      slide.addText(String(layer.name || '').toUpperCase(), {
        x: lr.x + 0.12, y: lr.y + 0.06, w: labelW - 0.16, h: lr.h - 0.12,
        fontFace: T.font, fontSize: T.t.caption, bold: true,
        color: hex(T.c.inkMuted), valign: 'middle', align: 'left', margin: 0,
      });

      const nodes = layer.nodes || [];
      if (nodes.length > 0) {
        const nodeZone = { x: lr.x + labelW, y: lr.y + 0.10, w: lr.w - labelW - 0.12, h: lr.h - 0.20 };
        const nRects = splitH(nodeZone, nodes.map(() => 1), 0.12);
        nodes.forEach((nd, ni) => {
          const item = typeof nd === 'string' ? { label: nd } : nd;
          const nr = nRects[ni];
          const isAccent = !!item.highlight;
          addCardBg(slide, pptx, T, nr, {
            fill: isAccent ? T.c.accentSoft : T.c.canvas,
            border: isAccent ? T.c.accent : T.c.borderStrong,
            borderWidth: isAccent ? 0.9 : 0.6,
            radius: 0.04,
          });
          const runs = [{
            text: String(item.label || ''),
            options: { fontFace: T.font, fontSize: T.t.body - 1.5, bold: true, color: hex(isAccent ? T.c.accent : T.c.ink), breakLine: !!item.sub },
          }];
          if (item.sub) {
            runs.push({
              text: String(item.sub),
              options: { fontFace: T.font, fontSize: T.t.caption - 0.5, color: hex(T.c.inkMuted) },
            });
          }
          slide.addText(runs, {
            x: nr.x + 0.06, y: nr.y + 0.04, w: nr.w - 0.12, h: nr.h - 0.08,
            align: 'center', valign: 'middle', margin: 0,
          });
        });
      }

      // Subtle downward connector between adjacent layers
      if (li < layers.length - 1) {
        const cx = lr.x + lr.w / 2;
        const y1 = lr.y + lr.h;
        const y2 = layerRects[li + 1].y;
        slide.addShape(pptx.ShapeType.line, {
          x: cx, y: y1, w: 0, h: Math.max(0.02, y2 - y1),
          line: { color: hex(T.c.borderStrong), width: 1.0, endArrowType: 'triangle' },
        });
      }
    });
    return;
  }

  // Linear flow (horizontal)
  const nodes = spec.nodes || [];
  if (nodes.length === 0) return;
  const arrowGap = 0.24;
  const nodeH = Math.min(1.15, box.h * 0.55);
  const nodeY = box.y + (box.h - nodeH) / 2;
  const rects = splitH({ x: box.x, y: nodeY, w: box.w, h: nodeH }, nodes.map(() => 1), arrowGap);

  nodes.forEach((nd, i) => {
    const item = typeof nd === 'string' ? { label: nd } : nd;
    const r = rects[i];
    const isAccent = !!item.highlight;
    addCardBg(slide, pptx, T, r, {
      fill: isAccent ? T.c.accentSoft : T.c.surface,
      border: isAccent ? T.c.accent : T.c.borderStrong,
      borderWidth: isAccent ? 1.0 : 0.7,
      radius: 0.05,
    });
    const runs = [{
      text: String(item.label || ''),
      options: { fontFace: T.font, fontSize: T.t.body - 1, bold: true, color: hex(isAccent ? T.c.accent : T.c.ink), breakLine: !!item.sub },
    }];
    if (item.sub) {
      runs.push({
        text: String(item.sub),
        options: { fontFace: T.font, fontSize: T.t.caption, color: hex(T.c.inkMuted) },
      });
    }
    slide.addText(runs, {
      x: r.x + 0.08, y: r.y + 0.06, w: r.w - 0.16, h: r.h - 0.12,
      align: 'center', valign: 'middle', margin: 0,
    });

    if (i < nodes.length - 1) {
      const x1 = r.x + r.w + 0.03;
      const x2 = rects[i + 1].x - 0.03;
      const cy = nodeY + nodeH / 2;
      slide.addShape(pptx.ShapeType.line, {
        x: x1, y: cy, w: Math.max(0.04, x2 - x1), h: 0,
        line: { color: hex(T.c.inkSubtle), width: 1.0, endArrowType: 'triangle' },
      });
    }
  });
}

/** Unified block renderer for `split` and `diagram` zones. */
async function renderBlock(slide, pptx, T, box, block, env) {
  if (!block) return;
  const kind = block.kind || (block.items ? 'bullets' : block.text ? 'text' : block.chart ? 'chart' : block.rows ? 'table' : block.code ? 'code' : block.mermaid || block.layers || block.nodes ? 'diagram' : block.path ? 'image' : 'text');
  const inner = addZoneHeading(slide, T, box, block.title);

  switch (kind) {
    case 'bullets':
      addBullets(slide, T, inner, block.items, { numbered: block.numbered });
      break;
    case 'text':
      addParagraphs(slide, T, inner, block.text);
      break;
    case 'table':
      addTable(slide, pptx, T, inner, block.table || block);
      break;
    case 'chart':
      addChart(slide, pptx, T, inner, block.chart || block);
      break;
    case 'code':
      addCode(slide, pptx, T, inner, block.code);
      break;
    case 'scorecard':
      addScorecard(slide, pptx, T, inner, block);
      break;
    case 'stats': {
      const stats = arr(block.stats);
      if (stats.length === 0) break;
      const tileRects = splitV(inner, stats.map(() => 1), 0.12);
      stats.forEach((s, i) => addKpiTile(slide, pptx, T, tileRects[i], s, { valueSize: Math.min(20, T.t.kpi - 2) }));
      break;
    }
    case 'callout':
      addCallout(slide, pptx, T, inner, block);
      break;
    case 'image':
      await env.addImage(slide, inner, block.path, block.fit || 'contain');
      break;
    case 'diagram': {
      const dg = block.diagram || block;
      if (dg.mermaid) {
        await env.addMermaid(slide, inner, dg.mermaid, T);
      } else {
        addSimpleDiagram(slide, pptx, T, inner, dg);
      }
      break;
    }
    default:
      throw new Error(`Unknown block kind "${kind}"`);
  }
}

module.exports = {
  initSlide,
  addHeader,
  addFooter,
  addZoneHeading,
  addCardBg,
  addRule,
  addBullets,
  addParagraphs,
  addKpiTile,
  addCallout,
  addTable,
  addChart,
  addCode,
  addScorecard,
  addSimpleDiagram,
  renderBlock,
};
