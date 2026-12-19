import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as P from '../src/assets/practice/practice-core.mjs';

const root = new URL('..', import.meta.url).pathname;
const out = mkdtempSync(join(tmpdir(), 'site-promo-'));
const manifest = JSON.parse(readFileSync(join(root, 'src/_data/practiceManifest.json'), 'utf8'));
const APP = 'https://apps.apple.com/app/id6838017651';
const ETSY = 'https://www.etsy.com/shop/CognitaKids';
const page = (u) => readFileSync(join(out, u, 'index.html'), 'utf8');
const SETS = Object.entries(manifest).flatMap(([t, ks]) => Object.keys(ks).map((k) => ({ t, k, u: `/${t}-practice-test/${k}/` })));
const HUBS = ['/cogat-practice-test/', '/nnat-practice-test/', '/olsat-practice-test/', '/free-practice-tests/'];

before(() => { execFileSync(join(root, 'node_modules/.bin/eleventy'), ['--output=' + out], { cwd: root, stdio: 'pipe' }); });

test('there are 21 practice set pages (9 CogAT, 6 NNAT, 6 OLSAT)', () => { assert.equal(SETS.length, 21); });

test('every practice set page and hub has one promotion strip, with Etsy link opening in a new tab safely', () => {
  for (const u of [...SETS.map((x) => x.u), ...HUBS]) {
    const h = page(u);
    assert.equal((h.match(/class="cp-promo"/g) || []).length, 1, u);
    const strip = h.match(/<aside class="cp-promo"[\s\S]*?<\/aside>/)[0];
    assert.ok(strip.includes(`href="${ETSY}" target="_blank" rel="noopener"`), u + ' etsy link');
    assert.doesNotMatch(strip, /href="[^"]*[?&]|utm_/, u + ' no tracking parameters');
  }
});

test('on set pages the strip sits directly above the practice card', () => {
  for (const { u } of SETS) { const h = page(u); assert.ok(h.indexOf('class="cp-promo"') < h.indexOf('id="practice"'), u); assert.match(h, /<\/aside>\s*<section id="practice"/, u); }
});

test('app link only on CogAT pages; never on NNAT or OLSAT pages', () => {
  for (const { t, u } of SETS) {
    const h = page(u);
    if (t === 'cogat') assert.ok(h.includes(`href="${APP}" target="_blank" rel="noopener"`), u);
    else assert.ok(!h.includes('apps.apple.com'), u);
  }
  for (const u of ['/nnat-practice-test/', '/olsat-practice-test/']) assert.ok(!page(u).includes('apps.apple.com'), u);
});

test('promotion strip is static: no sticky, fixed or modal styling', () => {
  const css = readFileSync(join(root, 'src/assets/practice/practice.css'), 'utf8');
  for (const m of css.matchAll(/\.cp-(promo|more-card)[^{]*\{([^}]*)\}/g)) assert.doesNotMatch(m[2], /sticky|fixed|absolute/);
});

test('practice.js shows promotion only on results (Etsy-only for NNAT/OLSAT)', () => {
  const js = readFileSync(join(root, 'src/assets/practice/practice.js'), 'utf8');
  assert.match(js, /function promoCard/);
  assert.equal((js.match(/promoCard\(\)/g) || []).length, 2); // definition + the single use in resultsView
});

test('splitStemBox: only wide rows split, cut sits between cells and rows cover the whole box', () => {
  assert.equal(P.splitStemBox([0, 0, 300, 100]), null);
  assert.equal(P.splitStemBox([0, 0, 400, 100]), null);
  const s = P.splitStemBox([91, 376, 464, 74]);
  assert.deepEqual(s.cells, [3, 3]);
  assert.ok(Math.abs(s.boxes[0][0] + s.boxes[0][2] - s.boxes[1][0]) < 1e-9);
  assert.ok(Math.abs(s.boxes[1][0] + s.boxes[1][2] - 555) < 1e-9);
  // 77.4 units per cell pitch: the cut falls in the gap after the third cell
  assert.ok(s.boxes[0][2] > 3 * 70 && s.boxes[0][2] < 3 * 78.7 + 1);
  assert.deepEqual(P.splitStemBox([0, 0, 520, 100]).cells, [3, 2]);
});

test('answerReview tells skipped from never-answered', () => {
  const d = JSON.parse(readFileSync(join(root, 'src', manifest.nnat.kindergarten.file.replace(/^\//, '')), 'utf8'));
  let s = P.createSession(d);
  s = P.skip(s);
  const r = P.answerReview(s);
  assert.equal(r[0].status, 'skipped');
  assert.equal(r[1].status, 'unanswered');
  assert.equal(r[0].outcome, 'skipped');
});

test('splitStemBox: two-pair analogies split at the divider with a margin', () => {
  const s = P.splitStemBox([125, 134, 396, 76], 'The first two figures go together. Which figure goes with the third?');
  assert.deepEqual(s.cells, [2, 2]);
  assert.ok(s.boxes[0][0] + s.boxes[0][2] < 323 && s.boxes[1][0] > 323);
  assert.equal(P.splitStemBox([0, 0, 200, 100], 'The first two figures go together.'), null);
});
