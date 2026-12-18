// DOM layer for the free practice page. All state is kept in memory only (no storage, cookies or network
// beyond loading the question file). Logic lives in practice-core.mjs.
import * as P from './practice-core.mjs';

const app = document.getElementById('practice');
const root = document.getElementById('cp-root');
const live = document.getElementById('cp-live');
// Test name for the result note and the error link (the CogAT pages do not set these).
const TEST = app.dataset.test || 'CogAT';
const HUB = app.dataset.hub || '/cogat-practice-test/';
const canSpeak = 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function';

let S = null;
let ui = { view: 'start', reviewOpen: false, forceDirections: false };

function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return el;
}
const btn = (label, onclick, cls = '', extra = {}) => h('button', { type: 'button', class: 'cp-btn ' + cls, onclick, ...extra }, label);
const announce = (msg) => { live.textContent = ''; setTimeout(() => { live.textContent = msg; }, 30); };

// ---- trusted same-origin SVG, parsed and stripped of anything active ----
function svgNode(markup) {
  const doc = new DOMParser().parseFromString(markup, 'image/svg+xml');
  const svg = doc.documentElement;
  if (!svg || svg.nodeName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) return null;
  svg.querySelectorAll('script,foreignObject,iframe,style').forEach((n) => n.remove());
  svg.querySelectorAll('*').forEach((n) => [...n.attributes].forEach((a) => {
    if (/^on/i.test(a.name) || /^\s*javascript:/i.test(a.value)) n.removeAttribute(a.name);
  }));
  return document.importNode(svg, true);
}

// ---- speech ----
function speak(text) {
  if (!canSpeak || !text) return;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(new window.SpeechSynthesisUtterance(text));
}
const stopSpeech = () => { if (canSpeak) window.speechSynthesis.cancel(); };
const readBtn = (text) => (canSpeak ? btn('Read aloud', () => speak(text), '', { 'aria-label': 'Read aloud' }) : null);

// ---- confirm dialog ----
function confirmDialog(message, okLabel, onOk) {
  const dlg = h('dialog', { 'aria-labelledby': 'cp-dlg-msg' },
    h('p', { id: 'cp-dlg-msg' }, message),
    h('div', { class: 'cp-row' },
      btn('Cancel', () => dlg.close(), ''),
      btn(okLabel, () => { dlg.close(); onOk(); }, 'cp-btn-primary')));
  dlg.addEventListener('close', () => { dlg.remove(); });
  root.append(dlg);
  if (typeof dlg.showModal === 'function') dlg.showModal(); else if (window.confirm(message)) { dlg.remove(); onOk(); }
}

// ---- rendering ----
function draw(focusSel, message) {
  root.replaceChildren(ui.view === 'start' ? startView() : ui.view === 'results' ? resultsView() : questionView());
  if (message) announce(message);
  if (focusSel) { const el = root.querySelector(focusSel); if (el) el.focus({ preventScroll: false }); }
}

function modeFieldset() {
  const mk = (val, label) => h('label', null, h('input', { type: 'radio', name: 'cp-mode', value: val, checked: S.mode === val, onchange: () => { S = P.setMode(S, val); draw(`input[name=cp-mode][value=${val}]`, val === P.MODES.END ? 'Answers will be shown at the end.' : 'Answers will be shown after each question.'); } }), label);
  return h('fieldset', { class: 'cp-mode' }, h('legend', null, 'Show answers'), mk(P.MODES.EACH, 'After each question'), mk(P.MODES.END, 'At the end'));
}

function startView() {
  return h('div', null,
    h('h2', { id: 'cp-q-heading', tabindex: '-1', class: 'cp-q' }, 'Ready when you are'),
    h('p', null, `${P.total(S)} questions, untimed. ${P.isEarlyGrade(S.data) ? 'An adult reads each question aloud.' : 'Read each question yourself, or use the Read aloud button if your device supports it.'} Choosing an answer does not show whether it is right: press "Check answer" when you are ready.`),
    modeFieldset(),
    h('div', { class: 'cp-row' }, btn('Start practice', () => { ui.view = 'question'; draw('#cp-q-heading', 'Practice started.'); }, 'cp-btn-primary', { id: 'cp-start' })));
}

function topBar() {
  const pr = P.progress(S);
  const sec = P.currentSection(S);
  const pos = P.positionInSection(S);
  return h('div', null,
    h('div', { class: 'cp-top' },
      h('p', { class: 'cp-progress-text' }, `Question ${pr.current} of ${pr.total}`),
      btn(ui.reviewOpen ? 'Hide review list' : 'Review list', () => { ui.reviewOpen = !ui.reviewOpen; draw(ui.reviewOpen ? '#cp-review' : '#cp-review-toggle'); }, '', { id: 'cp-review-toggle', 'aria-expanded': String(ui.reviewOpen) })),
    h('div', { class: 'cp-bar', role: 'progressbar', 'aria-label': 'Progress', 'aria-valuemin': '1', 'aria-valuemax': String(pr.total), 'aria-valuenow': String(pr.current) }, h('div', { style: `width:${pr.percent}%` })),
    h('p', { class: 'cp-sec' }, `${sec.title} (${P.batteryTitle(sec.battery)}), question ${pos.position} of ${pos.count} in this section`));
}

function reviewPanel() {
  const label = { answered: 'Answered', skipped: 'Skipped', unanswered: 'Unanswered' };
  return h('div', { class: 'cp-review', id: 'cp-review', tabindex: '-1' },
    h('h3', null, 'Review list'),
    h('ul', null, P.reviewList(S).map((r) => h('li', null, h('button', { type: 'button', 'aria-current': r.index === S.index ? 'true' : null, onclick: () => { stopSpeech(); S = P.goTo(S, r.index); ui.reviewOpen = false; ui.forceDirections = false; draw('#cp-q-heading', `Question ${r.number} of ${P.total(S)}`); } }, `Question ${r.number}`, h('small', null, label[r.status]))))));
}

function directionsCard(sec) {
  return h('div', { class: 'cp-dir' },
    h('h2', { id: 'cp-q-heading', tabindex: '-1', class: 'cp-q' }, sec.title),
    h('p', null, sec.directions),
    h('div', { class: 'cp-row' }, readBtn(sec.directions), btn('Start this section', () => { S = P.dismissDirections(S); ui.forceDirections = false; draw('#cp-q-heading', 'Directions closed.'); }, 'cp-btn-primary')));
}

function questionView() {
  const sec = P.currentSection(S);
  const wrap = h('div', null, topBar(), ui.reviewOpen ? reviewPanel() : null);
  if (P.needsDirections(S) || ui.forceDirections) { wrap.append(directionsCard(sec)); return wrap; }
  const it = P.currentItem(S);
  const chosen = S.answers[it.id];
  const res = P.checkResult(S);
  const locked = !!res;
  const bigPics = /^(NA|NS)$/i.test(it.skill || '');
  const textChoices = it.choices.every((c) => c.text != null && c.text !== '');
  const layout = textChoices ? (P.textLayout(it, P.isEarlyGrade(S.data)) === 'grid' ? 'cp-grid' : 'cp-list') : 'cp-pics' + (bigPics ? ' cp-big' : '');

  wrap.append(h('h2', { id: 'cp-q-heading', tabindex: '-1', class: 'cp-q' }, `Question ${it.number}`));
  wrap.append(h('p', { class: 'cp-prompt' }, it.prompt));
  if (it.stem && it.stem.length) {
    if (it.kind === 'series') {
      wrap.append(h('div', { class: 'cp-stem cp-series', role: 'group', 'aria-label': 'Number series: ' + it.stem.join(', ') + ', then what comes next' },
        h('ol', { 'aria-hidden': 'true' }, it.stem.map((n) => h('li', null, n)), h('li', { class: 'cp-series-q' }, '?'))));
    } else wrap.append(h('div', { class: 'cp-stem' }, it.stem.map((l) => h('p', null, l))));
  }
  if (it.picture) {
    const defs = svgNode(P.buildDefsSvg(it, S.data.icons));
    if (defs) wrap.append(defs);
  }
  if (it.picture) {
    const svg = svgNode(P.buildPictureSvg(it, S.data.icons, 'stem', 'Question picture', false));
    if (svg) wrap.append(h('div', { class: 'cp-pic cp-pic-stem' }, svg));
  }
  const fs = h('fieldset', { class: 'cp-choices' }, h('legend', null, 'Choices'));
  const grid = h('div', { class: layout });
  it.choices.forEach((c, i) => {
    const letter = P.choiceLetter(i);
    const tile = h('span', { class: 'cp-tile' + (res && c.id === res.correctId ? ' is-right' : '') + (res && !res.correct && c.id === res.chosenId ? ' is-wrong' : '') },
      h('span', { class: 'cp-badge', 'aria-hidden': 'true' }, letter));
    if (c.text != null && c.text !== '') tile.append(h('span', null, c.text));
    else if (c.box) {
      const svg = svgNode(P.buildPictureSvg(it, S.data.icons, c.id, `Choice ${letter}`, false));
      if (svg) tile.append(svg);
    }
    if (res && c.id === res.correctId) tile.append(h('span', { class: 'cp-mark' }, '\u2713 Correct answer'));
    else if (res && !res.correct && c.id === res.chosenId) tile.append(h('span', { class: 'cp-mark' }, '\u2717 Your answer'));
    const outcome = res && c.id === res.correctId ? (c.id === res.chosenId ? ', your answer, correct' : ', correct answer') : res && c.id === res.chosenId ? ', your answer, incorrect' : '';
    const input = h('input', { type: 'radio', name: 'cp-choice', id: 'cp-c-' + c.id, value: c.id, checked: chosen === c.id, disabled: locked, 'aria-label': (textChoices ? `Choice ${letter}: ${c.text}` : `Choice ${letter}`) + outcome,
      onchange: () => { S = P.selectChoice(S, c.id); draw('#cp-c-' + c.id, `Choice ${letter} selected.`); } });
    grid.append(h('label', { class: 'cp-choice' }, input, tile));
  });
  fs.append(grid);
  wrap.append(fs);

  if (res) {
    wrap.append(h('div', { class: 'cp-feedback ' + (res.correct ? 'right' : 'wrong'), id: 'cp-feedback', tabindex: '-1' },
      h('strong', null, res.correct ? '\u2713 Correct' : `\u2717 Not quite. The correct answer is ${P.choiceLetter(it.choices.findIndex((c) => c.id === res.correctId))}.`),
      h('p', null, res.explanation)));
  }

  const row = h('div', { class: 'cp-row' });
  const rb = readBtn(P.spokenText(it));
  if (rb) row.append(rb);
  if (S.mode === P.MODES.EACH && !res) row.append(btn('Check answer', () => {
    S = P.checkAnswer(S);
    const r = P.checkResult(S);
    draw('#cp-feedback', r.correct ? 'Correct.' : 'Not quite. See the explanation.');
  }, 'cp-btn-primary', { disabled: !chosen, id: 'cp-check' }));
  wrap.append(row);

  const nav = h('div', { class: 'cp-row cp-spread' },
    btn('Back', () => go(() => P.back(S)), '', { disabled: P.isFirst(S) }),
    btn('Skip', () => go(() => P.skip(S)), '', { disabled: P.isLast(S) || !!chosen }),
    P.isLast(S) ? null : btn('Next', () => go(() => P.next(S)), 'cp-btn-primary'),
    btn('Finish', tryFinish, P.isLast(S) ? 'cp-btn-primary' : ''));
  wrap.append(nav);
  wrap.append(h('div', { class: 'cp-row' },
    btn('Section directions', () => { ui.forceDirections = true; draw('#cp-q-heading'); }),
    btn('Restart', () => confirmDialog('Restart and clear all answers? This cannot be undone. Use this on a shared device.', 'Restart', doRestart))));
  wrap.append(modeFieldset());
  return wrap;
}

function go(fn) {
  stopSpeech();
  S = fn();
  ui.reviewOpen = false; ui.forceDirections = false;
  draw('#cp-q-heading', `Question ${P.currentItem(S).number} of ${P.total(S)}`);
}

function tryFinish() {
  const left = P.unansweredCount(S);
  const doFinish = () => { stopSpeech(); S = P.finish(S); ui.view = 'results'; ui.reviewOpen = false; draw('#cp-results-heading', 'Practice finished. Results are shown.'); window.scrollTo(0, app.offsetTop - 12); };
  if (left > 0) confirmDialog(`${left} question${left === 1 ? ' is' : 's are'} not answered. Finish anyway? Unanswered questions count as not correct.`, 'Finish anyway', doFinish);
  else doFinish();
}

function doRestart() {
  stopSpeech();
  S = P.restart(S);
  ui = { view: 'start', reviewOpen: false, forceDirections: false };
  draw('#cp-q-heading', 'Practice restarted. All answers cleared.');
}

function resultsView() {
  const sc = P.score(S);
  const rows = (list, first) => h('table', null,
    h('thead', null, h('tr', null, h('th', { scope: 'col' }, first), h('th', { scope: 'col' }, 'Correct'))),
    h('tbody', null, list.map((r) => h('tr', null, h('th', { scope: 'row' }, r.title || r.battery), h('td', null, `${r.correct} of ${r.total}`)))));
  const review = P.answerReview(S).map((r) => {
    const it = S.itemById[r.id];
    const letter = (id) => { const i = it.choices.findIndex((c) => c.id === id); return i < 0 ? '' : `${P.choiceLetter(i)}${it.choices[i].text ? ': ' + it.choices[i].text : ''}`; };
    const mark = r.outcome === 'correct' ? '\u2713 Correct' : r.outcome === 'incorrect' ? '\u2717 Incorrect' : '\u2013 Skipped';
    return h('div', { class: 'cp-ans' },
      h('h4', { style: 'margin:0;color:#14213D' }, `Question ${r.number}: ${mark}`),
      h('p', { style: 'margin:4px 0' }, r.chosenId ? `Your answer: ${letter(r.chosenId)}. ` : 'No answer given. ', `Correct answer: ${letter(r.correctId)}.`),
      h('p', { style: 'margin:4px 0' }, r.explanation),
      h('div', { class: 'cp-row' }, btn('Go to this question', () => { S = { ...P.goTo(S, r.index), finished: false }; ui.view = 'question'; ui.forceDirections = false; draw('#cp-q-heading', `Question ${r.number}`); })));
  });
  return h('div', null,
    h('h2', { id: 'cp-results-heading', tabindex: '-1', class: 'cp-q' }, 'Your practice results'),
    h('p', { class: 'cp-score' }, `${sc.correct} of ${sc.total}`),
    h('div', { class: 'cp-stats' },
      h('div', { class: 'cp-stat' }, h('b', null, sc.correct), 'Correct'),
      h('div', { class: 'cp-stat' }, h('b', null, sc.incorrect), 'Incorrect'),
      h('div', { class: 'cp-stat' }, h('b', null, sc.skipped), 'Skipped or unanswered')),
    h('p', { class: 'cp-honest' }, `Practice scores show strengths and next steps. They don\u2019t predict official ${TEST}\u00AE scores.`),
    h('h3', null, 'By area'), rows(sc.byBattery, 'Area'),
    h('h3', null, 'By question type'), rows(sc.bySection, 'Question type'),
    h('h3', null, 'Every answer, with explanations'), ...review,
    h('div', { class: 'cp-row' },
      btn('Back to the questions', () => { S = { ...S, finished: false }; ui.view = 'question'; draw('#cp-q-heading'); }),
      btn('Restart', () => confirmDialog('Restart and clear all answers? This cannot be undone. Use this on a shared device.', 'Restart', doRestart), 'cp-btn-primary')));
}

// ---- boot ----
async function boot() {
  try {
    const res = await fetch(app.dataset.src, { credentials: 'omit' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    if (data.schemaVersion !== 1) throw new Error('Unsupported data version');
    S = P.createSession(data);
    draw();
  } catch (e) {
    const pdf = app.dataset.pdf;
    root.replaceChildren(pdf ? h('p', null, 'The practice could not load. You can ', h('a', { href: pdf }, 'download the printable PDF of the same free sample'), ' instead.')
      : h('p', null, 'The practice could not load. Please reload the page, or ', h('a', { href: HUB }, 'choose another grade'), '.'));
  }
}
boot();
