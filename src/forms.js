import {
  h, ic, flap, uid, clone, tripDays, md, mdw, ymd, won, num, fmtAmt, krw, rate, BK, bkCat, tripCats, CATS, CUR_BY_COUNTRY, today, addDays,
  status, people, isGroup, pName, payerOf, shortName, parseCoord, linkName, gmapsUrl, toast, normTime,
} from './util.js';
import { D, saveTrip, removeTrip, savePlaces } from './fb.js';
import { G, countryName, sigunFull, searchCities, searchCountries, searchSiguns, destGroups, destText, searchAirports } from './geo.js';
import { KO, TOUCH, openSheet, closeSheet, confirmSheet, field, fieldDiv, inp, numInp, timeInp, select, seg, pills, checkbox, stars, boardhead } from './ui.js';
import { go, R, rerender } from './router.js';
import { makeMap, pinIcon, dotIcon, whenAttached, L } from './map.js';
import { searchPlaces, reverse, expandLink, NAVER_ERR } from './search.js';
import { saveFile } from './platform.js';
import { dayEntries } from './trip.js';

/* ---------- small helpers ---------- */
const dayOpts = (t) => tripDays(t).map((d, i) => [d, `DAY ${i + 1} · ${mdw(d)}`]);
const curOpts = (t) => ['KRW', ...(t.currencies || []).map((c) => c.code).filter((c) => c && c !== 'KRW')];
const delBtn = (msg, onYes) => h('button', { type: 'button', class: 'btn danger', onclick: () => confirmSheet(msg, '삭제', onYes) }, '삭제');
const saveBtn = (label, fn) => h('button', { type: 'button', class: 'btn primary', onclick: fn }, label);
function tripCenter(t) {
  const c = (t && t.dest || []).find((d) => d.type === 'city' && d.lat != null);
  if (c) return { lat: c.lat, lng: c.lng };
  return null;
}

/* ---------- place field ---------- */
export function placeField(place, t, opts = {}) {
  let p = place ? clone(place) : null;
  const box = h('div');
  const draw = () => {
    if (!p || (!p.name && p.lat == null)) {
      box.replaceChildren(h('button', { type: 'button', class: 'addplace', onclick: pick }, ic('pin', 18), '장소'));
      return;
    }
    const mapEl = h('div', { class: 'pm' });
    const card = h('div', { class: 'place' }, p.lat != null ? mapEl : null,
      h('div', { class: 'pi' }, h('div', { role: 'button', tabindex: '0', onclick: pick }, h('b', null, p.name || '—'), p.addr ? h('small', null, p.addr) : (p.lat != null ? h('small', { class: 'tnum' }, `${(+p.lat).toFixed(4)}, ${(+p.lng).toFixed(4)}`) : null)),
        h('a', { href: gmapsUrl(p), target: '_blank', rel: 'noopener', 'aria-label': '구글지도에서 열기' }, ic('ext', 18)),
        h('button', { type: 'button', 'aria-label': '장소 빼기', onclick: () => { p = null; draw(); } }, ic('close', 18))));
    box.replaceChildren(card);
    if (p.lat != null) whenAttached(mapEl, () => {
      try {
        const m = makeMap(mapEl, { dragging: false, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: false, boxZoom: false, keyboard: false, attributionControl: false });
        m.setView([p.lat, p.lng], 15); L.marker([p.lat, p.lng], { icon: pinIcon(), interactive: false }).addTo(m);
      } catch (e) { /* offline or no map */ }
    });
  };
  const pick = () => findPlace(p, t, (np) => { p = np; if (opts.onPick) opts.onPick(p); draw(); }, opts.query && opts.query());
  draw();
  return { el: box, get: () => (p && (p.name || p.lat != null) ? clone(p) : null), set: (np) => { p = np; draw(); } };
}

export function findPlace(cur, t, onPick, presetQuery) {
  let dom = t ? t.kind === 'dom' : false; let results = []; let sel = cur && (cur.name || cur.lat != null) ? clone(cur) : null; let mode = 'list';
  const q = h('input', { ...KO, type: 'search', 'aria-label': '장소 검색', value: presetQuery || (cur && cur.name) || '', enterkeyhint: 'search' });
  const resEl = h('ul', { class: 'results' });
  const mapEl = h('div', { class: 'lm', style: 'position:absolute;inset:0' });
  const mapBox = h('div', { class: 'findmap' }, mapEl);
  const segBox = h('div');
  let map = null; let layer = null;
  const near = tripCenter(t);
  const drawSeg = () => { segBox.replaceChildren(seg([['intl', '해외'], ['dom', '국내']], dom ? 'dom' : 'intl', (k) => { dom = k === 'dom'; drawSeg(); run(); })); if (linkRef) linkRef.hidden = dom; };
  let linkRef = null;
  drawSeg();
  function drawMap() {
    if (!map) return; if (layer) layer.remove(); layer = L.layerGroup().addTo(map); const pts = [];
    for (const r of results) { if (r.lat == null) continue; const on = sel && r.name === sel.name && r.lat === sel.lat; L.marker([r.lat, r.lng], { icon: on ? pinIcon() : dotIcon() }).addTo(layer).on('click', () => choose(r)); pts.push([r.lat, r.lng]); }
    if (sel && sel.lat != null && !results.some((r) => r.lat === sel.lat)) { L.marker([sel.lat, sel.lng], { icon: pinIcon() }).addTo(layer); pts.push([sel.lat, sel.lng]); }
    if (mode === 'pick') return;
    if (sel && sel.lat != null) map.setView([sel.lat, sel.lng], 15);
    else if (pts.length > 1) map.fitBounds(pts, { padding: [24, 24], maxZoom: 15 });
    else if (pts.length === 1) map.setView(pts[0], 14);
  }
  whenAttached(mapEl, () => {
    try {
      map = makeMap(mapEl);
      const c = (sel && sel.lat != null) ? [sel.lat, sel.lng] : near ? [near.lat, near.lng] : dom ? [36.4, 127.8] : [37.5, 127];
      map.setView(c, sel && sel.lat != null ? 15 : near ? 12 : dom ? 7 : 3); drawMap();
    } catch (e) { /* map unavailable */ }
  });
  function choose(r) { sel = clone(r); finish(); }
  function local(qs, domestic) {
    const out = []; const k = qs.toLowerCase().replace(/\s+/g, '');
    for (const w of D.places) if ((w.name || '').toLowerCase().replace(/\s+/g, '').includes(k)) out.push({ name: w.name, addr: w.addr || [w.city, w.country ? countryName(w.country) : ''].filter(Boolean).join(', '), lat: w.lat, lng: w.lng, src: 'wish', wish: true });
    if (!domestic) for (const c of searchCities(qs).slice(0, 4)) out.push({ name: c.ko, addr: `${c.en} · ${countryName(c.c)}`, lat: c.lat, lng: c.lng, src: 'city' });
    return out;
  }
  function drawRes(msg) {
    const qs = q.value.trim();
    const nameOnly = qs ? h('li', null, h('button', { type: 'button', onclick: () => { sel = { name: qs, lat: null, lng: null, src: 'name' }; finish(); } }, ic('plus', 20), h('div', null, h('b', null, qs), h('small', null, '이름만')))) : null;
    const nv = dom && NAVER_ERR.code ? h('li', { class: 'none' }, `네이버 · ${NAVER_ERR.code}`) : dom && results.some((r) => r.src === 'naver') ? h('li', { class: 'srchead' }, h('span', { class: 'nbadge' }, 'N'), '네이버') : null;
    const put = (...a) => resEl.replaceChildren(...a.filter(Boolean));
    put(nv, ...(results.length ? results.map((r) => h('li', null, h('button', { type: 'button', 'aria-pressed': String(!!(sel && sel.name === r.name && sel.lat === r.lat)), onclick: () => choose(r) },
      ic(r.wish ? 'heart' : 'pin', 20), h('div', null, h('b', null, r.name), r.addr ? h('small', null, r.addr) : null)))) : (msg ? [h('li', { class: 'none' }, msg)] : [])), msg === 0 ? h('li', { class: 'none' }, '찾는 중') : null, nameOnly);
  }
  let timer = null;
  async function run() {
    const qs = q.value.trim(); clearTimeout(timer);
    if (!qs) { results = []; drawRes(); drawMap(); return; }
    const loc = local(qs, dom); results = loc; drawRes(0);
    timer = setTimeout(async () => {
      try {
        const net = await searchPlaces(qs, { domestic: dom, near });
        results = [...loc.filter((x) => x.wish), ...net, ...loc.filter((x) => !x.wish)]; drawRes(net.length || loc.length ? '' : '찾는 곳이 없어요'); drawMap();
      } catch (e) {
        if (e.name === 'AbortError') return;
        results = loc; drawRes(loc.length ? '' : '인터넷 연결이 없어요'); drawMap();
      }
    }, 350);
  }
  q.addEventListener('input', run);
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); run(); q.blur(); } });
  const pickBtn = h('button', { type: 'button', class: 'btn' }, ic('target', 18), '지도에서 찍기');
  const linkBtn = h('button', { type: 'button', class: 'btn' }, ic('ext', 18), '구글지도 링크');
  linkRef = linkBtn; linkBtn.hidden = dom;
  const crossEl = h('div', { class: 'hint', hidden: true }, svgPin());
  mapBox.append(crossEl);
  pickBtn.addEventListener('click', async () => {
    if (mode !== 'pick') { mode = 'pick'; mapBox.classList.add('pick'); crossEl.hidden = false; pickBtn.replaceChildren(ic('check', 18), '이 위치로'); pickBtn.classList.add('primary'); if (map) setTimeout(() => map.invalidateSize(), 50); return; }
    if (!map) return; const c = map.getCenter();
    mode = 'list'; mapBox.classList.remove('pick'); crossEl.hidden = true; pickBtn.replaceChildren(ic('target', 18), '지도에서 찍기'); pickBtn.classList.remove('primary');
    const nm = q.value.trim(); sel = { name: nm || '지도에서 고른 곳', lat: +c.lat.toFixed(6), lng: +c.lng.toFixed(6), src: 'pin' };
    finish(); fillAddr(!nm);
  });
  linkBtn.addEventListener('click', () => {
    let okBtn = null;
    const x = inp('', { inputmode: 'url', 'aria-label': '구글지도 링크' });
    const s = openSheet({
      title: '구글지도 링크', cls: 'confirm', body: h('div', { class: 'form' }, x), actions: [h('button', { type: 'button', class: 'btn', onclick: () => s.close() }, '취소'), okBtn = saveBtn('확인', async () => {
        let link = x.value.trim(); let r = parseCoord(link);
        if (!r && /goo\.gl\//.test(link)) {
          okBtn.disabled = true; okBtn.textContent = '…';
          const full = await expandLink((link.match(/https?:\/\/\S+/) || [link])[0]);
          okBtn.disabled = false; okBtn.textContent = '확인';
          if (full) { link = full; r = parseCoord(full); }
        }
        if (!r) { toast('이 링크에서 위치를 찾지 못했어요'); return; }
        const nm = linkName(link) || q.value.trim() || '구글지도 장소'; sel = { name: nm, lat: r[0], lng: r[1], src: 'link' };
        s.close(); finish(); fillAddr();
      })],
    });
    setTimeout(() => x.focus(), 60);
  });
  const finish = () => { closeSheet(); onPick(clone(sel)); };
  /* 주소는 창을 닫은 뒤 뒤에서 채움 — 인터넷이 느려도 바로 등록되게 */
  const fillAddr = (rename) => { const p0 = clone(sel); reverse(p0.lat, p0.lng).then((rv) => { if (!rv) return; const np = Object.assign(p0, { addr: rv.addr }); if (rename && rv.name) np.name = rv.name; onPick(np); }); };
  openSheet({
    title: '장소', close: 'back', cls: 'wide',
    body: h('div', null, segBox, h('label', { class: 'searchbox', style: 'margin-top:10px' }, ic('search', 20), q), mapBox, resEl),
    actions: [pickBtn, linkBtn],
  });
  if (q.value) run(); else drawRes();
  setTimeout(() => { if (!q.value && !TOUCH) q.focus(); }, 80);
}
function svgPin() { const d = document.createElement('div'); d.innerHTML = '<svg width="32" height="40" viewBox="0 0 32 40"><path d="M16 38s-12-11-12-21A12 12 0 0 1 28 17c0 10-12 21-12 21z" fill="currentColor"/><circle cx="16" cy="16" r="4.5" fill="#1B1E21"/></svg>'; return d.firstChild; }

/* ---------- rating ---------- */
function ratingField(o) {
  let v = o.stars || 0; const rv = inp(o.review || '', { 'aria-label': '한줄평', maxlength: '80' });
  return { el: fieldDiv('평점', stars(v, (n) => { v = n; }), rv), apply: () => { o.stars = v; o.review = rv.value.trim(); } };
}

/* ---------- schedule item ---------- */
export function editItem(t, it, day, time) {
  const isNew = !it; it = it ? clone(it) : { id: uid(), day: day || t.start, time: time || '', title: '', place: null, memo: '', stars: 0, review: '' };
  const fTime = timeInp(it.time); const fDay = select(dayOpts(t), it.day); const fTitle = inp(it.title, { 'aria-label': '일정' });
  const pf = placeField(it.place, t, { query: () => fTitle.value.trim(), onPick: (p) => { if (!fTitle.value.trim() && p.name) fTitle.value = p.name; } });
  const fMemo = h('textarea', { class: 'box', lang: 'ko', 'aria-label': '메모' }); fMemo.value = it.memo || '';
  const rf = ratingField(it);
  const save = () => {
    const tm = normTime(fTime.value); if (tm === null) return;
    rf.apply(); it.time = tm || ''; it.day = fDay.value; it.title = fTitle.value.trim(); it.place = pf.get(); it.memo = fMemo.value;
    if (!it.title && it.place) it.title = it.place.name; if (!it.title) { toast('일정을 넣어 주세요'); return; }
    t.items = t.items || []; const i = t.items.findIndex((x) => x.id === it.id); if (i >= 0) t.items[i] = it; else t.items.push(it);
    closeSheet(); saveTrip(t);
  };
  openSheet({
    title: '일정',
    body: h('div', { class: 'form' }, h('div', { class: 'g2a' }, field('시각', fTime), field('날짜', fDay)), field('일정', fTitle), fieldDiv('장소', pf.el), field('메모', fMemo), rf.el),
    actions: [!isNew ? delBtn('이 일정을 지울까요?', () => { t.items = (t.items || []).filter((x) => x.id !== it.id); closeSheet(); saveTrip(t); }) : null, saveBtn('저장', save)],
  });
  if (isNew && !TOUCH) setTimeout(() => fTime.focus(), 80);
}
export function editStop(t, b, st, day) {
  const fTime = timeInp(st.time); const fName = inp(st.name, { 'aria-label': '들르는 곳' });
  const pf = placeField(st.place && st.place.lat != null ? st.place : null, t, { query: () => fName.value.trim() });
  const fMemo = h('textarea', { class: 'box', lang: 'ko' }); fMemo.value = st.memo || ''; const rf = ratingField(st);
  const save = () => {
    const n = fName.value.trim(); if (!n) { toast('이름을 넣어 주세요'); return; } const tm = normTime(fTime.value); if (tm === null) return;
    const real = (b.stops || []).find((x) => x.id === st.id) || st; rf.apply(); Object.assign(real, { name: n, time: tm || '', memo: fMemo.value, place: pf.get(), stars: st.stars, review: st.review });
    closeSheet(); saveTrip(t);
  };
  openSheet({
    title: b.title || '투어',
    body: h('div', { class: 'form' }, h('div', { class: 'g2a' }, field('시각', fTime), field('들르는 곳', fName)), fieldDiv('장소', pf.el), field('메모', fMemo), rf.el,
      h('div', { class: 'g2' }, h('button', { type: 'button', class: 'btn', onclick: () => { closeSheet(); setTimeout(() => editBooking(t, b), 90); } }, '투어 전체'),
        h('button', { type: 'button', class: 'btn', onclick: () => { closeSheet(); setTimeout(() => editItem(t, null, day || b.startDate, st.time || ''), 90); } }, '+ 내 일정'))),
    actions: [delBtn('이 코스를 투어에서 뺄까요?', () => { b.stops = (b.stops || []).filter((x) => x.id !== st.id); closeSheet(); saveTrip(t); }), saveBtn('저장', save)],
  });
}
export function editDayNote(t, day) {
  const x = inp((t.dayNotes || {})[day] || '', { 'aria-label': '이날의 지역' });
  const s = openSheet({
    title: '', cls: 'confirm', body: h('div', { class: 'form' }, field(`DAY ${tripDays(t).indexOf(day) + 1} · ${mdw(day)}`, x)),
    actions: [h('button', { type: 'button', class: 'btn', onclick: () => s.close() }, '취소'), saveBtn('저장', () => { t.dayNotes = Object.assign({}, t.dayNotes, { [day]: x.value.trim() }); s.close(); saveTrip(t); })],
  });
  setTimeout(() => x.focus(), 60);
}

/* ---------- group fields (payer / split) ---------- */
function groupFields(t, o, getAmt, getCur, isNew) {
  R.lastPayer = R.lastPayer || {}; const P = people(t);
  /* 새로 넣을 때는 '내가 내고 나만 부담'이 기본. 이미 저장된 항목은 저장된 그대로(나누기 값이 없으면 전원 1/N) */
  const st = isNew ? { payer: P[0].id, split: { mode: 'some', ids: [P[0].id] }, settled: false }
    : { payer: o.payer ? payerOf(t, o) : P[0].id, split: clone(o.split || { mode: 'all' }), settled: !!o.settled };
  const box = h('div', { class: 'form', style: 'gap:10px' });
  const draw = () => {
    const mode = st.split.mode || 'all'; const amt = +getAmt() || 0; const cur = getCur();
    const payer = pills([...P.map((p) => [p.id, shortName(p.name)]), ['pot', '공금'], ['each', '각자']], (k) => st.payer === k, (k) => { st.payer = k; draw(); });
    const sp = seg([['all', '전원 1/N'], ['some', '일부만'], ['custom', '금액 직접']], mode, (k) => { st.split.mode = k; if (k === 'some' && !(st.split.ids || []).length) st.split.ids = P.map((p) => p.id); draw(); });
    let rows = [];
    if (mode === 'all') rows = P.map((p) => h('div', { class: 'splitrow' }, checkbox(true, null, () => { st.split.mode = 'some'; st.split.ids = P.map((x) => x.id).filter((id) => id !== p.id); draw(); }), h('span', null, p.name), h('b', { class: 'tnum' }, fmtAmt(amt / P.length, cur))));
    if (mode === 'some') { const ids = new Set(st.split.ids || []); rows = P.map((p) => h('div', { class: 'splitrow' }, checkbox(ids.has(p.id), null, (v) => { v ? ids.add(p.id) : ids.delete(p.id); st.split.ids = [...ids]; draw(); }), h('span', null, p.name), h('b', { class: 'tnum' }, ids.has(p.id) && ids.size ? fmtAmt(amt / ids.size, cur) : '—'))); }
    if (mode === 'custom') {
      st.split.amounts = st.split.amounts || {};
      rows = P.map((p) => { const x = numInp(st.split.amounts[p.id] ?? '', { class: 'box', 'aria-label': p.name + ' 금액' }); x.addEventListener('input', () => { st.split.amounts[p.id] = x.value === '' ? '' : +x.value; });
        return h('div', { class: 'splitrow' }, h('span'), h('span', null, p.name), x); });
    }
    const ck = st.payer !== 'pot' && st.payer !== 'each' ? checkbox(st.settled, '정산 완료', (v) => { st.settled = v; }) : null;
    box.replaceChildren(...[h('section', { style: 'display:flex;flex-direction:column;gap:10px' }, boardhead('낸 사람', 'am'), payer),
      h('section', { style: 'display:flex;flex-direction:column;gap:10px;margin-top:8px' }, boardhead('나누기', 'gr'), sp, h('div', null, rows)), ck].filter(Boolean));
  };
  draw();
  return {
    el: box, redraw: draw,
    collect: () => {
      o.payer = st.payer; R.lastPayer[t.id] = st.payer; const sp = clone(st.split);
      if (sp.mode !== 'custom') delete sp.amounts; if (sp.mode !== 'some') delete sp.ids;
      if (sp.mode === 'all') delete o.split; else o.split = sp;
      o.settled = st.payer !== 'pot' && st.payer !== 'each' && st.settled;
    },
  };
}

/* ---------- expense (keypad) ---------- */
export function editExpense(t, e, preset) {
  const isNew = !e; const days = tripDays(t);
  const defCur = t.kind !== 'dom' && (t.currencies || [])[0] && t.currencies[0].code ? t.currencies[0].code : 'KRW';
  e = e ? clone(e) : Object.assign({ id: uid(), bucket: 'day', day: days.includes(today()) ? today() : t.start, category: '식비', title: '', amount: '', currency: R.lastCur && R.lastCur[t.id] || defCur, memo: '' }, preset || {});
  if (isNew && e.bucket === 'pre') e.category = tripCats(t).includes('숙박') ? '숙박' : tripCats(t)[0];
  if (isNew && !tripCats(t).includes(e.category)) e.category = tripCats(t)[0];
  if (e.bucket === 'day' && !days.includes(e.day)) e.day = days[0];
  let amt = e.amount === '' || e.amount == null ? '' : String(e.amount);
  const bucketBox = h('div'); const amtP = h('p'); const amtK = h('small'); const curBox = h('div'); const catBox = h('div');
  const fTitle = h('input', Object.assign({ type: 'text', value: e.title || '', 'aria-label': '내용' }, KO));
  const fMemo = h('input', Object.assign({ type: 'text', value: e.memo || '', 'aria-label': '메모' }, KO));
  /* 계산기: 식(amt)을 받아 결과 금액을 셈. 곱하기·나누기 먼저 */
  const OPS = '+−×÷';
  const calc = (x) => {
    const toks = x.replace(/[+−×÷]$/, '').match(/[0-9.]+|[+−×÷]/g); if (!toks) return '';
    const n = [+toks[0]]; const o = [];
    for (let k = 1; k < toks.length; k += 2) { const v = +toks[k + 1]; if (isNaN(v)) break; const op = toks[k];
      if (op === '×') n[n.length - 1] *= v; else if (op === '÷') n[n.length - 1] = v ? n[n.length - 1] / v : NaN; else { o.push(op); n.push(v); } }
    let r = n[0]; o.forEach((op, k) => { r = op === '+' ? r + n[k + 1] : r - n[k + 1]; });
    return isFinite(r) ? Math.round(r * 100) / 100 : '';
  };
  const gf = isGroup(t) ? groupFields(t, e, () => calc(amt), () => e.currency, isNew) : null;
  if (isNew && e.bucket !== 'day' && !e.paidOn) e.paidOn = today();
  const fPaid = h('input', { type: 'date', value: e.paidOn || '', 'aria-label': '결제일' });
  const paidRow = h('label', { class: 'labeled' }, h('span', null, '결제일'), fPaid);
  const drawBucket = () => { paidRow.hidden = e.bucket === 'day'; if (e.bucket !== 'day' && !fPaid.value) fPaid.value = today(); bucketBox.replaceChildren(h('div', { class: 'bucket' },
    e.bucket === 'day' ? (() => { const s = h('select', { 'aria-label': '날짜' }, days.map((d, i) => h('option', { value: d, selected: d === e.day ? true : null }, `DAY ${i + 1} · ${md(d)}`))); s.addEventListener('change', () => { e.day = s.value; }); return h('button', { type: 'button', 'aria-pressed': 'true' }, s); })()
      : h('button', { type: 'button', 'aria-pressed': 'false', onclick: () => { e.bucket = 'day'; if (!days.includes(e.day)) e.day = days[0]; drawBucket(); } }, '일자별'),
    h('button', { type: 'button', 'aria-pressed': String(e.bucket !== 'day'), onclick: () => { e.bucket = 'pre'; drawBucket(); } }, '전체 경비'))); };
  const hasOp = () => /[+−×÷]./.test(amt);
  const exprP = h('p', { class: 'expr' });
  const drawAmt = () => {
    const v = calc(amt);
    exprP.textContent = hasOp() ? amt.replace(/([+−×÷])/g, ' $1 ') : ''; exprP.hidden = !hasOp();
    amtP.textContent = amt === '' ? '0' : hasOp() || /[+−×÷]$/.test(amt) ? num(v || 0, 2) : num(+amt, 2) + (amt.endsWith('.') ? '.' : '');
    amtP.className = amt === '' ? 'zero' : '';
    amtK.textContent = e.currency !== 'KRW' ? (rate(t, e.currency) ? won(krw(t, v || 0, e.currency)) : '환율 없음') : '';
    if (gf) gf.redraw();
  };
  const drawCur = () => curBox.replaceChildren(h('div', { class: 'curseg' }, curOpts(t).map((c) => h('button', { type: 'button', 'aria-pressed': String(e.currency === c), onclick: () => { e.currency = c; drawCur(); drawAmt(); drawPay(); } }, c))));
  /* 결제수단: 외화일 때만. 현금·트래블카드는 환전 잔액에서 빠짐 */
  const payBox = h('div');
  if (isNew && !e.pay) e.pay = (R.lastPay && R.lastPay[t.id]) || 'cash';
  const drawPay = () => { payBox.hidden = e.currency === 'KRW'; payBox.replaceChildren(h('div', { class: 'labeled' }, h('span', null, '결제'), pills([['cash', '현금'], ['card', '트래블카드'], ['other', '그 외 카드']], (k) => e.pay === k, (k) => { e.pay = k; drawPay(); }))); };
  const drawCat = () => catBox.replaceChildren(pills(tripCats(t).includes(e.category) ? tripCats(t).map((c) => [c, c]) : [...tripCats(t), e.category].map((c) => [c, c]), (k) => e.category === k, (k) => { e.category = k; drawCat(); }));
  drawBucket(); drawCur(); drawCat(); drawAmt(); drawPay();
  const press = (k) => {
    const last = amt.slice(-1); const cur = amt.split(/[+−×÷]/).pop();
    if (k === 'del') amt = amt.slice(0, -1);
    else if (OPS.includes(k)) { if (!amt) return; amt = OPS.includes(last) ? amt.slice(0, -1) + k : (last === '.' ? amt.slice(0, -1) : amt) + k; }
    else if (k === '.') { if (!cur.includes('.')) amt += (cur === '' ? '0' : '') + '.'; }
    else { if (cur === '0') amt = amt.slice(0, -1); const dec = cur.split('.')[1]; if (dec && dec.length >= 2) return; if (cur.replace('.', '').length >= 11 || amt.length >= 40) return; amt += k; }
    drawAmt();
  };
  const calcLayout = window.__KP === 'calc';
  const keys = calcLayout ? ['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '.', '0', 'del', '+'] : ['1', '2', '3', '÷', '4', '5', '6', '×', '7', '8', '9', '−', '.', '0', 'del', '+'];
  const keypad = h('div', { class: 'keypad calc' }, keys.map((k) => h('button', { type: 'button', class: OPS.includes(k) ? 'op' : '', 'aria-label': k === 'del' ? '지우기' : k, onclick: () => press(k) }, k === 'del' ? ic('del', 24) : k)));
  /* 숫자판은 금액을 누를 때만. 새로 쓸 때는 처음부터 열고, 글 칸을 누르면 닫음 */
  const setKp = (on) => { keypad.hidden = !on; amtBox.classList.toggle('on', on); };
  const amtBox = h('div', { class: 'amt tap', role: 'button', tabindex: '0', 'aria-label': '금액 입력', onclick: () => setKp(keypad.hidden) }, exprP, amtP, amtK);
  const onKey = (ev) => {
    if (ev.target.tagName === 'INPUT' || ev.target.tagName === 'SELECT' || ev.target.tagName === 'TEXTAREA') return;
    if (/^[0-9]$/.test(ev.key)) press(ev.key); else if (ev.key === '.') press('.'); else if (ev.key === '+') press('+'); else if (ev.key === '-') press('−'); else if (ev.key === '*') press('×'); else if (ev.key === '/') { ev.preventDefault(); press('÷'); } else if (ev.key === 'Backspace') press('del'); else if (ev.key === 'Enter') save();
  };
  document.addEventListener('keydown', onKey);
  const save = () => {
    const val = calc(amt); if (amt === '' || val === '') { toast('금액을 넣어 주세요'); return; }
    e.amount = val; e.title = fTitle.value.trim(); e.memo = fMemo.value.trim(); if (e.bucket !== 'day') { e.day = ''; e.paidOn = fPaid.value || ''; } else delete e.paidOn;
    if (gf) gf.collect();
    R.lastCur = R.lastCur || {}; R.lastCur[t.id] = e.currency; if (e.currency !== 'KRW' && e.pay) { R.lastPay = R.lastPay || {}; R.lastPay[t.id] = e.pay; }
    t.expenses = t.expenses || []; const i = t.expenses.findIndex((x) => x.id === e.id); if (i >= 0) t.expenses[i] = e; else t.expenses.push(e);
    closeSheet(); saveTrip(t); toast(isNew ? '추가했어요' : '저장했어요');
  };
  const head = h('div', { class: 'sheet-head', style: 'justify-content:space-between' }, h('button', { type: 'button', class: 'iconbtn', 'aria-label': '닫기', onclick: () => closeSheet() }, ic('close', 22, 2)), bucketBox);
  openSheet({
    head, cls: 'xsheet', onClose: () => document.removeEventListener('keydown', onKey),
    body: h('div', { class: 'xin form', style: 'gap:14px' },
      h('div', { class: 'amtline' + (curOpts(t).length > 3 ? ' stack' : '') }, curBox, amtBox),
      catBox, payBox,
      h('label', { class: 'labeled' }, h('span', null, '내용'), fTitle),
      paidRow,
      h('label', { class: 'labeled' }, h('span', null, '메모'), fMemo),
      gf ? gf.el : null),
    actions: h('div', { style: 'display:flex;flex-direction:column;gap:10px;width:100%' }, keypad,
      h('div', { style: 'display:flex;gap:8px' }, !isNew ? delBtn('이 지출을 지울까요?', () => { t.expenses = (t.expenses || []).filter((x) => x.id !== e.id); closeSheet(); saveTrip(t); }) : null, saveBtn('저장', save))),
  });
  setKp(isNew);
  for (const f of [fTitle, fMemo, fPaid]) f.addEventListener('focus', () => setKp(false));
}
/* 환율 글자: 원화가 끼면 1 외화 = ₩, 외화끼리는 1 큰 단위 = 작은 단위 */
const fxRateTxt = (a, x, b, y) => (x === 'KRW' ? `1 ${y} = ₩${num(a / b, 2)}` : y === 'KRW' ? `1 ${x} = ₩${num(b / a, 2)}` : a / b >= 1 ? `1 ${y} = ${num(a / b, 4)} ${x}` : `1 ${x} = ${num(b / a, 4)} ${y}`);
/* ---------- 개인 환전 기록 (정산과 무관) ---------- */
export const FX_M = [['cash', '현금 환전'], ['card', '카드 충전'], ['atm', 'ATM 인출']];
export function editFx(t, c) {
  const isNew = !c; const P = people(t); const grp = P.length >= 2;
  c = c ? clone(c) : { id: uid(), person: P[0].id, date: today(), amount: '', currency: 'KRW', toAmount: '', toCurrency: curOpts(t)[1] || 'KRW', method: 'cash', fee: '', feeCurrency: 'KRW', memo: '' };
  let method = c.method || 'cash';
  const fP = select(P.map((p) => [p.id, p.name]), c.person); const fD = inp(c.date || '', { type: 'date', 'aria-label': '날짜' });
  const fA = numInp(c.amount, { inputmode: 'decimal', 'aria-label': '낸 금액' }); const fC = select(curOpts(t), c.currency);
  const fA2 = numInp(c.toAmount, { inputmode: 'decimal', 'aria-label': '받은 금액' }); const fC2 = select(curOpts(t), c.toCurrency);
  const fF = numInp(c.fee ?? '', { inputmode: 'decimal', 'aria-label': '수수료' }); const fFC = select(curOpts(t), c.feeCurrency || 'KRW');
  const fM = inp(c.memo, { 'aria-label': '메모' });
  const rateBox = h('div', { class: 'fxrate' });
  const showRate = () => {
    const a = +fA.value, b = +fA2.value, x = fC.value, y = fC2.value;
    if (!a || !b || x === y) { rateBox.replaceChildren(h('span', null, '환율'), h('b', null, '—')); return; }
    const txt = fxRateTxt(a, x, b, y);
    rateBox.replaceChildren(h('span', null, '환율'), h('b', null, txt));
  };
  [fA, fA2].forEach((e) => e.addEventListener('input', showRate)); [fC, fC2].forEach((e) => e.addEventListener('change', showRate));
  const box = h('div', { class: 'form' });
  const draw = () => {
    const atm = method === 'atm';
    box.replaceChildren(...[seg(FX_M, method, (k) => { method = k; draw(); }), field('날짜', fD), grp ? field(atm ? '뽑은 사람' : '바꾼 사람', fP) : null,
      h('div', { class: 'amtbox' }, field(atm ? '빠진 통화' : '낸 통화', fC), field(atm ? '카드에서 빠진 금액' : '낸 금액', fA)),
      h('div', { class: 'amtbox' }, field(atm ? '뽑은 통화' : '받은 통화', fC2), field(atm ? '뽑은 현금' : '받은 금액', fA2)),
      rateBox,
      h('div', { class: 'amtbox' }, field('수수료 통화', fFC), field('수수료', fF)),
      field('메모', fM)].filter(Boolean));
    showRate();
  };
  draw();
  openSheet({
    title: '환전', body: box,
    actions: [!isNew ? delBtn('이 환전 기록을 지울까요?', () => { t.fx = (t.fx || []).filter((x) => x.id !== c.id); closeSheet(); saveTrip(t); }) : null,
      saveBtn('저장', () => {
        if (fA.value === '' || fA2.value === '') { toast('금액을 넣어 주세요'); return; }
        if (method !== 'atm' && fC.value === fC2.value) { toast('서로 다른 통화를 골라 주세요'); return; }
        Object.assign(c, { person: fP.value, date: fD.value, amount: +fA.value, currency: fC.value, toAmount: +fA2.value, toCurrency: fC2.value, method, fee: fF.value === '' ? 0 : +fF.value, feeCurrency: fFC.value, memo: fM.value.trim() });
        t.fx = t.fx || []; const i = t.fx.findIndex((x) => x.id === c.id); if (i >= 0) t.fx[i] = c; else t.fx.push(c); closeSheet(); saveTrip(t);
      })],
  });
}

export function editPot(t, c, kind0) {
  const isNew = !c; const P = people(t); const cur0 = curOpts(t)[1] || 'KRW';
  c = c ? clone(c) : { id: uid(), kind: kind0 || 'in', person: P[0].id, amount: '', currency: cur0, toAmount: '', toCurrency: curOpts(t)[2] || 'KRW', memo: '', date: today(), fee: '', feeCurrency: 'KRW' };
  let kind = c.kind || 'in';
  const box = h('div', { class: 'form' });
  const fP = select(P.map((p) => [p.id, p.name]), c.person); const fA = numInp(c.amount, { inputmode: 'decimal', 'aria-label': '금액' }); const fC = select(curOpts(t), c.currency);
  const fA2 = numInp(c.toAmount, { inputmode: 'decimal', 'aria-label': '바꾼 금액' }); const fC2 = select(curOpts(t), c.toCurrency || 'KRW');
  const fF = numInp(c.fee || '', { inputmode: 'decimal', 'aria-label': '수수료' }); const fFC = select(curOpts(t), c.feeCurrency || 'KRW');
  const fX = select(P.map((p) => [p.id, p.name]), c.by || P[0].id);
  const rateBox = h('div', { class: 'fxrate' });
  const showRate = () => {
    const a = +fA.value, b = +fA2.value, x = fC.value, y = fC2.value;
    const txt = !a || !b || x === y ? '—' : fxRateTxt(a, x, b, y);
    rateBox.replaceChildren(h('span', null, '환율'), h('b', null, txt));
  };
  [fA, fA2].forEach((x) => x.addEventListener('input', showRate)); [fC, fC2].forEach((x) => x.addEventListener('change', showRate));
  const fM = inp(c.memo, { 'aria-label': '메모' }); const fD = inp(c.date || '', { type: 'date', 'aria-label': '날짜' });
  const draw = () => box.replaceChildren(...[seg([['in', '넣기'], ['fx', '환전']], kind, (k) => { kind = k; draw(); }),
    field('날짜', fD),
    kind === 'in' ? field('넣은 사람', fP) : null,
    h('div', { class: 'amtbox' }, field(kind === 'in' ? '통화' : '낸 통화', fC), field(kind === 'in' ? '금액' : '낸 금액', fA)),
    kind === 'fx' ? field('바꾼 사람', fX) : null,
    kind === 'fx' ? h('div', { class: 'amtbox' }, field('받은 통화', fC2), field('받은 금액', fA2)) : null,
    kind === 'fx' ? rateBox : null,
    kind === 'fx' ? h('div', { class: 'amtbox' }, field('수수료 통화', fFC), field('수수료', fF)) : null,
    field('메모', fM)].filter(Boolean));
  draw(); showRate();
  openSheet({
    title: '공금', body: box,
    actions: [!isNew ? delBtn('이 공금 기록을 지울까요?', () => { t.pot = (t.pot || []).filter((x) => x.id !== c.id); closeSheet(); saveTrip(t); }) : null,
      saveBtn('저장', () => {
        if (fA.value === '' || (kind === 'fx' && fA2.value === '')) { toast('금액을 넣어 주세요'); return; }
        if (kind === 'fx' && fC.value === fC2.value) { toast('서로 다른 통화를 골라 주세요'); return; }
        Object.assign(c, { kind, amount: +fA.value, currency: fC.value, memo: fM.value.trim(), date: fD.value });
        if (kind === 'in') { c.person = fP.value; delete c.toAmount; delete c.toCurrency; } else { c.toAmount = +fA2.value; c.toCurrency = fC2.value; c.by = fX.value; c.fee = fF.value === '' ? 0 : +fF.value; c.feeCurrency = fFC.value; delete c.person; }
        t.pot = t.pot || []; const i = t.pot.findIndex((x) => x.id === c.id); if (i >= 0) t.pot[i] = c; else t.pot.push(c); closeSheet(); saveTrip(t);
      })],
  });
}

/* ---------- booking ---------- */
function airportInput(value) {
  const x = inp(value, { autocapitalize: 'characters' }); const list = h('div', { class: 'sugg', hidden: true });
  x.addEventListener('input', () => {
    const r = searchAirports(x.value); list.hidden = !r.length || /\([A-Z]{3}\)$/.test(x.value);
    list.replaceChildren(...r.map((a) => h('button', { type: 'button', onclick: () => { x.value = a.code; list.hidden = true; } }, h('span', null, h('b', null, a.code), ' ', a.city), h('small', null, a.name))));
  });
  x.addEventListener('blur', () => setTimeout(() => { list.hidden = true; }, 200));
  return { el: h('div', { style: 'display:flex;flex-direction:column;gap:6px;min-width:0' }, x, list), input: x };
}
export function editBooking(t, b) {
  const isNew = !b; b = b ? clone(b) : { id: uid(), type: 'flight', title: '', code: '', from: '', to: '', startDate: t.start, startTime: '', endDate: t.start, endTime: '', place: null, amount: '', currency: 'KRW', memo: '' };
  const holder = h('div'); let collect = () => {}; let stops = clone(b.stops || []);
  let gf = null;
  function legFields(lg, label, isFlight) {
    const title = inp(lg.title, { autocapitalize: 'characters', 'aria-label': '편명' });
    const fr = isFlight ? airportInput(lg.from) : { el: inp(lg.from), input: null }; const to = isFlight ? airportInput(lg.to) : { el: inp(lg.to), input: null };
    const fri = fr.input || fr.el, toi = to.input || to.el;
    const sd = inp(lg.startDate, { type: 'date' }), st = timeInp(lg.startTime), ed = inp(lg.endDate || lg.startDate, { type: 'date' }), et = timeInp(lg.endTime);
    sd.addEventListener('change', () => { if (!ed.value || ed.value < sd.value) ed.value = sd.value; });
    const el = h('div', { class: 'legcard' }, h('div', { class: 'lh' }, h('span', null, label), h('span')),
      field(isFlight ? '편명' : '열차·버스', title), h('div', { class: 'g2' }, fieldDiv('출발', fr.el), fieldDiv('도착', to.el)),
      h('div', { class: 'g2' }, field('출발 날짜', sd), field('출발 시각', st)), h('div', { class: 'g2' }, field('도착 날짜', ed), field('도착 시각', et)));
    return { el, get: () => ({ title: title.value.trim(), from: fri.value.trim(), to: toi.value.trim(), startDate: sd.value, startTime: normTime(st.value) || '', endDate: ed.value || sd.value, endTime: normTime(et.value) || '' }) };
  }
  function courseEditor() {
    const box = h('div', { class: 'course' }); const ol = h('ol');
    const drawS = () => ol.replaceChildren(...stops.map((s, i) => {
      const tm = timeInp(s.time); tm.addEventListener('blur', () => { s.time = tm.value; }); const nm = inp(s.name, { 'aria-label': '들르는 곳' }); nm.addEventListener('input', () => { s.name = nm.value; });
      return h('li', null, tm, nm, h('button', { type: 'button', 'aria-label': '위로', disabled: i === 0 ? true : null, onclick: () => { [stops[i - 1], stops[i]] = [stops[i], stops[i - 1]]; drawS(); } }, ic('up', 18)),
        h('button', { type: 'button', 'aria-label': '빼기', onclick: () => { stops.splice(i, 1); drawS(); } }, ic('close', 18)));
    }));
    drawS();
    const ta = h('textarea', { class: 'box', lang: 'ko', 'aria-label': '코스 붙여넣기' });
    box.append(ol, h('button', { type: 'button', class: 'add', onclick: () => { stops.push({ id: uid(), time: '', name: '' }); drawS(); const l = ol.querySelectorAll('li'); const last = l[l.length - 1]; if (last) last.querySelector('input').focus(); } }, '+ 코스 추가'));
    const paste = h('details', { class: 'paste' }, h('summary', null, '붙여넣기'), h('div', { class: 'form', style: 'gap:8px;margin-top:6px' }, ta,
      h('button', { type: 'button', class: 'btn sm', onclick: () => { const add = parseStops(ta.value); if (!add.length) return; stops.push(...add); ta.value = ''; drawS(); toast(`코스 ${add.length}곳`); } }, '코스로 나누기')));
    return h('div', { style: 'display:flex;flex-direction:column;gap:8px' }, box, paste);
  }
  function draw() {
    const ty = b.type;
    const typeP = pills(Object.entries(BK).map(([k, v]) => [k, v.n]), (k) => k === ty, (k) => { collect(); b.type = k; draw(); });
    const parts = [typeP];
    const code = inp(b.code, { autocapitalize: 'characters', 'aria-label': '예약번호' });
    const amount = numInp(b.amount, { inputmode: 'decimal', 'aria-label': '금액' }); const cur = select(curOpts(t), b.currency || 'KRW');
    const curCat = bkCat(t, Object.assign({}, b, { category: b.category || null })); const cat = select(tripCats(t).includes(curCat) ? tripCats(t) : [...tripCats(t), curCat], curCat);
    const memo = h('textarea', { class: 'box', lang: 'ko', 'aria-label': '메모' }); memo.value = b.memo || '';
    let incl = !b.noExpense;
    let legA = null, legB = null, pf = null, title = null, sd = null, st = null, ed = null, et = null, fFrom = null, fTo = null, rf = null;
    if (ty === 'flight' || ty === 'train') {
      parts.push(seg([['round', '왕복'], ['one', '편도']], b.round ? 'round' : 'one', (k) => { collect(); b.round = k === 'round'; if (b.round && !b.ret) b.ret = { title: '', from: b.to || '', to: b.from || '', startDate: t.end, startTime: '', endDate: t.end, endTime: '' }; draw(); }));
      legA = legFields(b, b.round ? '가는 편' : (ty === 'flight' ? '항공편' : '구간'), ty === 'flight'); parts.push(legA.el);
      if (b.round) { legB = legFields(b.ret || {}, '오는 편', ty === 'flight'); parts.push(legB.el); }
    } else {
      title = inp(b.title, { 'aria-label': '이름' });
      const tl = { stay: '숙소 이름', tour: '투어 이름', car: '업체 · 차종', etc: '내용' }[ty];
      parts.push(field(tl, title));
      sd = inp(b.startDate, { type: 'date' }); st = timeInp(b.startTime); ed = inp(b.endDate || b.startDate, { type: 'date' }); et = timeInp(b.endTime);
      sd.addEventListener('change', () => { if (!ed.value || ed.value < sd.value) ed.value = sd.value; });
      if (ty === 'stay') parts.push(h('div', { class: 'g2' }, field('체크인', sd), field('시각', st)), h('div', { class: 'g2' }, field('체크아웃', ed), field('시각', et)));
      else if (ty === 'tour') parts.push(h('div', { class: 'g3' }, field('날짜', sd), field('시작', st), field('끝', et)));
      else if (ty === 'car') { fFrom = inp(b.from); fTo = inp(b.to); parts.push(h('div', { class: 'g2' }, field('인수', sd), field('시각', st)), h('div', { class: 'g2' }, field('반납', ed), field('시각', et)), h('div', { class: 'g2' }, field('인수 장소', fFrom), field('반납 장소', fTo))); }
      else parts.push(h('div', { class: 'g2' }, field('날짜', sd), field('시각', st)));
      pf = placeField(b.place, t, { query: () => title.value.trim() }); parts.push(fieldDiv(ty === 'tour' ? '모이는 곳' : '장소', pf.el));
      if (ty === 'tour') { parts.push(fieldDiv('코스', courseEditor())); rf = ratingField(b); parts.push(rf.el); }
    }
    const paid = inp(b.paidOn || (isNew ? today() : ''), { type: 'date', 'aria-label': '결제일' });
    parts.push(h('div', { class: 'g2' }, field('예약번호', code), field('경비 항목', cat)), h('div', { class: 'amtbox' }, field('통화', cur), field('금액', amount)), field('결제일', paid),
      checkbox(incl, '여행 전체 경비에 넣기', (v) => { incl = v; }));
    gf = isGroup(t) ? groupFields(t, b, () => amount.value, () => cur.value, isNew && !b._gfInit) : null; b._gfInit = true; if (gf) { amount.addEventListener('input', () => gf.redraw()); cur.addEventListener('change', () => gf.redraw()); parts.push(gf.el); }
    parts.push(field('메모', memo));
    holder.replaceChildren(h('div', { class: 'form' }, parts));
    collect = () => {
      if (legA) { const a = legA.get(); Object.assign(b, a); }
      if (legB) b.ret = legB.get();
      if (title) { b.title = title.value.trim(); b.startDate = sd.value; b.startTime = normTime(st.value) || ''; b.endDate = ed.value || sd.value; b.endTime = normTime(et.value) || ''; }
      if (fFrom) { b.from = fFrom.value.trim(); b.to = fTo.value.trim(); }
      if (pf) b.place = pf.get();
      if (ty === 'tour') b.stops = stops.filter((x) => (x.name || '').trim()).map((x) => Object.assign(x, { name: x.name.trim(), time: normTime(x.time) || '' })); else if (ty !== 'tour') delete b.stops;
      if (rf) rf.apply();
      b.code = code.value.trim(); b.paidOn = paid.value || ''; b.amount = amount.value === '' ? '' : +amount.value; b.currency = cur.value;
      b.category = cat.value === (BK[ty] || BK.etc).cat ? '' : cat.value; b.memo = memo.value; if (incl) delete b.noExpense; else b.noExpense = true;
      if (gf) gf.collect();
    };
  }
  draw();
  const save = () => {
    collect();
    delete b._gfInit;
    if (b.type === 'tour') b.endDate = b.startDate;
    if (!b.startDate) b.startDate = t.start; if (!b.endDate || b.endDate < b.startDate) b.endDate = b.startDate;
    if (b.round && b.ret && (b.type === 'flight' || b.type === 'train')) { if (!b.ret.endDate || b.ret.endDate < b.ret.startDate) b.ret.endDate = b.ret.startDate; } else { b.round = false; delete b.ret; }
    if (!b.title && (b.type === 'flight' || b.type === 'train')) b.title = [b.from, b.to].filter(Boolean).join(' → ');
    t.bookings = t.bookings || []; const i = t.bookings.findIndex((x) => x.id === b.id); if (i >= 0) t.bookings[i] = b; else t.bookings.push(b);
    closeSheet(); saveTrip(t);
  };
  openSheet({
    title: isNew ? '예약 추가' : '예약', body: holder,
    actions: [!isNew ? delBtn('이 예약을 지울까요?', () => { t.bookings = (t.bookings || []).filter((x) => x.id !== b.id); closeSheet(); saveTrip(t); }) : null, saveBtn('저장', save)],
  });
}
function parseStops(text) {
  const out = [];
  for (let line of (text || '').split(/\r?\n/)) {
    line = line.trim(); if (!line) continue;
    line = line.replace(/^(?:\d{1,2}[.)]\s+|[①-⑳]\s*|[-•·*▶▷►■□●○◆◇]\s*)/, '');
    let time = ''; const m = line.match(/^(\d{1,2})\s*(?::|시)\s*(\d{2})?\s*분?\s*(?:[-~–]\s*\d{1,2}\s*(?::|시)\s*(?:\d{2})?\s*분?)?\s*/);
    if (m && +m[1] < 24 && (m[2] === undefined || +m[2] < 60)) { time = String(+m[1]).padStart(2, '0') + ':' + String(+(m[2] || 0)).padStart(2, '0'); line = line.slice(m[0].length); }
    line = line.replace(/^[-:|·]\s*/, '').trim(); if (!line) continue; out.push({ id: uid(), time, name: line });
  }
  return out;
}

/* ---------- trip form ---------- */
function tripForm(t0) {
  const t = clone(t0); const dest = t.dest || []; let kind = t.kind || 'intl'; let curs = clone(t.currencies || []); let ppl = clone(people(t));
  const fTitle = inp(t.title, { 'aria-label': '여행 이름' }); const fS = inp(t.start, { type: 'date' }), fE = inp(t.end, { type: 'date' });
  fS.addEventListener('change', () => { if (!fE.value || fE.value < fS.value) fE.value = fS.value; });
  const holder = h('div', { class: 'form' });
  function syncCur() {
    const need = new Set(dest.filter((d) => d.type === 'country').map((d) => CUR_BY_COUNTRY[d.id]).filter((c) => c && c !== 'KRW'));
    for (const c of need) if (!curs.some((x) => x.code === c)) curs.push({ code: c, rate: '' });
    curs = curs.filter((x) => need.has(x.code) || x.manual || (x.rate !== '' && x.rate != null));
  }
  if (kind === 'intl') syncCur();
  const search = inp('', { 'aria-label': kind === 'dom' ? '시·군 검색' : '도시 · 나라 검색', enterkeyhint: 'search' }); const sugg = h('div', { class: 'sugg', hidden: true });
  search.addEventListener('input', () => drawSugg());
  search.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); const b = sugg.querySelector('button'); if (b) b.click(); } });
  function drawSugg() {
    const q = search.value.trim(); if (!q) { sugg.hidden = true; return; }
    let items = [];
    if (kind === 'dom') items = searchSiguns(q).map((f) => h('button', { type: 'button', onclick: () => { const id = String(f.id); if (!dest.some((d) => d.type === 'sigun' && d.id === id)) dest.push({ type: 'sigun', id }); search.value = ''; draw(); } }, h('span', null, sigunFull(f.id)), h('small', null, '시·군')));
    else {
      const pref = dest.filter((d) => d.type === 'country').map((d) => d.id);
      items = [...searchCountries(q).map((f) => h('button', { type: 'button', onclick: () => { const id = String(f.id); if (!dest.some((d) => d.type === 'country' && d.id === id)) dest.push({ type: 'country', id }); syncCur(); search.value = ''; draw(); } }, h('span', null, h('b', null, f.properties.n)), h('small', null, '나라'))),
        ...searchCities(q, pref).map((c) => h('button', { type: 'button', onclick: () => {
          if (!dest.some((d) => d.type === 'city' && d.name === c.ko && d.country === c.c)) dest.push({ type: 'city', name: c.ko, country: c.c, lat: c.lat, lng: c.lng });
          if (c.c && !dest.some((d) => d.type === 'country' && d.id === c.c)) dest.push({ type: 'country', id: c.c }); syncCur(); search.value = ''; draw();
        } }, h('span', null, c.ko, c.en !== c.ko ? h('small', null, ' ' + c.en) : null), h('small', null, countryName(c.c))))];
    }
    sugg.hidden = !items.length; sugg.replaceChildren(...items);
  }
  const openC = new Set();
  function removeCountry(id) { for (let i = dest.length - 1; i >= 0; i--) { const d = dest[i]; if ((d.type === 'country' && d.id === id) || (d.type === 'city' && (d.country || '') === id)) dest.splice(i, 1); } syncCur(); draw(); }
  function addCity(id, c) {
    if (!dest.some((d) => d.type === 'city' && d.name === c.name && (d.country || '') === id)) dest.push(Object.assign({ type: 'city', name: c.name, country: id }, c.lat != null ? { lat: c.lat, lng: c.lng } : {}));
    draw();
    setTimeout(() => { const x = holder.querySelector(`[data-cadd="${id}"]`); if (x) x.focus(); }, 30);
  }
  function countryCard(g) {
    const id = g.id; const cc = CUR_BY_COUNTRY[id]; const open = openC.has(id); const V = window.__CV || 'a';
    const names = g.cities.map((c) => c.name).join(' · ');
    const head = h('div', { class: 'ch', role: 'button', tabindex: '0', 'aria-expanded': String(open), onclick: () => { open ? openC.delete(id) : openC.add(id); draw(); } },
      h('b', null, id ? countryName(id) : '—'),
      h('span', { class: 'csum' + (names ? '' : ' none') }, open ? '' : (names || '')),
      h('span', { class: 'cact' }, cc ? flap(cc, 'am', 12) : null,
        h('button', { type: 'button', class: 'iconbtn', style: 'width:28px;height:28px', 'aria-label': '나라 빼기', onclick: (e) => { e.stopPropagation(); removeCountry(id); } }, ic('close', 16))));
    if (!open) return h('div', { class: 'cty' }, head);
    const tag = (c) => h('span', { class: 'tag' }, c.name, h('button', { type: 'button', 'aria-label': c.name + ' 빼기', onclick: (e) => { e.stopPropagation(); dest.splice(dest.indexOf(c), 1); draw(); } }, '×'));
    /* 도시 추가: 태그 줄 끝의 입력 칩, 후보는 같은 칩 모양으로 바로 아래 */
    const x = h('input', { ...KO, type: 'text', class: 'tagin', 'aria-label': `${countryName(id)} 도시 추가`, 'data-cadd': id, size: 6 });
    const cand = h('div', { class: 'tags cand' });
    const run = () => {
      const q = x.value.trim(); x.size = Math.max(6, x.value.length + 2);
      if (!q) { cand.replaceChildren(); return; }
      const found = searchCities(q, [id]).filter((c) => c.c === id && !g.cities.some((d) => d.name === c.ko)).slice(0, 5);
      const items = found.map((c) => h('button', { type: 'button', class: 'tag pick', onclick: () => addCity(id, { name: c.ko, lat: c.lat, lng: c.lng }) }, c.ko));
      if (!found.some((c) => c.ko === q)) items.push(h('button', { type: 'button', class: 'tag pick', onclick: () => addCity(id, { name: q }) }, q));
      cand.replaceChildren(...items);
    };
    x.addEventListener('input', run);
    x.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); const b = cand.querySelector('button'); if (b) b.click(); } });
    return h('div', { class: 'cty open' }, head, h('div', { class: 'tags' }, g.cities.map(tag), h('label', { class: 'tag addtag' }, ic('plus', 14, 2.2), x)), cand);
  }
  function draw() {
    const kindSeg = seg([['intl', '해외'], ['dom', '국내']], kind, (k) => { kind = k; search.setAttribute('aria-label', k === 'dom' ? '시·군 검색' : '도시 · 나라 검색'); if (k === 'intl') syncCur(); draw(); });
    let destEl;
    if (kind === 'dom') destEl = h('div', { class: 'tags' }, dest.filter((d) => d.type === 'sigun').map((d) => h('span', { class: 'tag' }, sigunFull(d.id), h('button', { type: 'button', 'aria-label': '빼기', onclick: () => { dest.splice(dest.indexOf(d), 1); draw(); } }, '×'))));
    else destEl = h('div', { style: 'display:flex;flex-direction:column;gap:8px' }, destGroups(dest.filter((d) => d.type !== 'sigun')).map((g) => countryCard(g)));
    const curEl = kind === 'dom' ? null : fieldDiv('환율', h('div', { style: 'display:flex;flex-direction:column;gap:8px' }, curs.map((c) => {
      const r = numInp(c.rate, { inputmode: 'decimal', 'aria-label': `1 ${c.code} 원` }); r.addEventListener('input', () => { c.rate = r.value === '' ? '' : +r.value; });
      return h('div', { class: 'currow' + (c.manual ? ' m' : '') }, flap(c.code || '---', 'tx', 13), r, h('span', { class: 'muted', style: 'font-size:13px' }, '원'),
        c.manual ? h('button', { type: 'button', class: 'iconbtn', style: 'width:28px;height:28px', 'aria-label': c.code + ' 빼기', onclick: () => { curs.splice(curs.indexOf(c), 1); draw(); } }, ic('close', 16)) : null);
    }), (() => {
      /* 통화 더하기: 자주 쓰는 통화 칩 + 직접 입력(3글자) */
      const COMMON = ['EUR', 'USD', 'JPY', 'CNY', 'GBP', 'CHF', 'HKD', 'TWD', 'THB', 'VND', 'SGD', 'AUD'];
      const add = (c) => { c = (c || '').toUpperCase().trim(); if (/^[A-Z]{3}$/.test(c) && c !== 'KRW' && !curs.some((y) => y.code === c)) { curs.push({ code: c, rate: '', manual: true }); draw(); } };
      const x = h('input', { type: 'text', class: 'tagin', maxlength: '3', autocapitalize: 'characters', 'aria-label': '통화 코드', size: 4 });
      x.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(x.value); } });
      x.addEventListener('change', () => add(x.value));
      return h('div', { class: 'tags' }, COMMON.filter((c) => !curs.some((y) => y.code === c)).slice(0, 6).map((c) => h('button', { type: 'button', class: 'tag pick', onclick: () => add(c) }, '+ ' + c)),
        h('label', { class: 'tag addtag' }, ic('plus', 14, 2.2), x));
    })()));
    const pplEl = h('div', { class: 'tags', style: 'gap:6px' }, ppl.map((p, i) => {
      const x = h('input', { ...KO, type: 'text', value: p.name, 'aria-label': i ? '동행자 이름' : '내 이름', size: Math.max(2, (p.name || '').length + 1) }); x.addEventListener('input', () => { p.name = x.value; x.size = Math.max(2, x.value.length + 1); });
      return h('span', { class: 'person' + (i ? '' : ' me') }, x, i ? h('button', { type: 'button', 'aria-label': '빼기', onclick: () => { ppl.splice(i, 1); draw(); } }, '×') : null);
    }), h('button', { type: 'button', class: 'pill dashed', onclick: () => { ppl.push({ id: uid(), name: '' }); draw(); const l = holder.querySelectorAll('.person input'); l[l.length - 1].focus(); } }, '+ 동행자'));
    holder.replaceChildren(...[field('여행 이름', fTitle), kindSeg, h('div', { class: 'g2' }, field('출발', fS), field('도착', fE)),
      fieldDiv('여행지', h('div', { style: 'display:flex;flex-direction:column;gap:8px' }, destEl, h('label', { class: 'searchbox', style: 'border-color:var(--line)' }, ic('search', 20), search), sugg)),
      curEl, fieldDiv('함께 가는 사람', pplEl)].filter(Boolean));
    drawSugg();
  }
  draw();
  const get = () => {
    const meName = (D.profile.name || (D.user && D.user.displayName) || '나');
    const o = Object.assign(t, {
      title: fTitle.value.trim(), kind, start: fS.value, end: fE.value,
      people: ppl.map((p, i) => ({ id: p.id, name: (p.name || '').trim() || (i ? '동행' + i : meName) })).filter((p, i) => i === 0 || p.name),
      currencies: kind === 'dom' ? [] : curs.filter((c) => c.code).map((c) => Object.assign({ code: c.code, rate: c.rate }, c.manual ? { manual: true } : {})),
      dest: dest.filter((d) => (kind === 'dom' ? d.type === 'sigun' : d.type !== 'sigun')),
    });
    o.travelers = o.people.length;
    if (!o.start || !o.end) { toast('날짜를 넣어 주세요'); return null; } if (o.end < o.start) { toast('도착일이 출발일보다 빨라요'); return null; }
    if (!o.title) o.title = `${o.start.slice(0, 4)} ${destText(o) || '여행'}`;
    return o;
  };
  return { el: holder, get };
}
export function newTrip() {
  const s = addDays(today(), 30);
  const meName = D.profile.name || (D.user && D.user.displayName) || '나';
  const f = tripForm({ id: uid(), title: '', kind: 'intl', start: s, end: addDays(s, 4), people: [{ id: 'me', name: meName }], currencies: [], dest: [], items: [], bookings: [], expenses: [], dayNotes: {}, createdAt: Date.now() });
  openSheet({ title: '새 여행', body: f.el, actions: [saveBtn('여행 만들기', () => { const o = f.get(); if (!o) return; saveTrip(o); go(`#/trip/${o.id}/plan`); })] });
}

/* ---------- info tab ---------- */
const ACCENTS = [['', '#F0B44C'], ['#74CC97', '#74CC97'], ['#EE8B6A', '#EE8B6A'], ['#7FB4E8', '#7FB4E8'], ['#B3A3E6', '#B3A3E6']];
export function infoTab(t) {
  const f = tripForm(t);
  const save = () => { const o = f.get(); if (!o) return; saveTrip(o); toast('저장했어요'); };
  const cats = h('div', { class: 'catflaps' }, tripCats(t).map((c) => flap(c, 'tx', 12)));
  return h('div', { class: 'infowrap', style: 'margin:18px 20px 40px' }, h('div', { class: 'form' }, f.el, h('button', { type: 'button', class: 'btn primary block', style: 'height:50px', onclick: save }, '저장'),
    fieldDiv('경비 항목', h('div', { role: 'button', tabindex: '0', onclick: () => editCats(t), style: 'cursor:pointer' }, cats)),
    fieldDiv('여행 화면 테마', h('div', { class: 'swatches' }, ACCENTS.map(([v, c]) => h('button', { type: 'button', 'aria-label': c, 'aria-pressed': String((t.accent || '') === v), style: `background:${c}`, onclick: () => { t.accent = v; saveTrip(t); } })))),
    h('div', { class: 'g2' }, h('button', { type: 'button', class: 'btn', onclick: () => copyText(t) }, '일정 텍스트 복사'), h('button', { type: 'button', class: 'btn', onclick: () => saveImage(t) }, '일정 이미지 저장')),
    h('button', { type: 'button', class: 'btn', onclick: () => backupTrips([t], `트립보드-${t.title || 'trip'}`) }, '이 여행 백업 파일'),
    h('button', { type: 'button', class: 'btn danger', onclick: () => confirmSheet(`‘${t.title}’과 안의 일정·예약·경비를 모두 지울까요? 되돌릴 수 없어요.`, '삭제', () => { removeTrip(t.id); go('#/'); toast('삭제했어요'); }) }, '이 여행 삭제')));
}
function editCats(t) {
  let L0 = [...tripCats(t)]; const orig = new Map(L0.map((c) => [c, c]));
  const used = (c) => (t.expenses || []).filter((e) => e.category === c).length + (t.bookings || []).filter((b) => +b.amount && bkCat(t, b) === c).length;
  const box = h('div', { class: 'form', style: 'gap:8px' });
  const draw = () => box.replaceChildren(...L0.map((c, i) => {
    const x = inp(c, { 'aria-label': '항목 이름' });
    x.addEventListener('change', () => { const v = x.value.trim(); if (!v || (v !== c && L0.includes(v))) { x.value = c; return; } const from = [...orig.entries()].find(([, cur]) => cur === c); if (from) orig.set(from[0], v); L0[i] = v; draw(); });
    const n = used(c);
    return h('div', { class: 'catrow' }, h('div', { style: 'position:relative' }, x, n ? h('span', { class: 'muted', style: 'position:absolute;right:12px;top:14px;font-size:12px' }, `${n}`) : null),
      h('button', { type: 'button', class: 'iconbtn', 'aria-label': '위로', disabled: i === 0 ? true : null, onclick: () => { [L0[i - 1], L0[i]] = [L0[i], L0[i - 1]]; draw(); } }, ic('up', 18)),
      h('button', { type: 'button', class: 'iconbtn', 'aria-label': '아래로', disabled: i === L0.length - 1 ? true : null, onclick: () => { [L0[i + 1], L0[i]] = [L0[i], L0[i + 1]]; draw(); } }, ic('down', 18)),
      h('button', { type: 'button', class: 'iconbtn', 'aria-label': '빼기', onclick: () => { if (L0.length <= 1) return; L0.splice(i, 1); draw(); } }, ic('close', 18)));
  }), h('div', { style: 'display:flex;gap:8px' }, h('button', { type: 'button', class: 'btn sm', onclick: () => { let n = '새 항목', k = 2; while (L0.includes(n)) n = '새 항목 ' + k++; L0.push(n); draw(); } }, '+ 항목'),
    h('button', { type: 'button', class: 'btn sm', onclick: () => { L0 = [...CATS]; orig.clear(); CATS.forEach((c) => orig.set(c, c)); draw(); } }, '기본값')));
  draw();
  openSheet({
    title: '경비 항목', body: box, actions: [saveBtn('저장', () => {
      for (const [o, n] of orig) if (o !== n) {
        for (const e of t.expenses || []) if (e.category === o) e.category = n;
        for (const b of t.bookings || []) if (b.category === o) b.category = n;
        for (const b of t.bookings || []) if (!b.category && (BK[b.type] || BK.etc).cat === o) b.category = n;
      }
      t.categories = L0; closeSheet(); saveTrip(t);
    })],
  });
}

/* ---------- export ---------- */
function itineraryLines(t) {
  const days = tripDays(t); const out = [];
  out.push({ k: 'title', s: t.title }); out.push({ k: 'sub', s: `${ymd(t.start)} – ${ymd(t.end)} · ${destText(t)}` });
  days.forEach((d, i) => {
    out.push({ k: 'day', s: `DAY ${i + 1} · ${mdw(d)}` + ((t.dayNotes || {})[d] ? `  ${(t.dayNotes || {})[d]}` : '') });
    const ents = dayEntries(t, d); if (!ents.length) out.push({ k: 'item', s: '  —' });
    for (const e of ents) {
      if (e.kind === 'tourhead') { out.push({ k: 'item', s: `${e.time || '  —  '}  [투어] ${e.b.title || ''}` }); continue; }
      if (e.kind === 'tourstop') { out.push({ k: 'item', s: `${e.st.time || '  —  '}    · ${e.st.name}` }); continue; }
      if (e.kind === 'bk') { const b = e.b; out.push({ k: 'item', s: `${e.time || '  —  '}  ${e.label}${e.line ? ' (' + e.line + ')' : ''}${b.code ? ' · 예약 ' + b.code : ''}` }); }
      else { const it = e.i; out.push({ k: 'item', s: `${e.time || '  —  '}  ${it.title}${it.place && it.place.name && it.place.name !== it.title ? ' @ ' + it.place.name : ''}` }); if (it.memo) out.push({ k: 'memo', s: '        ' + it.memo.replace(/\n/g, ' ') }); }
    }
  });
  return out;
}
function copyText(t) {
  const txt = itineraryLines(t).map((l) => (l.k === 'day' ? '\n[' + l.s + ']' : l.s)).join('\n');
  const fallback = () => openSheet({ title: '일정 텍스트', body: h('textarea', { class: 'box', style: 'min-height:60vh', readonly: true }, txt) });
  if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => toast('일정을 복사했어요'), fallback); else fallback();
}
async function saveImage(t) {
  const lines = itineraryLines(t); try { await document.fonts.ready; } catch (e) { /* */ }
  const W = 1080, P = 72, LH = { title: 64, sub: 44, day: 76, item: 46, memo: 40 };
  const c = document.createElement('canvas'); const ctx = c.getContext('2d');
  const F = "'Noto Sans KR', sans-serif";
  const fontOf = (k) => (k === 'title' ? `700 46px ${F}` : k === 'sub' ? `400 26px ${F}` : k === 'day' ? `700 30px ${F}` : k === 'memo' ? `400 24px ${F}` : `400 28px ${F}`);
  const wrapped = [];
  for (const l of lines) { ctx.font = fontOf(l.k); const words = l.s.split(/(\s+)/); let cur = ''; for (const w of words) { if (ctx.measureText(cur + w).width > W - P * 2 && cur) { wrapped.push({ k: l.k, s: cur }); cur = w.trimStart(); } else cur += w; } wrapped.push({ k: l.k, s: cur }); }
  const Ht = P * 2 + wrapped.reduce((s, l) => s + LH[l.k], 0) + 40; c.width = W; c.height = Ht;
  ctx.fillStyle = '#1B1E21'; ctx.fillRect(0, 0, W, Ht); ctx.fillStyle = '#F0B44C'; ctx.fillRect(0, 0, W, 14);
  let y = P + 20;
  for (const l of wrapped) {
    ctx.font = fontOf(l.k);
    if (l.k === 'day') { y += 18; ctx.fillStyle = '#F0B44C'; ctx.fillRect(P, y - 26, 6, 32); ctx.fillStyle = '#ECEAE4'; ctx.fillText(l.s, P + 20, y); y += LH.day - 18; continue; }
    ctx.fillStyle = l.k === 'sub' || l.k === 'memo' ? '#8B9199' : '#ECEAE4'; ctx.fillText(l.s, P, y); y += LH[l.k];
  }
  ctx.font = `400 20px ${F}`; ctx.fillStyle = '#8B9199'; ctx.fillText('트립보드', P, Ht - 36);
  c.toBlob(async (blob) => { if (!blob) return; try { await saveFile(`${t.title || '여행'} 일정.png`, blob, 'image/png'); } catch (e) { toast('저장하지 못했어요'); } }, 'image/png');
}
export async function backupTrips(trips, name) {
  const all = trips.length === D.trips.size;
  const data = JSON.stringify({ app: 'tripboard', version: 1, exportedAt: new Date().toISOString(), trips, places: all ? D.places : [] }, null, 1);
  try { await saveFile(`${name} ${today()}.json`, data, 'application/json'); toast('백업 파일을 저장했어요'); } catch (e) { toast('저장하지 못했어요'); }
}
