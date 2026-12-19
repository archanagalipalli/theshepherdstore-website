import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pickSamples } from '../src/_lib/sample-questions.mjs';

const root = new URL('..', import.meta.url).pathname;
const out = mkdtempSync(join(tmpdir(), 'site-seo-'));
const manifest = JSON.parse(readFileSync(join(root, 'src/_data/practiceManifest.json'), 'utf8'));
const SITE = 'https://theshepherdstore.com';
const SETS = Object.entries(manifest).flatMap(([t, sets]) => Object.entries(sets).map(([k, m]) => ({ t, k, m, url: `/${t}-practice-test/${k}/` })));
const HUBS = ['/cogat-practice-test/', '/nnat-practice-test/', '/olsat-practice-test/', '/free-practice-tests/'];
const PAGES = [...SETS.map((s) => s.url), ...HUBS];
const read = (p) => readFileSync(join(out, p, 'index.html'), 'utf8');
const meta = (h, attr, name) => (h.match(new RegExp(`<meta ${attr}="${name}" content="([^"]*)"`)) || [])[1];
const ld = (h) => [...h.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map((m) => JSON.parse(m[1]));
const decode = (s) => s.replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'");
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

before(() => { execFileSync(join(root, 'node_modules/.bin/eleventy'), ['--output=' + out], { cwd: root, stdio: 'pipe' }); });

test('there are 21 practice sets and 4 hubs', () => { assert.equal(SETS.length, 21); assert.equal(PAGES.length, 25); });

test('Open Graph and Twitter tags on every practice page, with absolute https URLs', () => {
  for (const p of PAGES) {
    const h = read(p);
    assert.equal(meta(h, 'property', 'og:site_name'), 'Cognita Kids', p);
    assert.equal(meta(h, 'property', 'og:type'), 'website');
    assert.ok(meta(h, 'property', 'og:title').length > 10 && !/\| Cognita Kids/.test(meta(h, 'property', 'og:title')), p + ' og:title');
    assert.equal(meta(h, 'property', 'og:description'), meta(h, 'name', 'description'));
    assert.equal(meta(h, 'property', 'og:url'), SITE + p);
    const img = meta(h, 'property', 'og:image');
    assert.match(img, /^https:\/\/theshepherdstore\.com\/assets\/share\/[a-z0-9-]+\.png$/, p);
    assert.equal(meta(h, 'property', 'og:image:width'), '1200');
    assert.equal(meta(h, 'property', 'og:image:height'), '630');
    assert.ok(meta(h, 'property', 'og:image:alt').length > 10);
    assert.equal(meta(h, 'name', 'twitter:card'), 'summary_large_image');
    assert.equal(meta(h, 'name', 'twitter:title'), meta(h, 'property', 'og:title'));
    assert.equal(meta(h, 'name', 'twitter:description'), meta(h, 'name', 'description'));
    assert.equal(meta(h, 'name', 'twitter:image'), img);
    assert.ok(existsSync(join(out, img.replace(SITE, ''))), 'image is published: ' + img);
  }
});

test('each set page uses its own share image; hubs use theirs', () => {
  for (const s of SETS) assert.equal(meta(read(s.url), 'property', 'og:image'), `${SITE}/assets/share/${s.m.setId}.png`);
  assert.equal(meta(read('/cogat-practice-test/'), 'property', 'og:image'), `${SITE}/assets/share/hub-cogat.png`);
  assert.equal(meta(read('/free-practice-tests/'), 'property', 'og:image'), `${SITE}/assets/share/hub-free-practice-tests.png`);
});

test('other Cognita Kids pages get the default image; other brands get no image', () => {
  const home = readFileSync(join(out, 'cognitakids/index.html'), 'utf8');
  assert.equal(meta(home, 'property', 'og:image'), `${SITE}/assets/share/default.png`);
  const bp = readFileSync(join(out, 'buddypoints/index.html'), 'utf8');
  assert.equal(meta(bp, 'property', 'og:image'), undefined);
  assert.equal(meta(bp, 'name', 'twitter:card'), 'summary');
});

test('share image files exist for every set, hub and the default; PNG 1200x630 under 150 KB', () => {
  const names = [...SETS.map((s) => `${s.m.setId}.png`), 'hub-cogat.png', 'hub-nnat.png', 'hub-olsat.png', 'hub-free-practice-tests.png', 'default.png'];
  for (const n of names) {
    const f = join(root, 'src/assets/share', n);
    assert.ok(existsSync(f), n);
    assert.ok(statSync(f).size < 150 * 1024, `${n} is ${statSync(f).size} bytes`);
    const b = readFileSync(f);
    assert.equal(b.subarray(1, 4).toString(), 'PNG');
    assert.equal(b.readUInt32BE(16), 1200, n + ' width');
    assert.equal(b.readUInt32BE(20), 630, n + ' height');
  }
});

test('JSON-LD parses; every practice page has a BreadcrumbList ending at its own canonical URL; LearningResource kept on sets', () => {
  for (const p of PAGES) {
    const blocks = ld(read(p));
    const bc = blocks.find((b) => b['@type'] === 'BreadcrumbList');
    assert.ok(bc, p + ' breadcrumb');
    const items = bc.itemListElement;
    assert.deepEqual(items.map((i) => i.position), items.map((_, i) => i + 1));
    assert.equal(items[0].name, 'Home'); assert.equal(items[0].item, SITE + '/');
    assert.equal(items[1].name, 'Free practice tests'); assert.equal(items[1].item, SITE + '/free-practice-tests/');
    assert.equal(items.at(-1).item, SITE + p);
    for (const i of items) assert.match(i.item, /^https:\/\//);
    const depth = p === '/free-practice-tests/' ? 2 : HUBS.includes(p) ? 3 : 4;
    assert.equal(items.length, depth, p);
    if (!HUBS.includes(p)) assert.ok(blocks.some((b) => b['@type'] === 'LearningResource' && b.isAccessibleForFree === true), p + ' LearningResource');
  }
  assert.deepEqual(ld(read('/olsat-practice-test/grade-4-5/'))[1].itemListElement.map((i) => i.name), ['Home', 'Free practice tests', 'OLSAT', 'Grade 4\u20135']);
});

test('FAQPage JSON-LD only marks up questions and answers that are visible on the page', () => {
  for (const p of PAGES) {
    const h = read(p);
    const faq = ld(h).find((b) => b['@type'] === 'FAQPage');
    assert.ok(faq, p + ' faq');
    assert.ok(faq.mainEntity.length >= 4, p);
    const visible = h.replace(/<script[\s\S]*?<\/script>/g, '');
    for (const q of faq.mainEntity) {
      const sum = decode(visible.match(/<summary>([^<]*)<\/summary>/g).join('\n'));
      assert.ok(sum.includes(q.name), `${p}: visible question "${q.name}"`);
      const text = decode(visible.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
      assert.ok(text.includes(q.acceptedAnswer.text), `${p}: visible answer for "${q.name}"`);
    }
    // no JSON-LD question without a visible one
    const faqSection = visible.slice(visible.indexOf('<section class="cp-faq"'), visible.indexOf('</section>', visible.indexOf('<section class="cp-faq"')));
    assert.equal(faq.mainEntity.length, (faqSection.match(/<summary>/g) || []).length, p);
  }
});

test('set-page FAQ says a practice score does not predict the real score', () => {
  for (const s of SETS) assert.match(read(s.url), /does not predict an official \w+ score/, s.url);
});

test('static sample section: 3 unedited questions with answers, taken from the exported data', () => {
  for (const s of SETS) {
    const h = read(s.url);
    const sec = h.slice(h.indexOf('<section class="cp-sample"'), h.indexOf('</section>', h.indexOf('<section class="cp-sample"')));
    assert.ok(sec.length > 500, s.url + ' sample section');
    assert.equal((sec.match(/<article class="cp-sq"/g) || []).length, 3, s.url);
    assert.match(sec, /href="#practice"[^>]*>Start the full 60-question practice</, s.url);
    assert.ok(h.includes('id="practice"'));
    const data = JSON.parse(readFileSync(join(root, 'src', manifest[s.t][s.k].file.replace(/^\//, '')), 'utf8'));
    const picks = pickSamples(data);
    assert.equal(new Set(picks.map((it) => data.sections.find((x) => x.itemIds.includes(it.id)).key)).size >= 2, true);
    const arts = sec.split('<article ').slice(1);
    picks.forEach((it, i) => {
      const a = arts[i];
      assert.ok(a.includes(`<p class="cp-prompt">${esc(it.prompt)}</p>`), `${s.url} prompt ${it.id}`);
      assert.ok(a.includes(esc(it.explanation)), `${s.url} explanation ${it.id}`);
      const letter = String.fromCharCode(65 + it.choices.findIndex((c) => c.id === it.correctChoiceIds[0]));
      assert.ok(a.includes(`<strong>Correct answer: ${letter}.</strong>`), `${s.url} answer ${it.id}`);
      assert.equal((a.match(/<li class="cp-tile">/g) || []).length, it.choices.length);
      if (it.choices.every((c) => c.text)) for (const c of it.choices) assert.ok(a.includes(esc(c.text)), `${s.url} choice text`);
      else assert.equal((a.match(/role="img" aria-label="Sample question \d, choice [A-F]"/g) || []).length, it.choices.length);
      if (it.picture && it.picture.stemBox) assert.match(a, /role="img" aria-label="Sample question \d, picture/);
    });
  }
});

test('static sample ids are unique on every practice page, and every <use> target exists', () => {
  for (const p of PAGES) {
    const h = read(p).replace(/<script[\s\S]*?<\/script>/g, '');
    const ids = [...h.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    const dup = ids.filter((x, i) => ids.indexOf(x) !== i);
    assert.deepEqual(dup, [], p + ' duplicate ids');
    for (const m of h.matchAll(/(?:href|xlink:href)="#([^"]+)"/g)) assert.ok(ids.includes(m[1]), `${p} dangling #${m[1]}`);
    for (const m of h.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(m[1]), `${p} dangling url(#${m[1]})`);
  }
});

test('NNAT and OLSAT pages (including samples and FAQ) have no App Store or app claims', () => {
  for (const s of SETS.filter((x) => x.t !== 'cogat').concat([{ url: '/nnat-practice-test/' }, { url: '/olsat-practice-test/' }])) {
    const full = read(s.url);
    assert.doesNotMatch(full, /apps\.apple\.com/, s.url);
    const main = full.slice(full.indexOf('<main'), full.indexOf('</main>')).replace(/<[^>]+>/g, ' '); // the site header/footer have a generic Support link
    assert.doesNotMatch(main, /App Store|iPhone|iPad|\biOS\b|\bapps?\b/i, s.url);
  }
});

test('no analytics, cookies or third-party scripts on practice pages', () => {
  for (const p of PAGES) {
    const h = read(p);
    const srcs = [...h.matchAll(/<script\b[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(srcs, HUBS.includes(p) ? [] : ['/assets/practice/practice.js'], p);
    assert.doesNotMatch(h, /gtag|google-analytics|googletagmanager|fbq\(|document\.cookie|localStorage/, p);
  }
});

const GUIDES = ['what-is-the-cogat', 'cogat-scores-explained', 'how-to-prepare-for-the-cogat', 'nnat-vs-olsat'];

test('parent guides are built, in the sitemap, linked from the hub, with one notice, breadcrumb and Article markup', () => {
  const sm = readFileSync(join(out, 'sitemap.xml'), 'utf8');
  assert.ok(sm.includes('/guides/</loc>'));
  const hub = readFileSync(join(out, 'guides/index.html'), 'utf8');
  for (const slug of GUIDES) {
    const f = join(out, 'guides', slug, 'index.html');
    assert.ok(existsSync(f), slug);
    const h = readFileSync(f, 'utf8');
    assert.ok(sm.includes(`/guides/${slug}/</loc>`), slug + ' sitemap');
    assert.ok(hub.includes(`href="/guides/${slug}/"`), slug + ' hub link');
    assert.equal((h.match(/not affiliated with, sponsored by, or endorsed by/g) || []).length, 1, slug + ' notice');
    assert.equal((h.match(/<h1[ >]/g) || []).length, 1, slug + ' h1');
    const ld = [...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
    assert.ok(ld.some((x) => x['@type'] === 'Article'), slug + ' Article');
    assert.ok(ld.some((x) => x['@type'] === 'BreadcrumbList' && x.itemListElement.length === 3), slug + ' breadcrumb');
    assert.match(h, /rel="canonical" href="https:\/\/theshepherdstore\.com\/guides\//);
    assert.match(h, /\]?href="\/(cogat|nnat|olsat)-practice-test\//);
    const words = h.match(/<article>([\s\S]*?)<\/article>/)[1].replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
    assert.ok(words >= 700 && words <= 1200, `${slug} ${words} words`);
  }
  assert.ok(!existsSync(join(out, '_drafts')));
});

test('NNAT/OLSAT guide makes no claim that the app has NNAT or OLSAT; broken links check for guide pages', () => {
  const h = readFileSync(join(out, 'guides/nnat-vs-olsat/index.html'), 'utf8');
  const card = h.match(/<aside class="app-card"[\s\S]*?<\/aside>/)[0];
  assert.doesNotMatch(card, /NNAT|OLSAT/);
  for (const slug of GUIDES) {
    const t = readFileSync(join(out, 'guides', slug, 'index.html'), 'utf8');
    for (const m of t.matchAll(/href="(\/[^"#?]*)"/g)) {
      const p = m[1];
      if (/\.(png|pdf|css|js|svg)$/.test(p)) continue;
      assert.ok(existsSync(join(out, p, p.endsWith('/') ? 'index.html' : '')), `${slug} links to missing ${p}`);
    }
  }
});
