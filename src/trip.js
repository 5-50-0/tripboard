import {
  h, ic, flap, tripDays, status, today, diffDays, md, mdw, ymd, won, fmtAmt, krw, rate, num, BK, bkCat, tripCats, allCats,
  isGroup, people, pName, splitShares, payerOf, settleData, potWallet, cashCard, shortName, haversine, toast, gmapsUrl,
} from './util.js';
import { D, saveTrip } from './fb.js';
import { R, go, rerender } from './router.js';
import { seg, boardhead, fab, iconbtn, checkbox } from './ui.js';
import { editItem, editStop, editBooking, editExpense, editPot, editFx, editDayNote, infoTab } from './forms.js';
import { makeMap, numIcon, ROUTE_COLORS, whenAttached, L } from './map.js';
import { destText, cityText, airport } from './geo.js';

/* ---------- timeline model ---------- */
function legs(b) {
  const a = [{ title: b.title, from: b.from, to: b.to, startDate: b.startDate, startTime: b.startTime, endDate: b.endDate, endTime: b.endTime }];
  if (b.round && b.ret) a.push(Object.assign({}, b.ret, { title: b.ret.title || b.title }));
  return a;
}
export { legs };
function bookingEvents(t, day) {
  const ev = [];
  for (const b of t.bookings || []) {
    const L0 = BK[b.type] || BK.etc;
    if (b.type === 'flight' || b.type === 'train') {
      for (const lg of legs(b)) {
        if (lg.startDate === day) ev.push({ kind: 'bk', b, at: lg.from, time: lg.startTime || '', label: lg.from ? `${lg.from} 출발` : `${lg.title || L0.n} 출발`, line: [lg.title, lg.to ? `${lg.to}행` : ''].filter(Boolean).join(' · ') });
        const ed = lg.endDate || lg.startDate;
        if (ed === day && (lg.endTime || ed !== lg.startDate)) ev.push({ kind: 'bk', b, at: lg.to, time: lg.endTime || '', label: lg.to ? `${lg.to} 도착` : `${lg.title || L0.n} 도착`, line: lg.title || '' });
      }
    } else if (b.type === 'stay') { /* not in timeline */ }
    else if (b.type === 'car') {
      if (b.startDate === day) ev.push({ kind: 'bk', b, time: b.startTime || '', label: `렌터카 인수${b.title ? ' · ' + b.title : ''}`, line: b.from || '' });
      if (b.endDate === day && b.endDate !== b.startDate) ev.push({ kind: 'bk', b, time: b.endTime || '', label: '렌터카 반납', line: b.to || '' });
    } else if (b.startDate === day) ev.push({ kind: 'bk', b, time: b.startTime || '', label: b.title || L0.n, line: (b.place && b.place.name) || '' });
  }
  return ev;
}
export function dayEntries(t, day) {
  const out = []; let seq = 0;
  for (const e of bookingEvents(t, day)) {
    if (e.b.type !== 'tour') { out.push(Object.assign(e, { rank: 1, seq: seq++ })); continue; }
    const b = e.b; const stops = b.stops || [];
    let cur = b.startTime || (stops.find((x) => x.time) || {}).time || '';
    out.push({ kind: 'tourhead', b, time: cur, rank: 0, seq: seq++ });
    for (const st of stops) { if (st.time) cur = st.time; out.push({ kind: 'tourstop', b, st, time: cur, rank: 0, seq: seq++ }); }
  }
  for (const i of (t.items || []).filter((i) => i.day === day)) out.push({ kind: 'item', i, time: i.time || '', rank: 1, seq: seq++ });
  return out.sort((a, b) => (a.time || '99').localeCompare(b.time || '99') || a.rank - b.rank || a.seq - b.seq);
}
const daySpend = (t, day) => (t.expenses || []).filter((e) => e.bucket === 'day' && e.day === day).reduce((s, e) => s + krw(t, e.amount, e.currency), 0);

/* ---------- shell ---------- */
const TABS = [['plan', '일정'], ['book', '예약'], ['money', '경비'], ['route', '루트'], ['info', '정보']];
export function viewTrip(id, tab) {
  const t = D.trips.get(id);
  if (!t) return h('div', { class: 'page' }, h('div', { class: 'top' }, iconbtn('back', '뒤로', () => go('#/')), h('h1', null, D.ready ? '' : '')));
  const wrap = h('div', { class: 'tripwrap', style: t.accent ? `--am:${t.accent};--amt:${t.accent}` : '' },
    h('div', { class: 'top' }, iconbtn('back', '홈', () => go('#/')), h('div', { class: 'tt' }, h('h1', null, t.title || destText(t) || '여행'), cityText(t) ? h('small', null, cityText(t)) : null)),
    h('nav', { class: 'tabs', role: 'tablist', 'aria-label': '여행 메뉴' }, TABS.map(([k, l]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === k), onclick: () => go(`#/trip/${t.id}/${k}`, true) }, l))));
  const body = tab === 'book' ? tabBook(t) : tab === 'money' ? tabMoney(t) : tab === 'route' ? tabRoute(t) : tab === 'info' ? infoTab(t) : tabPlan(t);
  wrap.append(body);
  return wrap;
}

/* day strip */
function dayStrip(t, sel, onPick) {
  const days = tripDays(t); const T = today();
  const bar = h('div', { class: 'days', role: 'group', 'aria-label': '날짜' }, days.map((d, i) => {
    const on = d === sel;
    return h('button', { type: 'button', class: d === T ? 'today' : '', 'aria-pressed': String(on), 'aria-label': `DAY ${i + 1} ${md(d)}`, onclick: () => onPick(d) },
      on ? flap(String(i + 1), 'am', 15) : h('b', null, String(i + 1)), h('span', { class: 'tnum' }, md(d)));
  }));
  requestAnimationFrame(() => {
    const cur = bar.querySelector('[aria-pressed="true"]');
    if (cur) { bar.style.scrollBehavior = 'auto'; if (R.state.stripX != null) bar.scrollLeft = R.state.stripX; bar.style.scrollBehavior = ''; const target = Math.max(0, cur.offsetLeft - bar.offsetLeft - (bar.clientWidth - cur.offsetWidth) / 2); bar.scrollTo({ left: target, behavior: R.state.stripX != null ? 'smooth' : 'auto' }); }
  });
  bar.addEventListener('click', () => { R.state.stripX = bar.scrollLeft; });
  bar.addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); bar.scrollLeft += e.deltaY; } }, { passive: false });
  return bar;
}
function selDay(t) {
  const days = tripDays(t);
  let d = R.state.day; if (!d || !days.includes(d)) d = status(t) === 'ongoing' ? today() : days[0];
  R.state.day = d; return d;
}

/* ---------- plan ---------- */
function timeFlap(time, color) { return time ? flap(time, color, 15) : flap('--:--', 'mu', 15); }
const DETAIL_KEY = 'tb-plan-detail';
const detailOn = () => { try { return localStorage.getItem(DETAIL_KEY) !== 'short'; } catch (e) { return true; } };
function subText(o, extra) {
  const bits = [];
  if (extra) bits.push(extra);
  if (!detailOn()) return bits.join(' · ');
  if (o.stars) bits.push('★'.repeat(o.stars));
  if (o.review) bits.push(o.review);
  return bits.join(' · ');
}
const memoLine = (m) => (detailOn() && m && m.trim() ? h('small', { class: 'memo' }, m.trim()) : null);
/* 간단히 보기: 숨긴 평점·메모가 있으면 제목 옆에 작은 표시 */
const hasPlace = (o) => !!(o.place && (o.place.lat != null || o.place.name));
/* 제목 옆 작은 표시: 장소 등록됨(핀) · 간단히 보기에서 숨긴 평점(★)·메모(✎) */
const marks = (o) => [hasPlace(o) ? h('i', { class: 'mk-p', 'aria-label': '장소 있음' }, ic('pin', 13, 2)) : null,
  !detailOn() && (o.stars || o.review) ? h('i', { class: 'mk-s', 'aria-label': '평점 있음' }, '★') : null,
  !detailOn() && o.memo && o.memo.trim() ? h('i', { class: 'mk-m', 'aria-label': '메모 있음' }, '✎') : null];
function planRows(t, day) {
  const ents = dayEntries(t, day);
  const on = detailOn();
  const tog = h('span', { class: 'dtog', role: 'group', 'aria-label': '보기' }, [['short', '간단히'], ['full', '자세히']].map(([k, l]) =>
    h('button', { type: 'button', 'aria-pressed': String((k === 'full') === on), onclick: () => { try { localStorage.setItem(DETAIL_KEY, k); } catch (e) { /* */ } rerender(); } }, l)));
  const rows = [h('li', { class: 'bh' }, h('span', null, '시각'), h('span', null, '일정'), tog)];
  for (const e of ents) {
    if (e.kind === 'tourhead') {
      const b = e.b;
      rows.push(h('li', null, h('button', { type: 'button', class: 'brow tour tourhead', onclick: () => editBooking(t, b) }, h('span', null, flap('투어', 'am', 13)),
        h('span', { class: 'ti' }, h('b', null, b.title || '투어', marks(b)), subText(b, '') ? h('small', null, subText(b, '')) : null, memoLine(b.memo)), h('span'))));
    } else if (e.kind === 'tourstop') {
      const st = e.st; const s = subText(st, '');
      rows.push(h('li', null, h('button', { type: 'button', class: 'brow tour', onclick: () => editStop(t, e.b, st, day) }, h('span', null, timeFlap(st.time, 'am')),
        h('span', { class: 'ti' }, h('b', null, st.name, marks(st)), s ? h('small', null, s) : null, memoLine(st.memo)), h('span'))));
    } else if (e.kind === 'bk') {
      const b = e.b; const line = [e.line, b.code ? `예약 ${b.code}` : ''].filter(Boolean).join(' · ');
      rows.push(h('li', null, h('button', { type: 'button', class: 'brow', onclick: () => editBooking(t, b) }, h('span', null, timeFlap(e.time, 'am')),
        h('span', { class: 'ti' }, h('b', null, e.label), line && on ? h('small', null, line) : null), h('span'))));
    } else {
      const it = e.i; const s = subText(it, '');
      rows.push(h('li', null, h('button', { type: 'button', class: 'brow', onclick: () => editItem(t, it) }, h('span', null, timeFlap(it.time, 'tx')),
        h('span', { class: 'ti' }, h('b', null, it.title || (it.place && it.place.name) || '일정', marks(it)), s ? h('small', null, s) : null, memoLine(it.memo)), h('span'))));
    }
  }
  if (!ents.length) rows.push(h('li', { class: 'empty-row' }, '—'));
  return h('ol', { class: 'board' + (on ? ' full' : '') }, rows);
}
/* 원화 칸: 환율이 없으면 ₩0 대신 외화를 크게 */
function amtCell(t, amount, cur) {
  if (cur && cur !== 'KRW' && !rate(t, cur)) return h('span', { class: 'amt' }, h('b', null, fmtAmt(amount, cur)), h('small', null, '환율 없음'));
  return h('span', { class: 'amt' }, h('b', null, won(krw(t, amount, cur))), cur && cur !== 'KRW' ? h('small', null, fmtAmt(amount, cur)) : null);
}
function expenseRow(t, e, grip) {
  const grp = isGroup(t); const payer = grp ? payerOf(t, e) : null;
  const sub = [e.memo, grp ? pName(t, payer) + ' 결제' : ''].filter(Boolean).join(' · ');
  return h('button', { type: 'button', class: 'xrow' + (grp && e.settled ? ' done' : ''), 'data-id': e.id, onclick: (ev) => { if (ev.currentTarget.parentNode._dragged) return; editExpense(t, e); } },
    h('span', null, flap(e.category || '기타', 'tx', 13)),
    h('span', { class: 'ti' }, h('b', null, e.title || e.category || '—'), sub ? h('small', null, sub) : null),
    amtCell(t, e.amount, e.currency),
    grip ? h('span', { class: 'grip', 'aria-label': '순서 바꾸기', title: '끌어서 순서 바꾸기' }, ic('grip', 20, 2.6)) : null);
}
function enableReorder(list, onDone) {
  let timer = null, drag = null, sx = 0, sy = 0;
  const rows = () => [...list.querySelectorAll('.xrow')];
  const end = (commit) => {
    clearTimeout(timer); timer = null;
    document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up);
    if (!drag) return; const el = drag.el; el.classList.remove('dragging'); el.style.transform = ''; drag = null;
    if (commit) { list._dragged = true; setTimeout(() => { list._dragged = false; }, 400); const ids = rows().map((r) => r.dataset.id); if (ids.join() !== list._orig) onDone(ids); }
  };
  const move = (e) => {
    if (!drag) { if (Math.abs(e.clientX - sx) > 8 || Math.abs(e.clientY - sy) > 8) { clearTimeout(timer); timer = null; } return; }
    e.preventDefault(); const el = drag.el; const dy = e.clientY - drag.y0; el.style.transform = `translateY(${dy}px)`;
    for (const r of rows().filter((r) => r !== el)) {
      const b = r.getBoundingClientRect(), m = b.top + b.height / 2;
      if (dy < 0 && e.clientY < m && r.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) { list.insertBefore(el, r); drag.y0 = e.clientY; el.style.transform = ''; break; }
      if (dy > 0 && e.clientY > m && r.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING) { list.insertBefore(el, r.nextSibling); drag.y0 = e.clientY; el.style.transform = ''; break; }
    }
  };
  const up = () => end(true);
  list.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.xrow'); if (!el || e.button > 0) return; sx = e.clientX; sy = e.clientY;
    document.addEventListener('pointermove', move, { passive: false }); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
    if (e.target.closest('.grip')) { e.preventDefault(); list._orig = rows().map((r) => r.dataset.id).join(); drag = { el, y0: sy }; el.classList.add('dragging'); return; }
    timer = setTimeout(() => { list._orig = rows().map((r) => r.dataset.id).join(); drag = { el, y0: sy }; el.classList.add('dragging'); if (navigator.vibrate) try { navigator.vibrate(15); } catch (_) { /* */ } }, 380);
  });
  list.addEventListener('touchmove', (e) => { if (drag) e.preventDefault(); }, { passive: false });
  list.addEventListener('contextmenu', (e) => { if (drag || timer) e.preventDefault(); });
}
function spendList(t, day) {
  const ex = (t.expenses || []).filter((e) => e.bucket === 'day' && e.day === day);
  const list = h('div', null, ex.length ? ex.map((e) => expenseRow(t, e, ex.length > 1)) : h('div', { class: 'empty-row' }, '—'));
  if (ex.length > 1) enableReorder(list, (order) => {
    const pos = []; (t.expenses || []).forEach((e, i) => { if (e.bucket === 'day' && e.day === day) pos.push(i); });
    const byId = new Map(ex.map((e) => [e.id, e])); const arr = t.expenses.slice(); order.forEach((id, k) => { arr[pos[k]] = byId.get(id); }); t.expenses = arr; saveTrip(t);
  });
  return list;
}
function tabPlan(t) {
  const days = tripDays(t); if (!days.length) return h('div', { class: 'empty-row' }, '—');
  const day = selDay(t); const idx = days.indexOf(day);
  const ents = dayEntries(t, day); const nItems = ents.filter((e) => e.kind !== 'tourstop').length;
  const spent = daySpend(t, day); const nEx = (t.expenses || []).filter((e) => e.bucket === 'day' && e.day === day).length;
  const dtab = R.state.dayTab || 'plan';
  const note = (t.dayNotes || {})[day];
  return h('div', null,
    dayStrip(t, day, (d) => { R.state.day = d; rerender(); }),
    h('div', { class: 'dayhead' }, h('button', { type: 'button', class: 'lab' + (note ? '' : ' empty'), onclick: () => editDayNote(t, day) }, note || `DAY ${idx + 1} · ${mdw(day)}`),
      h('div', { class: 'acts' }, h('button', { type: 'button', class: 'btn sm', onclick: () => editItem(t, null, day) }, '+ 일정'), h('button', { type: 'button', class: 'btn sm', onclick: () => editExpense(t, null, { bucket: 'day', day }) }, '+ 지출'))),
    h('div', { class: 'dayseg' }, seg([['plan', `일정 ${nItems}`], ['spend', nEx ? `지출 ${won(spent)}` : '지출']], dtab, (k) => { R.state.dayTab = k; rerender(); }, 'big')),
    h('div', { class: 'daycols' },
      h('section', { style: dtab === 'spend' ? 'display:none' : '' }, planRows(t, day)),
      h('section', { class: 'spendcol', style: dtab === 'spend' ? 'display:block' : '' }, h('div', { class: 'spendhead', style: 'margin-bottom:4px' }, boardhead('지출', 'gr', won(spent))), spendList(t, day))));
}

/* ---------- bookings ---------- */
export const iata = (s) => { const m = (s || '').match(/\(([A-Z]{3})\)/) || (s || '').match(/^([A-Z]{3})$/); return m ? m[1] : null; };
function legView(lg) {
  const a = iata(lg.from), b = iata(lg.to);
  const side = (code, name, d, tm, right) => h('div', null, code ? flap(code, 'tx', 22) : h('span', { class: 'nm' }, name || '—'), h('small', null, `${mdw(d)}`), tm ? flap(tm, 'am', 13) : null);
  return h('div', { class: 'leg' }, side(a, lg.from, lg.startDate, lg.startTime), ic('plane', 20, 1.8), side(b, lg.to, lg.endDate || lg.startDate, lg.endTime, true));
}
function ticket(t, b) {
  const L0 = BK[b.type] || BK.etc; const parts = [];
  if (b.type === 'flight' || b.type === 'train' || b.type === 'car') {
    const L2 = b.type === 'car' ? [legs(b)[0]] : legs(b);
    const lw = L2.map((lg, i) => h('div', null, L2.length > 1 ? h('div', { class: 'legl' }, i ? '오는 편' : '가는 편') : null, legView(lg)));
    parts.push(L2.length > 1 ? h('div', { class: 'legs' }, lw) : lw[0]);
  } else if (b.type === 'stay') {
    const n = b.endDate && b.startDate ? diffDays(b.startDate, b.endDate) : 0;
    parts.push(h('div', { class: 'line' }, `${mdw(b.startDate)} – ${mdw(b.endDate)}${n > 0 ? ` · ${n}박` : ''}${b.place && b.place.name && b.place.name !== b.title ? ' · ' + b.place.name : ''}`));
  } else if (b.type === 'tour') {
    parts.push(h('div', { class: 'line' }, `${mdw(b.startDate)}${b.startTime ? ' ' + b.startTime : ''}${(b.stops || []).length ? ' · ' + b.stops.map((x) => x.name).join(' → ') : ''}`));
  } else parts.push(h('div', { class: 'line' }, `${mdw(b.startDate)}${b.startTime ? ' ' + b.startTime : ''}${b.place && b.place.name ? ' · ' + b.place.name : ''}`));
  const foot = b.code ? h('div', { class: 'tf' }, h('span', null, '예약번호 ', h('b', null, b.code)),
    h('span', { class: 'cp', role: 'button', tabindex: '0', onclick: (e) => { e.stopPropagation(); navigator.clipboard && navigator.clipboard.writeText(b.code).then(() => toast('예약번호를 복사했어요'), () => toast(b.code)); } }, '복사')) : null;
  return h('li', null, h('div', { class: 'ticket', role: 'button', tabindex: '0', onclick: () => editBooking(t, b), onkeydown: (e) => { if (e.key === 'Enter') editBooking(t, b); } },
    h('div', { class: 'th' }, flap(L0.n, 'am', 12), h('b', null, b.title || L0.n), b.amount ? h('span', { class: 'amt' }, fmtAmt(b.amount, b.currency || 'KRW')) : null), parts, foot));
}
function tabBook(t) {
  const all = (t.bookings || []).slice().sort((a, b) => ((a.startDate || '') + (a.startTime || '')).localeCompare((b.startDate || '') + (b.startTime || '')));
  const types = Object.keys(BK).filter((k) => all.some((b) => b.type === k)); let f = R.state.bkf || 'all'; if (f !== 'all' && !types.includes(f)) f = 'all';
  const list = f === 'all' ? all : all.filter((b) => b.type === f);
  const chips = all.length ? h('div', { class: 'chipbar pills mono' }, [['all', `전체 ${all.length}`], ...types.map((k) => [k, `${BK[k].n} ${all.filter((b) => b.type === k).length}`])].map(([k, l]) =>
    h('button', { type: 'button', class: 'pill', 'aria-pressed': String(f === k), onclick: () => { R.state.bkf = k; rerender(); } }, l))) : null;
  return h('div', null, chips, h('ul', { class: 'tickets' }, list.map((b) => ticket(t, b))), fab('예약 추가', () => editBooking(t, null)));
}

/* ---------- money ---------- */
export function moneyData(t) {
  const pre = [];
  for (const b of t.bookings || []) if (+b.amount && !b.noExpense) pre.push({ auto: true, b, cat: bkCat(t, b), title: b.title || (BK[b.type] || BK.etc).n, amount: +b.amount, currency: b.currency || 'KRW', memo: b.memo, paid: b.paidOn || '' });
  for (const e of t.expenses || []) if (e.bucket !== 'day') pre.push({ e, cat: e.category, title: e.title, amount: +e.amount, currency: e.currency, memo: e.memo, paid: e.paidOn || '' });
  /* 여행 전체 경비: 경비 항목 순서(항공→교통→숙박…)로만 묶고, 같은 항목 안은 넣은 순서 그대로 */
  const CO = allCats(t); const ci = (c) => { const i = CO.indexOf(c); return i < 0 ? 999 : i; };
  pre.sort((a, b) => ci(a.cat) - ci(b.cat));
  const day = (t.expenses || []).filter((e) => e.bucket === 'day').map((e) => ({ e, cat: e.category, title: e.title, amount: +e.amount, currency: e.currency, day: e.day, memo: e.memo }));
  const sum = (a) => a.reduce((s, x) => s + krw(t, x.amount, x.currency), 0);
  return { pre, day, preT: sum(pre), dayT: sum(day) };
}
/* 사람별 실제 부담: 나눈 방식(나만·일부·전원·직접)대로, 낸 사람과 무관하게 각자 몫 */
function perPerson(t, nd) {
  const P = people(t); const all = Object.fromEntries(P.map((p) => [p.id, 0])); const day = { ...all };
  const add = (o, bucketDay) => { const a = krw(t, +o.amount, o.currency || 'KRW'); for (const [id, v] of splitShares(t, o, a, o.currency || 'KRW')) { all[id] += v; if (bucketDay) day[id] += v; } };
  for (const b of t.bookings || []) if (+b.amount && !b.noExpense) add(b, false);
  for (const e of t.expenses || []) if (+e.amount) add(e, e.bucket === 'day');
  return h('div', { class: 'rpp' }, h('div', { class: 'rph' }, h('span', null, '사람별 부담'), h('span', null, '합계'), h('span', null, '1일 평균 (②)')),
    P.map((p) => h('div', { class: 'rpr' }, h('span', null, p.name), h('span', { class: 'tnum' }, num(all[p.id])), h('span', { class: 'tnum' }, num(nd ? day[p.id] / nd : 0)))));
}
function receipt(t, D0) {
  const days = tripDays(t); const total = D0.preT + D0.dayT;
  const byCat = allCats(t).map((c) => ({ c, v: [...D0.pre, ...D0.day].filter((x) => x.cat === c).reduce((s, x) => s + krw(t, x.amount, x.currency), 0) })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
  const rl = (a, b, cls = '') => h('div', { class: 'rl ' + cls }, h('span', null, a), h('span', { class: 'tnum' }, b));
  const n = people(t).length;
  return h('div', { class: 'receipt' }, h('div', { class: 'zig top', 'aria-hidden': 'true' }),
    h('article', null,
      h('p', { class: 'rt' }, t.title || '여행'), h('p', { class: 'rs' }, `${ymd(t.start)} – ${md(t.end)} · ${n}명`),
      h('hr'), byCat.length ? byCat.map((x) => rl(x.c, num(x.v))) : rl('—', '0'), h('hr'),
      rl('① 여행 전체 경비', num(D0.preT), 'sm'), rl('② 일자별 사용 경비', num(D0.dayT), 'sm'),
      h('hr', { class: 'dbl' }), rl('총 경비', won(total), 'big'), rl('1일 평균 (②)', num(days.length ? D0.dayT / days.length : 0), 'sm'),
      n > 1 ? perPerson(t, days.length) : null,
      h('hr'), days.map((d, i) => { const v = daySpend(t, d); return v ? h('button', { type: 'button', class: 'rl btn', onclick: () => { R.state.day = d; R.state.dayTab = 'spend'; go(`#/trip/${t.id}/plan`, true); } }, h('span', null, `DAY ${i + 1} ${md(d)}`), h('span', { class: 'tnum' }, num(v))) : null; }),
      h('div', { class: 'barcode', 'aria-hidden': 'true' })),
    h('div', { class: 'zig', 'aria-hidden': 'true' }));
}
const paidLabel = (d) => `${d.slice(2, 4)}.${+d.slice(5, 7)}.${+d.slice(8, 10)} 결제`;
function ledger(t, D0) {
  const days = tripDays(t); const grp = isGroup(t);
  const row = (x) => {
    const o = x.e || x.b; const sub = [x.paid ? paidLabel(x.paid) : '', x.memo, grp ? pName(t, payerOf(t, o)) + ' 결제' : ''].filter(Boolean).join(' · ');
    return h('button', { type: 'button', class: 'xrow' + (grp && o.settled ? ' done' : ''), onclick: () => (x.auto ? editBooking(t, x.b) : editExpense(t, x.e)) },
      h('span', null, flap(x.cat || '기타', 'tx', 13)), h('span', { class: 'ti' }, h('b', null, x.title || '—'), sub ? h('small', null, sub) : null),
      amtCell(t, x.amount, x.currency));
  };
  const gh = (label, amt, kind) => [h('div', { class: 'grouphead' }, h('span', null, h('i', { class: 'dot ' + kind }), label), flap(num(amt), kind, 13)),
    h('div', { class: 'xh', 'aria-hidden': 'true' }, h('span', null, '항목'), h('span', null, '내용'), h('span', null, '금액'))];
  const out = [gh('여행 전체 경비', D0.preT, 'am'), D0.pre.length ? D0.pre.map(row) : h('div', { class: 'empty-row' }, '—')];
  days.forEach((d, i) => { const arr = D0.day.filter((x) => x.day === d); if (arr.length) out.push(gh(`DAY ${i + 1} · ${md(d)}`, daySpend(t, d), 'gr'), arr.map(row)); });
  const stray = D0.day.filter((x) => !days.includes(x.day)); if (stray.length) out.push(gh('기간 밖', stray.reduce((s, x) => s + krw(t, x.amount, x.currency), 0), 'gr'), stray.map(row));
  return h('div', { class: 'ledger' }, out);
}
function settleView(t) {
  const G = settleData(t);
  const card = h('div', { class: 'card' }, h('span', { class: 'k' }, '보낼 돈'),
    G.transfers.length ? G.transfers.map((x) => h('div', null, h('div', { class: 'transfer' }, pName(t, x.from), ic('arrow', 20, 2.2), pName(t, x.to)), h('div', { style: 'margin-top:8px' }, flap(num(x.v), 'am', 24))))
      : h('div', { class: 'transfer' }, '0'));
  /* 사람별: 같이 나눈 지출만 (나만 부담·공금 넣은 돈은 빼고) */
  const rows = h('ul', { class: 'ptable' }, h('li', { class: 'hd', 'aria-hidden': 'true' }, h('b', { style: 'font-size:11px;font-weight:400' }, '이름'), h('span', null, '낸 돈'), h('span', null, '부담할 몫'), h('span', null, '받을/줄 돈')),
    G.P.map((p) => h('li', null, h('b', null, p.name), h('span', null, num(G.sPaid[p.id])), h('span', null, num(G.sShare[p.id])),
      h('span', { class: G.net[p.id] > 0.5 ? 'plus' : G.net[p.id] < -0.5 ? 'minus' : '' }, (G.net[p.id] > 0.5 ? '+' : G.net[p.id] < -0.5 ? '−' : '') + num(Math.abs(G.net[p.id]))))));
  const open = G.open; const left = open.filter((x) => !x.settled).length;
  const ckRow = (x) => {
    const sp = x.o.split || { mode: 'all' }; const n = sp.mode === 'some' ? (sp.ids || []).length || people(t).length : people(t).length;
    /* 줄을 누르면 그 지출·예약 창이 열림 (체크칸은 체크만) */
    const isBk = (t.bookings || []).includes(x.o);
    const open = () => (isBk ? editBooking(t, x.o) : editExpense(t, x.o));
    return h('li', { class: 'ckrow', role: 'button', tabindex: '0', onclick: open, onkeydown: (e) => { if (e.key === 'Enter') open(); } }, checkbox(x.settled, null, (v) => { x.o.settled = v; saveTrip(t); }),
      h('span', { class: 'ti' }, h('b', null, x.o.title || '—'), h('small', null, `${pName(t, x.payer)} 결제 · ${sp.mode === 'custom' ? '금액 직접' : sp.mode === 'all' ? '전원 1/' + n : '1/' + n}`)), h('b', null, won(x.a)));
  };
  /* 정산할 것 위, 완료된 것은 아래에 접어 둠 */
  const todo = open.filter((x) => !x.settled); const done = open.filter((x) => x.settled);
  const showDone = !!R.state.showDone;
  const cks = h('ul', { class: 'board' }, todo.length ? todo.map(ckRow) : h('li', { class: 'empty-row' }, '—'),
    done.length ? h('li', null, h('button', { type: 'button', class: 'donetog', 'aria-expanded': String(showDone), onclick: () => { R.state.showDone = !showDone; rerender(); } },
      h('span', null, `정산 완료 ${done.length}건`), ic(showDone ? 'up' : 'down', 18))) : null,
    showDone ? done.map(ckRow) : null);
  return h('div', null, card,
    h('section', { class: 'sec' }, boardhead('정산할 항목', 'am', left ? `${left}건 남음` : ''), cks),
    h('section', { class: 'sec', style: 'margin-bottom:24px' }, boardhead('사람별', 'gr', '같이 나눈 지출'), rows));
}
/* ---------- 공금 ---------- */
function tabPot(t) {
  const PW = potWallet(t);
  const pf = (cur, v) => (cur === 'KRW' ? won(v) : `${num(v, 2)}`);
  const wallet = PW.list.map((w) => {
    const k = 'pw_' + w.cur; const openSp = !!R.state[k]; const openRec = !!R.state[k + 'r'];
    const inTxt = PW.P.filter((p) => w.inBy[p.id]).map((p) => `${shortName(p.name)} ${pf(w.cur, w.inBy[p.id])}`).join(' · ');
    const line = (label, val, sub, onclick, openState) => h(onclick ? 'button' : 'div', { type: onclick ? 'button' : null, class: 'wl', onclick },
      h('span', { class: 'wk' }, label), h('b', null, val), h('small', null, sub || ''), onclick ? ic(openState ? 'up' : 'down', 16) : h('i'));
    return h('div', { class: 'wallet' },
      h('div', { class: 'wh' }, flap(w.cur, 'am', 13)),
      w.inSum ? line('모은 돈', pf(w.cur, w.inSum), inTxt, () => { R.state[k + 'r'] = !openRec; rerender(); }, openRec) : null,
      openRec ? h('div', { class: 'wsub' }, w.recs.filter((r) => (r.kind || 'in') === 'in').map((r) => h('button', { type: 'button', class: 'wrec', onclick: () => editPot(t, r) }, h('span', null, `${pName(t, r.person)} 넣음${r.memo ? ' · ' + r.memo : ''}`), h('b', null, fmtAmt(r.amount, r.currency))))) : null,
      w.fxIn || w.fxOut ? line('환전', (w.fxIn - w.fxOut >= 0 ? '+' : '−') + pf(w.cur, Math.abs(w.fxIn - w.fxOut)), '', () => { R.state[k + 'x'] = !R.state[k + 'x']; rerender(); }, !!R.state[k + 'x']) : null,
      R.state[k + 'x'] ? h('div', { class: 'wsub' }, w.recs.filter((r) => r.kind === 'fx').map((r) => h('button', { type: 'button', class: 'wrec', onclick: () => editPot(t, r) }, h('span', null, r.memo || '환전'), h('b', null, `${fmtAmt(r.amount, r.currency)} → ${fmtAmt(r.toAmount, r.toCurrency)}`)))) : null,
      w.fee ? line('수수료', '−' + pf(w.cur, w.fee), '') : null,
      line('쓴 돈', pf(w.cur, w.spent), w.spentList.length ? `${w.spentList.length}건` : '', w.spentList.length ? () => { R.state[k] = !openSp; rerender(); } : null, openSp),
      openSp ? h('div', { class: 'wsub' }, w.spentList.map((x) => h('button', { type: 'button', class: 'wrec', onclick: () => (x.bk ? editBooking(t, x.o) : editExpense(t, x.o)) }, h('span', null, x.o.title || x.o.category || '—'), h('b', null, fmtAmt(x.o.amount, x.o.currency))))) : null,
      h('div', { class: 'wl wend' }, h('span', { class: 'wk' }, '남은 돈'), h('b', null, pf(w.cur, w.left)), h('small'), h('i')));
  });
  const sum = h('div', { class: 'potsum' }, PW.list.length ? PW.list.map((w) => h('div', null, flap(w.cur, 'am', 12), h('b', null, pf(w.cur, w.left)))) : h('div', null, h('b', null, '0')));
  /* 전체 기록: 넣기·환전·공금 지출, 날짜순 */
  const dOf = (x) => x.o.day || x.o.paidOn || x.o.startDate || '';
  const log = [
    ...(t.pot || []).map((r) => ({ d: r.date || '', r })),
    ...PW.list.flatMap((w) => w.spentList).map((x) => ({ d: dOf(x), x })),
  ].sort((a, b) => (a.d || '0').localeCompare(b.d || '0'));
  const logRow = (e) => {
    if (e.r) {
      const r = e.r; const fx = r.kind === 'fx';
      return h('li', null, h('button', { type: 'button', class: 'plog', onclick: () => editPot(t, r) }, h('span', { class: 'pd' }, md(e.d)),
        h('span', { class: 'ti' }, h('b', null, fx ? (r.memo || '환전') : `${pName(t, r.person)} 넣음`), h('small', null, fx ? [`${fmtAmt(r.amount, r.currency)} →`, r.by ? pName(t, r.by) : '', +r.fee ? '수수료 ' + fmtAmt(r.fee, r.feeCurrency || 'KRW') : ''].filter(Boolean).join(' · ') : (r.memo || ''))),
        h('b', { class: 'plus' }, '+' + fmtAmt(fx ? r.toAmount : r.amount, fx ? r.toCurrency : r.currency))));
    }
    const x = e.x;
    return h('li', null, h('button', { type: 'button', class: 'plog', onclick: () => (x.bk ? editBooking(t, x.o) : editExpense(t, x.o)) }, h('span', { class: 'pd' }, md(e.d)),
      h('span', { class: 'ti' }, h('b', null, x.o.title || x.o.category || '—'), h('small', null, x.o.category || '')),
      h('b', { class: 'minus' }, '−' + fmtAmt(x.o.amount, x.o.currency))));
  };
  const back = PW.list.filter((w) => Math.abs(w.left) > 0.005);
  const backTbl = h('ul', { class: 'ptable pback' }, h('li', { class: 'hd', 'aria-hidden': 'true' }, h('b', { style: 'font-size:11px;font-weight:400' }, '이름'), ...back.map((w) => h('span', null, w.cur))),
    PW.P.map((p) => h('li', null, h('b', null, p.name), ...back.map((w) => h('span', null, pf(w.cur, w.back[p.id]))))));
  return h('div', null, sum,
    h('section', { class: 'sec' }, boardhead('통화별 지갑', 'am'), PW.list.length ? wallet : h('div', { class: 'empty-row' }, '—')),
    h('section', { class: 'sec' }, boardhead('전체 기록', 'am', log.length ? `${log.length}건` : ''), h('ul', { class: 'board' }, log.length ? log.map(logRow) : h('li', { class: 'empty-row' }, '—'))),
    back.length ? h('section', { class: 'sec', style: 'margin-bottom:24px' }, boardhead('돌려받기', 'gr', '넣은 비율대로'), backTbl) : null,
    fab('공금 기록', () => editPot(t, null, 'in')));
}

/* ---------- 개인 환전 기록 ---------- */
function fxView(t) {
  const P = people(t); const grp = P.length >= 2; const L = (t.fx || []).slice().sort((a, b) => (a.date || '0').localeCompare(b.date || '0'));
  /* 받은 통화별로 묶고, 든 원화로 평균 환율 계산 (외화→외화는 그 외화의 실제 평균 환율, 없으면 여행 환율) */
  const avgK = {};
  for (const r of L) if (r.currency === 'KRW' && r.toCurrency !== 'KRW') { const q = avgK[r.toCurrency] = avgK[r.toCurrency] || { k: 0, n: 0 }; q.k += +r.amount || 0; q.n += +r.toAmount || 0; }
  const kOf = (v, c) => (c === 'KRW' || !c ? +v || 0 : (+v || 0) * (avgK[c] && avgK[c].n ? avgK[c].k / avgK[c].n : rate(t, c)));
  const by = new Map(); const G = (c) => { if (!by.has(c)) by.set(c, { to: c, got: 0, k: 0, fee: 0, atm: 0, per: {} }); return by.get(c); };
  for (const r of L) {
    const g = G(r.toCurrency); g.fee += kOf(r.fee, r.feeCurrency);
    if (r.currency === r.toCurrency) { g.atm += +r.toAmount || 0; continue; }
    const k = kOf(r.amount, r.currency); g.got += +r.toAmount || 0; g.k += k;
    const q = g.per[r.person] = g.per[r.person] || { got: 0, k: 0 }; q.got += +r.toAmount || 0; q.k += k;
  }
  const fa = (v, c) => (c === 'KRW' ? won(v) : num(v, 2));
  const rt = (k, got) => (got ? won(k / got) : '—');
  const wl = (k, v, sub) => h('div', { class: 'wl' }, h('span', { class: 'wk' }, k), h('b', null, v), h('small', null, sub || ''), h('i'));
  const cards = [...by.values()].map((g) => h('div', { class: 'wallet' },
    h('div', { class: 'wh' }, flap(g.to, 'am', 13)),
    g.got ? wl('바꾼 돈', fa(g.got, g.to), won(g.k)) : null,
    g.got ? wl('평균 환율', rt(g.k, g.got), `1 ${g.to}`) : null,
    g.atm ? wl('ATM 인출', fa(g.atm, g.to), '카드 잔액 → 현금') : null,
    g.fee ? wl('수수료', won(g.fee), g.got ? `포함 환율 ${rt(g.k + g.fee, g.got)}` : '') : null,
    grp ? P.filter((p) => g.per[p.id]).map((p) => wl(shortName(p.name), fa(g.per[p.id].got, g.to), `${won(g.per[p.id].k)} · ${rt(g.per[p.id].k, g.per[p.id].got)}`)) : null));
  const ML = { cash: '현금 환전', card: '카드 충전', atm: 'ATM 인출' };
  const row = (r) => h('li', null, h('button', { type: 'button', class: 'plog', onclick: () => editFx(t, r) }, h('span', { class: 'pd' }, md(r.date)),
    h('span', { class: 'ti' }, h('b', null, (grp ? pName(t, r.person) + ' · ' : '') + (ML[r.method] || '현금 환전')),
      h('small', null, [fmtAmt(r.amount, r.currency) + ' →', +r.fee ? '수수료 ' + fmtAmt(r.fee, r.feeCurrency || 'KRW') : '', r.memo].filter(Boolean).join(' · '))),
    h('b', { class: 'plus' }, '+' + fmtAmt(r.toAmount, r.toCurrency))));
  /* 맨 위: 통화별 현금·카드 잔액만 */
  let who = R.state.fxWho || P[0].id; if (!P.some((p) => p.id === who)) who = P[0].id;
  const bal = cashCard(t, grp ? who : null).filter((b) => Math.abs(b.cash) > 0.005 || Math.abs(b.card) > 0.005);
  const balEl = h('div', { class: 'balgrid' }, bal.length ? bal.map((b) => h('div', { class: 'bal' }, flap(b.cur, 'am', 12),
    h('div', { class: 'bl' }, h('span', null, '현금'), h('b', null, num(b.cash, 2))), h('div', { class: 'bl' }, h('span', null, '카드'), h('b', null, num(b.card, 2))))) : h('div', { class: 'empty-row' }, '—'));
  const openD = !!R.state.fxDetail;
  return h('div', null,
    grp ? h('div', { class: 'whoseg' }, seg(P.map((p) => [p.id, p.name]), who, (k) => { R.state.fxWho = k; rerender(); })) : null,
    balEl,
    cards.length ? h('section', { class: 'sec' }, h('button', { type: 'button', class: 'donetog', 'aria-expanded': String(openD), onclick: () => { R.state.fxDetail = !openD; rerender(); } }, h('span', null, '환율 · 수수료'), ic(openD ? 'up' : 'down', 18)), openD ? cards : null) : null,
    h('section', { class: 'sec', style: 'margin-bottom:24px' }, boardhead('환전 기록', 'am', L.length ? `${L.length}건` : ''), h('ul', { class: 'board' }, L.length ? L.map(row) : h('li', { class: 'empty-row' }, '—'))),
    fab('환전 추가', () => editFx(t, null)));
}

function tabMoney(t) {
  const D0 = moneyData(t); const grp = isGroup(t);
  let m = R.state.money || 'receipt';  if ((m === 'settle' || m === 'pot') && !grp) m = 'receipt';
  const missing = [...new Set([...D0.pre, ...D0.day].map((x) => x.currency).filter((c) => c && c !== 'KRW' && !rate(t, c)))];
  const items = [['receipt', '영수증'], ['list', '내역']]; if (grp) items.push(['settle', '정산'], ['pot', '공금']); items.push(['fx', '환전']);
  return h('div', null,
    missing.length ? h('button', { type: 'button', class: 'banner', onclick: () => go(`#/trip/${t.id}/info`, true) }, `환율 없음 · ${missing.join(', ')}`) : null,
    h('div', { class: 'moneyseg' }, seg(items, m, (k) => { R.state.money = k; rerender(); }, 'big')),
    m === 'receipt' ? receipt(t, D0) : m === 'list' ? ledger(t, D0) : m === 'pot' ? tabPot(t) : m === 'fx' ? fxView(t) : settleView(t),
    m !== 'settle' && m !== 'pot' && m !== 'fx' ? fab('지출 추가', () => editExpense(t, null, { bucket: status(t) === 'planned' ? 'pre' : 'day', day: status(t) === 'ongoing' ? today() : t.start })) : null);
}

/* ---------- route ---------- */
export function routePoints(t, day) {
  const pts = [];
  for (const e of dayEntries(t, day)) {
    if (e.kind === 'tourhead') { const pl = e.b.place; if (pl && pl.lat != null) pts.push({ name: pl.name || e.b.title, lat: +pl.lat, lng: +pl.lng, time: e.time, tour: e.b.id }); continue; }
    if (e.kind === 'tourstop') { const st = e.st; if (st.place && st.place.lat != null) pts.push({ name: st.name, lat: +st.place.lat, lng: +st.place.lng, time: st.time, tour: e.b.id }); continue; }
    if (e.kind === 'item') { const pl = e.i.place; if (pl && pl.lat != null) pts.push({ name: e.i.title || pl.name, lat: +pl.lat, lng: +pl.lng, time: e.time }); continue; }
    if (e.kind === 'bk') {
      const b = e.b; let pl = null;
      if (b.type === 'flight') { const a = airport(e.at); if (a) pl = { lat: a.lat, lng: a.lng }; }
      if (b.type === 'etc' || b.type === 'car') pl = b.place;
      if (pl && pl.lat != null) pts.push({ name: e.label, lat: +pl.lat, lng: +pl.lng, time: e.time });
    }
  }
  for (const b of t.bookings || []) if (b.type === 'stay' && b.place && b.place.lat != null && b.startDate <= day && day < (b.endDate || b.startDate)) {
    if (!pts.length || pts[pts.length - 1].name !== b.title) pts.push({ name: b.title || b.place.name, lat: +b.place.lat, lng: +b.place.lng, time: '', stay: true });
  }
  return pts;
}
function tabRoute(t) {
  const days = tripDays(t); if (!days.length) return h('div');
  const day = selDay(t); const scope = R.state.rscope || 'day';
  const groups = (scope === 'all' ? days : [day]).map((d) => ({ d, i: days.indexOf(d), pts: routePoints(t, d) })).filter((g) => g.pts.length);
  const all = groups.flatMap((g) => g.pts);
  let km = 0; for (const g of groups) for (let j = 1; j < g.pts.length; j++) km += haversine(g.pts[j - 1], g.pts[j]);
  const mapEl = h('div', { class: 'lm' });
  const box = h('div', { class: 'routemap' }, mapEl, h('div', { class: 'mt' },
    h('button', { type: 'button', 'aria-pressed': String(scope === 'day'), onclick: () => { R.state.rscope = 'day'; rerender(); } }, '이날'),
    h('button', { type: 'button', 'aria-pressed': String(scope === 'all'), onclick: () => { R.state.rscope = 'all'; rerender(); } }, '여행 전체')));
  whenAttached(mapEl, () => {
    const m = makeMap(mapEl); let n = 0; const bounds = [];
    for (const g of groups) {
      const col = ROUTE_COLORS[g.i % ROUTE_COLORS.length];
      const ll = g.pts.map((p) => [p.lat, p.lng]);
      for (let j = 1; j < ll.length; j++) { const dashed = g.pts[j].tour && g.pts[j].tour === g.pts[j - 1].tour; L.polyline([ll[j - 1], ll[j]], { color: col, weight: 3, opacity: 0.9, dashArray: dashed ? '2 7' : null }).addTo(m); }
      g.pts.forEach((p) => { n++; L.marker([p.lat, p.lng], { icon: numIcon(n, col), title: p.name }).addTo(m).bindTooltip(p.name); bounds.push([p.lat, p.lng]); });
    }
    if (bounds.length > 1) m.fitBounds(bounds, { padding: [36, 36], maxZoom: 15 });
    else if (bounds.length === 1) m.setView(bounds[0], 13);
    else m.setView([37.5, 127], 3);
  });
  let n = 0;
  const list = h('ol', { class: 'stops' }, groups.map((g) => {
    const col = ROUTE_COLORS[g.i % ROUTE_COLORS.length];
    return [scope === 'all' ? h('li', { class: 'dl' }, `DAY ${g.i + 1} · ${md(g.d)}`) : null, g.pts.map((p) => {
      n++; return h('li', null, h('span', { class: 'no on', style: `--c:${col}` }, String(n)), h('b', null, p.name), h('a', { href: gmapsUrl(p), target: '_blank', rel: 'noopener', class: 'gm', 'aria-label': '구글지도에서 열기', style: 'display:flex;align-items:center;gap:8px;text-decoration:none' }, p.time ? flap(p.time, 'tx', 13) : null, ic('ext', 16)));
    })];
  }));
  return h('div', null, dayStrip(t, day, (d) => { R.state.day = d; R.state.rscope = 'day'; rerender(); }),
    h('div', { class: 'routewrap' }, h('div', null, box,
      h('div', { class: 'rstats' }, h('div', null, flap(num(km), 'gr', 18), h('span', null, '이동 km')), h('div', null, flap(String(all.length), 'gr', 18), h('span', null, '들른 곳')))),
    list));
}
