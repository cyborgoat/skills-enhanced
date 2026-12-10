# Slide Types & Spec Schema (v3)

Top-level deck spec:
```json
{
  "title": "Deck Title",
  "author": "Team Name",
  "theme": "monochrome",
  "mode": "presentation",
  "slides": [ ... ]
}
```

- `theme`: `"monochrome"` *(default)*, `"warm-mono"`, `"editorial-slate"`, `"executive-dark"`, or `{ "preset": "monochrome", "font": "Calibri", "colors": { "accent": "#2B5B84" } }`.
- `mode`: `"presentation"` *(default, 11pt body)* or `"report"` *(compact, 9.5pt body)*.
- Common slide fields: `kicker`, `title`, `subtitle`, `source`, `speakerNotes` (or `notes` string on non-diagram slides), `mode`, `theme`.
- Inline `**bold**` is supported in bullets, paragraphs, and callouts.

---

## 1. `title`
Minimalist cover slide with a thin left accent bar and optional right-hand metadata rail.
```json
{
  "type": "title",
  "kicker": "Q4 ENGINEERING REVIEW",
  "title": "Orders Platform Architecture",
  "subtitle": "Performance, broker selection, and two-quarter roadmap",
  "meta": "Platform Engineering · December 2026",
  "highlights": [
    { "label": "Scope", "text": "Checkout to fulfilment" },
    { "label": "Decision", "text": "Select message broker" }
  ]
}
```

## 2. `section`
Matte dark monochrome section divider.
```json
{
  "type": "section",
  "number": 1,
  "title": "Current Performance",
  "subtitle": "Throughput, tail latency, and service ownership"
}
```

## 3. `narrative`
Single-message slide: `bullets`, `text`, or numbered `rows` (great for agendas and executive findings), plus optional `aside` card and bottom `callout`.
```json
{
  "type": "narrative",
  "kicker": "EXECUTIVE SUMMARY",
  "title": "Three bottlenecks cap peak throughput at 2.3x average load",
  "rows": [
    { "title": "Synchronous checkout fan-out", "text": "Blocks on inventory lock", "stat": { "value": "310 ms", "label": "p95 latency" } },
    { "title": "Single-region cache", "text": "Inventory misses spike during drops", "stat": { "value": "71%", "label": "checkout share" } }
  ],
  "callout": { "label": "Recommendation", "text": "Decouple checkout via an **async message broker** in Q1." }
}
```
Or with `bullets` + `aside`:
```json
{
  "type": "narrative",
  "title": "Why we are moving to event-driven fulfilment",
  "bullets": ["**Decouple checkout** from downstream warehouse retries", "Bound p95 latency under 200 ms"],
  "aside": { "title": "Targets", "stats": [{ "label": "p95 target", "value": "< 200 ms" }] }
}
```

## 4. `columns`
2–4 vertical columns. Default `style: "hairline"` (borderless with thin vertical dividers); set `style: "card"` for subtle white cards. Supports pros/cons (`tone: "positive" | "negative"`), pricing (`stat`), or general comparisons.
```json
{
  "type": "columns",
  "title": "Trade-offs of adopting a managed broker",
  "style": "hairline",
  "columns": [
    { "label": "PROS", "tone": "positive", "title": "Operational simplicity", "items": ["Zero broker patching", "Built-in multi-AZ failover"] },
    { "label": "CONS", "tone": "negative", "title": "Cost and lock-in", "items": ["Higher per-GB egress cost", "Proprietary IAM policies"] }
  ],
  "callout": { "label": "Verdict", "text": "Managed wins for a 6-engineer team; revisit self-hosted above 5M msg/min." }
}
```

## 5. `split`
Core 2-zone workhorse. Set `ratio` (e.g. `"45/55"`, `"40/60"`, `"60/40"`, `"35/65"`). Both `left` and `right` take a block object with `kind`:
- `bullets`: `{ kind: "bullets", title?, items: [...], numbered? }`
- `text`: `{ kind: "text", title?, text: "..." | [...] }`
- `table`: `{ kind: "table", title?, columns, rows, align?, colW?, highlightCol? }`
- `chart`: `{ kind: "chart", title?, chart: { type, labels, series, ... } }`
- `code`: `{ kind: "code", title?, code: "..." | [...] }`
- `scorecard`: `{ kind: "scorecard", title?, max?: 5, items: [{ name, score, highlight? }] }`
- `stats`: `{ kind: "stats", title?, stats: [{ label, value, delta? }] }`
- `diagram`: `{ kind: "diagram", title?, kind: "architecture"|"flow", layers|nodes }` or `{ kind: "diagram", mermaid: "..." }`
- `image`: `{ kind: "image", title?, path: "assets/img.png", fit?: "contain"|"cover" }`

```json
{
  "type": "split",
  "title": "NATS JetStream leads on operational weight and tail latency",
  "ratio": "42/58",
  "left": {
    "kind": "scorecard",
    "title": "Weighted evaluation (1–5)",
    "max": 5,
    "items": [
      { "name": "NATS JetStream", "score": 4.5, "highlight": true },
      { "name": "Kafka (Managed)", "score": 4.1 },
      { "name": "RabbitMQ", "score": 3.4 }
    ]
  },
  "right": {
    "kind": "chart",
    "chart": {
      "type": "bar",
      "labels": ["NATS", "Kafka", "RabbitMQ"],
      "series": [{ "name": "p99 ms", "values": [12, 28, 45] }]
    }
  }
}
```

## 6. `kpi`
Top strip of 3–4 compact KPI tiles + bottom `chart` (or `table`) + optional right-hand `insights` bullets.
```json
{
  "type": "kpi",
  "title": "Order volume grew 54% while p95 latency fell 18%",
  "stats": [
    { "label": "Orders / day", "value": "182k", "delta": "+24% vs H1", "tone": "positive" },
    { "label": "p95 latency", "value": "310 ms", "delta": "-18%", "tone": "positive" },
    { "label": "Error rate", "value": "0.42%", "delta": "-0.1 pt", "tone": "positive" },
    { "label": "Uptime", "value": "99.97%", "delta": "SLO 99.9%", "tone": "neutral" }
  ],
  "chart": {
    "type": "line",
    "labels": ["Jun", "Jul", "Aug", "Sep", "Oct", "Nov"],
    "series": [{ "name": "Orders (k/day)", "values": [118, 126, 139, 151, 166, 182] }],
    "min": 0
  },
  "insights": ["Peak load hits **2.3x** daily average", "Checkout drives 71% of traffic"]
}
```

## 7. `table`
Full-width Swiss-minimalist table (horizontal hairlines only, neutral header). Cell values can be strings, numbers, `true` (`●`), `false` (`–`), or `{ "text": "High", "tone": "negative" | "caution" | "positive" | "accent", "bold": true }`. Group divider rows use `{ "group": "Section Name" }`.
```json
{
  "type": "table",
  "title": "Two core services currently miss their latency SLO",
  "columns": ["Service", "Owner", "p95 (ms)", "SLO", "Status"],
  "colW": [1.8, 1.4, 1, 1, 1.1],
  "align": ["left", "left", "right", "right", "center"],
  "rows": [
    ["Checkout", "Payments", "240", "250", { "text": "Healthy", "tone": "positive" }],
    ["Orders", "Fulfilment", "310", "250", { "text": "At risk", "tone": "negative" }]
  ]
}
```

## 8. `timeline`
Horizontal 3–5 phase roadmap or process flow. Set `status: "now"` on the active phase for a subtle accent highlight.
```json
{
  "type": "timeline",
  "title": "Two-quarter rollout decouples checkout without downtime",
  "steps": [
    { "date": "Q1 · Weeks 1–4", "title": "Shadow publish", "status": "now", "items": ["Deploy NATS cluster", "Dual-write order events"] },
    { "date": "Q1 · Weeks 5–12", "title": "Cut over consumers", "items": ["Migrate fulfilment workers", "Verify replay & DLQ"] },
    { "date": "Q2 · Weeks 1–8", "title": "Retire sync path", "items": ["Remove blocking RPC", "Target < 180 ms p95"] }
  ]
}
```

## 9. `diagram`
Dedicated visual slide. Supports:
- Native layered architecture (`kind: "architecture"`, `layers: [{ name, nodes: [string | { label, sub?, highlight? }] }]`)
- Native linear flow (`kind: "flow"`, `nodes: [string | { label, sub?, highlight? }]`)
- Mermaid (`mermaid: "sequenceDiagram\n..."`)
- Local image/SVG (`image: "assets/arch.svg"` or `{ path, fit }`)
- Optional right-hand `notes: [...]` and bottom `caption`.

## 10. `quote`
Minimalist pull-quote or closing statement with optional 2–3 next-step `points`.
```json
{
  "type": "quote",
  "title": "Next steps",
  "statement": "Approve NATS JetStream and begin shadow publishing on Monday.",
  "points": [
    { "title": "Owner", "text": "Platform & Fulfilment squads" },
    { "title": "Checkpoint", "text": "Shadow parity review in 4 weeks" }
  ]
}
```
