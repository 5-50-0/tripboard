import { naverProxy } from './config.js';

const KR_BBOX = '124.5,33,131.9,38.7';
function fmtPhoton(f) {
  const p = f.properties || {}; const [lng, lat] = f.geometry.coordinates;
  const street = [p.street, p.housenumber].filter(Boolean).join(' ');
  const addr = [street, p.district, p.city || p.town || p.village, p.state && p.state !== p.city ? p.state : null, p.country].filter(Boolean).join(', ');
  const name = p.name || street || p.city || '';
  return { name, addr, lat, lng, src: 'osm' };
}
let ctl = null;
export const NAVER_ERR = { code: null };
const ENT = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };
const clean = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/&(amp|lt|gt|quot|#39);/g, (m) => ENT[m]).trim();
/* 네이버 좌표: 소수(126.97…) 또는 1e7배 정수(1269780…) 둘 다 받음 */
const coord = (v) => { let n = +v; if (!isFinite(n) || !n) return null; if (Math.abs(n) > 1000) n /= 1e7; return +n.toFixed(7); };
/* 네이버(국내)와 무료 검색을 따로 부르고, 한쪽이 느리거나 실패해도 다른 쪽 결과는 보여 줌 */
async function naverSearch(q, signal) {
  if (!naverProxy) return [];
  try {
    const r = await fetch(`${naverProxy}?query=${encodeURIComponent(q)}&display=5`, { signal: AbortSignal.any([signal, AbortSignal.timeout(7000)]) });
    const txt = await r.text(); let j = null; try { j = JSON.parse(txt); } catch (e) { /* not json */ }
    const items = j && (Array.isArray(j.items) ? j.items : j.result && Array.isArray(j.result.items) ? j.result.items : null);
    if (r.ok && items) {
      NAVER_ERR.code = null;
      return items.map((x) => ({ name: clean(x.title), addr: clean(x.roadAddress || x.address), lat: coord(x.mapy), lng: coord(x.mapx), src: 'naver', cat: x.category })).filter((x) => x.name);
    }
    NAVER_ERR.code = `${r.status} ${(j && ((j.error && (j.error.message || j.error.errorCode)) || j.errorMessage || j.message)) || txt.slice(0, 60)}`;
  } catch (e) {
    if (signal.aborted) throw e;
    NAVER_ERR.code = e.name === 'TimeoutError' ? '응답 없음' : '연결 실패';
  }
  return [];
}
async function photonSearch(q, domestic, near, signal) {
  let url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=10`;
  if (domestic) url += `&bbox=${KR_BBOX}`;
  else if (near) url += `&lat=${near.lat}&lon=${near.lng}&location_bias_scale=0.3`;
  try {
    const r = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(domestic ? 4000 : 7000)]) });
    if (!r.ok) return null; const j = await r.json(); return (j.features || []).map(fmtPhoton);
  } catch (e) { if (signal.aborted) throw e; return null; }
}
export async function searchPlaces(q, { domestic, near } = {}) {
  if (ctl) ctl.abort(); ctl = new AbortController(); const signal = ctl.signal;
  /* 국내는 네이버만. 네이버가 실패했을 때만 무료 검색으로 대신 찾음 */
  if (domestic && naverProxy) {
    const naver = await naverSearch(q, signal);
    if (!NAVER_ERR.code) return naver;
    const osm = await photonSearch(q, true, null, signal);
    if (osm === null) throw new Error('offline');
    return osm.filter((x) => x.name);
  }
  const [naver, osm] = [[], await photonSearch(q, domestic, near, signal)];
  if (!naver.length && osm === null) throw new Error('offline');
  const seen = new Set(naver.map((x) => x.name)); const out = [...naver];
  for (const x of osm || []) { const k = x.name + x.addr; if (!x.name || seen.has(x.name) || seen.has(k)) continue; seen.add(k); out.push(x); }
  return out;
}
export async function reverse(lat, lng) {
  try {
    const r = await fetch(`https://photon.komoot.io/reverse?lat=${lat}&lon=${lng}&limit=1`, { signal: AbortSignal.timeout(4000) });
    const j = await r.json(); const f = (j.features || [])[0]; return f ? fmtPhoton(f) : null;
  } catch (e) { return null; }
}

/* 구글지도 짧은 링크(maps.app.goo.gl)를 진짜 주소로 */
export async function expandLink(link) {
  if (!naverProxy) return null;
  try {
    const r = await fetch(`${naverProxy}?expand=${encodeURIComponent(link)}`, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null; const j = await r.json(); return j.url || null;
  } catch (e) { return null; }
}
