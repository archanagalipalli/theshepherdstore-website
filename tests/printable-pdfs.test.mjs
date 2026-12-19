import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const SITE = '_site';
const read = (p) => fs.readFileSync(`${SITE}${p}`, 'utf8');
const SETS = {
  cogat: ['kindergarten', 'grade-1', 'grade-2', 'grade-3', 'grade-4', 'grade-5', 'grade-6', 'grade-7', 'grade-8'],
  nnat: ['kindergarten', 'grade-1', 'grade-2', 'grade-3-4', 'grade-5-6', 'grade-7-8'],
  olsat: ['kindergarten', 'grade-1', 'grade-2', 'grade-3', 'grade-4-5', 'grade-6-8'],
};
const MARKS = { cogat: 'CogAT®', nnat: 'NNAT®', olsat: 'OLSAT®' };

test('hub lists every PDF page under CogAT, NNAT and OLSAT', () => {
  const h = read('/printable-sample-pdfs/index.html');
  for (const [t, keys] of Object.entries(SETS)) for (const k of keys) assert.ok(h.includes(`href="/printable-sample-pdfs/${t}/${k}/"`), `${t} ${k}`);
  for (const id of ['cogat', 'nnat', 'olsat']) assert.ok(h.includes(`id="${id}"`));
});

test('each grade page embeds a real PDF that exists, with open and download links, one notice, app card with no NNAT/OLSAT claim', () => {
  for (const [t, keys] of Object.entries(SETS)) for (const k of keys) {
    const h = read(`/printable-sample-pdfs/${t}/${k}/index.html`);
    const m = h.match(/<iframe class="pdf-frame" src="([^"]+)"/);
    assert.ok(m, `${t} ${k} iframe`);
    const f = `${SITE}${m[1]}`;
    assert.ok(fs.existsSync(f), `${f} exists`);
    assert.equal(fs.readFileSync(f).subarray(0, 5).toString(), '%PDF-');
    assert.ok(h.includes('Open the PDF') && h.includes(' download>'));
    assert.equal((h.match(/registered trademarks? of/g) || []).length, 1, `${t} ${k} notice`);
    assert.ok(h.includes(MARKS[t]));
    assert.ok(h.includes('apps.apple.com/app/id6838017651'), 'app link');
    assert.equal((h.match(/class="app-card"/g) || []).length, 2, 'two app cards');
    if (t !== 'cogat') assert.ok(!/NNAT|OLSAT/.test(h.match(/<aside class="app-card"[\s\S]*?<\/aside>/)[0]), 'app card makes no NNAT/OLSAT claim');
    assert.ok(h.includes(`/${t}-practice-test/${k}/`), 'links to the online practice');
  }
});

test('homepage sample links and menus go to the hub; sitemap lists the new pages', () => {
  const c = read('/cognitakids/index.html');
  assert.ok(!c.includes('Free_Sample.pdf'));
  assert.equal((c.match(/href="\/printable-sample-pdfs\/"/g) || []).length >= 3, true);
  assert.ok(read('/index.html').includes('Printable PDFs'));
  const s = read('/sitemap.xml');
  assert.ok(s.includes('/printable-sample-pdfs/</loc>') && s.includes('/printable-sample-pdfs/olsat/grade-6-8/</loc>'));
});

test('the old Grade 2 PDF address still works', () => {
  assert.ok(fs.existsSync(`${SITE}/CognitaKids_CogAT_Grade2_Free_Sample.pdf`));
});
