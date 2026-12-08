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
export async function searchPlaces(q, { domestic, near } = {}) {
  if (ctl) ctl.abort(); ctl = new AbortController(); const signal = ctl.signal;
  const to = setTimeout(() => ctl.abort(), 8000); signal.addEventListener('abort', () => clearTimeout(to));
  let naver = [];
  if (domestic && naverProxy) {
    try {
      const r = await fetch(`${naverProxy}?query=${encodeURIComponent(q)}&display=5`, { signal });
      const txt = await r.text(); let j = null; try { j = JSON.parse(txt); } catch (e) { /* not json */ }
      if (r.ok && j && Array.isArray(j.items)) {
        naver = j.items.map((x) => ({
          name: clean(x.title), addr: clean(x.roadAddress || x.address),
          lat: coord(x.mapy), lng: coord(x.mapx), src: 'naver', cat: x.category,
        })).filter((x) => x.name);
        NAVER_ERR.code = null;
      } else NAVER_ERR.code = `${r.status} ${(j && (j.error && (j.error.message || j.error) || j.errorMessage || j.message)) || txt.slice(0, 60)}`;
    } catch (e) { if (e.name === 'AbortError') throw e; NAVER_ERR.code = '연결 실패'; }
  }
  let url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=10`;
  if (domestic) url += `&bbox=${KR_BBOX}`;
  else if (near) url += `&lat=${near.lat}&lon=${near.lng}&location_bias_scale=0.3`;
  const r = await fetch(url, { signal });
  if (!r.ok) throw new Error('search ' + r.status);
  const j = await r.json();
  const seen = new Set(naver.map((x) => x.name)); const out = [...naver];
  for (const f of j.features || []) { const x = fmtPhoton(f); const k = x.name + x.addr; if (!x.name || seen.has(k)) continue; seen.add(k); out.push(x); }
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
