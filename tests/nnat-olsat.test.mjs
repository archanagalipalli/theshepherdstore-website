import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as P from '../src/assets/practice/practice-core.mjs';

const root = new URL('..', import.meta.url).pathname;
const src = (p) => join(root, 'src', p);
const manifestAll = JSON.parse(readFileSync(src('_data/practiceManifest.json'), 'utf8'));
const out = mkdtempSync(join(tmpdir(), 'site-nnat-'));
const read = (p) => readFileSync(join(out, p, p.endsWith('/') ? 'index.html' : ''), 'utf8');

const SETS = {
  nnat: {
    code: 'NNAT',
    keys: ['kindergarten', 'grade-1', 'grade-2', 'grade-3-4', 'grade-5-6', 'grade-7-8'],
    grades: { kindergarten: ['kindergarten'], 'grade-1': ['grade-1'], 'grade-2': ['grade-2'], 'grade-3-4': ['grade-3', 'grade-4'], 'grade-5-6': ['grade-5', 'grade-6'], 'grade-7-8': ['grade-7', 'grade-8'] },
    labels: { kindergarten: 'Kindergarten', 'grade-1': 'Grade 1', 'grade-2': 'Grade 2', 'grade-3-4': 'Grade 3\u20134', 'grade-5-6': 'Grade 5\u20136', 'grade-7-8': 'Grade 7\u20138' },
    levels: { kindergarten: 'Level A', 'grade-1': 'Level B', 'grade-2': 'Level C', 'grade-3-4': 'Level D', 'grade-5-6': 'Level E', 'grade-7-8': 'Level F' },
    trademark: /NNAT\u00AE and Naglieri Nonverbal Ability Test\u00AE are registered trademarks of NCS Pearson, Inc\. or its affiliates\. Cognita Kids is a brand of The Shepherd Store LLC and is not affiliated with, sponsored by, or endorsed by Pearson\. All questions are original\./,
  },
  olsat: {
    code: 'OLSAT',
    keys: ['kindergarten', 'grade-1', 'grade-2', 'grade-3', 'grade-4-5', 'grade-6-8'],
    grades: { kindergarten: ['kindergarten'], 'grade-1': ['grade-1'], 'grade-2': ['grade-2'], 'grade-3': ['grade-3'], 'grade-4-5': ['grade-4', 'grade-5'], 'grade-6-8': ['grade-6', 'grade-7', 'grade-8'] },
    labels: { kindergarten: 'Kindergarten', 'grade-1': 'Grade 1', 'grade-2': 'Grade 2', 'grade-3': 'Grade 3', 'grade-4-5': 'Grade 4\u20135', 'grade-6-8': 'Grade 6\u20138' },
    levels: { kindergarten: 'Level A', 'grade-1': 'Level B', 'grade-2': 'Level C', 'grade-3': 'Level D', 'grade-4-5': 'Level E', 'grade-6-8': 'Level F' },
    trademark: /OLSAT\u00AE and Otis-Lennon School Ability Test\u00AE are registered trademarks of Pearson Education, Inc\. or its affiliates\. Cognita Kids is a brand of The Shepherd Store LLC and is not affiliated with, sponsored by, or endorsed by Pearson\. All questions are original\./,
  },
};
const ALL = Object.entries(SETS).flatMap(([t, c]) => c.keys.map((k) => ({ t, k, c })));
const HUBS = ['/nnat-practice-test/', '/olsat-practice-test/'];
const PAGES = [...HUBS, ...ALL.map(({ t, k }) => `/${t}-practice-test/${k}/`)];
const loadSet = (t, k) => JSON.parse(readFileSync(src(manifestAll[t][k].file.replace(/^\//, '')), 'utf8'));

before(() => { execFileSync(join(root, 'node_modules/.bin/eleventy'), ['--output=' + out], { cwd: root, stdio: 'pipe' }); });

test('manifest lists exactly the six NNAT and six OLSAT sets', () => {
  for (const [t, c] of Object.entries(SETS)) assert.deepEqual(Object.keys(manifestAll[t]).sort(), [...c.keys].sort(), t);
});

for (const { t, k, c } of ALL) {
  test(`data contract: ${t} ${k}`, () => {
    const m = manifestAll[t][k];
    const d = loadSet(t, k);
    assert.equal(d.schemaVersion, 1);
    assert.equal(d.setId, m.setId);
    assert.equal(d.setId, `${t}-${k}`);
    assert.equal(d.test, t);
    assert.deepEqual(d.gradeKeys, c.grades[k]);
    assert.equal(m.gradeLabel, c.labels[k]);
    assert.equal(d.levelLabel, c.levels[k]);
    assert.equal(m.levelLabel, c.levels[k]);
    assert.equal(d.items.length, 60);
    assert.equal(m.itemCount, 60);
    assert.deepEqual(d.icons, {});
    const ids = d.items.map((i) => i.id);
    assert.equal(new Set(ids).size, 60, 'unique ids');
    d.items.forEach((it, i) => {
      assert.equal(it.number, i + 1);
      assert.deepEqual(it.choices.map((x) => x.id), ['A', 'B', 'C', 'D', 'E', 'F'].slice(0, it.choices.length), `${it.id} choice ids are A, B, C... in order`);
      assert.equal(it.correctChoiceIds.length, 1, it.id);
      assert.ok(it.choices.some((x) => x.id === it.correctChoiceIds[0]), `${it.id} key is a choice`);
      assert.ok(['picture', 'text', 'series'].includes(it.kind), it.id);
      assert.ok(it.prompt && it.explanation, `${it.id} prompt and explanation`);
      if (it.kind === 'picture') for (const ch of it.choices) assert.ok(Array.isArray(ch.box), `${it.id} ${ch.id} box`);
      else for (const ch of it.choices) assert.ok(ch.text, `${it.id} ${ch.id} text`);
    });
    const covered = d.sections.flatMap((s) => s.itemIds);
    assert.deepEqual([...covered].sort(), [...ids].sort(), 'sections cover each item once');
    for (const s of d.sections) assert.equal(s.count, s.itemIds.length);
    assert.doesNotMatch(readFileSync(src(m.file.replace(/^\//, "")), "utf8"), /qimg:|apps\.apple\.com|Audit/);
  });

  test(`images: ${t} ${k} every referenced image exists, is WebP, and the crop boxes sit inside it`, () => {
    const d = loadSet(t, k);
    const used = new Set();
    for (const it of d.items.filter((i) => i.picture)) {
      const m = it.picture.svg.match(/<svg[^>]*viewBox="([^"]+)"[^>]*><image ([^>]*)\/><\/svg>/);
      assert.ok(m, `${it.id} svg shape`);
      const img = m[2];
      const href = img.match(/href="([^"]+)"/)[1];
      assert.match(href, new RegExp(`^/assets/practice/img/${t}-${k}/[A-Za-z0-9-]+\\.[0-9a-f]{8}\\.webp$`), it.id);
      const f = src(href.replace(/^\//, ''));
      assert.ok(existsSync(f) && statSync(f).size > 200, `${it.id} image ${href}`);
      assert.equal(readFileSync(f).subarray(0, 4).toString('latin1'), 'RIFF', `${it.id} is a RIFF/WebP file`);
      used.add(href.split('/').pop());
      const num = (a) => parseFloat(img.match(new RegExp(`\\b${a}="([^"]+)"`))[1]);
      const [x, y, w, h] = [num('x'), num('y'), num('width'), num('height')];
      const inside = (b) => b[0] >= x - 0.01 && b[1] >= y - 0.01 && b[0] + b[2] <= x + w + 0.01 && b[1] + b[3] <= y + h + 0.01;
      if (it.picture.stemBox) assert.ok(inside(it.picture.stemBox), `${it.id} stem box inside image`);
      for (const ch of it.choices) assert.ok(inside(ch.box), `${it.id} ${ch.id} box inside image`);
      assert.ok(it.picture.stemBox || it.choices.length, it.id);
    }
    const dir = src(`assets/practice/img/${t}-${k}`);
    assert.deepEqual(readdirSync(dir).sort(), [...used].sort(), 'no unreferenced images in the set folder');
  });
}

test('NNAT sets are all pictures; OLSAT Levels A-B are all pictures', () => {
  for (const k of SETS.nnat.keys) assert.ok(loadSet('nnat', k).items.every((i) => i.kind === 'picture'), k);
  for (const k of ['kindergarten', 'grade-1']) assert.ok(loadSet('olsat', k).items.every((i) => i.kind === 'picture'), k);
});

test('every generated NNAT/OLSAT page exists with one H1, unique title, canonical, no placeholders', () => {
  const titles = new Set(), descs = new Set();
  for (const p of PAGES) {
    assert.ok(existsSync(join(out, p, 'index.html')), p);
    const h = read(p);
    assert.equal((h.match(/<h1[\s>]/g) || []).length, 1, p + ' h1');
    const ti = h.match(/<title>([^<]+)<\/title>/)[1];
    assert.ok(!titles.has(ti), 'dup title ' + ti); titles.add(ti);
    const de = h.match(/<meta name="description" content="([^"]+)"/)[1];
    assert.ok(!descs.has(de), 'dup description ' + p); descs.add(de);
    assert.equal(h.match(/<link rel="canonical" href="([^"]+)"/)[1], 'https://theshepherdstore.com' + p);
    assert.doesNotMatch(h, /undefined|\[object|NaN|\{\{|\{%|\[\]/, p + ' placeholder');
    assert.doesNotMatch(h, /CognitaKids[^_.a-z"\/']/, 'brand spelled as two words: ' + p);
    assert.doesNotMatch(h, /coming soon/i, p);
  }
});

test('set pages: title pattern with grade range, trademark line, noscript, links', () => {
  for (const { t, k, c } of ALL) {
    const p = `/${t}-practice-test/${k}/`;
    const h = read(p);
    assert.ok(h.includes(`<title>Free ${c.labels[k]} ${c.code} Practice Questions | Cognita Kids</title>`), p);
    assert.ok(h.includes(`<h1>Free ${c.labels[k]} ${c.code} Practice Questions</h1>`), p);
    assert.match(h, c.trademark, p);
    assert.match(h, /<noscript>/);
    assert.ok(h.includes('href="/free-practice-tests/"'));
    assert.ok(h.includes(`href="/${t}-practice-test/"`));
    assert.ok(h.includes(`data-src="${manifestAll[t][k].file}"`));
    assert.ok(h.includes(c.levels[k]), p + ' level label');
  }
  assert.ok(read('/nnat-practice-test/grade-3-4/').includes('<title>Free Grade 3\u20134 NNAT Practice Questions | Cognita Kids</title>'));
  assert.ok(read('/olsat-practice-test/grade-6-8/').includes('<title>Free Grade 6\u20138 OLSAT Practice Questions | Cognita Kids</title>'));
});

test('hubs list all six sets, link to the sets, and the free-practice hub links to both hubs', () => {
  for (const [t, c] of Object.entries(SETS)) {
    const h = read(`/${t}-practice-test/`);
    for (const k of c.keys) assert.ok(h.includes(`href="/${t}-practice-test/${k}/"`), `${t} ${k}`);
    assert.ok(h.includes(`<h1>Free ${c.code} Practice Questions</h1>`));
    assert.match(h, c.trademark);
  }
  const f = read('/free-practice-tests/');
  for (const { t, k } of ALL) assert.ok(f.includes(`href="/${t}-practice-test/${k}/"`), `${t} ${k}`);
});

test('no app links or app claims, no analytics or third-party scripts on any NNAT/OLSAT page', () => {
  for (const p of PAGES) {
    const h = read(p);
    assert.doesNotMatch(h, /apps\.apple\.com|itunes\.apple|App Store|testflight|play\.google/i, p + ' app link');
    assert.doesNotMatch(h, /Cognita Kids app|iOS app|iPhone|iPad|the app\b|our app\b/i, p + ' app claim');
    assert.doesNotMatch(h, /gtag|googletagmanager|google-analytics|analytics|plausible|fbq|hotjar|clarity\.ms|doubleclick|localStorage|sessionStorage|document\.cookie/i, p + ' analytics');
    const scripts = [...h.matchAll(/<script\b([^>]*)>/g)].map((m) => m[1]);
    for (const a of scripts) assert.ok(/type="application\/ld\+json"|src="\/assets\/practice\/practice\.js"/.test(a), `${p} unexpected script: ${a}`);
    for (const m of h.matchAll(/(?:src|href)="(https?:)?\/\/([^/"]+)/g)) assert.ok(['fonts.googleapis.com', 'fonts.gstatic.com', 'theshepherdstore.com', 'www.etsy.com'].includes(m[2]), `${p} external host ${m[2]}`);
    assert.doesNotMatch(h, /teacherspayteachers/i, p);
    for (const m of h.matchAll(/href="(https?:\/\/[^"]*etsy\.com[^"]*)"/g)) assert.equal(m[1], 'https://www.etsy.com/shop/CognitaKids', p + ' etsy link has no tracking parameters');
  }
});

test('every internal link and asset on the new pages resolves, including pictures in the data', () => {
  for (const p of [...PAGES, '/free-practice-tests/']) {
    const h = read(p);
    for (const m of h.matchAll(/(?:href|src)="(\/[^"#?]*)"/g)) {
      const u = m[1];
      const f = u.endsWith('/') ? join(out, u, 'index.html') : join(out, u);
      assert.ok(existsSync(f) && statSync(f).isFile(), `${p} -> ${u}`);
    }
  }
  for (const { t, k } of ALL) {
    const d = loadSet(t, k);
    for (const m of JSON.stringify(d).matchAll(/href=\\"(\/assets\/[^"\\]+)\\"/g)) assert.ok(existsSync(join(out, m[1])), `built file ${m[1]}`);
  }
});

test('sitemap lists the 14 new URLs once each', () => {
  const s = readFileSync(join(out, 'sitemap.xml'), 'utf8');
  const locs = [...s.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(new Set(locs).size, locs.length);
  for (const p of PAGES) assert.ok(locs.includes('https://theshepherdstore.com' + p), p);
  for (const keep of ['/', '/cognitakids/', '/buddypoints/', '/support/', '/privacy/', '/terms/', '/free-practice-tests/', '/cogat-practice-test/']) assert.ok(locs.includes('https://theshepherdstore.com' + keep), keep);
});

test('spokenText: recorded text wins; otherwise prompt, stem and word choices; picture choices are not described', () => {
  assert.equal(P.spokenText({ spoken: 'hello', prompt: 'p', choices: [] }), 'hello');
  const t = P.spokenText({ spoken: null, prompt: 'Which comes next?', stem: ['1 2 3 ?'], choices: [{ id: 'A', text: '4' }, { id: 'B', text: '5' }] });
  assert.equal(t, 'Which comes next? 1 2 3 ? The choices are: A, 4. B, 5.');
  const pic = P.spokenText({ spoken: null, prompt: 'Which piece fits?', stem: null, choices: ['A', 'B', 'C', 'D', 'E'].map((id) => ({ id, text: null, box: [0, 0, 1, 1] })) });
  assert.equal(pic, 'Which piece fits? Look at the picture and choose A, B, C, D or E.');
});
