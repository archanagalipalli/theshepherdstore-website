// Shared build-time summary for the NNAT and OLSAT free practice sets (same data contract v1 as CogAT).
// Page copy is derived from the real data files (src/assets/practice/*.json, via practiceManifest.json).
const fs = require('node:fs');
const path = require('node:path');
const manifestAll = require('../_data/practiceManifest.json');

const BATTERY = { verbal: 'Verbal', quant: 'Quantitative', nonverbal: 'Nonverbal' };
const EARLY = ['kindergarten', 'grade-1', 'grade-2'];

module.exports = function practiceSets(test, order) {
  const manifest = manifestAll[test];
  if (!manifest) throw new Error(`practiceManifest.json has no "${test}" section`);
  return order.map((key, i) => {
    const m = manifest[key];
    if (!m) throw new Error(`practiceManifest.json ${test} has no set "${key}"`);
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
    })).filter((b) => b.sections.length);
    const early = data.gradeKeys.some((k) => EARLY.includes(k));
    const link = (k) => (k ? { key: k, label: manifest[k].gradeLabel, url: `/${test}-practice-test/${k}/` } : null);
    return {
      key, url: `/${test}-practice-test/${key}/`, label: m.gradeLabel, file: m.file, setId: m.setId,
      itemCount: m.itemCount, levelLabel: m.levelLabel, gradeLabels: data.gradeLabels, multiGrade: data.gradeKeys.length > 1,
      early, kinds, kindText, batteries, sectionCount: data.sections.length,
      sections: data.sections.map((s) => ({ title: s.title, count: s.count })),
      prev: link(order[i - 1]), next: link(order[i + 1]),
    };
  });
};
