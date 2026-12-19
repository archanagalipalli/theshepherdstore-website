// Pure logic for the free practice page: no DOM access. Imported by practice.js and by tests.

const BATTERY_TITLES = { verbal: 'Verbal', quant: 'Quantitative', quantitative: 'Quantitative', nonverbal: 'Nonverbal' };
export const batteryTitle = (b) => BATTERY_TITLES[String(b || '').toLowerCase()] || (b ? b.charAt(0).toUpperCase() + b.slice(1) : '');
export const MODES = { EACH: 'each', END: 'end' };

export function createSession(data, opts = {}) {
  if (!data || !Array.isArray(data.items) || !Array.isArray(data.sections)) throw new Error('Invalid practice data');
  const itemById = {};
  for (const it of data.items) itemById[it.id] = it;
  const sectionOfItem = {};
  data.sections.forEach((s, si) => s.itemIds.forEach((id) => { sectionOfItem[id] = si; }));
  return {
    data, itemById, sectionOfItem,
    order: data.items.map((i) => i.id),
    index: 0,
    answers: {},      // itemId -> choiceId
    skipped: {},      // itemId -> true (explicitly skipped)
    checked: {},      // itemId -> true (Check answer pressed)
    seenSections: {}, // section index -> true once directions were shown
    mode: opts.mode === MODES.END ? MODES.END : MODES.EACH,
    finished: false,
  };
}

const clone = (s) => ({ ...s, answers: { ...s.answers }, skipped: { ...s.skipped }, checked: { ...s.checked }, seenSections: { ...s.seenSections } });

export const total = (s) => s.order.length;
export const currentItem = (s) => s.itemById[s.order[s.index]];
export const sectionIndexAt = (s, i) => s.sectionOfItem[s.order[i]];
export const currentSection = (s) => s.data.sections[sectionIndexAt(s, s.index)];

// Position of the question inside its section, e.g. {position: 3, count: 7}.
export function positionInSection(s, i = s.index) {
  const sec = s.data.sections[sectionIndexAt(s, i)];
  return { position: sec.itemIds.indexOf(s.order[i]) + 1, count: sec.itemIds.length };
}

export function progress(s) {
  const n = total(s);
  return { current: s.index + 1, total: n, percent: Math.round(((s.index + 1) / n) * 100) };
}

export function status(s, i) {
  const id = s.order[i];
  if (s.answers[id]) return 'answered';
  if (s.skipped[id]) return 'skipped';
  return 'unanswered';
}

// True when the directions card should be shown for the current question: the first time a section is
// entered, until dismissed. (The reader can re-open directions at any time through the UI.)
export function needsDirections(s) {
  const si = sectionIndexAt(s, s.index);
  return !s.seenSections[si];
}
export function dismissDirections(s) {
  const n = clone(s); n.seenSections[sectionIndexAt(s, s.index)] = true; return n;
}

export function selectChoice(s, choiceId) {
  if (s.finished) return s;
  const it = currentItem(s);
  if (!it.choices.some((c) => c.id === choiceId)) return s;
  if (s.checked[it.id]) return s; // locked once checked, in every mode
  const n = clone(s);
  n.answers[it.id] = choiceId;
  delete n.skipped[it.id];
  return n;
}

export function checkAnswer(s) {
  const it = currentItem(s);
  if (!s.answers[it.id]) return s;
  const n = clone(s); n.checked[it.id] = true; return n;
}

export function isCorrect(item, choiceId) {
  return !!choiceId && choiceId === item.correctChoiceIds[0];
}

export function checkResult(s) {
  const it = currentItem(s);
  if (!s.checked[it.id]) return null;
  const chosen = s.answers[it.id];
  return { correct: isCorrect(it, chosen), chosenId: chosen, correctId: it.correctChoiceIds[0], explanation: it.explanation };
}

function moveTo(s, i) {
  const n = clone(s);
  n.index = Math.max(0, Math.min(total(s) - 1, i));
  return n;
}
export const next = (s) => moveTo(s, s.index + 1);
export const back = (s) => moveTo(s, s.index - 1);
export const goTo = (s, i) => moveTo(s, i);
export const isFirst = (s) => s.index === 0;
export const isLast = (s) => s.index === total(s) - 1;

export function skip(s) {
  if (s.finished) return s;
  const it = currentItem(s);
  const n = clone(s);
  if (!n.answers[it.id]) n.skipped[it.id] = true;
  return isLast(s) ? n : { ...n, index: s.index + 1 };
}

export function unansweredCount(s) {
  return s.order.filter((id) => !s.answers[id]).length;
}
export function finish(s) { return { ...clone(s), finished: true }; }
export function setMode(s, mode) { return { ...clone(s), mode: mode === MODES.END ? MODES.END : MODES.EACH }; }
export function restart(s) { return createSession(s.data, { mode: s.mode }); }

export function reviewList(s) {
  return s.order.map((id, i) => ({ index: i, number: s.itemById[id].number, id, status: status(s, i), sectionTitle: s.data.sections[s.sectionOfItem[id]].title }));
}

// Scoring, same as the iOS app: correct = answer equals correctChoiceIds[0]; total = number of items.
export function score(s) {
  const bySection = s.data.sections.map((sec) => ({ key: sec.key, title: sec.title, battery: sec.battery, correct: 0, total: sec.itemIds.length }));
  const byBattery = {};
  let correct = 0, answered = 0;
  s.order.forEach((id) => {
    const it = s.itemById[id];
    const si = s.sectionOfItem[id];
    const b = (byBattery[it.battery] ||= { battery: it.battery, title: batteryTitle(it.battery), correct: 0, total: 0 });
    b.total += 1;
    if (s.answers[id]) answered += 1;
    if (isCorrect(it, s.answers[id])) { correct += 1; b.correct += 1; bySection[si].correct += 1; }
  });
  const t = total(s);
  return { correct, incorrect: answered - correct, skipped: t - answered, total: t, raw: `${correct} of ${t}`, byBattery: Object.values(byBattery), bySection };
}

export function answerReview(s) {
  return s.order.map((id, i) => {
    const it = s.itemById[id];
    const chosen = s.answers[id] || null;
    return {
      index: i, number: it.number, id, prompt: it.prompt, explanation: it.explanation,
      chosenId: chosen, correctId: it.correctChoiceIds[0],
      outcome: !chosen ? 'skipped' : isCorrect(it, chosen) ? 'correct' : 'incorrect',
      // Why there is no answer: pressed Skip, or the question was never answered.
      status: chosen ? 'answered' : s.skipped[id] ? 'skipped' : 'unanswered',
    };
  });
}

// Text for the "Read aloud" button. Sets without recorded spoken text (NNAT, OLSAT Levels D-F) read the prompt,
// the stem and any word or number choices; picture choices are not described.
export function spokenText(item) {
  if (item.spoken) return item.spoken;
  const parts = [item.prompt];
  if (item.stem && item.stem.length) parts.push(item.stem.join('. '));
  if (item.choices.length && item.choices.every((c) => c.text)) {
    parts.push('The choices are: ' + item.choices.map((c, i) => `${choiceLetter(i)}, ${c.text}.`).join(' '));
  } else parts.push(`Look at the picture and choose ${item.choices.map((_, i) => choiceLetter(i)).join(', ').replace(/, ([A-Z])$/, ' or $1')}.`);
  return parts.filter(Boolean).join(' ');
}

// Number-grid / number-rule rows ("17   13", "1   2   3   ?") keep their columns when the stem has 2 or more spaces between
// cells. Returns an array of rows, each an array of cell strings, or null when the stem should stay plain text.
// CogAT stems are never changed (Grade 3-8 word lists use the same 3-space gap and keep their current look), number
// series have their own boxes, and a stem with no wide gap is left alone.
export function stemGrid(item, test = '') {
  if (!item || /^cogat$/i.test(test) || item.kind === 'series') return null;
  const st = item.stem;
  if (!Array.isArray(st) || !st.length || !st.every((r) => typeof r === 'string')) return null;
  if (!st.some((r) => /\S {2,}\S/.test(r))) return null;
  const rows = st.map((r) => r.trim().split(/ {2,}/).filter((c) => c !== ''));
  return rows.every((r) => r.length) ? rows : null;
}

// Letter badge for choice position.
export const choiceLetter = (i) => String.fromCharCode(65 + i);

// Text choices go in two columns only when every choice is 3 characters or fewer AND the grade is
// Kindergarten, 1 or 2 (earlyGrade, default true); otherwise one per row.
export function textLayout(item, earlyGrade = true) {
  return earlyGrade && item.choices.length > 0 && item.choices.every((c) => c.text !== null && c.text !== undefined && String(c.text).length <= 3) ? 'grid' : 'list';
}

// Kindergarten, Grade 1 and Grade 2 questions are read aloud by an adult.
export function isEarlyGrade(data) {
  return (data.gradeKeys || []).some((k) => ['kindergarten', 'grade-1', 'grade-2'].includes(k));
}

// ---- SVG framing -------------------------------------------------------------------------------
const OPEN_SVG = /<svg\b[^>]*>/i;

export function buildDefsSvg(item, icons) {
  const d = item.picture ? buildDefs(item.picture.icons, icons) : '';
  return d ? `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" aria-hidden="true" focusable="false" style="position:absolute">${d}</svg>` : '';
}

export function buildDefs(iconIds, icons) {
  if (!iconIds || !iconIds.length) return '';
  return '<defs>' + iconIds.map((id) => `<g id="${id}">${icons[id] || ''}</g>`).join('') + '</defs>';
}

// part: 'stem' or a choice id. Returns a standalone SVG string showing only that part.
export function buildPictureSvg(item, icons, part = 'stem', label, withDefs = true, boxOverride = null) {
  const pic = item.picture;
  if (!pic) return '';
  const box = boxOverride || (part === 'stem' ? pic.stemBox : (item.choices.find((c) => c.id === part) || {}).box);
  if (!box) return '';
  const m = pic.svg.match(OPEN_SVG);
  if (!m) return '';
  let open = m[0];
  const vb = box.join(' ');
  open = /viewBox\s*=\s*"[^"]*"/i.test(open) ? open.replace(/viewBox\s*=\s*"[^"]*"/i, `viewBox="${vb}"`) : open.replace(/<svg\b/i, `<svg viewBox="${vb}"`);
  open = open.replace(/\s(width|height)\s*=\s*"[^"]*"/gi, '');
  open = open.replace(/\s(role|aria-label)\s*=\s*"[^"]*"/gi, '');
  open = open.replace(/<svg\b/i, `<svg role="img" aria-label="${(label || (part === 'stem' ? 'Question picture' : 'Picture')).replace(/"/g, '&quot;')}"`);
  return open + (withDefs ? buildDefs(pic.icons, icons) : '') + pic.svg.slice(m.index + m[0].length);
}

export function choiceLabel(item, choiceId) {
  const i = item.choices.findIndex((c) => c.id === choiceId);
  return i < 0 ? '' : `Choice ${choiceLetter(i)}`;
}

// Wide figure rows (5 or more equal cells in one picture, or an analogy of two pairs) are tiny on a phone. This returns two viewBox crops,
// the first cells and the rest, cut through the middle of the gap between cells so no neighbouring artwork shows.
// Returns null when the row is short enough to stay as one picture.
export function splitStemBox(box, prompt = '') {
  if (!box || box.length !== 4) return null;
  const [x, y, w, h] = box;
  // "The first two figures go together" analogies are two pairs (A -> B | C -> ?) with a divider line in the middle.
  if (/first two (figures|pictures|shapes) go together/i.test(prompt) && w / h > 3) {
    const m = w * 0.03;
    return { cells: [2, 2], boxes: [[x, y, w / 2 - m, h], [x + w / 2 + m, y, w / 2 - m, h]] };
  }
  const n = Math.floor(w / h + 0.1);
  if (n < 5) return null;
  const per = Math.ceil(n / 2);
  const cell = w / (n + 0.11 * (n - 1));
  const cut = x + per * 1.11 * cell - 0.055 * cell;
  return { cells: [per, n - per], boxes: [[x, y, cut - x, h], [cut, y, x + w - cut, h]] };
}
