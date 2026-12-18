import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as P from '../src/assets/practice/practice-core.mjs';

const data = JSON.parse(readFileSync(new URL('./fixtures/cogat-small.json', import.meta.url), 'utf8'));
const fresh = (o) => P.createSession(data, o);
const correctOf = (s) => s.itemById[s.order[s.index]].correctChoiceIds[0];
const wrongOf = (s) => s.itemById[s.order[s.index]].choices.find((c) => c.id !== correctOf(s)).id;

function runAll(pick) {
  let s = fresh();
  for (let i = 0; i < P.total(s); i++) {
    const c = pick(s);
    if (c === 'skip') s = P.skip(s);
    else { s = P.selectChoice(s, c); s = P.next(s); }
  }
  return P.finish(s);
}

test('all correct', () => {
  const r = P.score(runAll(correctOf));
  assert.deepEqual([r.correct, r.incorrect, r.skipped, r.total, r.raw], [6, 0, 0, 6, '6 of 6']);
});
test('all incorrect', () => {
  const r = P.score(runAll(wrongOf));
  assert.deepEqual([r.correct, r.incorrect, r.skipped], [0, 6, 0]);
});
test('all skipped', () => {
  const s = runAll(() => 'skip');
  const r = P.score(s);
  assert.deepEqual([r.correct, r.incorrect, r.skipped, r.raw], [0, 0, 6, '0 of 6']);
  assert.equal(P.status(s, 0), 'skipped');
});
test('mixed with per-battery and per-section breakdown', () => {
  let n = 0;
  const s = runAll((st) => { n++; return n === 1 ? correctOf(st) : n === 2 ? wrongOf(st) : n === 3 ? 'skip' : n === 4 ? correctOf(st) : n === 5 ? correctOf(st) : wrongOf(st); });
  const r = P.score(s);
  assert.deepEqual([r.correct, r.incorrect, r.skipped], [3, 2, 1]);
  assert.deepEqual(r.byBattery.map((b) => [b.battery, b.correct, b.total]), [['Verbal', 1, 2], ['Quantitative', 1, 2], ['Nonverbal', 1, 2]]);
  assert.deepEqual(r.bySection.map((b) => [b.title, b.correct, b.total]), [['Verbal Analogies', 1, 2], ['Number Series', 1, 2], ['Figure Matrices', 1, 2]]);
});
test('partial completion: unanswered count as not correct', () => {
  let s = fresh();
  s = P.selectChoice(s, correctOf(s));
  const r = P.score(P.finish(s));
  assert.deepEqual([r.correct, r.skipped, r.total], [1, 5, 6]);
  assert.equal(P.unansweredCount(s), 5);
  assert.equal(P.status(s, 3), 'unanswered');
});
test('back navigation keeps answers and can change them', () => {
  let s = fresh();
  s = P.selectChoice(s, 'b'); s = P.next(s); s = P.selectChoice(s, 'a');
  s = P.back(s);
  assert.equal(s.answers.q1, 'b');
  s = P.selectChoice(s, 'c');
  assert.equal(s.answers.q1, 'c');
  assert.equal(s.answers.q2, 'a');
  s = P.back(s); assert.equal(s.index, 0);
});
test('answer is locked after Check; end mode never shows Check so answers stay editable', () => {
  let s = fresh();
  s = P.checkAnswer(P.selectChoice(s, 'b'));
  assert.equal(P.checkResult(s).correct, false);
  assert.equal(P.selectChoice(s, 'a').answers.q1, 'b');
  let e = fresh({ mode: 'end' });
  e = P.selectChoice(e, 'b');
  assert.equal(P.selectChoice(e, 'a').answers.q1, 'a');
});
test('selecting does not reveal; check required', () => {
  const s = P.selectChoice(fresh(), 'a');
  assert.equal(P.checkResult(s), null);
});
test('restart clears everything, keeps mode', () => {
  let s = P.setMode(fresh(), 'end');
  s = P.next(P.selectChoice(s, 'a'));
  s = P.restart(P.finish(s));
  assert.deepEqual([s.index, Object.keys(s.answers).length, s.finished, s.mode], [0, 0, false, 'end']);
});
test('section and question numbering', () => {
  const s = fresh();
  assert.deepEqual(P.positionInSection(s, 3), { position: 2, count: 2 });
  assert.equal(P.sectionIndexAt(s, 2), 1);
  assert.deepEqual(P.progress(P.goTo(s, 6)), { current: 6, total: 6, percent: 100 });
  assert.equal(P.goTo(s, -3).index, 0);
  assert.equal(P.reviewList(s)[4].number, 5);
});
test('directions shown once per section until dismissed', () => {
  let s = fresh();
  assert.equal(P.needsDirections(s), true);
  s = P.dismissDirections(s);
  assert.equal(P.needsDirections(P.next(s)), false);
  assert.equal(P.needsDirections(P.goTo(s, 2)), true);
});
test('text layout rule', () => {
  assert.equal(P.textLayout(data.items[1]), 'grid');
  assert.equal(P.textLayout(data.items[3]), 'list');
});
test('svg framing and defs builder', () => {
  const it = data.items[2];
  const stem = P.buildPictureSvg(it, data.icons, 'stem');
  assert.match(stem, /viewBox="0 0 200 100"/);
  assert.match(stem, /aria-label="Question picture"/);
  assert.match(stem, /<defs><g id="star"><path/);
  assert.match(stem, /<g id="dot"><circle/);
  assert.ok(stem.indexOf('<defs>') < stem.indexOf('<use'));
  assert.doesNotMatch(stem, /width="400"/);
  const b = P.buildPictureSvg(it, data.icons, 'b', 'Choice B');
  assert.match(b, /viewBox="250 0 50 100"/);
  assert.match(b, /aria-label="Choice B"/);
  assert.equal(P.buildPictureSvg(data.items[0], data.icons), '');
  assert.equal(P.choiceLabel(it, 'c'), 'Choice C');
});
test('battery titles are capitalised for display', () => {
  assert.equal(P.batteryTitle('nonverbal'), 'Nonverbal');
  assert.equal(P.batteryTitle('quant'), 'Quantitative');
  assert.equal(P.score(fresh()).byBattery[0].title, 'Verbal');
});
test('real grade 2 data (when present) scores 60 and frames every picture', async () => {
  const { readdirSync } = await import('node:fs');
  const dir = new URL('../src/assets/practice/', import.meta.url);
  const f = readdirSync(dir).find((n) => /^cogat-grade-2\..+\.json$/.test(n));
  if (!f) return;
  const d = JSON.parse(readFileSync(new URL(f, dir), 'utf8'));
  let s = P.createSession(d);
  assert.equal(P.total(s), 60);
  for (const it of d.items) {
    if (!it.picture) continue;
    const stem = P.buildPictureSvg(it, d.icons, 'stem');
    if (it.picture.stemBox) { if (it.picture.icons.length) assert.match(stem, /<defs>/); } else assert.equal(stem, '');
    for (const c of it.choices) if (c.box) assert.match(P.buildPictureSvg(it, d.icons, c.id), new RegExp(`viewBox="${c.box.join(' ')}"`));
  }
  for (let i = 0; i < 60; i++) { s = P.selectChoice(s, P.currentItem(s).correctChoiceIds[0]); s = P.next(s); }
  assert.equal(P.score(s).raw, '60 of 60');
});
test('checked answer stays locked after switching mode (regression)', () => {
  let s = P.checkAnswer(P.selectChoice(fresh(), 'b'));
  s = P.setMode(s, 'end');
  assert.equal(P.selectChoice(s, 'a').answers.q1, 'b');
  assert.equal(P.checkResult(s).correct, false);
  s = P.setMode(s, 'each');
  assert.equal(P.selectChoice(s, 'a').answers.q1, 'b');
});
test('defs-only svg builder and defs-free picture', () => {
  const it = data.items[2];
  assert.match(P.buildDefsSvg(it, data.icons), /aria-hidden="true"/);
  assert.doesNotMatch(P.buildPictureSvg(it, data.icons, 'stem', 'x', false), /<defs>/);
  assert.equal(P.buildDefsSvg(data.items[0], data.icons), '');
});
test('text layout rule depends on grade', () => {
  const short = { choices: [{ text: '12' }, { text: '7' }, { text: '30' }, { text: '5' }] };
  const long = { choices: [{ text: '1234' }, { text: '7' }] };
  assert.equal(P.textLayout(short, true), 'grid');
  assert.equal(P.textLayout(short, false), 'list');
  assert.equal(P.textLayout(long, true), 'list');
  assert.equal(P.isEarlyGrade({ gradeKeys: ['kindergarten'] }), true);
  assert.equal(P.isEarlyGrade({ gradeKeys: ['grade-2'] }), true);
  assert.equal(P.isEarlyGrade({ gradeKeys: ['grade-3'] }), false);
});
