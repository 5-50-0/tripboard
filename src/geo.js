import { feature } from 'topojson-client';
import { status } from './util.js';
import { D } from './fb.js';

export const G = { ready: false, countries: [], siguns: [], cities: [], cName: new Map(), cEn: new Map(), sProps: new Map() };
const waiters = [];
export function whenGeo() { return G.ready ? Promise.resolve() : new Promise((r) => waiters.push(r)); }
export async function loadGeo() {
  try {
    const [w, s, cs] = await Promise.all(['data/world.json', 'data/sigun.json', 'data/cities.json'].map((u) => fetch(u).then((r) => r.json())));
    G.countries = feature(w, w.objects.countries).features;
    G.siguns = feature(s, s.objects.sigun).features;
    for (const f of G.countries) { G.cName.set(String(f.id), f.properties.n); G.cEn.set(String(f.id), f.properties.e || f.properties.n); }
    for (const f of G.siguns) G.sProps.set(String(f.id), f.properties);
    G.cities = cs.map((r) => ({ ko: r[0], en: r[1] || r[0], c: r[2], lat: r[3], lng: r[4], k: (r[0] + ' ' + (r[1] || '')).toLowerCase().replace(/\s+/g, '') }));
    try { const ap = await fetch('data/airports.json').then((r) => r.json()); G.airports = new Map(ap.map((a) => [a[0], { code: a[0], name: a[1], city: a[2], lat: a[3], lng: a[4] }])); G.apList = ap; } catch (e) { G.airports = new Map(); G.apList = []; }
    G.ready = true; waiters.splice(0).forEach((f) => f());
  } catch (e) { console.error(e); G.failed = true; }
}
export const countryName = (id) => G.cName.get(String(id)) || String(id);
export const countryEn = (id) => G.cEn.get(String(id)) || countryName(id);
export const sigunLabel = (id) => { const p = G.sProps.get(String(id)); return p ? p.n : String(id); };
export const sigunFull = (id) => { const p = G.sProps.get(String(id)); if (!p) return String(id); return p.n === p.s ? p.n : `${p.n} (${p.s})`; };

export function searchCities(q, pref) {
  q = (q || '').toLowerCase().replace(/\s+/g, ''); if (!q) return [];
  const res = [];
  for (const c of G.cities) { const i = c.k.indexOf(q); if (i < 0) continue; res.push({ c, score: (i === 0 ? 0 : 2) + (pref && pref.includes(c.c) ? 0 : 3) }); if (res.length > 400) break; }
  return res.sort((a, b) => a.score - b.score).slice(0, 8).map((x) => x.c);
}
export function searchCountries(q) {
  q = (q || '').replace(/\s+/g, ''); if (!q) return [];
  return G.countries.filter((f) => f.properties.n.replace(/\s+/g, '').includes(q) || (f.properties.e || '').toLowerCase().startsWith(q.toLowerCase()))
    .sort((a, b) => a.properties.n.indexOf(q) - b.properties.n.indexOf(q)).slice(0, 4);
}
export function searchSiguns(q) {
  q = (q || '').replace(/\s+/g, ''); if (!q) return [];
  return G.siguns.filter((f) => (f.properties.n + f.properties.s).replace(/\s+/g, '').includes(q)).slice(0, 8);
}

export function tripsSorted() { return [...D.trips.values()].sort((a, b) => (a.start || '').localeCompare(b.start || '')); }

export function visits() {
  const c = new Map(), s = new Map(), city = new Map(), plannedC = new Set(), plannedS = new Set();
  for (const t of D.trips.values()) {
    const past = status(t) !== 'planned';
    for (const d of t.dest || []) {
      if (d.type === 'country') { if (past) c.set(d.id, (c.get(d.id) || 0) + 1); else plannedC.add(d.id); }
      else if (d.type === 'sigun') { if (past) s.set(d.id, (s.get(d.id) || 0) + 1); else plannedS.add(d.id); }
      else if (d.type === 'city') {
        const k = d.name + '|' + (d.country || ''); const o = city.get(k) || { name: d.name, country: d.country, lat: d.lat, lng: d.lng, n: 0, planned: false };
        if (past) o.n++; else o.planned = true; city.set(k, o);
      }
    }
  }
  return { c, s, city, plannedC, plannedS };
}
export function destGroups(dest) {
  const g = new Map();
  for (const d of dest || []) if (d.type === 'country' && !g.has(d.id)) g.set(d.id, []);
  for (const d of dest || []) if (d.type === 'city') { const k = d.country || ''; if (!g.has(k)) g.set(k, []); g.get(k).push(d); }
  return [...g].map(([id, cities]) => ({ id, cities }));
}
export function destText(t) {
  if (t.kind === 'dom') return (t.dest || []).filter((d) => d.type === 'sigun').map((d) => sigunLabel(d.id)).join(' · ');
  const cities = (t.dest || []).filter((d) => d.type === 'city').map((d) => d.name);
  if (cities.length) return cities.slice(0, 3).join(' · ') + (cities.length > 3 ? ' 외' : '');
  return destGroups(t.dest).map((g) => countryName(g.id)).join(' · ');
}

export function airport(text) {
  if (!text || !G.airports) return null;
  const m = String(text).match(/\(([A-Z]{3})\)/) || String(text).trim().match(/^([A-Za-z]{3})$/);
  return m ? G.airports.get(m[1].toUpperCase()) || null : null;
}
export function searchAirports(q) {
  q = (q || '').trim().toLowerCase(); if (!q || !G.apList) return [];
  const out = [];
  for (const a of G.apList) {
    const code = a[0].toLowerCase(); let sc = -1;
    if (code === q) sc = 0; else if (a[2].toLowerCase().startsWith(q)) sc = 1; else if (a[1].toLowerCase().includes(q)) sc = 2;
    if (sc >= 0) out.push([sc, a]); if (out.length > 300) break;
  }
  return out.sort((x, y) => x[0] - y[0]).slice(0, 6).map((x) => ({ code: x[1][0], name: x[1][1], city: x[1][2] }));
}

export function countryText(t) {
  if (t.kind === 'dom') return destText(t);
  return destGroups(t.dest).filter((g) => g.id).map((g) => countryName(g.id)).join(' · ');
}
export function cityText(t) {
  if (t.kind === 'dom') return '';
  return (t.dest || []).filter((d) => d.type === 'city').map((d) => d.name).join(' · ');
}
