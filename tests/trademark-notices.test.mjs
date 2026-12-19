import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const SITE = '_site';
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const pages = walk(SITE).filter((f) => f.endsWith('index.html')).map((f) => ({ f, url: '/' + path.relative(SITE, path.dirname(f)).replace(/\\/g, '/') + '/', h: fs.readFileSync(f, 'utf8') }));
const marks = (h) => (h.match(/registered trademarks? of/g) || []).length;
const names = (h) => ['CogAT®', 'NNAT®', 'OLSAT®'].filter((n) => h.includes(n + ' ') || h.includes(n + ' and'));

for (const [prefix, own, others] of [['/cogat-practice-test/', 'CogAT®', ['NNAT®', 'OLSAT®']], ['/nnat-practice-test/', 'NNAT®', ['CogAT®', 'OLSAT®']], ['/olsat-practice-test/', 'OLSAT®', ['CogAT®', 'NNAT®']]]) {
  test(`${prefix} pages carry exactly one trademark notice, for their own test`, () => {
    const set = pages.filter((p) => p.url.startsWith(prefix));
    assert.ok(set.length >= 3, prefix);
    for (const p of set) {
      assert.equal(marks(p.h), 1, `${p.url} has ${marks(p.h)} trademark notices`);
      assert.ok(p.h.includes(own), `${p.url} must name ${own}`);
      for (const o of others) assert.ok(!p.h.includes(o), `${p.url} names ${o}`);
    }
  });
}

test('free practice hub has a single combined notice', () => {
  const p = pages.find((x) => x.url === '/free-practice-tests/');
  assert.equal(marks(p.h), 3); // one paragraph naming CogAT, NNAT and OLSAT
  assert.equal((p.h.match(/<p[^>]*>[^<]*registered trademark/g) || []).length, 1);
});

test('Fluent Emoji credit appears on OLSAT sets that use emoji pictures, and not on text-only sets', () => {
  for (const k of ['kindergarten', 'grade-1', 'grade-2']) assert.match(fs.readFileSync(`_site/olsat-practice-test/${k}/index.html`, 'utf8'), /Microsoft Fluent Emoji/, k);
  for (const k of ['grade-3', 'grade-4-5', 'grade-6-8']) assert.doesNotMatch(fs.readFileSync(`_site/olsat-practice-test/${k}/index.html`, 'utf8'), /Fluent Emoji/, k);
});

test('no page still tells people to press "Check answer"', () => {
  for (const p of pages) assert.doesNotMatch(p.h, /Check answer|check your answer/i, p.url);
});
