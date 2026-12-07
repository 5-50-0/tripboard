import { h, ymd } from './util.js';
import { countryName, countryEn } from './geo.js';

export const SHAPES = ['circle', 'oval', 'rrect', 'octagon', 'hexagon', 'shield'];
export const INKS = ['red', 'green', 'blue'];
export const FONTS = ['script', 'gothic'];
export function randomStyle() {
  const r = (a) => a[Math.floor(Math.random() * a.length)];
  return { shape: r(SHAPES), ink: r(INKS), font: r(FONTS), rot: Math.round(Math.random() * 18 - 9) };
}
function shapeSvg(shape, dashed) {
  const da = dashed ? ' stroke-dasharray="6 5"' : '';
  let o, i;
  if (shape === 'circle') { o = '<circle cx="50" cy="50" r="46"/>'; i = '<circle cx="50" cy="50" r="39"/>'; }
  else if (shape === 'oval') { o = '<ellipse cx="60" cy="40" rx="56" ry="36"/>'; i = '<ellipse cx="60" cy="40" rx="49" ry="29"/>'; }
  else if (shape === 'rrect') { o = '<rect x="4" y="4" width="112" height="72" rx="12"/>'; i = '<rect x="11" y="11" width="98" height="58" rx="7"/>'; }
  else if (shape === 'octagon') { o = '<polygon points="31,4 69,4 96,31 96,69 69,96 31,96 4,69 4,31"/>'; i = '<polygon points="34,11 66,11 89,34 89,66 66,89 34,89 11,66 11,34"/>'; }
  else if (shape === 'hexagon') { o = '<polygon points="28,4 92,4 116,40 92,76 28,76 4,40"/>'; i = '<polygon points="32,11 88,11 108,40 88,69 32,69 12,40"/>'; }
  else { o = '<path d="M6 6h88v52c0 22-20 34-44 40C26 92 6 80 6 58z"/>'; i = '<path d="M13 13h74v45c0 17-16 27-37 32C29 85 13 75 13 58z"/>'; }
  const sq = ['circle', 'octagon', 'shield'].includes(shape);
  return `<svg viewBox="${sq ? '0 0 100 100' : '0 0 120 80'}" width="100%" height="100%" fill="none" stroke="currentColor" aria-hidden="true"><g stroke-width="3"${da}>${o}</g><g stroke-width="1.5"${da}>${i}</g></svg>`;
}
const MW = { circle: 58, octagon: 60, shield: 54, oval: 74, rrect: 82, hexagon: 70 };
export function stampEl(countryId, date, style, planned, onclick) {
  const sq = ['circle', 'octagon', 'shield'].includes(style.shape);
  const w = sq ? 100 : 120, hh = sq ? 100 : 80; const mw = MW[style.shape] || 60;
  const en = countryEn(countryId); const ko = countryName(countryId);
  const fs = style.font === 'script' ? Math.min(21, mw / (en.length * 0.5)) : Math.min(17, mw / (en.length * 0.66));
  const ds = Math.min(9, mw / (10 * 0.62));
  const el = h('button', {
    type: 'button', class: 'stamp' + (planned ? ' planned' : ''), 'aria-label': `${ko} ${ymd(date)}`, onclick,
    style: `width:${w}px;height:${hh}px;transform:rotate(${style.rot || 0}deg);color:var(--ink-${style.ink});${style.shape === 'shield' ? 'padding-bottom:14px;' : ''}`,
  });
  el.innerHTML = shapeSvg(style.shape, planned);
  el.append(h('span', { class: 'in', style: `max-width:${mw}px` },
    h('span', { class: 'en ' + style.font, lang: 'en', style: `font-size:${fs.toFixed(1)}px` }, en),
    h('span', { class: 'ko' }, ko),
    h('span', { class: 'dt', style: `font-size:${ds.toFixed(1)}px` }, ymd(date))));
  return el;
}
export const emblem = () => {
  const d = document.createElement('span');
  d.innerHTML = '<svg width="48" height="48" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="50" cy="50" r="40"/><ellipse cx="50" cy="50" rx="16" ry="40"/><ellipse cx="50" cy="50" rx="31" ry="40"/><path d="M10 50h80M16 30h68M16 70h68"/></svg>';
  return d.firstChild;
};
