import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const manifest = JSON.parse(readFileSync(new URL('../src/_data/practiceManifest.json', import.meta.url), 'utf8')).cogat;
const KEYS = ['kindergarten', 'grade-1', 'grade-2', 'grade-3', 'grade-4', 'grade-5', 'grade-6', 'grade-7', 'grade-8'];

test('manifest lists exactly the nine CogAT grades', () => {
  assert.deepEqual(Object.keys(manifest).sort(), [...KEYS].sort());
});

for (const key of KEYS) {
  test(`data contract: ${key}`, () => {
    const m = manifest[key];
    const d = JSON.parse(readFileSync(new URL('../src' + m.file, import.meta.url), 'utf8'));
    assert.equal(d.schemaVersion, 1);
    assert.equal(d.setId, m.setId);
    assert.equal(d.items.length, 60);
    assert.equal(m.itemCount, 60);
    const ids = d.items.map((i) => i.id);
    assert.equal(new Set(ids).size, 60, 'unique ids');
    for (const it of d.items) {
      const letters = it.choices.map((c) => c.id);
      assert.ok(it.correctChoiceIds.length >= 1, it.id);
      for (const c of it.correctChoiceIds) assert.ok(letters.includes(c), `${it.id} key ${c}`);
      assert.ok(['picture', 'text', 'series'].includes(it.kind), it.id);
      if (it.kind === 'series') assert.ok(it.stem && it.stem.length >= 3, it.id);
      if (it.kind === 'text') assert.ok(it.choices.every((c) => c.text), it.id);
      assert.ok(it.spoken && it.explanation && it.prompt, it.id);
      if (it.picture) for (const ic of it.picture.icons) assert.ok(d.icons[ic], `${it.id} icon ${ic}`);
    }
    const covered = d.sections.flatMap((s) => s.itemIds);
    assert.equal(covered.length, 60);
    assert.deepEqual([...covered].sort(), [...ids].sort(), 'sections cover each item once');
    for (const s of d.sections) assert.equal(s.count, s.itemIds.length);
    if (key !== 'grade-2') assert.equal(m.levelLabel, null);
  });
}
