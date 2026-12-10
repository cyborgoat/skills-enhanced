---
name: pptx-enhanced
description: Build clean, minimalist .pptx decks from a JSON spec using pure PptxGenJS. Default monochrome black-and-white editorial style with a restrained accent hint, fixed shrink-only typography, and 10 composable slide layouts (cover, section, narrative, columns, split, kpi, table, timeline, diagram, quote). Use for any request to create or restyle a PowerPoint presentation, executive review, or research/insight report in slide form.
license: MIT
compatibility: Requires Node.js 22+. Optional Playwright + network for Mermaid diagrams; Python 3.10+ with LibreOffice and Poppler for optional visual thumbnails.
---

# pptx-enhanced (v3)

Minimalist, high-craft PowerPoint decks built directly with native PptxGenJS shapes, tables, and charts (no HTML round-trip).

- **Default style:** `monochrome` — crisp white canvas (`#FFFFFF`), near-black ink (`#111111`), subtle neutral hairlines (`#E4E4E7`), and a single restrained accent (`#2B5B84`) used sparingly for focal points only. Optional presets: `warm-mono`, `editorial-slate`, `executive-dark`.
- **Fixed typography:** Body text stays consistent across the deck (`11pt` in `presentation` mode, `9.5pt` in `report` mode) and only shrinks if it overflows — never inflated to fill empty space.
- **Borderless data:** Charts, tables, diagrams, and images sit directly on the canvas without boxed card wrappers.

## Workflow

1. **Plan the storyline:** One clear takeaway per slide. Write **action titles** (state the conclusion, not just the topic). Pick `mode` (`presentation` default for talks/reviews; `report` for dense briefings) and `theme` (default `monochrome`).
2. **Write the deck spec (JSON):**
   ```json
   {
     "title": "Deck Title",
     "theme": "monochrome",
     "mode": "presentation",
     "slides": [ { "type": "title", "title": "..." } ]
   }
   ```
   Full data shapes: `references/layouts.md`.
3. **Build & lint:**
   `node scripts/build-deck.js deck.json out.pptx`
   Runs pre-flight content-budget validation (`validate-spec.js`) and post-build XML/bounds linting (`lint-pptx.js`). Fix any warnings by tightening copy or splitting slides.
4. **Visual check (optional):**
   `python scripts/thumbnail.py out.pptx thumbs --cols 4` (requires LibreOffice + Poppler) or `python scripts/inventory.py --issues-only out.pptx issues.json`.
5. **Deliver** both `out.pptx` and `deck.json`.

## 10 Canonical Slide Types

| `type` | Use for | Key fields |
|---|---|---|
| `title` | Minimalist cover slide | `title`, `subtitle`, `kicker`, `meta`, `highlights: [{label, text}]` |
| `section` | Matte dark monochrome divider | `number`, `title`, `subtitle` |
| `narrative` | Single-message bullets, numbered findings, or agenda | `bullets` or `rows: [{title, text, stat?}]` or `text`, optional `aside`, `callout` |
| `columns` | 2–4 columns (borderless hairlines, subtle cards, pros/cons, pricing) | `columns: [{label?, tone?, title?, stat?, text?, items?, highlight?}]`, `style?: "hairline"\|"card"`, `callout` |
| `split` | 2-zone workhorse (narrative + chart/table/code/diagram/image/scorecard) | `ratio?: "45/55"`, `left: {kind, ...}`, `right: {kind, ...}`, `callout` |
| `kpi` | Top row of 3–4 KPI tiles + bottom chart/table + optional takeaways | `stats: [{label, value, delta, tone?}]`, `chart` or `table`, `insights` |
| `table` | Full-width Swiss-minimalist table (comparisons, SLOs, risk matrix) | `columns`, `rows`, `align`, `colW`, `highlightCol`, `callout` |
| `timeline` | Horizontal 3–5 phase roadmap or process flow | `steps` (or `phases`): `[{date?, title, text?, items?, status?: "now"}]`, `callout` |
| `diagram` | Full-width or 70/30 visual slide (Mermaid, local image/SVG, or simple native) | `mermaid` or `image` or `kind: "architecture"\|"flow"` + `layers`/`nodes`, `notes`, `caption` |
| `quote` | Pull-quote or closing statement with optional 2–3 next steps | `quote` or `statement`, `author`, `role`, `points: [{title?, text}]` |

Every content slide accepts `kicker`, `title`, `subtitle`, `source`, `speakerNotes` (or `notes` on non-diagram slides), and optional per-slide `mode` / `theme` overrides. Inline `**bold**` works in bullets, paragraphs, and callouts.

## Content & Visual Discipline

- **Action titles:** Max ~85 chars (≤ 2 lines). State the claim ("Checkout drives 71% of peak traffic"), not a generic label ("Traffic").
- **Respect budgets:** `presentation` mode targets 30–60 words per slide: ≤ 5 bullets per zone (~22 words each), ≤ 6 columns × 9 rows per table, ≤ 4 KPI tiles. When content exceeds the budget, **split into two slides** instead of cramming.
- **Visual variety:** Never use the same `type` more than twice in a row. Alternate between `split`, `kpi`, `table`, `columns`, `timeline`, and `diagram`.
- **Color restraint:** Keep slides monochrome; use `highlight: true` or `highlightCol` on at most **one** item per slide, and semantic `tone` (`positive` / `caution` / `negative`) only for deltas, risk severity, or pros/cons labels.
- **Diagrams:** Use `kind: "architecture"` or `kind: "flow"` for clean native shapes (≤ 4 layers or ≤ 5 steps); use `mermaid` for sequence, ER, state, or branching diagrams.

## Setup

```bash
npm install
npm run install-browsers           # optional, only for Mermaid diagrams
brew install libreoffice poppler   # optional, for thumbnail contact sheets
```

References: `references/layouts.md` · `references/design-guide.md`.
