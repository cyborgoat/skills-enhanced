// Pre-flight spec schema & content-budget validator for pptx-enhanced v3.
// Catches invalid slide types and cluttered slides before rendering.

const { loadTheme } = require('./theme');
const { types } = require('./slides');

const VALID_TYPES = new Set(types);

function wordCount(s) {
  return String(s ?? '').trim().split(/\s+/).filter(Boolean).length;
}

/**
 * Validate a deck spec object.
 * Returns { errors: string[], warnings: string[] }.
 */
function validateSpec(spec) {
  const errors = [];
  const warnings = [];

  if (!spec || typeof spec !== 'object') {
    return { errors: ['Spec must be a JSON object'], warnings };
  }
  if (!Array.isArray(spec.slides) || spec.slides.length === 0) {
    return { errors: ['Spec must contain a non-empty "slides" array'], warnings };
  }

  // Validate deck-level theme & mode
  try {
    loadTheme(spec.theme, spec.mode);
  } catch (e) {
    errors.push(e.message);
  }

  spec.slides.forEach((s, idx) => {
    const label = `Slide ${idx + 1}${s && s.title ? ` ("${s.title.slice(0, 36)}")` : ''}`;
    if (!s || typeof s !== 'object') {
      errors.push(`${label}: slide must be an object`);
      return;
    }
    if (!VALID_TYPES.has(s.type)) {
      errors.push(`${label}: unknown type "${s.type}". Valid types: ${types.join(', ')}`);
      return;
    }

    let T;
    try {
      T = loadTheme(s.theme || spec.theme, s.mode || spec.mode);
    } catch (e) {
      errors.push(`${label}: ${e.message}`);
      return;
    }
    const lim = T.limits;

    // Title length check (action titles should fit in <= 2 lines)
    if (s.title && s.type !== 'title' && s.title.length > 95) {
      warnings.push(`${label}: title is ${s.title.length} chars (aim for <= 85 chars so it stays within 2 lines)`);
    }

    const checkBullets = (items, where) => {
      if (!Array.isArray(items)) return;
      if (items.length > lim.maxBullets) {
        warnings.push(`${label} (${where}): ${items.length} bullets exceeds ${T.modeName} budget of ${lim.maxBullets} — consider splitting the slide`);
      }
      items.forEach((b, bi) => {
        const wc = wordCount(b);
        if (wc > lim.maxWordsPerBullet) {
          warnings.push(`${label} (${where} #${bi + 1}): ${wc} words (aim for <= ${lim.maxWordsPerBullet} words per bullet)`);
        }
      });
    };

    const checkTable = (tbl, where) => {
      if (!tbl) return;
      const cols = tbl.columns || tbl.header || [];
      const rows = tbl.rows || [];
      if (cols.length > lim.maxTableCols) {
        warnings.push(`${label} (${where}): ${cols.length} columns exceeds ${T.modeName} budget of ${lim.maxTableCols}`);
      }
      if (rows.length > lim.maxTableRows) {
        warnings.push(`${label} (${where}): ${rows.length} rows exceeds ${T.modeName} budget of ${lim.maxTableRows} — consider splitting`);
      }
    };

    if (s.type === 'narrative') {
      checkBullets(s.bullets, 'bullets');
      if (s.aside && s.aside.items) checkBullets(s.aside.items, 'aside');
    }
    if (s.type === 'columns') {
      const cols = Array.isArray(s.columns) ? s.columns : [];
      if (cols.length === 0) errors.push(`${label}: "columns" slide requires a non-empty columns array`);
      if (cols.length > lim.maxColumns) warnings.push(`${label}: ${cols.length} columns exceeds max ${lim.maxColumns} (only first 4 will render)`);
      cols.forEach((c, ci) => checkBullets(c.items, `col ${ci + 1}`));
    }
    if (s.type === 'split') {
      if (!s.left || !s.right) errors.push(`${label}: "split" slide requires both "left" and "right" blocks`);
      if (s.left && s.left.items) checkBullets(s.left.items, 'left');
      if (s.right && s.right.items) checkBullets(s.right.items, 'right');
      if (s.left && (s.left.rows || s.left.table)) checkTable(s.left.table || s.left, 'left');
      if (s.right && (s.right.rows || s.right.table)) checkTable(s.right.table || s.right, 'right');
    }
    if (s.type === 'kpi') {
      const stats = Array.isArray(s.stats) ? s.stats : [];
      if (stats.length > lim.maxKpis) warnings.push(`${label}: ${stats.length} KPI tiles exceeds max ${lim.maxKpis} (only first 4 will render)`);
      if (s.insights) checkBullets(s.insights, 'insights');
      if (s.table) checkTable(s.table, 'table');
    }
    if (s.type === 'table') {
      if (!Array.isArray(s.columns) || s.columns.length === 0) errors.push(`${label}: "table" slide requires a "columns" array`);
      checkTable(s, 'table');
    }
    if (s.type === 'timeline') {
      const steps = s.steps || s.phases || [];
      if (steps.length === 0) errors.push(`${label}: "timeline" slide requires a "steps" (or "phases") array`);
      if (steps.length > lim.maxTimelineSteps) warnings.push(`${label}: ${steps.length} steps exceeds max ${lim.maxTimelineSteps} (only first 5 will render)`);
    }
  });

  return { errors, warnings };
}

module.exports = { validateSpec };
