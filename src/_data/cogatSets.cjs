// Build-time summary of each grade's question file (from src/assets/practice/*.json, via practiceManifest.json),
// so the page copy is derived from the real data rather than typed per grade.
const fs = require('node:fs');
const path = require('node:path');
const manifest = require('./practiceManifest.json').cogat;

const ORDER = ['kindergarten', 'grade-1', 'grade-2', 'grade-3', 'grade-4', 'grade-5', 'grade-6', 'grade-7', 'grade-8'];
const BATTERY = { verbal: 'Verbal', quant: 'Quantitative', nonverbal: 'Nonverbal' };
// Grade 2 links to its printable PDF of the same 60 questions (see printablePdfs.json).
const PRINTABLE = { 'grade-2': '/assets/printable-pdfs/cognita-kids-cogat-grade-2-free-practice-test.pdf' };

module.exports = ORDER.map((key, i) => {
  const m = manifest[key];
  const data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', m.file.replace(/^\//, '')), 'utf8'));
  const kinds = {};
  for (const it of data.items) kinds[it.kind] = (kinds[it.kind] || 0) + 1;
  const parts = [];
  if (kinds.picture) parts.push(`${kinds.picture} use pictures`);
  if (kinds.text) parts.push(`${kinds.text} use words or numbers`);
  if (kinds.series) parts.push(`${kinds.series} show a number series`);
  const kindText = kinds.picture === data.items.length ? `All ${data.items.length} questions are built around pictures.`
    : `Of the ${data.items.length} questions, ${parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts[0]}.`;
  const batteries = Object.keys(BATTERY).map((b) => ({
    battery: b,
    title: BATTERY[b],
    sections: data.sections.filter((s) => s.battery === b).map((s) => ({ title: s.title, count: s.count, directions: s.directions })),
  }));
  const early = ['kindergarten', 'grade-1', 'grade-2'].includes(key);
  const prev = ORDER[i - 1], next = ORDER[i + 1];
  const link = (k) => (k ? { key: k, label: manifest[k].gradeLabel, url: `/cogat-practice-test/${k}/` } : null);
  return {
    key, url: `/cogat-practice-test/${key}/`, label: m.gradeLabel, file: m.file, setId: m.setId,
    itemCount: m.itemCount, levelLabel: m.levelLabel, early, kinds, kindText, batteries,
    sectionCount: data.sections.length, hasSpoken: data.items.every((it) => !!it.spoken),
    printable: PRINTABLE[key] || null, prev: link(prev), next: link(next),
  };
});
