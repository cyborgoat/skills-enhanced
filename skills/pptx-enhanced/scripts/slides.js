// 10 canonical slide renderers for pptx-enhanced v3 (pure PptxGenJS).
// Each renderer: async (pptx, T, data, meta, env) => slide

const { hex } = require('./theme');
const { liveArea, bodyArea, splitH, splitV, sliceTop, sliceBottom, inset, parseRatio } = require('./layout');
const { countLines } = require('./measure');
const {
  initSlide, addHeader, addFooter, addZoneHeading, addCardBg, addRule,
  addBullets, addParagraphs, addKpiTile, addCallout, addTable, addChart,
  addSimpleDiagram, renderBlock,
} = require('./components');

const arr = (v) => (Array.isArray(v) ? v : v == null ? [] : [v]);

const SLIDES = {};

/** 1. title — Minimalist editorial cover */
SLIDES.title = async (pptx, T, d) => {
  const slide = initSlide(pptx, T, T.c.canvas);
  const live = liveArea(T);
  const highlights = arr(d.highlights).slice(0, 4);
  const hasRail = highlights.length > 0;
  const mainW = hasRail ? live.w * 0.66 : live.w * 0.85;

  // Thin vertical accent rule on far left
  slide.addShape(pptx.ShapeType.rect, {
    x: live.x, y: 1.55, w: 0.045, h: 1.95,
    fill: { color: hex(T.c.accent) }, line: { type: 'none' },
  });

  const textX = live.x + 0.22;
  const textW = mainW - 0.22;
  let y = 1.52;

  if (d.kicker) {
    slide.addText(String(d.kicker).toUpperCase(), {
      x: textX, y, w: textW, h: 0.22,
      fontFace: T.font, fontSize: T.t.kicker, bold: true,
      color: hex(T.c.accent), charSpacing: 1.4, margin: 0, valign: 'top',
    });
    y += 0.28;
  }

  const titleLines = Math.min(3, countLines(d.title || '', textW, T.t.hero, true));
  const titleH = (titleLines * T.t.hero * 1.18) / 72;
  slide.addText(String(d.title || ''), {
    x: textX, y, w: textW, h: titleH,
    fontFace: T.font, fontSize: T.t.hero, bold: true,
    color: hex(T.c.ink), margin: 0, valign: 'top',
  });
  y += titleH + 0.16;

  if (d.subtitle) {
    slide.addText(String(d.subtitle), {
      x: textX, y, w: textW, h: 0.45,
      fontFace: T.font, fontSize: T.t.heading,
      color: hex(T.c.inkMuted), margin: 0, valign: 'top',
    });
  }

  if (d.meta) {
    slide.addText(String(d.meta), {
      x: textX, y: T.slide.height - 0.65, w: textW, h: 0.24,
      fontFace: T.font, fontSize: T.t.caption + 0.5,
      color: hex(T.c.inkSubtle), margin: 0, valign: 'bottom',
    });
  }

  if (hasRail) {
    const railX = live.x + live.w * 0.70;
    const railW = live.w * 0.30;
    addRule(slide, pptx, railX - 0.18, 1.35, railX - 0.18, 4.35, T.c.border, 0.75);

    const rowH = Math.min(0.75, 2.8 / highlights.length);
    let ry = 1.55;
    highlights.forEach((item) => {
      slide.addText(String(item.label || '').toUpperCase(), {
        x: railX, y: ry, w: railW, h: 0.18,
        fontFace: T.font, fontSize: T.t.kicker, bold: true,
        color: hex(T.c.inkSubtle), charSpacing: 1.0, margin: 0,
      });
      slide.addText(String(item.text || ''), {
        x: railX, y: ry + 0.19, w: railW, h: rowH - 0.22,
        fontFace: T.font, fontSize: T.t.body, color: hex(T.c.ink),
        margin: 0, valign: 'top',
      });
      ry += rowH + 0.08;
    });
  }

  return slide;
};

/** 2. section — Matte dark monochrome divider */
SLIDES.section = async (pptx, T, d) => {
  const slide = initSlide(pptx, T, T.c.darkBg);
  const live = liveArea(T);

  if (d.number != null) {
    slide.addText(String(d.number).padStart(2, '0'), {
      x: live.x, y: 1.75, w: 1.2, h: 0.5,
      fontFace: T.font, fontSize: 14, bold: true,
      color: hex(T.c.accent), charSpacing: 2.0, margin: 0,
    });
  }

  const y = d.number != null ? 2.22 : 2.05;
  const titleW = live.w * 0.85;
  const titleLines = Math.min(2, countLines(d.title || '', titleW, T.t.section, true));
  const titleH = (titleLines * T.t.section * 1.25) / 72 + 0.12;
  slide.addText(String(d.title || ''), {
    x: live.x, y, w: titleW, h: titleH,
    fontFace: T.font, fontSize: T.t.section, bold: true,
    color: hex(T.c.onDark), margin: 0, valign: 'top',
  });

  if (d.subtitle) {
    slide.addText(String(d.subtitle), {
      x: live.x, y: y + titleH + 0.12, w: live.w * 0.78, h: 0.45,
      fontFace: T.font, fontSize: T.t.heading - 0.5,
      color: hex(T.c.onDarkMuted), margin: 0, valign: 'top',
    });
  }

  // Quiet hairline accent near bottom
  addRule(slide, pptx, live.x, T.slide.height - 0.65, live.x + 1.2, T.slide.height - 0.65, T.c.accent, 1.5);
  return slide;
};

/** 3. narrative — Single-message bullets or numbered items + optional side rail */
SLIDES.narrative = async (pptx, T, d, meta) => {
  const slide = initSlide(pptx, T);
  addHeader(slide, T, d);
  let body = bodyArea(T, d);

  if (d.callout) {
    const [top, bottom] = sliceBottom(body, 0.48, 0.14);
    body = top;
    addCallout(slide, pptx, T, bottom, d.callout);
  }

  const hasAside = !!(d.aside && (d.aside.items || d.aside.text || d.aside.stats));
  const [mainBox, asideBox] = hasAside ? splitH(body, [64, 36], T.mode.gutter + 0.08) : [body, null];

  if (d.rows && Array.isArray(d.rows)) {
    // Structured numbered rows (e.g., agenda or key findings)
    const rows = d.rows;
    const rects = splitV(mainBox, rows.map(() => 1), 0.10);
    rows.forEach((r, i) => {
      const item = typeof r === 'string' ? { title: r } : r;
      const box = rects[i];
      if (i > 0) addRule(slide, pptx, box.x, box.y - 0.05, box.x + box.w, box.y - 0.05, T.c.border, 0.5);

      const numW = 0.36;
      const statW = item.stat ? 1.35 : 0;
      const contentW = box.w - numW - statW - (statW ? 0.16 : 0);

      slide.addText(String(i + 1).padStart(2, '0'), {
        x: box.x, y: box.y + 0.04, w: numW, h: 0.24,
        fontFace: T.font, fontSize: T.t.caption + 0.5, bold: true,
        color: hex(T.c.accent), margin: 0, valign: 'top',
      });

      const titleH = 0.24;
      slide.addText(String(item.title || ''), {
        x: box.x + numW, y: box.y + 0.02, w: contentW, h: titleH,
        fontFace: T.font, fontSize: T.t.heading - 0.5, bold: true,
        color: hex(T.c.ink), margin: 0, valign: 'top',
      });

      if (item.text) {
        addParagraphs(slide, T, {
          x: box.x + numW, y: box.y + titleH + 0.02, w: contentW, h: Math.max(0.2, box.h - titleH - 0.04),
        }, item.text, { fontSize: T.t.body - 0.5, color: T.c.inkMuted });
      }

      if (item.stat) {
        const sx = box.x + box.w - statW;
        slide.addText(String(item.stat.value || ''), {
          x: sx, y: box.y + 0.02, w: statW, h: 0.32,
          fontFace: T.font, fontSize: T.t.kpi - 6, bold: true,
          color: hex(T.c.ink), align: 'right', margin: 0, valign: 'top',
        });
        if (item.stat.label) {
          slide.addText(String(item.stat.label), {
            x: sx, y: box.y + 0.34, w: statW, h: 0.20,
            fontFace: T.font, fontSize: T.t.caption,
            color: hex(T.c.inkSubtle), align: 'right', margin: 0, valign: 'top',
          });
        }
      }
    });
  } else if (d.bullets) {
    addBullets(slide, T, mainBox, d.bullets, { numbered: d.numbered });
  } else if (d.text) {
    addParagraphs(slide, T, mainBox, d.text);
  }

  if (hasAside && asideBox) {
    addCardBg(slide, pptx, T, asideBox);
    const inner = inset(asideBox, T.mode.cardPadX, T.mode.cardPadY);
    const content = addZoneHeading(slide, T, inner, d.aside.title);
    if (d.aside.stats) {
      const sRects = splitV(content, d.aside.stats.map(() => 1), 0.10);
      d.aside.stats.forEach((s, i) => addKpiTile(slide, pptx, T, sRects[i], s, { valueSize: 18 }));
    } else if (d.aside.items) {
      addBullets(slide, T, content, d.aside.items, { fontSize: T.t.body - 1 });
    } else if (d.aside.text) {
      addParagraphs(slide, T, content, d.aside.text, { fontSize: T.t.body - 1 });
    }
  }

  addFooter(slide, T, d, meta.num, meta.total);
  return slide;
};

/** 4. columns — 2-4 clean columns (hairline | card | compare) */
SLIDES.columns = async (pptx, T, d, meta) => {
  const slide = initSlide(pptx, T);
  addHeader(slide, T, d);
  let body = bodyArea(T, d);

  if (d.callout) {
    const [top, bottom] = sliceBottom(body, 0.46, 0.14);
    body = top;
    addCallout(slide, pptx, T, bottom, d.callout);
  }

  const cols = arr(d.columns).slice(0, 4);
  if (cols.length === 0) {
    addFooter(slide, T, d, meta.num, meta.total);
    return slide;
  }

  const style = d.style || 'hairline'; // 'hairline' (borderless default) | 'card'
  const gutter = style === 'hairline' ? 0.34 : T.mode.gutter;
  const rects = splitH(body, cols.map(() => 1), gutter);

  cols.forEach((col, i) => {
    const r = rects[i];
    let inner = r;

    if (style === 'card' || col.highlight) {
      addCardBg(slide, pptx, T, r, {
        fill: col.highlight ? T.c.accentSoft : T.c.surface,
        border: col.highlight ? T.c.accent : T.c.border,
        borderWidth: col.highlight ? 0.9 : 0.6,
      });
      inner = inset(r, T.mode.cardPadX, T.mode.cardPadY);
    } else if (i > 0) {
      const ruleX = r.x - gutter / 2;
      addRule(slide, pptx, ruleX, r.y + 0.04, ruleX, r.y + r.h - 0.08, T.c.border, 0.5);
    }

    let y = inner.y;

    if (col.label) {
      const toneColor = col.tone === 'positive' ? T.c.positive : col.tone === 'negative' ? T.c.negative : T.c.accent;
      slide.addText(String(col.label).toUpperCase(), {
        x: inner.x, y, w: inner.w, h: 0.22,
        fontFace: T.font, fontSize: T.t.kicker, bold: true,
        color: hex(toneColor), charSpacing: 0.8, margin: 0,
      });
      y += 0.24;
    }

    if (col.title) {
      const lines = Math.min(2, countLines(col.title, inner.w, T.t.heading, true));
      const h = (lines * T.t.heading * 1.25) / 72 + 0.08;
      slide.addText(String(col.title), {
        x: inner.x, y, w: inner.w, h,
        fontFace: T.font, fontSize: T.t.heading, bold: true,
        color: hex(T.c.ink), margin: 0, valign: 'top',
      });
      y += h + 0.06;
    }

    if (col.stat) {
      slide.addText(String(col.stat.value || ''), {
        x: inner.x, y, w: inner.w, h: 0.36,
        fontFace: T.font, fontSize: T.t.kpi - 2, bold: true,
        color: hex(col.highlight ? T.c.accent : T.c.ink), margin: 0,
      });
      y += 0.36;
      if (col.stat.label) {
        slide.addText(String(col.stat.label), {
          x: inner.x, y, w: inner.w, h: 0.18,
          fontFace: T.font, fontSize: T.t.caption,
          color: hex(T.c.inkMuted), margin: 0,
        });
        y += 0.22;
      }
    }

    const rem = { x: inner.x, y, w: inner.w, h: Math.max(0.3, inner.y + inner.h - y) };
    if (col.text && col.items) {
      const [pBox, bBox] = sliceTop(rem, Math.min(0.9, rem.h * 0.35), 0.10);
      addParagraphs(slide, T, pBox, col.text, { fontSize: T.t.body - 0.5, color: T.c.inkMuted });
      addBullets(slide, T, bBox, col.items, { fontSize: T.t.body - 0.5 });
    } else if (col.items) {
      addBullets(slide, T, rem, col.items, { fontSize: T.t.body - 0.5 });
    } else if (col.text) {
      addParagraphs(slide, T, rem, col.text, { fontSize: T.t.body - 0.5 });
    }
  });

  addFooter(slide, T, d, meta.num, meta.total);
  return slide;
};

/** 5. split — Core 2-zone workhorse (any pairing of narrative/table/chart/code/diagram/image/stats/scorecard) */
SLIDES.split = async (pptx, T, d, meta, env) => {
  const slide = initSlide(pptx, T);
  addHeader(slide, T, d);
  let body = bodyArea(T, d);

  if (d.callout) {
    const [top, bottom] = sliceBottom(body, 0.46, 0.14);
    body = top;
    addCallout(slide, pptx, T, bottom, d.callout);
  }

  const weights = parseRatio(d.ratio, [45, 55]);
  const gutter = T.mode.gutter + 0.08;
  const [leftBox, rightBox] = splitH(body, weights, gutter);

  await renderBlock(slide, pptx, T, leftBox, d.left, env);
  await renderBlock(slide, pptx, T, rightBox, d.right, env);

  addFooter(slide, T, d, meta.num, meta.total);
  return slide;
};

/** 6. kpi — Top strip of 3-4 KPI tiles + bottom primary visual (chart or table) + optional takeaways */
SLIDES.kpi = async (pptx, T, d, meta) => {
  const slide = initSlide(pptx, T);
  addHeader(slide, T, d);
  const body = bodyArea(T, d);

  const stats = arr(d.stats).slice(0, 4);
  const kpiH = T.modeName === 'report' ? 0.88 : 0.98;
  const [kpiStrip, lower] = sliceTop(body, kpiH, 0.20);

  if (stats.length > 0) {
    const tileRects = splitH(kpiStrip, stats.map(() => 1), T.mode.gutter * 0.8);
    stats.forEach((s, i) => addKpiTile(slide, pptx, T, tileRects[i], s, { highlight: !!s.highlight }));
  }

  const hasInsights = Array.isArray(d.insights) && d.insights.length > 0;
  const [visualBox, insightBox] = hasInsights ? splitH(lower, [68, 32], T.mode.gutter + 0.06) : [lower, null];

  if (d.chart) {
    addChart(slide, pptx, T, visualBox, d.chart);
  } else if (d.table) {
    addTable(slide, pptx, T, visualBox, d.table);
  }

  if (hasInsights && insightBox) {
    const inner = addZoneHeading(slide, T, insightBox, d.insightsTitle || 'Key takeaways');
    addBullets(slide, T, inner, d.insights, { fontSize: T.t.body - 0.5 });
  }

  addFooter(slide, T, d, meta.num, meta.total);
  return slide;
};

/** 7. table — Full-width Swiss-minimalist table + optional callout/verdict */
SLIDES.table = async (pptx, T, d, meta) => {
  const slide = initSlide(pptx, T);
  addHeader(slide, T, d);
  let body = bodyArea(T, d);

  if (d.callout) {
    const [top, bottom] = sliceBottom(body, 0.46, 0.14);
    body = top;
    addCallout(slide, pptx, T, bottom, d.callout);
  }

  addTable(slide, pptx, T, body, {
    columns: d.columns,
    rows: d.rows,
    align: d.align,
    colW: d.colW,
    highlightCol: d.highlightCol,
    fontSize: d.fontSize,
    firstColBold: d.firstColBold,
  });

  addFooter(slide, T, d, meta.num, meta.total);
  return slide;
};

/** 8. timeline — Horizontal 3-5 phase roadmap or process flow */
SLIDES.timeline = async (pptx, T, d, meta) => {
  const slide = initSlide(pptx, T);
  addHeader(slide, T, d);
  let body = bodyArea(T, d);

  if (d.callout) {
    const [top, bottom] = sliceBottom(body, 0.46, 0.14);
    body = top;
    addCallout(slide, pptx, T, bottom, d.callout);
  }

  const steps = arr(d.steps || d.phases).slice(0, 5);
  if (steps.length === 0) {
    addFooter(slide, T, d, meta.num, meta.total);
    return slide;
  }

  const cols = splitH(body, steps.map(() => 1), T.mode.gutter);
  const trackY = body.y + 0.34;
  const dotSize = 0.16;

  // Connecting horizontal track line across nodes
  const firstCx = cols[0].x + dotSize / 2;
  const lastCx = cols[cols.length - 1].x + dotSize / 2;
  addRule(slide, pptx, firstCx, trackY + dotSize / 2, lastCx, trackY + dotSize / 2, T.c.borderStrong, 1.0);

  steps.forEach((st, i) => {
    const c = cols[i];
    const isActive = st.status === 'now' || st.active === true;

    // Date or step label above track
    const badge = st.date || `STEP ${String(i + 1).padStart(2, '0')}`;
    slide.addText(String(badge).toUpperCase(), {
      x: c.x, y: body.y, w: c.w, h: 0.24,
      fontFace: T.font, fontSize: T.t.kicker, bold: true,
      color: hex(isActive ? T.c.accent : T.c.inkMuted), charSpacing: 0.8, margin: 0, valign: 'bottom',
    });

    // Clean node dot on track
    slide.addShape(pptx.ShapeType.ellipse, {
      x: c.x, y: trackY, w: dotSize, h: dotSize,
      fill: { color: hex(isActive ? T.c.accent : T.c.ink) },
      line: { color: hex(T.c.canvas), width: 1.5 },
    });

    // Content below track (borderless by default; subtle highlight if active)
    const contentBox = { x: c.x, y: trackY + dotSize + 0.20, w: c.w, h: Math.max(0.5, body.y + body.h - (trackY + dotSize + 0.20)) };
    let inner = contentBox;
    if (isActive) {
      addCardBg(slide, pptx, T, contentBox, { fill: T.c.accentSoft, border: T.c.accent, borderWidth: 0.75 });
      inner = inset(contentBox, 0.12, 0.10);
    }

    const afterTitle = addZoneHeading(slide, T, inner, st.title, {
      fontSize: T.t.heading - 0.5,
      color: isActive ? T.c.accent : T.c.ink,
    });

    if (st.items) {
      addBullets(slide, T, afterTitle, st.items, { fontSize: T.t.body - 1 });
    } else if (st.text) {
      addParagraphs(slide, T, afterTitle, st.text, { fontSize: T.t.body - 1, color: T.c.inkMuted });
    }
  });

  addFooter(slide, T, d, meta.num, meta.total);
  return slide;
};

/** 9. diagram — Dedicated visual slide (Mermaid, local image/SVG, or simple native diagram) */
SLIDES.diagram = async (pptx, T, d, meta, env) => {
  const slide = initSlide(pptx, T);
  addHeader(slide, T, d);
  let body = bodyArea(T, d);

  if (d.caption) {
    const [top, capBox] = sliceBottom(body, 0.24, 0.08);
    body = top;
    slide.addText(String(d.caption), {
      x: capBox.x, y: capBox.y, w: capBox.w, h: capBox.h,
      fontFace: T.font, fontSize: T.t.caption, color: hex(T.c.inkMuted),
      align: 'left', valign: 'middle', margin: 0,
    });
  }

  const hasNotes = Array.isArray(d.notes) && d.notes.length > 0;
  const [visBox, notesBox] = hasNotes ? splitH(body, [70, 30], T.mode.gutter + 0.06) : [body, null];

  if (d.mermaid) {
    await env.addMermaid(slide, visBox, d.mermaid, T);
  } else if (d.image) {
    await env.addImage(slide, visBox, d.image.path || d.image, d.image.fit || 'contain');
  } else {
    addSimpleDiagram(slide, pptx, T, visBox, d);
  }

  if (hasNotes && notesBox) {
    addRule(slide, pptx, notesBox.x - 0.14, notesBox.y, notesBox.x - 0.14, notesBox.y + notesBox.h, T.c.border, 0.5);
    const inner = addZoneHeading(slide, T, notesBox, d.notesTitle || 'Notes');
    addBullets(slide, T, inner, d.notes, { fontSize: T.t.body - 1 });
  }

  addFooter(slide, T, d, meta.num, meta.total);
  return slide;
};

/** 10. quote — Minimalist pull-quote or closing statement */
SLIDES.quote = async (pptx, T, d, meta) => {
  const slide = initSlide(pptx, T);
  if (d.title) addHeader(slide, T, d);
  const body = d.title ? bodyArea(T, d) : liveArea(T);

  const pts = arr(d.points).slice(0, 3);
  const [quoteZone, ptsZone] = pts.length > 0 ? sliceBottom(body, 1.35, 0.28) : [body, null];

  // Centered editorial statement with thin left accent bar
  const qH = Math.min(2.0, quoteZone.h * 0.72);
  const qY = quoteZone.y + (quoteZone.h - qH) / 2;

  slide.addShape(pptx.ShapeType.rect, {
    x: quoteZone.x, y: qY, w: 0.045, h: qH,
    fill: { color: hex(T.c.accent) }, line: { type: 'none' },
  });

  const statement = d.quote || d.statement || '';
  const qFs = countLines(statement, quoteZone.w - 0.4, 20, false) > 3 ? 16 : 20;
  slide.addText(String(statement), {
    x: quoteZone.x + 0.24, y: qY, w: quoteZone.w - 0.30, h: qH - (d.author ? 0.42 : 0),
    fontFace: T.font, fontSize: qFs, italic: !!d.quote, bold: !d.quote,
    color: hex(T.c.ink), valign: 'middle', margin: 0, lineSpacingMultiple: 1.28,
  });

  if (d.author) {
    const attr = d.role ? `${d.author}  ·  ${d.role}` : d.author;
    slide.addText(String(attr), {
      x: quoteZone.x + 0.24, y: qY + qH - 0.32, w: quoteZone.w - 0.30, h: 0.28,
      fontFace: T.font, fontSize: T.t.body - 1, bold: true,
      color: hex(T.c.inkMuted), valign: 'bottom', margin: 0,
    });
  }

  if (pts.length > 0 && ptsZone) {
    addRule(slide, pptx, ptsZone.x, ptsZone.y - 0.14, ptsZone.x + ptsZone.w, ptsZone.y - 0.14, T.c.border, 0.5);
    const cols = splitH(ptsZone, pts.map(() => 1), T.mode.gutter);
    pts.forEach((p, i) => {
      const item = typeof p === 'string' ? { text: p } : p;
      const r = cols[i];
      const rem = addZoneHeading(slide, T, r, item.title, { fontSize: T.t.heading - 1 });
      addParagraphs(slide, T, rem, item.text, { fontSize: T.t.body - 1, color: T.c.inkMuted });
    });
  }

  addFooter(slide, T, d, meta.num, meta.total);
  return slide;
};

module.exports = { SLIDES, types: Object.keys(SLIDES) };
