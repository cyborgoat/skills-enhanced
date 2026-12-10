// Regenerate the v3 example decks: node examples/build.js
const path = require('path');
const { buildDeck } = require('../scripts/build-deck');
const deck = require('./deck.json');
const insight = require('./insight-deck.json');

(async () => {
  for (const [spec, out] of [
    [deck, 'example.pptx'],
    [insight, 'insight-report.pptx'],
  ]) {
    const t0 = Date.now();
    const written = await buildDeck(spec, path.join(__dirname, out), { baseDir: __dirname });
    console.log(`Wrote ${written} (${Date.now() - t0} ms)`);
  }
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
