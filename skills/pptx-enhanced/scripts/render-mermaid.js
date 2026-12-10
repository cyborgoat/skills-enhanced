/**
 * render-mermaid — Render Mermaid diagram definitions to crisp PNG or SVG
 * styled with the active v3 monochrome-editorial theme tokens.
 *
 * Requires Playwright (optional dependency) + network access to mermaid CDN.
 */
const fs = require('fs');
const path = require('path');
const { loadTheme } = require('./theme');

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function renderMermaid(definition, outputPath, options = {}) {
  const { chromium } = require('playwright');
  const { width = 1400, bg = 'transparent', themeVariables = {} } = options;
  const T = options.theme && options.theme.c ? options.theme : loadTheme(typeof options.theme === 'string' ? options.theme : undefined);

  const vars = {
    primaryColor: T.c.surface,
    primaryBorderColor: T.c.borderStrong,
    primaryTextColor: T.c.ink,
    secondaryColor: T.c.accentSoft,
    secondaryBorderColor: T.c.accent,
    secondaryTextColor: T.c.ink,
    tertiaryColor: T.c.canvas,
    lineColor: T.c.inkMuted,
    textColor: T.c.ink,
    mainBkg: T.c.surface,
    nodeBorder: T.c.borderStrong,
    clusterBkg: T.c.surfaceAlt,
    clusterBorder: T.c.border,
    edgeLabelBackground: T.c.canvas,
    actorBkg: T.c.surface,
    actorBorder: T.c.ink,
    actorTextColor: T.c.ink,
    signalColor: T.c.inkMuted,
    noteBkgColor: T.c.accentSoft,
    noteBorderColor: T.c.accent,
    noteTextColor: T.c.ink,
    fontFamily: T.font,
    fontSize: '15px',
    ...themeVariables,
  };

  const mermaidConfig = JSON.stringify({ theme: 'base', themeVariables: vars });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ deviceScaleFactor: 3 });
    await page.setViewportSize({ width: Math.max(1400, Math.round(width / 1.5)), height: 2200 });

    const html = `<!DOCTYPE html><html><head>
<script src="https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js"><\/script>
<style>body{margin:0;padding:16px;background:${bg}}#container{display:inline-block}</style>
</head><body><div id="container"><pre class="mermaid">${escapeHtml(definition)}</pre></div>
<script>mermaid.initialize(${mermaidConfig});<\/script></body></html>`;

    await page.setContent(html, { waitUntil: 'networkidle' });
    await page.waitForSelector('.mermaid svg', { timeout: 15000 });
    await page.waitForTimeout(250);

    const svgEl = await page.$('.mermaid svg');
    const box = await svgEl.boundingBox();
    if (!box || box.width === 0 || box.height === 0) {
      throw new Error('Mermaid rendered an empty diagram. Check your definition syntax.');
    }

    fs.mkdirSync(path.dirname(path.resolve(outputPath)), { recursive: true });

    if (path.extname(outputPath).toLowerCase() === '.svg') {
      const markup = await page.$eval('.mermaid svg', (svg) => {
        const clone = svg.cloneNode(true);
        clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        return clone.outerHTML;
      });
      fs.writeFileSync(outputPath, markup, 'utf8');
      return outputPath;
    }

    const pad = 12;
    const shot = await page.screenshot({
      clip: { x: Math.max(0, box.x - pad), y: Math.max(0, box.y - pad), width: box.width + pad * 2, height: box.height + pad * 2 },
      omitBackground: bg === 'transparent',
    });

    try {
      const sharp = require('sharp');
      const buf = await sharp(shot).resize({ width, withoutEnlargement: false }).png().toBuffer();
      fs.writeFileSync(outputPath, buf);
    } catch {
      fs.writeFileSync(outputPath, shot);
    }
    return outputPath;
  } finally {
    await browser.close();
  }
}

module.exports = { renderMermaid };
