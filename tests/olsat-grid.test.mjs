import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as P from '../src/assets/practice/practice-core.mjs';

const root = new URL('..', import.meta.url).pathname;
const src = (p) => join(root, 'src', p);
const manifest = JSON.parse(readFileSync(src('_data/practiceManifest.json'), 'utf8'));
const load = (test, key) => JSON.parse(readFileSync(src(manifest[test][key].file), 'utf8'));

test('OLSAT Grade 3 question 57 has the corrected last row and no stray space', () => {
  const raw = readFileSync(src(manifest.olsat['grade-3'].file), 'utf8');
  assert.ok(!raw.includes('1   8   ?'), 'old broken row must be gone');
  const q = load('olsat', 'grade-3').items.find((i) => i.number === 57);
  assert.deepEqual(q.stem, ['17   13', '16   12', '9   5', '18   ?']);
  assert.deepEqual(q.choices.map((c) => c.text), ['12', '15', '14', '28']);
  assert.equal(q.choices.find((c) => c.id === q.correctChoiceIds[0]).text, '14');
});

test('no OLSAT or NNAT number grid has a last row with more cells than its siblings', () => {
  // Defect pattern: a 3-space-separated row whose first cell is one digit while sibling rows have the same
  // column count minus one (for example "1   6   ?" under rows of two cells).
  for (const test of ['olsat', 'nnat']) {
    for (const key of Object.keys(manifest[test])) {
      for (const it of load(test, key).items) {
        const rows = it.stem;
        if (!Array.isArray(rows) || rows.length < 2 || !rows.some((r) => /\S {2,}\S/.test(r))) continue;
        const counts = P.stemGrid(it, test) && P.stemGrid(it, test).map((r) => r.length);
        if (!counts) continue;
        const lead = counts.slice(0, -1);
        assert.ok(counts[counts.length - 1] <= Math.max(...lead), `${test}/${key} Q${it.number} last row has more cells than the others: ${JSON.stringify(rows)}`);
      }
    }
  }
});

test('stemGrid splits number rows on 2 or more spaces and keeps the columns', () => {
  const it = { stem: ['17   13', '16   12', '9   5', '18   ?'] };
  assert.deepEqual(P.stemGrid(it, 'olsat'), [['17', '13'], ['16', '12'], ['9', '5'], ['18', '?']]);
  assert.deepEqual(P.stemGrid({ stem: ['31   23   54', '24   37   ?'] }, 'olsat'), [['31', '23', '54'], ['24', '37', '?']]);
  assert.deepEqual(P.stemGrid({ stem: ['5   1   \u22123   \u22127'] }, 'olsat'), [['5', '1', '\u22123', '\u22127']]);
  assert.deepEqual(P.stemGrid({ stem: ['  8   10  '] }, 'nnat'), [['8', '10']]);
});

test('stemGrid leaves everything else alone', () => {
  assert.equal(P.stemGrid({ stem: ['robin   cardinal   bluejay'] }, 'cogat'), null, 'CogAT unchanged');
  assert.equal(P.stemGrid({ stem: ['2 4 6'], kind: 'text' }, 'olsat'), null, 'no wide gap');
  assert.equal(P.stemGrid({ stem: ['3   6   9'], kind: 'series' }, 'olsat'), null, 'series has its own boxes');
  assert.equal(P.stemGrid({ stem: [] }, 'olsat'), null);
  assert.equal(P.stemGrid({}, 'olsat'), null);
  assert.equal(P.stemGrid({ stem: [12, 3] }, 'olsat'), null);
  // a single space between digits is never treated as a column gap
  assert.equal(P.stemGrid({ stem: ['1 8 ?'] }, 'olsat'), null);
});

test('every OLSAT/NNAT stem with wide gaps yields a clean grid (no empty cells, no cell with inner double space)', () => {
  let n = 0;
  for (const test of ['olsat', 'nnat']) {
    for (const key of Object.keys(manifest[test])) {
      for (const it of load(test, key).items) {
        const g = P.stemGrid(it, test);
        if (!g) continue;
        n++;
        for (const row of g) for (const c of row) assert.ok(c.length > 0 && !/ {2,}/.test(c) && c === c.trim(), `${test}/${key} Q${it.number}`);
      }
    }
  }
  assert.ok(n >= 30, 'expected the OLSAT number/word rows to be found, got ' + n);
});

test('picture SVG crop is not letterboxed: CSS caps height through the aspect ratio, not a wider viewport', () => {
  const css = readFileSync(src('assets/practice/practice.css'), 'utf8');
  const js = readFileSync(src('assets/practice/practice.js'), 'utf8');
  assert.match(js, /--ar:/, 'svgNode sets the picture ratio');
  assert.match(css, /cp-big \.cp-tile svg\{width:min\(100%,calc\(200px\*var\(--ar,1\)\)\);max-height:none\}/);
  assert.doesNotMatch(css, /cp-big \.cp-tile svg\{width:100%;max-height:200px\}/, 'old rule widened the SVG viewport past its viewBox');
});

test('buildPictureSvg keeps the stored choice viewBox exactly', () => {
  const item = { picture: { svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 300"><rect/></svg>', icons: [] }, choices: [{ id: 'A', box: [328.2, 104.6, 48, 134] }] };
  assert.match(P.buildPictureSvg(item, {}, 'A'), /viewBox="328.2 104.6 48 134"/);
});
