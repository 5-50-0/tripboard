export const $ = (s, r = document) => r.querySelector(s);
export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) for (const k in attrs) {
    const v = attrs[k];
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'value') el.value = v;
    else if (k === 'checked') el.checked = !!v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'style') el.style.cssText = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(9)) {
    if (c == null || c === false) continue;
    el.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return el;
}
export const svgEl = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; };
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const clone = (o) => (o == null ? o : JSON.parse(JSON.stringify(o)));
export const pad = (n) => String(n).padStart(2, '0');
export const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseISO = (s) => new Date(s + 'T00:00:00');
export const addDays = (s, n) => { const d = parseISO(s); d.setDate(d.getDate() + n); return toISO(d); };
export const diffDays = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 864e5);
export const today = () => toISO(new Date());
export const WD = ['일', '월', '화', '수', '목', '금', '토'];
export const md = (s) => { if (!s) return ''; const d = parseISO(s); return `${d.getMonth() + 1}.${d.getDate()}`; };
export const mdw = (s) => { if (!s) return ''; const d = parseISO(s); return `${d.getMonth() + 1}.${d.getDate()} ${WD[d.getDay()]}`; };
export const ymd = (s) => { if (!s) return ''; const d = parseISO(s); return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`; };
export const num = (n, f = 0) => (+n || 0).toLocaleString('ko-KR', { maximumFractionDigits: f });
export const won = (n) => '₩' + Math.round(n || 0).toLocaleString('ko-KR');
export const fmtAmt = (n, c) => (c === 'KRW' || !c ? won(n) : `${num(n, 2)} ${c}`);

export function tripDays(t) {
  if (!t.start || !t.end) return [];
  const n = diffDays(t.start, t.end); const a = [];
  for (let i = 0; i <= Math.min(n, 90); i++) a.push(addDays(t.start, i));
  return a;
}
export function status(t) { const T = today(); if (T < t.start) return 'planned'; if (T > t.end) return 'done'; return 'ongoing'; }
export function rate(t, c) { if (!c || c === 'KRW') return 1; const r = (t.currencies || []).find((x) => x.code === c); return r ? +r.rate || 0 : 0; }
export const krw = (t, a, c) => (+a || 0) * rate(t, c);

export const CUR_BY_COUNTRY = {"100":"EUR","104":"MMK","108":"BIF","112":"BYN","116":"KHR","120":"XAF","124":"CAD","132":"CVE","136":"KYD","140":"XAF","144":"LKR","148":"XAF","152":"CLP","156":"CNY","158":"TWD","170":"COP","174":"KMF","178":"XAF","180":"CDF","184":"NZD","188":"CRC","191":"EUR","192":"CUP","196":"EUR","203":"CZK","204":"XOF","208":"DKK","212":"XCD","214":"DOP","218":"USD","222":"USD","226":"XAF","231":"ETB","232":"ERN","233":"EUR","234":"DKK","238":"FKP","239":"FKP","242":"FJD","246":"EUR","248":"EUR","250":"EUR","258":"XPF","260":"EUR","262":"DJF","266":"XAF","268":"GEL","270":"GMD","275":"ILS","276":"EUR","288":"GHS","296":"AUD","300":"EUR","304":"DKK","308":"XCD","316":"USD","320":"GTQ","324":"GNF","328":"GYD","332":"HTG","334":"AUD","336":"EUR","340":"HNL","344":"HKD","348":"HUF","352":"ISK","356":"INR","360":"IDR","364":"IRR","368":"IQD","372":"EUR","376":"ILS","380":"EUR","384":"XOF","388":"JMD","392":"JPY","398":"KZT","400":"JOD","404":"KES","408":"KPW","414":"KWD","417":"KGS","418":"LAK","422":"LBP","426":"LSL","428":"EUR","430":"LRD","434":"LYD","438":"CHF","440":"EUR","442":"EUR","446":"MOP","450":"MGA","454":"MWK","458":"MYR","462":"MVR","466":"XOF","470":"EUR","478":"MRU","480":"MUR","484":"MXN","492":"EUR","496":"MNT","498":"MDL","499":"EUR","500":"XCD","504":"MAD","508":"MZN","512":"OMR","516":"NAD","520":"AUD","524":"NPR","528":"EUR","531":"XCG","533":"AWG","534":"XCG","540":"XPF","548":"VUV","554":"NZD","558":"NIO","562":"XOF","566":"NGN","570":"NZD","574":"AUD","578":"NOK","580":"USD","583":"USD","584":"USD","585":"USD","586":"PKR","591":"PAB","598":"PGK","600":"PYG","604":"PEN","608":"PHP","612":"NZD","616":"PLN","620":"EUR","624":"XOF","626":"USD","630":"USD","634":"QAR","642":"RON","643":"RUB","646":"RWF","652":"EUR","654":"SHP","659":"XCD","660":"XCD","662":"XCD","663":"EUR","666":"EUR","670":"XCD","674":"EUR","678":"STN","682":"SAR","686":"XOF","688":"RSD","690":"SCR","694":"SLE","702":"SGD","703":"EUR","704":"VND","705":"EUR","706":"SOS","710":"ZAR","716":"ZWG","724":"EUR","728":"SSP","729":"SDG","732":"MAD","740":"SRD","748":"SZL","752":"SEK","756":"CHF","760":"SYP","762":"TJS","764":"THB","768":"XOF","776":"TOP","780":"TTD","784":"AED","788":"TND","792":"TRY","795":"TMT","796":"USD","800":"UGX","804":"UAH","807":"MKD","818":"EGP","826":"GBP","831":"GBP","832":"GBP","833":"GBP","834":"TZS","840":"USD","850":"USD","854":"XOF","858":"UYU","860":"UZS","862":"VES","876":"XPF","882":"WST","887":"YER","894":"ZMW","016":"USD","086":"USD","060":"BMD","092":"USD","090":"SBD","096":"BND","076":"BRL","072":"BWP","070":"BAM","068":"BOB","064":"BTN","084":"BZD","056":"EUR","052":"BBD","050":"BDT","048":"BHD","044":"BSD","031":"AZN","040":"EUR","036":"AUD","051":"AMD","032":"ARS","028":"XCD","024":"AOA","020":"EUR","012":"DZD","008":"ALL","004":"AFN","010":"USD"};
export const CATS = ['항공', '교통', '숙박', '식비', '투어', '관광', '쇼핑', '여행준비', '기타'];
export const tripCats = (t) => (t.categories && t.categories.length ? t.categories : CATS);
export const BK = {
  flight: { n: '항공', cat: '항공' }, stay: { n: '숙소', cat: '숙박' }, train: { n: '열차', cat: '교통' },
  tour: { n: '투어', cat: '투어' }, car: { n: '렌터카', cat: '교통' }, etc: { n: '기타', cat: '기타' },
};
export const bkCat = (t, b) => {
  const c = b.category || (BK[b.type] || BK.etc).cat; const L = tripCats(t);
  return L.includes(c) || b.category ? c : (L.includes('기타') ? '기타' : L[L.length - 1]);
};
export function allCats(t) {
  const L = [...tripCats(t)]; const add = (c) => { if (c && !L.includes(c)) L.push(c); };
  for (const b of t.bookings || []) if (+b.amount && !b.noExpense) add(bkCat(t, b));
  for (const e of t.expenses || []) add(e.category);
  return L;
}

/* group */
export const people = (t) => (t.people && t.people.length ? t.people : [{ id: 'me', name: '나' }]);
export const isGroup = (t) => people(t).length >= 2;
export const shortName = (n) => (n && n.length === 3 && /^[가-힣]+$/.test(n) ? n.slice(1) : n);
export const pName = (t, id) => (id === 'pot' ? '공금' : id === 'each' ? '각자' : (people(t).find((p) => p.id === id) || {}).name || '?');
export const payerOf = (t, o) => (o.payer && (o.payer === 'pot' || o.payer === 'each' || people(t).some((p) => p.id === o.payer)) ? o.payer : people(t)[0].id);
export function splitShares(t, o, a, cur) {
  const P = people(t).map((p) => p.id); const sp = o.split || { mode: 'all' }; const m = new Map(P.map((i) => [i, 0]));
  if (sp.mode === 'custom') {
    let sum = 0; for (const id of P) { const v = krw(t, +((sp.amounts || {})[id] || 0), cur); m.set(id, v); sum += v; }
    const rem = a - sum; if (Math.abs(rem) > 0.5) P.forEach((id) => m.set(id, m.get(id) + rem / P.length));
  } else {
    let ids = sp.mode === 'some' ? (sp.ids || []).filter((i) => P.includes(i)) : P; if (!ids.length) ids = P;
    ids.forEach((i) => m.set(i, a / ids.length));
  }
  return m;
}
export function settleData(t) {
  const P = people(t); const z = () => Object.fromEntries(P.map((p) => [p.id, 0]));
  const paid = z(), share = z(), contrib = z(), mine = z(), sPaid = z(), sShare = z(); let potSpent = 0, settledN = 0, openN = 0;
  const items = [];
  for (const b of t.bookings || []) if (+b.amount && !b.noExpense) items.push({ o: b, amount: +b.amount, cur: b.currency || 'KRW' });
  for (const e of t.expenses || []) if (+e.amount) items.push({ o: e, amount: +e.amount, cur: e.currency || 'KRW' });
  const open = [];
  for (const it of items) {
    const a = krw(t, it.amount, it.cur); const sh = splitShares(t, it.o, a, it.cur); const payer = payerOf(t, it.o);
    for (const [id, v] of sh) mine[id] += v;
    if (payer === 'pot') { potSpent += a; for (const [id, v] of sh) share[id] += v; continue; }
    if (payer === 'each') continue;
    const others = [...sh].some(([id, v]) => id !== payer && v > 0.5);
    if (others) { sPaid[payer] += a; for (const [id, v] of sh) sShare[id] += v; }
    if (others) open.push({ o: it.o, a, payer, settled: !!it.o.settled });
    if (it.o.settled) { settledN++; continue; }
    if (others) openN++;
    paid[payer] += a; for (const [id, v] of sh) share[id] += v;
  }
  for (const c of t.pot || []) if ((c.kind || 'in') === 'in' && contrib[c.person] != null) contrib[c.person] += krw(t, c.amount, c.currency);
  const cT = Object.values(contrib).reduce((x, y) => x + y, 0); const left = cT - potSpent;
  const net = {}; for (const p of P) net[p.id] = paid[p.id] + contrib[p.id] - share[p.id] - (cT ? (left * contrib[p.id]) / cT : 0);
  const deb = P.filter((p) => net[p.id] < -0.5).map((p) => ({ id: p.id, v: -net[p.id] })).sort((a, b) => b.v - a.v);
  const cre = P.filter((p) => net[p.id] > 0.5).map((p) => ({ id: p.id, v: net[p.id] })).sort((a, b) => b.v - a.v);
  const transfers = []; let i = 0, j = 0;
  while (i < deb.length && j < cre.length) {
    const x = Math.min(deb[i].v, cre[j].v); if (x >= 1) transfers.push({ from: deb[i].id, to: cre[j].id, v: Math.round(x) });
    deb[i].v -= x; cre[j].v -= x; if (deb[i].v < 0.5) i++; if (cre[j].v < 0.5) j++;
  }
  return { P, paid, share, contrib, mine, sPaid, sShare, cT, potSpent, left, net, transfers, settledN, openN, open };
}

/* time input: 4 digits → HH:MM */
export function normTime(v) {
  const d = (v || '').replace(/\D/g, '').slice(0, 4); if (!d) return '';
  const hh = d.length <= 2 ? +d : d.length === 3 ? +d[0] : +d.slice(0, 2); const mm = d.length <= 2 ? 0 : +d.slice(-2);
  if (hh > 23 || mm > 59) return null; return pad(hh) + ':' + pad(mm);
}

/* coordinates from links */
function olcDecode(code) {
  const A = '23456789CFGHJMPQRVWX'; code = code.toUpperCase().replace('+', ''); if (code.length < 10) return null;
  let lat = -90, lng = -180; const R = [20, 1, 0.05, 0.0025, 0.000125];
  for (let i = 0; i < 5; i++) { const a = A.indexOf(code[2 * i]), b = A.indexOf(code[2 * i + 1]); if (a < 0 || b < 0) return null; lat += a * R[i]; lng += b * R[i]; }
  let ls = 0.000125, gs = 0.000125;
  for (const ch of code.slice(10)) { const k = A.indexOf(ch); if (k < 0) break; ls /= 5; gs /= 4; lat += Math.floor(k / 4) * ls; lng += (k % 4) * gs; }
  return [+(lat + ls / 2).toFixed(6), +(lng + gs / 2).toFixed(6)];
}
export function parseCoord(s) {
  if (!s) return null; try { s = decodeURIComponent(s); } catch (e) { /* keep */ }
  const pc = s.match(/(?:!20s|^|[^0-9A-Za-z])([23456789CFGHJMPQRVWX]{8}\+[23456789CFGHJMPQRVWX]{2,3})/i);
  if (!/[@!]3d|@-?\d/.test(s) && pc) { const r = olcDecode(pc[1]); if (r) return r; }
  const m = s.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || s.match(/[?&](?:q|query|ll|center)=(-?\d+\.\d+)(?:,|%2C)\s*(-?\d+\.\d+)/) || s.match(/@(-?\d+\.\d+),\s*(-?\d+\.\d+)/) || s.match(/(-?\d{1,2}\.\d+)\s*[, ]\s*(-?\d{1,3}\.\d+)/);
  if (!m) return null; const a = +m[1], b = +m[2]; if (Math.abs(a) > 90 || Math.abs(b) > 180) return null; return [a, b];
}
export function linkName(s) {
  try { s = decodeURIComponent(s); } catch (e) { /* keep */ }
  const m = s.match(/\/maps\/place\/([^/@?]+)/); return m ? m[1].replace(/\+/g, ' ').trim() : '';
}
export function gmapsUrl(p) {
  if (!p) return '';
  if (p.lat != null) return `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([p.name, p.addr].filter(Boolean).join(' '))}`;
}
export function haversine(a, b) {
  const R = 6371, r = Math.PI / 180; const dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

/* ui bits */
let toastT = null;
export function toast(msg) {
  const r = document.getElementById('toastRoot');
  r.replaceChildren(h('div', { class: 'toast', role: 'status' }, msg));
  clearTimeout(toastT); toastT = setTimeout(() => r.replaceChildren(), 2600);
}
export const ICON = {
  back: '<path d="M15 5l-7 7 7 7"/>', plus: '<path d="M12 5v14M5 12h14"/>', plane: '<path d="M2 16l20-6-20-6 3 6-3 6z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  heart: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
  stamp: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4.5"/>', list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>', del: '<path d="M20 6H9l-5 6 5 6h11zM12 9l6 6M18 9l-6 6"/>',
  pin: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>', grip: '<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  check: '<path d="M5 12l4 4 10-10"/>', arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  sync: '<path d="M20 12a8 8 0 0 1-14 5.3M4 12a8 8 0 0 1 14-5.3M18 3v4h-4M6 21v-4h4"/>', up: '<path d="M6 15l6-6 6 6"/>', down: '<path d="M6 9l6 6 6-6"/>',
  target: '<circle cx="12" cy="12" r="7"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
};
export function ic(name, size = 22, stroke = 1.8) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('width', size); s.setAttribute('height', size); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none');
  s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', stroke); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
  s.setAttribute('aria-hidden', 'true'); s.innerHTML = ICON[name] || ''; return s;
}
/* split-flap tiles */
export function flap(txt, color = 'tx', size = 15) {
  const el = h('span', { class: `flap c-${color}`, style: `--s:${size}px` });
  for (const ch of String(txt)) el.append(h('span', null, ch === ' ' ? ' ' : ch));
  return el;
}

/* 공금 지갑: 통화별로 모은 돈·환전·쓴 돈·남은 돈. 남은 돈은 넣은 비율(원화 기준)대로 돌려받음 */
export function potWallet(t) {
  const P = people(t); const W = new Map(); const get = (c) => { c = c || 'KRW'; if (!W.has(c)) W.set(c, { cur: c, inBy: {}, inSum: 0, fxIn: 0, fxOut: 0, fee: 0, spent: 0, spentList: [], recs: [] }); return W.get(c); };
  const cK = {}; let cT = 0;
  for (const r of t.pot || []) {
    if ((r.kind || 'in') === 'in') { const w = get(r.currency); w.inBy[r.person] = (w.inBy[r.person] || 0) + (+r.amount || 0); w.inSum += +r.amount || 0; w.recs.push(r); const k = krw(t, r.amount, r.currency); cK[r.person] = (cK[r.person] || 0) + k; cT += k; }
    else { const a = get(r.currency); a.fxOut += +r.amount || 0; a.recs.push(r); const b = get(r.toCurrency); b.fxIn += +r.toAmount || 0; b.recs.push(r); if (+r.fee) get(r.feeCurrency || 'KRW').fee += +r.fee; }
  }
  const items = [...(t.bookings || []).filter((b) => +b.amount && !b.noExpense).map((b) => ({ o: b, bk: true })), ...(t.expenses || []).filter((e) => +e.amount).map((e) => ({ o: e }))];
  for (const x of items) if (payerOf(t, x.o) === 'pot') { const w = get(x.o.currency); w.spent += +x.o.amount; w.spentList.push(x); }
  const ratio = Object.fromEntries(P.map((p) => [p.id, cT ? (cK[p.id] || 0) / cT : 1 / P.length]));
  const list = [...W.values()].map((w) => { const left = w.inSum + w.fxIn - w.fxOut - w.fee - w.spent; return Object.assign(w, { left, back: Object.fromEntries(P.map((p) => [p.id, left * ratio[p.id]])) }); });
  return { list, ratio, P };
}

/* 개인 현금·카드 잔액 (통화별, KRW 제외). 환전 기록 + 결제수단을 고른 외화 지출 + 공금에 낸 외화 */
export function cashCard(t, pid) {
  const B = new Map(); const g = (c) => { if (!B.has(c)) B.set(c, { cur: c, cash: 0, card: 0 }); return B.get(c); };
  const me = (id) => !pid || id === pid;
  for (const r of t.fx || []) {
    if (!me(r.person)) continue; const m = r.method || 'cash';
    if (r.currency !== 'KRW') { if (m === 'atm' || m === 'card') g(r.currency).card -= +r.amount || 0; else g(r.currency).cash -= +r.amount || 0; }
    if (r.toCurrency !== 'KRW') { if (m === 'card') g(r.toCurrency).card += +r.toAmount || 0; else g(r.toCurrency).cash += +r.toAmount || 0; }
    if (+r.fee && r.feeCurrency && r.feeCurrency !== 'KRW') { if (m === 'cash') g(r.feeCurrency).cash -= +r.fee; else g(r.feeCurrency).card -= +r.fee; }
  }
  for (const e of t.expenses || []) {
    if (!+e.amount || !e.currency || e.currency === 'KRW' || (e.pay !== 'cash' && e.pay !== 'card')) continue;
    const payer = payerOf(t, e); if (payer === 'pot' || payer === 'each' || !me(payer)) continue;
    g(e.currency)[e.pay] -= +e.amount;
  }
  for (const r of t.pot || []) if ((r.kind || 'in') === 'in' && r.currency && r.currency !== 'KRW' && me(r.person)) g(r.currency).cash -= +r.amount || 0;
  return [...B.values()];
}
