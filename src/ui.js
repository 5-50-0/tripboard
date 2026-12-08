import { h, ic, normTime, toast } from './util.js';

/* stacked full-screen sheets (modal on PC) */
const stack = [];
export function openSheet({ title, body, actions, onClose, cls, close = 'close', head }) {
  const root = document.getElementById('sheetRoot');
  const closeBtn = h('button', { type: 'button', class: 'iconbtn', 'aria-label': close === 'close' ? '닫기' : '뒤로', onclick: () => closeSheet() }, ic(close === 'close' ? 'close' : 'back', 22, 2));
  const el = h('div', { class: 'sheet ' + (cls || ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title || '' },
    head || h('div', { class: 'sheet-head' }, closeBtn, title ? h('h1', null, title) : null),
    h('div', { class: 'sheet-body' }, body),
    actions ? h('div', { class: 'sheet-foot' }, actions) : null);
  const wrap = h('div', { class: 'sheet-wrap' }, h('div', { class: 'scrim', onclick: () => { if ((cls || '').includes('confirm')) closeSheet(); } }), el);
  root.append(wrap); stack.push({ wrap, onClose });
  document.documentElement.classList.add('sheet-open');
  if (stack.length === 1) history.pushState({ sheet: 1 }, '');
  return { el, close: () => closeSheet() };
}
let popping = false;
export function closeSheet(fromPop) {
  const top = stack.pop(); if (!top) return false;
  top.wrap.remove(); if (top.onClose) top.onClose();
  if (!stack.length) {
    document.documentElement.classList.remove('sheet-open');
    if (!fromPop && history.state && history.state.sheet) { popping = true; history.back(); }
  } else if (fromPop) history.pushState({ sheet: 1 }, '');
  return true;
}
export function closeAllSheets() { while (stack.length) closeSheet(); }
export const sheetOpen = () => stack.length > 0;
window.addEventListener('popstate', (e) => {
  if (popping) { popping = false; return; }
  if (stack.length) { closeSheet(true); e.stopImmediatePropagation(); }
}, true);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.isComposing && stack.length) { const top = stack[stack.length - 1]; if (top.wrap.querySelector('.confirm')) closeSheet(); } });

export function confirmSheet(msg, yesLabel, onYes, danger = true) {
  const s = openSheet({
    title: '', cls: 'confirm', body: h('p', { class: 'confirm-msg' }, msg),
    actions: [h('button', { type: 'button', class: 'btn', onclick: () => s.close() }, '취소'),
      h('button', { type: 'button', class: 'btn ' + (danger ? 'danger-fill' : 'primary'), onclick: () => { s.close(); onYes(); } }, yesLabel)],
  });
}

export const field = (label, input, extra) => h('label', { class: 'field' }, h('span', { class: 'lbl' }, label), input, extra || null);
export const fieldDiv = (label, ...inner) => h('div', { class: 'field' }, h('span', { class: 'lbl' }, label), ...inner);
/* 글 쓰는 칸: 한국어 칸 표시. 폰에서는 autocomplete="off"를 빼야 삼성 키보드가 영어로 바뀌지 않음.
   PC에서는 숫자 자판 지정(inputmode)이 한/영을 영어로 돌려서 폰에서만 붙임 */
export const TOUCH = (() => { try { return matchMedia('(pointer:coarse)').matches; } catch (e) { return false; } })();
export const KO = TOUCH ? { lang: 'ko' } : { lang: 'ko', autocomplete: 'off' };
export const inp = (value, attrs) => {
  const a = Object.assign({ type: 'text', class: 'box', value: value == null ? '' : value }, KO, attrs || {});
  if (!TOUCH) delete a.inputmode;
  return h('input', a);
};
export function numInp(value, attrs) {
  const a = Object.assign({}, attrs || {}); const dec = a.inputmode !== 'numeric';
  const el = inp(value, Object.assign(a, { inputmode: dec ? 'decimal' : 'numeric', autocomplete: 'off' }));
  el.addEventListener('input', () => {
    let v = el.value.replace(/[^0-9.]/g, ''); if (!dec) v = v.replace(/\./g, '');
    const i = v.indexOf('.'); if (i >= 0) v = v.slice(0, i + 1) + v.slice(i + 1).replace(/\./g, '');
    if (v !== el.value) el.value = v;
  });
  return el;
}
export function timeInp(value) {
  const el = inp(value || '', { inputmode: 'numeric', maxlength: '5', class: 'box time', autocomplete: 'off' });
  const fmt = (d) => (d.length <= 2 ? d : d.length === 3 ? d[0] + ':' + d.slice(1) : d.slice(0, 2) + ':' + d.slice(2, 4));
  el.addEventListener('input', () => { el.value = fmt(el.value.replace(/\D/g, '').slice(0, 4)); el.classList.remove('bad'); });
  el.addEventListener('blur', () => { const r = normTime(el.value); if (r === null) { el.value = ''; el.classList.add('bad'); toast('시간은 00:00부터 23:59까지 넣어 주세요'); } else el.value = r; });
  return el;
}
export function select(opts, value) {
  return h('select', { class: 'box' }, opts.map((o) => { const [v, l] = Array.isArray(o) ? o : [o, o]; return h('option', { value: v, selected: String(v) === String(value) ? true : null }, l); }));
}
export function seg(items, sel, onPick, cls = '') {
  return h('div', { class: 'seg ' + cls, role: 'group' }, items.map(([k, l]) => h('button', { type: 'button', 'aria-pressed': String(sel === k), onclick: () => onPick(k) }, l)));
}
export function pills(items, isOn, onPick, cls = '') {
  return h('div', { class: 'pills ' + cls }, items.map(([k, l]) => h('button', { type: 'button', class: 'pill', 'aria-pressed': String(!!isOn(k)), onclick: () => onPick(k) }, l)));
}
export function checkbox(on, label, onChange) {
  const b = h('button', { type: 'button', class: 'check', role: 'checkbox', 'aria-checked': String(!!on) }, h('i', null, ic('check', 15, 2.8)), label ? h('span', null, label) : null);
  b.addEventListener('click', (e) => { e.stopPropagation(); on = !on; b.setAttribute('aria-checked', String(on)); onChange(on); });
  return b;
}
export function stars(value, onChange) {
  let v = value || 0; const box = h('div', { class: 'stars', role: 'group', 'aria-label': '평점' });
  const draw = () => box.replaceChildren(...[1, 2, 3, 4, 5].map((n) => {
    const b = h('button', { type: 'button', class: v >= n ? 'on' : '', 'aria-label': n + '점', onclick: () => { v = v === n ? 0 : n; draw(); onChange(v); } }, ic('star', 26, 1.6));
    return b;
  }));
  draw(); return box;
}
export const boardhead = (label, kind, right) => h('div', { class: 'boardhead' }, h('h2', null, h('i', { class: 'dot ' + kind }), label), right != null ? h('span', { class: 'right' }, right) : null);
export const iconbtn = (name, label, onclick, cls = '') => h('button', { type: 'button', class: 'iconbtn ' + cls, 'aria-label': label, onclick }, ic(name, 22, 2));
export const fab = (label, onclick) => h('button', { type: 'button', class: 'fab', 'aria-label': label, onclick }, ic('plus', 28, 2.4));
