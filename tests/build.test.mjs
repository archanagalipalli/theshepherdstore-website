import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const out = mkdtempSync(join(tmpdir(), 'site-'));
const KEYS = ['kindergarten', 'grade-1', 'grade-2', 'grade-3', 'grade-4', 'grade-5', 'grade-6', 'grade-7', 'grade-8'];
const PAGES = ['/cogat-practice-test/', '/free-practice-tests/', ...KEYS.map((k) => `/cogat-practice-test/${k}/`)];
const read = (p) => readFileSync(join(out, p, p.endsWith('/') ? 'index.html' : ''), 'utf8');

before(() => { execFileSync(join(root, 'node_modules/.bin/eleventy'), ['--output=' + out], { cwd: root, stdio: 'pipe' }); });

test('every generated page exists with one H1, unique title, canonical, no placeholders', () => {
  const titles = new Set(), descs = new Set(), canon = new Set();
  for (const p of PAGES) {
    assert.ok(existsSync(join(out, p, 'index.html')), p);
    const h = read(p);
    assert.equal((h.match(/<h1[\s>]/g) || []).length, 1, p + ' h1');
    const t = h.match(/<title>([^<]+)<\/title>/)[1];
    assert.ok(!titles.has(t), 'dup title ' + t); titles.add(t);
    const d = h.match(/<meta name="description" content="([^"]+)"/)[1];
    assert.ok(!descs.has(d), 'dup description ' + p); descs.add(d);
    const c = h.match(/<link rel="canonical" href="([^"]+)"/)[1];
    assert.equal(c, 'https://theshepherdstore.com' + p);
    assert.ok(!canon.has(c)); canon.add(c);
    assert.doesNotMatch(h, /undefined|\[object|NaN|\{\{|\{%|\[\]/, p + ' placeholder');
    assert.match(h, /Fluent Emoji|Free practice/);
    assert.doesNotMatch(h, /CognitaKids[^_.a-z"\/']/, 'brand spelled as two words: ' + p);
  }
});

test('grade pages: titles, level label, printable only for Grade 2, no TPT', () => {
  assert.match(read('/cogat-practice-test/kindergarten/'), /<title>Free Kindergarten CogAT Practice Questions \| Cognita Kids<\/title>/);
  assert.match(read('/cogat-practice-test/grade-5/'), /<title>Free Grade 5 CogAT Practice Questions \| Cognita Kids<\/title>/);
  for (const k of KEYS) {
    const h = read(`/cogat-practice-test/${k}/`);
    assert.equal(/Level \d/.test(h), k === 'grade-2', k + ' level label');
    assert.equal(h.includes('Free_Sample.pdf'), k === 'grade-2', k + ' printable');
    assert.doesNotMatch(h, /teacherspayteachers/i);
    assert.match(h, /apps\.apple\.com\/app\/id6838017651/);
    assert.match(h, /etsy\.com\/shop\/CognitaKids/);
    assert.match(h, /<noscript>/);
    assert.match(h, /href="\/free-practice-tests\/"/);
    assert.match(h, /href="\/cogat-practice-test\/"/);
  }
});

test('hub lists nine grades and NNAT/OLSAT as coming soon without links', () => {
  const h = read('/free-practice-tests/');
  for (const k of KEYS) assert.ok(h.includes(`href="/cogat-practice-test/${k}/"`), k);
  assert.match(h, /NNAT-style practice<\/b><span[^>]*>Coming soon/);
  assert.match(h, /OLSAT-style practice<\/b><span[^>]*>Coming soon/);
  assert.doesNotMatch(h, /grade-9|nnat-practice|olsat-practice/);
});

test('every internal link and asset resolves to a built file', () => {
  const pages = [...PAGES, '/404.html'];
  for (const p of pages) {
    const h = read(p);
    for (const m of h.matchAll(/(?:href|src)="(\/[^"#?]*)"/g)) {
      const u = m[1];
      const f = u.endsWith('/') ? join(out, u, 'index.html') : join(out, u);
      assert.ok(existsSync(f) && statSync(f).isFile(), `${p} -> ${u}`);
    }
  }
});

test('sitemap and robots', () => {
  const s = readFileSync(join(out, 'sitemap.xml'), 'utf8');
  const locs = [...s.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(new Set(locs).size, locs.length);
  for (const p of PAGES) assert.ok(locs.includes('https://theshepherdstore.com' + p), p);
  for (const l of locs) {
    const path = l.replace('https://theshepherdstore.com', '');
    assert.ok(existsSync(join(out, path, 'index.html')), 'sitemap url not built: ' + l);
  }
  const r = readFileSync(join(out, 'robots.txt'), 'utf8');
  assert.match(r, /^Sitemap: https:\/\/theshepherdstore\.com\/sitemap\.xml$/m);
  assert.doesNotMatch(r, /Disallow: \/\s*$/m);
});

test('no analytics, cookies or storage in practice files', () => {
  const js = readFileSync(join(root, 'src/assets/practice/practice.js'), 'utf8');
  assert.doesNotMatch(js, /localStorage|sessionStorage|document\.cookie|gtag|analytics/);
});

test('grades 3-8 data fully supported: text with stem and series', () => {
  for (const k of KEYS.slice(3)) {
    const h = read(`/cogat-practice-test/${k}/`);
    assert.match(h, /33 use words or numbers/);
    assert.match(h, /7 show a number series/);
  }
});
