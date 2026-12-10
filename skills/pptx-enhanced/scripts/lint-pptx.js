#!/usr/bin/env node
/**
 * Static checks for PowerPoint "Repair" triggers AND layout bounds issues.
 *   node scripts/lint-pptx.js deck.pptx      exit 1 on errors
 */
const fs = require('fs');
const JSZip = require('jszip');

const ADJ_OK = new Set(['roundRect', 'triangle', 'rightArrow', 'leftArrow', 'chevron', 'homePlate']);
const ARROWS = new Set(['none', 'triangle', 'stealth', 'diamond', 'oval', 'arrow']);
const DASHES = new Set(['solid', 'dot', 'dash', 'lgDash', 'dashDot', 'lgDashDot', 'lgDashDotDot', 'sysDash', 'sysDot', 'sysDashDot', 'sysDashDotDot']);

const EMU_PER_IN = 914400;
const SLIDE_W_EMU = 10 * EMU_PER_IN;
const SLIDE_H_EMU = 5.625 * EMU_PER_IN;
const TOL_EMU = Math.round(0.05 * EMU_PER_IN);

async function lintPptx(file) {
  const zip = await JSZip.loadAsync(fs.readFileSync(file));
  const errors = [];
  const warnings = [];
  const slides = Object.keys(zip.files)
    .filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f))
    .sort((a, b) => parseInt(a.match(/(\d+)\.xml/)[1], 10) - parseInt(b.match(/(\d+)\.xml/)[1], 10));

  for (const f of slides) {
    const n = f.match(/slide(\d+)\.xml/)[1];
    const xml = await zip.file(f).async('string');
    const at = (msg) => `slide ${n}: ${msg}`;

    if (/="[^"]*(NaN|undefined|Infinity)[^"]*"/.test(xml)) {
      errors.push(at('attribute contains NaN/undefined/Infinity'));
    }

    const adj = {};
    for (const m of xml.matchAll(/<a:prstGeom prst="(\w+)"><a:avLst>(.*?)<\/a:avLst>/g)) {
      if (/name="adj\d?"/.test(m[2]) && !ADJ_OK.has(m[1])) {
        adj[m[1]] = (adj[m[1]] || 0) + 1;
      }
      for (const v of m[2].matchAll(/fmla="val (-?\d+)"/g)) {
        if (m[1] === 'roundRect' && (+v[1] < 0 || +v[1] > 50000)) {
          errors.push(at(`roundRect adj ${v[1]} outside 0-50000`));
        }
      }
    }
    for (const [g, c] of Object.entries(adj)) {
      errors.push(at(`${c} <${g}> shape(s) carry an "adj" guide that ${g} does not support`));
    }

    for (const m of xml.matchAll(/<a:ext cx="(-?\d+)" cy="(-?\d+)"/g)) {
      if (+m[1] < 0 || +m[2] < 0) errors.push(at(`negative extent ${m[1]}x${m[2]}`));
    }

    // Check shape bounds & zero-size shapes
    for (const m of xml.matchAll(/<p:sp>.*?<\/p:sp>/gs)) {
      const sp = m[0];
      const off = sp.match(/<a:off x="(-?\d+)" y="(-?\d+)"/);
      const ext = sp.match(/<a:ext cx="(\d+)" cy="(\d+)"/);
      const geom = sp.match(/<a:prstGeom prst="(\w+)"/);
      if (ext && geom && geom[1] !== 'line' && (+ext[1] === 0 || +ext[2] === 0)) {
        warnings.push(at(`zero-size <${geom[1]}> shape`));
      }
      if (off && ext) {
        const x = +off[1], y = +off[2], cx = +ext[1], cy = +ext[2];
        if (x < -TOL_EMU || y < -TOL_EMU || x + cx > SLIDE_W_EMU + TOL_EMU || y + cy > SLIDE_H_EMU + TOL_EMU) {
          warnings.push(at(`shape extends beyond slide bounds (${(x / EMU_PER_IN).toFixed(2)}", ${(y / EMU_PER_IN).toFixed(2)}")`));
        }
      }
    }

    for (const m of xml.matchAll(/<a:(?:head|tail)End type="(\w+)"/g)) {
      if (!ARROWS.has(m[1])) errors.push(at(`invalid arrow type "${m[1]}"`));
    }
    for (const m of xml.matchAll(/<a:prstDash val="(\w+)"/g)) {
      if (!DASHES.has(m[1])) errors.push(at(`invalid dash "${m[1]}"`));
    }
  }

  return { errors: [...new Set(errors)], warnings: [...new Set(warnings)], slides: slides.length };
}

module.exports = { lintPptx };

if (require.main === module) {
  const file = process.argv[2];
  if (!file) {
    console.error('Usage: node scripts/lint-pptx.js deck.pptx');
    process.exit(1);
  }
  lintPptx(file).then(({ errors, warnings, slides }) => {
    warnings.forEach((w) => console.warn('warning:', w));
    errors.forEach((e) => console.error('ERROR:', e));
    console.log(errors.length ? `${errors.length} error(s) in ${slides} slides` : `OK: ${slides} slides, no lint errors`);
    process.exit(errors.length ? 1 : 0);
  });
}
