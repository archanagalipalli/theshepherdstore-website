// Printable sample PDFs: one per free practice set (same 60 questions as the online practice).
// File names, page counts and sizes come from printablePdfs.json; labels and links from the practice sets.
const pdfs = require('./printablePdfs.json');
const sets = { cogat: require('./cogatSets.cjs'), nnat: require('./nnatSets.cjs'), olsat: require('./olsatSets.cjs') };
const NAMES = { cogat: 'CogAT', nnat: 'NNAT', olsat: 'OLSAT' };
const NOTICE = {
  cogat: 'CogAT® is a registered trademark of Riverside Assessments, LLC. Cognita Kids is a brand of The Shepherd Store LLC and is not affiliated with, sponsored by, or endorsed by Riverside Assessments, LLC or Riverside Insights. All questions are original.',
  nnat: 'NNAT® and Naglieri Nonverbal Ability Test® are registered trademarks of NCS Pearson, Inc. or its affiliates. Cognita Kids is a brand of The Shepherd Store LLC and is not affiliated with, sponsored by, or endorsed by Pearson. All questions are original.',
  olsat: 'OLSAT® and Otis-Lennon School Ability Test® are registered trademarks of Pearson Education, Inc. or its affiliates. Cognita Kids is a brand of The Shepherd Store LLC and is not affiliated with, sponsored by, or endorsed by Pearson. All questions are original.',
};

const items = [];
const groups = Object.keys(sets).map((test) => {
  const list = sets[test].map((g) => {
    const p = pdfs[test] && pdfs[test][g.key];
    if (!p) throw new Error(`printablePdfs.json has no PDF for ${test} ${g.key}`);
    return {
      test, code: NAMES[test], key: g.key, label: g.label, practiceUrl: g.url, file: p.file, pages: p.pages,
      mb: (p.bytes / 1e6).toFixed(1), url: `/printable-sample-pdfs/${test}/${g.key}/`, notice: NOTICE[test],
    };
  });
  list.forEach((it, i) => { it.prev = list[i - 1] || null; it.next = list[i + 1] || null; items.push(it); });
  return { test, code: NAMES[test], notice: NOTICE[test], list };
});
module.exports = { groups, items };
