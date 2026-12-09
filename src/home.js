import { h, ic, flap, status, diffDays, today, md, ymd, parseISO, WD, pad } from './util.js';
import { D, saveTrip } from './fb.js';
import { G, visits, tripsSorted, destText, countryText, countryName, sigunFull } from './geo.js';
import { globe } from './globe.js';
import { geoMercator, geoPath } from 'd3-geo';
import { stampEl, randomStyle, emblem } from './stamps.js';
import { go, R, rerender } from './router.js';
import { openSheet, boardhead } from './ui.js';
import { newTrip } from './forms.js';

const VIEW_KEY = 'tb-home-view';
const homeView = () => { try { return localStorage.getItem(VIEW_KEY) || 'globe'; } catch (e) { return 'globe'; } };

export function tripStatusFlap(t) {
  const st = status(t);
  if (st === 'ongoing') return flap('DAY' + (diffDays(t.start, today()) + 1), 'am', 15);
  if (st === 'planned') return flap('D-' + diffDays(today(), t.start), 'am', 15);
  return flap('도착', 'gr', 15);
}
export function tripRow(t) {
  return h('button', { type: 'button', class: 'trow', onclick: () => go('#/trip/' + t.id + '/plan') },
    flap(String(parseISO(t.start).getFullYear()), 'tx', 16),
    h('span', { class: 'ti' }, h('b', null, countryText(t) || t.title || '여행'), h('small', null, `${t.title || ''} · ${md(t.start)} – ${md(t.end)}`)),
    tripStatusFlap(t));
}
function phRow() {
  return h('div', { class: 'trow ph', 'aria-hidden': 'true' }, flap('    ', 'tx', 16), h('span', { class: 'bar' }), flap('   ', 'tx', 15));
}
export function ensureStamps() {
  for (const t of D.trips.values()) {
    if (t.kind === 'dom') continue;
    const ids = [...new Set((t.dest || []).filter((d) => d.type === 'country' && d.id !== '410').map((d) => d.id))];
    const st = t.stamps || {}; let changed = false;
    for (const id of ids) if (!st[id]) { st[id] = randomStyle(); changed = true; }
    if (changed) { t.stamps = st; saveTrip(t); }
  }
}
function stampList() {
  const out = [];
  for (const t of tripsSorted()) {
    if (t.kind === 'dom') continue;
    const ids = [...new Set((t.dest || []).filter((d) => d.type === 'country' && d.id !== '410').map((d) => d.id))];
    for (const id of ids) out.push({ t, id, style: (t.stamps || {})[id] || { shape: 'circle', ink: 'red', font: 'script', rot: 0 } });
  }
  return out;
}
function counters(V) {
  const nC = [...V.c.keys()].filter((id) => id !== '410').length;
  const nCity = [...V.city.values()].filter((x) => x.n).length + V.s.size;
  const nT = [...D.trips.values()].filter((t) => status(t) !== 'planned').length;
  return { nC, nCity, nT };
}
export const globeSize = () => (innerWidth >= 900 ? Math.round(Math.max(360, Math.min(innerHeight - 250, innerWidth * 0.36, 640))) : 280);
let homeKr = false;
function koreaMap(V, w, hh) {
  const fc = { type: 'FeatureCollection', features: G.siguns };
  const proj = geoMercator().fitExtent([[6, 6], [w - 6, hh - 6]], fc); const path = geoPath(proj);
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg'); svg.setAttribute('viewBox', `0 0 ${w} ${hh}`); svg.setAttribute('width', w); svg.setAttribute('height', hh);
  svg.setAttribute('class', 'krmap'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', '다녀온 시·군이 칠해진 한국 지도');
  for (const f of G.siguns) {
    const id = String(f.id); const n = V.s.get(id) || 0; const pl = !n && V.plannedS.has(id);
    const el = document.createElementNS(ns, 'path'); el.setAttribute('d', path(f));
    el.setAttribute('class', n ? 'v' : pl ? 'p' : '');
    if (n) el.style.fillOpacity = String(Math.min(1, 0.55 + 0.15 * (n - 1)));
    if (n || pl) { el.addEventListener('click', () => openRegion('sigun', id)); el.style.cursor = 'pointer'; }
    const tt = document.createElementNS(ns, 'title'); tt.textContent = sigunFull(id); el.append(tt);
    svg.append(el);
  }
  return svg;
}
const two = (n) => (n > 99 ? String(n) : pad(n));

function openRegion(kind, id) {
  const list = tripsSorted().filter((t) => (t.dest || []).some((d) => d.type === kind && String(d.id) === id));
  if (!list.length) return;
  if (list.length === 1) { go('#/trip/' + list[0].id + '/plan'); return; }
  openSheet({ title: kind === 'country' ? countryName(id) : sigunFull(id), body: h('div', null, list.map(tripRow)) });
}

export function viewHome() {
  const V = visits(); const { nC, nCity, nT } = counters(V);
  const view = homeView();
  const up = tripsSorted().filter((t) => status(t) !== 'done');
  const past = tripsSorted().filter((t) => status(t) === 'done').reverse();
  V.focus = (up[0] || past[0] || {}).dest ? ((up[0] || past[0]).dest.find((d) => d.type === 'country') || {}).id : null;
  const setView = (v) => { try { localStorage.setItem(VIEW_KEY, v); } catch (e) { /* ignore */ } rerender(); };
  const now = new Date();

  let hero;
  if (view === 'stamps') {
    const st = stampList(); const next = up.find((t) => status(t) === 'planned'); const first = tripsSorted()[0];
    const name = D.profile.name || (D.user && D.user.displayName) || '';
    const mrzName = ((D.user && D.user.email) || 'TRAVELER').split('@')[0].toUpperCase().replace(/[^A-Z0-9]/g, '<');
    hero = h('div', null,
      h('div', { class: 'passport' }, h('div', { class: 'emb' }, emblem()),
        h('dl', null,
          h('div', null, h('dt', null, '성명'), h('dd', { class: 'big' }, name || '—')),
          h('div', null, h('dt', null, '다음 출국'), h('dd', { class: 'am' }, next ? `${md(next.start)} · D-${diffDays(today(), next.start)}` : '—')),
          h('div', null, h('dt', null, '첫 출국'), h('dd', null, first ? ymd(first.start) : '—')),
          h('div', null, h('dt', null, '나라 · 도시 · 여행'), h('dd', null, `${nC} · ${nCity} · ${nT}`))),
        h('p', { class: 'mrz', 'aria-hidden': 'true' }, `P<TRIPBOARD<<${mrzName}${'<'.repeat(30)}`, h('br'), `${String(nC).padStart(3, '0')}C<${String(nCity).padStart(3, '0')}T<${String(nT).padStart(3, '0')}${next ? '<<NEXT' + next.start.replace(/-/g, '').slice(2) : ''}${'<'.repeat(30)}`)),
      h('div', { class: 'stamps' }, st.map((s) => stampEl(s.id, s.t.start, s.style, status(s.t) === 'planned', () => go('#/trip/' + s.t.id + '/plan')))));
  } else {
    const pick = (kind, id) => { if (kind === 'sigun' || (kind === 'country' && id === '410')) { homeKr = true; rerender(); } else openRegion(kind, id); };
    const sz = globeSize(); const kw = innerWidth >= 900 ? sz : Math.min(innerWidth - 40, 440); const kh = innerWidth >= 900 ? sz : Math.round(kw * 1.15);
    const nDomT = [...D.trips.values()].filter((t) => t.kind === 'dom' && status(t) !== 'planned').length;
    const nums = homeKr ? [[V.s.size, '시·군'], [nDomT, '국내 여행']] : [[nC, '나라'], [nCity, '도시'], [nT, '여행']];
    hero = h('div', { class: 'hero' + (homeKr ? ' kr' : '') },
      homeKr ? h('button', { type: 'button', class: 'worldbtn', onclick: () => { homeKr = false; rerender(); } }, ic('globe', 16, 2), '세계') : null,
      !G.ready ? h('div', { class: 'globe' }) : homeKr ? koreaMap(V, kw, kh) : globe(sz, V, pick),
      h('div', { class: 'counters' },
        h('div', { class: 'row' }, nums.map(([n, l]) => h('div', { class: 'c' }, flap(two(n), 'am', 22), h('span', null, l)))),
        h('div', { class: 'legend' }, h('span', null, h('i'), '다녀옴'), h('span', null, h('i', { class: 'pl' }), '예정'))));
  }
  /* 해외·국내 나눠 보기 (국내 지도를 보고 있으면 국내) */
  let kf = homeKr && view === 'globe' ? 'dom' : (() => { try { return localStorage.getItem('tb-home-kind') || 'all'; } catch (e) { return 'all'; } })();
  const okKind = (t) => kf === 'all' || (kf === 'dom' ? t.kind === 'dom' : t.kind !== 'dom');
  const upF = up.filter(okKind); const pastF = past.filter(okKind);
  const kindTog = h('span', { class: 'dtog', role: 'group', 'aria-label': '여행 종류' }, [['all', '전체'], ['intl', '해외'], ['dom', '국내']].map(([k, l]) =>
    h('button', { type: 'button', 'aria-pressed': String(kf === k), onclick: () => { try { localStorage.setItem('tb-home-kind', k); } catch (e) { /* */ } if (homeKr && k !== 'dom') homeKr = false; rerender(); } }, l)));
  const dep = h('section', { class: 'homesec' }, h('div', { class: 'sechead' }, h('h2', null, h('i', { class: 'dot am' }), '출발'), kindTog), upF.length ? upF.map(tripRow) : phRow());
  const arr = h('section', { class: 'homesec' }, h('div', { class: 'sechead' }, h('h2', null, h('i', { class: 'dot gr' }), '도착'), h('span', null, '연도 · 여행 · 상태')), pastF.length ? pastF.slice(0, innerWidth >= 900 ? 8 : 5).map(tripRow) : phRow());
  const dock = h('div', { class: 'dock' },
    h('button', { type: 'button', class: 'sq', 'aria-label': '여행 목록', onclick: () => go('#/trips') }, ic('list')),
    h('button', { type: 'button', class: 'sq', 'aria-label': '가고 싶은 곳', onclick: () => go('#/wish') }, ic('heart')),
    h('button', { type: 'button', class: 'go', onclick: () => newTrip() }, ic('plus', 20, 2.4), '새 여행'));
  return h('div', { class: 'home' },
    h('div', { class: 'homebar' }, h('span', null, `${now.getMonth() + 1}월 ${now.getDate()}일 ${WD[now.getDay()]}요일`),
      h('button', { type: 'button', class: 'iconbtn', 'aria-label': '설정', style: 'margin-right:-8px', onclick: () => go('#/settings') }, ic('gear'))),
    h('div', { class: 'hero-col' + (view === 'stamps' ? ' st' : '') },
      h('div', { class: 'viewtoggle', role: 'group', 'aria-label': '보기' },
        h('button', { type: 'button', 'aria-pressed': String(view === 'globe'), onclick: () => setView('globe') }, ic('globe', 18, 2), '지구본'),
        h('button', { type: 'button', 'aria-pressed': String(view === 'stamps'), onclick: () => setView('stamps') }, ic('stamp', 18, 2), '입출국 도장')),
      hero),
    h('div', { class: 'board-col' }, dep, arr, dock));
}

export function viewTrips() {
  const all = tripsSorted().reverse(); const by = new Map();
  for (const t of all) { const y = parseISO(t.start).getFullYear(); (by.get(y) || by.set(y, []).get(y)).push(t); }
  return h('div', { class: 'page' },
    h('div', { class: 'top' }, h('button', { type: 'button', class: 'iconbtn', 'aria-label': '뒤로', onclick: () => history.length > 1 ? history.back() : go('#/') }, ic('back', 22, 2)), h('h1', null, '여행 목록')),
    [...by].map(([y, list]) => h('section', { class: 'yearhead' }, boardhead(String(y), list.some((t) => status(t) !== 'done') ? 'am' : 'gr', `${list.length}`), list.map(tripRow))),
    !all.length ? h('div', { class: 'homesec' }, phRow()) : null,
    h('button', { type: 'button', class: 'fab', 'aria-label': '새 여행', onclick: () => newTrip() }, ic('plus', 28, 2.4)));
}
export { R };
