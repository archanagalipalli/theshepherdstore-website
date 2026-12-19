// Build-time "Sample questions from this set" section: three questions from the set's exported data
// (src/assets/practice/*.json), rendered as plain HTML so search engines can read them without running JavaScript.
// Question text, choices, answers and explanations are used exactly as exported (only HTML-escaped).
// Pictures reuse buildPictureSvg from practice-core.mjs, the same function the interactive practice uses.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as P from '../assets/practice/practice-core.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const cache = new Map();
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const BATTERY_ORDER = ['verbal', 'quant', 'nonverbal'];

function load(file) {
  if (!cache.has(file)) cache.set(file, JSON.parse(fs.readFileSync(path.join(root, file.replace(/^\//, '')), 'utf8')));
  return cache.get(file);
}

// Deterministic choice: the first question of the first section of each battery (verbal, quantitative, nonverbal);
// if that gives fewer than 3, the first question of the remaining sections in order; if still fewer
// (OLSAT has two sections), the middle question of the largest section, preferring a different question kind.
export function pickSamples(data, n = 3) {
  const byId = new Map(data.items.map((it) => [it.id, it]));
  const picked = [];
  const add = (it) => { if (it && !picked.includes(it) && picked.length < n) picked.push(it); };
  const firstOf = (s) => byId.get(s.itemIds[0]);
  const used = new Set();
  for (const b of BATTERY_ORDER) {
    const s = data.sections.find((x) => x.battery === b);
    if (s) { add(firstOf(s)); used.add(s); }
  }
  for (const s of data.sections) if (!used.has(s)) add(firstOf(s));
  const largest = [...data.sections].sort((a, b) => b.itemIds.length - a.itemIds.length)[0];
  const mid = largest.itemIds.map((id) => byId.get(id));
  const mids = [Math.floor(mid.length / 2), Math.floor(mid.length / 4), Math.floor((mid.length * 3) / 4)];
  const kinds = new Set(picked.map((p) => p.kind));
  for (const i of mids) if (!kinds.has(mid[i].kind)) add(mid[i]);
  for (const i of mids) add(mid[i]);
  if (picked.length < n) throw new Error(`sampleQuestions: could not pick ${n} questions for ${data.setId}`);
  // Keep the order they appear in the practice.
  return picked.sort((a, b) => data.items.indexOf(a) - data.items.indexOf(b));
}

// The interactive page defines icon symbols with ids like "i_wrench". The static section uses its own prefixed ids
// so the page never contains two elements with the same id.
const prefixUses = (svg) => svg.replace(/href="#(i_[^"]+)"/g, 'href="#sq-$1"').replace(/url\(#(i_[^)]+)\)/g, 'url(#sq-$1)').replace(/\bid="(i_[^"]+)"/g, 'id="sq-$1"');

// Each picture's artwork is written once, in a hidden <defs> as <g id="sqN-pic">, together with the icons it uses.
// The stem and every choice are small <svg viewBox> crops that <use> it (the same crop boxes buildPictureSvg uses), so
// the artwork is not repeated for every choice.
function pictureBody(it, icons) {
  const full = P.buildPictureSvg(it, icons, 'stem', 'x', false, it.picture.stemBox || [0, 0, 1, 1]);
  return prefixUses(full.slice(full.indexOf('>') + 1, full.lastIndexOf('</svg>')));
}

function defsFor(items, icons) {
  const ids = [...new Set(items.flatMap((it) => (it.picture ? it.picture.icons : [])))];
  const pics = items.map((it, i) => (it.picture ? `<g id="sq${i + 1}-pic">${pictureBody(it, icons)}</g>` : '')).join('');
  if (!ids.length && !pics) return '';
  return '<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" aria-hidden="true" focusable="false" style="position:absolute"><defs>'
    + ids.map((id) => prefixUses(`<g id="${id}">${icons[id] || ''}</g>`)).join('') + pics + '</defs></svg>';
}

// A crop of the picture: same viewBox that buildPictureSvg would give for this part, labelled for screen readers.
function crop(it, n, part, label, box) {
  const b = box || (part === 'stem' ? it.picture.stemBox : it.choices.find((c) => c.id === part).box);
  return b ? `<svg viewBox="${b.join(' ')}" role="img" aria-label="${esc(label)}"><use href="#sq${n}-pic"/></svg>` : '';
}

function renderQuestion(it, n, data, sec) {
  const icons = data.icons;
  const lab = (l) => `Sample question ${n}, ${l}`;
  let h = `<article class="cp-sq" aria-labelledby="sq${n}-h">\n<h3 id="sq${n}-h">Sample question ${n}: ${esc(sec.title)}</h3>\n`;
  h += `<p class="cp-sq-dir"><strong>Directions:</strong> ${esc(sec.directions)}</p>\n<p class="cp-prompt">${esc(it.prompt)}</p>\n`;
  if (it.stem && it.stem.length) {
    h += it.kind === 'series'
      ? `<div class="cp-stem cp-series"><p>Number series: ${it.stem.map(esc).join(', ')}, ?</p></div>\n`
      : `<div class="cp-stem">${it.stem.map((l) => `<p>${esc(l)}</p>`).join('')}</div>\n`;
  }
  if (it.picture) {
    const whole = crop(it, n, 'stem', lab('picture'));
    const split = P.splitStemBox(it.picture.stemBox, it.prompt);
    let rows = '';
    if (split) {
      rows = '<div class="cp-split">' + split.boxes.map((b, i) => {
        const svg = crop(it, n, 'stem', lab(i === 0 ? 'picture, first row' : 'picture, second row'), b);
        return svg.replace(/^<svg\b/, `<svg style="width:${Math.round((b[2] / split.boxes[0][2]) * 1000) / 10}%"`);
      }).join('') + '</div>';
    }
    if (whole) h += `<div class="cp-pic cp-pic-stem${rows ? ' cp-has-split' : ''}">${whole}${rows}</div>\n`;
  }
  const letters = it.choices.map((_, i) => P.choiceLetter(i));
  const textChoices = it.choices.every((c) => c.text != null && c.text !== '');
  const layout = textChoices ? (P.textLayout(it, P.isEarlyGrade(data)) === 'grid' ? 'cp-grid' : 'cp-list')
    : `cp-pics cp-n${it.choices.length}${/^(NA|NS)$/i.test(it.skill || '') ? ' cp-big' : ''}`;
  h += `<ul class="${layout}" aria-label="Choices">\n`;
  it.choices.forEach((c, i) => {
    h += '<li class="cp-tile"><span class="cp-badge" aria-hidden="true">' + letters[i] + '</span>';
    if (textChoices) h += `<span><span class="cp-sr">Choice ${letters[i]}: </span>${esc(c.text)}</span>`;
    else h += crop(it, n, c.id, lab(`choice ${letters[i]}`));
    h += '</li>\n';
  });
  h += '</ul>\n';
  const correct = it.correctChoiceIds.map((id) => letters[it.choices.findIndex((c) => c.id === id)]).join(', ');
  h += `<details class="cp-sq-ans"><summary>Show the answer and explanation</summary><p><strong>Correct answer: ${correct}.</strong> ${esc(it.explanation)}</p></details>\n</article>\n`;
  return h;
}

// Returns the section's HTML. g is a set summary from the page data (needs g.file, g.itemCount).
export function sampleQuestions(g) {
  const data = load(g.file);
  const items = pickSamples(data);
  const secOf = (it) => data.sections.find((s) => s.itemIds.includes(it.id));
  return `<style>.cp-sq{margin:20px 0;padding:16px;border:1px solid #D5DEEE;border-radius:14px;background:#fff}.cp-sq h3{margin-top:0}.cp-sq-dir{font-size:15px;color:#4A5878;margin:0 0 6px}.cp-sq ul{list-style:none;margin:12px 0 0;padding:0}.cp-sq .cp-tile{box-sizing:border-box}.cp-sq-ans{margin-top:14px;border-top:1px solid #D5DEEE;padding-top:4px}.cp-sq-ans summary{min-height:44px;display:flex;align-items:center;cursor:pointer;font-weight:600;color:#14213D}.cp-sq-go{margin:8px 0 0}</style>\n`
    + `<section class="cp-sample" id="sample" aria-labelledby="sample-h">\n<h2 id="sample-h">Sample questions from this set</h2>\n`
    + `<p>Here are ${items.length} of the ${g.itemCount} questions in this set, shown exactly as they appear in the practice, with the correct answer and the explanation.</p>\n`
    + defsFor(items, data.icons) + '\n'
    + items.map((it, i) => renderQuestion(it, i + 1, data, secOf(it))).join('')
    + `<p class="cp-sq-go"><a class="cp-btn cp-btn-primary" href="#practice">Start the full ${g.itemCount}-question practice</a></p>\n</section>\n`;
}
