# pptx-enhanced (v3)

Minimalist, monochrome-first PowerPoint deck builder powered by **pure PptxGenJS** (no HTML round-trip, no Chromium needed for standard decks).

- **Monochrome Editorial default:** Crisp white canvas (`#FFFFFF`), near-black ink (`#111111`), subtle `0.5pt` hairlines, and a single restrained accent (`#2B5B84`) used sparingly for focal points. Optional presets: `warm-mono`, `editorial-slate`, `executive-dark`.
- **10 canonical slide types:** `title`, `section`, `narrative`, `columns`, `split`, `kpi`, `table`, `timeline`, `diagram`, `quote`.
- **Two clear modes:** `presentation` (default, 11pt body) and `report` (compact, 9.5pt body). Shrink-only fixed typography — text never inflates to fill empty space.
- **Borderless data & built-in guardrails:** Native Swiss-style tables and charts directly on the canvas, pre-flight content-budget validation (`validate-spec.js`), and post-build XML/bounds linting (`lint-pptx.js`).

## Install

```bash
npx skills add cyborgoat/skills-enhanced --skill pptx-enhanced
```

## Setup

Use Node.js 22+ (and optionally Python 3.10+ for inventory/thumbnail checks).

```bash
# Run from the installed skill directory (skills/pptx-enhanced in this repository)
npm install
npm run install-browsers           # optional: only needed for Mermaid diagrams
pip install -r requirements.txt    # optional: inventory / thumbnails
brew install libreoffice poppler   # optional: thumbnail contact sheets
```

## Use

```bash
node scripts/build-deck.js examples/deck.json out.pptx
node examples/build.js             # rebuilds example.pptx and insight-report.pptx
node scripts/lint-pptx.js out.pptx # runs automatically on every build
```

```json
{
  "theme": "monochrome",
  "mode": "presentation",
  "slides": [
    { "type": "title", "title": "Q4 Review", "subtitle": "Platform Engineering" },
    { "type": "narrative", "title": "Three priorities for Q1", "bullets": ["Cut p95 latency under 180 ms", "Adopt async event broker"] }
  ]
}
```

Full schema: `references/layouts.md` · Design rules: `references/design-guide.md`.

## Layout

```text
SKILL.md                    skill entry (workflow, 10 slide types, budgets)
themes/presets.json         4 theme presets + presentation/report mode tokens
references/                 layouts.md, design-guide.md
scripts/build-deck.js       JSON spec -> .pptx (pure PptxGenJS)
scripts/validate-spec.js    schema & content-budget pre-flight checks
scripts/theme.js            theme & mode loader
scripts/measure.js          proportional text width/height (Latin + CJK)
scripts/layout.js           12-column inch grid & safe-area geometry
scripts/components.js       native header, bullets, KPI, table, chart, code, scorecard
scripts/slides.js           the 10 canonical slide renderers
scripts/render-mermaid.js   theme-aware Mermaid -> PNG/SVG (optional)
scripts/lint-pptx.js        PowerPoint repair-trigger + bounds linter
scripts/inventory.py        text inventory & overflow/overlap checker
scripts/thumbnail.py        thumbnail contact sheet (LibreOffice + Poppler)
examples/                   deck.json, insight-deck.json, build.js
```
