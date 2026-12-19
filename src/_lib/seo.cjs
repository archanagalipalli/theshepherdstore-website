// SEO helpers used by base.njk and the practice templates (registered as Nunjucks filters in eleventy.config.js):
// share-image lookup (fails the build if an image is missing), BreadcrumbList JSON-LD, and the FAQ shown on practice pages
// (the same list renders the visible FAQ and the FAQPage JSON-LD, so the two can never differ).
const fs = require('node:fs');
const path = require('node:path');

const SITE = 'https://theshepherdstore.com';
const SHARE_DIR = path.join(__dirname, '..', 'assets', 'share');
const SUFFIX = / \| Cognita Kids$/;
const PREFIXES = { '/cogat-practice-test/': 'CogAT', '/nnat-practice-test/': 'NNAT', '/olsat-practice-test/': 'OLSAT' };

// pageShare: Open Graph / Twitter image for a page. shareImage is a site path such as /assets/share/cogat-grade-2.png.
// Pages without one get the default image if they are Cognita Kids pages; other brands get no image.
function shareMeta(shareImage, brand, title) {
  const clean = String(title || '').replace(SUFFIX, '');
  let file = shareImage;
  let alt;
  if (file) {
    alt = `${clean}. Free practice from Cognita Kids.`;
  } else if (brand === 'cognitakids') {
    file = '/assets/share/default.png';
    alt = 'Cognita Kids: practice that builds confidence. Gifted and talented test prep for kids.';
  } else return null;
  const name = path.basename(file);
  if (!fs.existsSync(path.join(SHARE_DIR, name))) {
    throw new Error(`Missing share image src/assets/share/${name} (needed by "${title}"). Run: python3 scripts/make-share-images.py`);
  }
  return { url: SITE + file, alt: alt.replace(/\s+/g, ' '), width: 1200, height: 630 };
}

function breadcrumbLd(url, cogatSets, nnatSets, olsatSets, guideTitle) {
  if (!url) return null;
  const items = [['Home', '/']];
  if (url.startsWith('/guides/')) {
    items.push(['Parent guides', '/guides/']);
    if (url !== '/guides/') items.push([guideTitle || url, url]);
    return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + p })) };
  }
  const hub = [['Free practice tests', '/free-practice-tests/']];
  if (url === '/free-practice-tests/') items.push(...hub);
  else {
    const prefix = Object.keys(PREFIXES).find((p) => url.startsWith(p));
    if (!prefix) return null;
    items.push(...hub, [PREFIXES[prefix], prefix]);
    if (url !== prefix) {
      const sets = { CogAT: cogatSets, NNAT: nnatSets, OLSAT: olsatSets }[PREFIXES[prefix]];
      const g = sets.find((s) => s.url === url);
      if (!g) throw new Error('breadcrumbLd: no practice set for ' + url);
      items.push([g.label, g.url]);
    }
  }
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + p })),
  };
}

const FREE = 'Yes. There is no email sign-up, no login and no payment, and nothing to install.';
function hubFaq(code) {
  const items = [
    [`Is this the real ${code}?`, `No. These are original practice questions written in the style of ${code === 'CogAT' ? 'CogAT' : 'the ' + code}. Practice scores do not predict official ${code} scores.`],
    [code === 'CogAT' ? 'Does my child need an account or an app?' : 'Does my child need an account?',
      code === 'CogAT' ? 'No. There is no login, email sign-up or payment, and nothing to install. The same free sample is also in the Cognita Kids iOS app.' : 'No. There is no login, email sign-up or payment, and nothing to install.'],
    ['Who reads the questions?', code === 'CogAT'
      ? 'For Kindergarten, Grade 1 and Grade 2, an adult reads the directions and questions aloud. For Grades 3 to 8, a child can read the questions, and a parent can use the Read aloud button if the device supports it.'
      : 'For Kindergarten, Grade 1 and Grade 2, an adult reads the directions and questions aloud. For older grades, a child can read the questions, and a parent can use the Read aloud button if the device supports it.'],
    ['Is it timed?', 'No. Take as long as you need, and use the review list to go back to any question.'],
    ["Is my child's data stored?", 'No. Answers stay in the page while it is open. We do not use cookies or stored data for the practice, and closing the page clears everything.'],
  ];
  if (code === 'CogAT') items.push(['Can I get more practice?', 'Yes. The <a href="https://apps.apple.com/app/id6838017651" target="_blank" rel="noopener">Cognita Kids app</a> and the <a href="https://www.etsy.com/shop/CognitaKids" target="_blank" rel="noopener">Cognita Kids Etsy shop</a> have more.']);
  return items;
}

function setFaq(g, code) {
  const sameLevel = g.multiGrade ? ` It is one shared set for ${g.label}, so use it for any of those grades.` : '';
  return [
    ['Is this practice free, and do I need to sign up?', `${FREE} All ${g.itemCount} questions are free.`],
    ['What grades is this set for?', `This set is written for ${g.label}${g.levelLabel ? ' (' + g.levelLabel + ')' : ''}.${sameLevel} The other grades have their own free sets.`],
    ['Is it timed?', 'No. Take as long as you need, and use the review list to go back to any question. Each answer comes with an explanation.'],
    [`Does a practice score predict the real ${code} score?`, `No. These are original questions in the style of the ${code}, not the real test, so a practice score does not predict an official ${code} score. Use the set to get comfortable with the question types and to see which ones to practice more.`],
  ];
}

function allFaq() {
  return [
    ['Is this free, and do I need to sign up?', FREE],
    ['Which grades are covered?', 'Kindergarten to Grade 8. Each test has one free set for every test level, and some levels cover two or three grades.'],
    ['Are these the real tests?', 'No. These are original practice questions written in the style of the CogAT, NNAT and OLSAT. Practice scores do not predict official scores on any of these tests.'],
    ['Is my child\'s data stored?', 'No. Answers stay in the page while it is open. We do not use cookies or stored data for the practice, and closing the page clears everything.'],
  ];
}

// FAQ for a page URL, or null. Hubs and set pages only.
function faqFor(url, cogatSets, nnatSets, olsatSets) {
  if (url === '/free-practice-tests/') return allFaq().map(([q, a]) => ({ q, a }));
  const prefix = Object.keys(PREFIXES).find((p) => url && url.startsWith(p));
  if (!prefix) return null;
  const code = PREFIXES[prefix];
  const raw = url === prefix ? hubFaq(code) : (() => {
    const g = { CogAT: cogatSets, NNAT: nnatSets, OLSAT: olsatSets }[code].find((s) => s.url === url);
    if (!g) throw new Error('faqFor: no practice set for ' + url);
    return setFaq(g, code);
  })();
  return raw.map(([q, a]) => ({ q, a }));
}

const stripTags = (h) => h.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
function faqLd(items) {
  if (!items || !items.length) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((i) => ({ '@type': 'Question', name: i.q, acceptedAnswer: { '@type': 'Answer', text: stripTags(i.a) } })),
  };
}

module.exports = { shareMeta, breadcrumbLd, faqFor, faqLd };
