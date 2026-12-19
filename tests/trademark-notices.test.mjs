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
