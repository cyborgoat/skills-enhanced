#!/usr/bin/env node
/**
 * Build a .pptx from a v3 deck spec (pure PptxGenJS, zero html2pptx).
 *   node scripts/build-deck.js deck.json out.pptx
 *
 * Spec shape:
 *   { title?, author?, theme?: "monochrome"|{...}, mode?: "presentation"|"report", slides: [...] }
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const pptxgen = require('pptxgenjs');
const sharp = require('sharp');
const { loadTheme } = require('./theme');
const { SLIDES } = require('./slides');
const { validateSpec } = require('./validate-spec');
const { lintPptx } = require('./lint-pptx');

async function placeImage(slide, box, file, fit = 'contain') {
  const { width, height } = await sharp(file).metadata();
  if (fit === 'cover') {
    slide.addImage({
      path: file, x: box.x, y: box.y, w: box.w, h: box.h,
      sizing: { type: 'cover', w: box.w, h: box.h },
    });
    return;
  }
  const scale = Math.min(box.w / width, box.h / height);
  const w = width * scale;
  const h = height * scale;
  slide.addImage({
    path: file,
    x: box.x + (box.w - w) / 2,
    y: box.y + (box.h - h) / 2,
    w, h,
  });
}

async function buildDeck(spec, outFile, opts = {}) {
  const { errors, warnings } = validateSpec(spec);
  warnings.forEach((w) => console.warn('spec warning:', w));
  if (errors.length) {
    throw new Error(`Invalid deck spec:\n  ${errors.join('\n  ')}`);
  }

  const baseDir = opts.baseDir || process.cwd();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pptx-enhanced-'));

  try {
    const deckTheme = loadTheme(spec.theme, spec.mode);
    const pptx = new pptxgen();
    pptx.layout = deckTheme.slide.layout;
    pptx.author = spec.author || 'pptx-enhanced';
    pptx.title = spec.title || 'Presentation';
    pptx.theme = {
      headFontFace: deckTheme.font,
      bodyFontFace: deckTheme.font,
      lang: spec.lang || 'en-US',
    };

    const total = spec.slides.length;
    let imgIdx = 0;

    for (let i = 0; i < total; i++) {
      const s = spec.slides[i];
      const T = loadTheme(s.theme || spec.theme, s.mode || spec.mode);
      const renderFn = SLIDES[s.type];

      const env = {
        addMermaid: async (slide, box, definition, activeTheme) => {
          const { renderMermaid } = require('./render-mermaid');
          const png = path.join(tmp, `mermaid-${i + 1}-${++imgIdx}.png`);
          await renderMermaid(definition, png, { width: 1600, theme: activeTheme || T });
          await placeImage(slide, box, png, 'contain');
        },
        addImage: async (slide, box, file, fit = 'contain') => {
          let src = file;
          if (!String(file).startsWith('data:')) {
            src = path.resolve(baseDir, file);
            if (!fs.existsSync(src)) throw new Error(`Image not found: ${src}`);
            if (/\.svg$/i.test(src)) {
              const out = path.join(tmp, `svg-${i + 1}-${++imgIdx}.png`);
              await sharp(src, { density: 300 }).png().toFile(out);
              src = out;
            }
          } else {
            const buf = Buffer.from(file.split(',')[1], 'base64');
            src = path.join(tmp, `data-${i + 1}-${++imgIdx}.png`);
            await sharp(buf).png().toFile(src);
          }
          await placeImage(slide, box, src, fit);
        },
      };

      const slide = await renderFn(pptx, T, s, { num: i + 1, total }, env);
      if (s.speakerNotes || (s.type !== 'diagram' && typeof s.notes === 'string')) {
        slide.addNotes(s.speakerNotes || s.notes);
      }
    }

    fs.mkdirSync(path.dirname(path.resolve(outFile)), { recursive: true });
    await pptx.writeFile({ fileName: outFile });

    const lint = await lintPptx(outFile);
    lint.warnings.forEach((w) => console.warn('lint warning:', w));
    if (lint.errors.length) {
      throw new Error(`Generated deck has lint errors:\n  ${lint.errors.join('\n  ')}`);
    }
    return outFile;
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

module.exports = { buildDeck };

if (require.main === module) {
  const [specPath, out] = process.argv.slice(2);
  if (!specPath || !out) {
    console.error('Usage: node scripts/build-deck.js deck.json out.pptx');
    process.exit(1);
  }
  const abs = path.resolve(specPath);
  const spec = abs.endsWith('.json') ? JSON.parse(fs.readFileSync(abs, 'utf8')) : require(abs);
  buildDeck(spec, path.resolve(out), { baseDir: path.dirname(abs) })
    .then((f) => console.log(`Wrote ${f}`))
    .catch((e) => {
      console.error(e.message);
      process.exit(1);
    });
}
