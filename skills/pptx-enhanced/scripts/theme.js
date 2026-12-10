// Theme & mode token loader backed by themes/presets.json.
const presets = require('../themes/presets.json');

/**
 * Load resolved theme + mode tokens.
 * @param {string|object} [themeOpt] Preset name or { preset?, font?, monoFont?, colors?: {...} }
 * @param {string} [modeOpt] 'presentation' | 'report'
 */
function loadTheme(themeOpt, modeOpt) {
  const presetName = typeof themeOpt === 'string'
    ? themeOpt
    : (themeOpt && themeOpt.preset) || presets.defaultTheme;
  const base = presets.themes[presetName];
  if (!base) {
    throw new Error(`Unknown theme "${presetName}". Available: ${Object.keys(presets.themes).join(', ')}`);
  }

  const modeName = modeOpt || presets.defaultMode;
  const mode = presets.modes[modeName];
  if (!mode) {
    throw new Error(`Unknown mode "${modeName}". Available: ${Object.keys(presets.modes).join(', ')}`);
  }

  const overrides = (themeOpt && typeof themeOpt === 'object') ? themeOpt : {};
  const colors = {
    ...base.colors,
    ...(overrides.colors || {}),
  };

  return {
    preset: presetName,
    name: base.name,
    modeName,
    mode,
    slide: presets.slide,
    font: overrides.font || base.font,
    monoFont: overrides.monoFont || base.monoFont,
    c: colors,
    t: mode.type,
    limits: mode.limits,
  };
}

/** Strip leading '#' for PptxGenJS color strings. */
const hex = (color) => String(color || '').replace(/^#/, '');

module.exports = { loadTheme, hex, presets };
