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
export async function searchPlaces(q, { domestic, near } = {}) {
  if (ctl) ctl.abort(); ctl = new AbortController(); const signal = ctl.signal;
  const to = setTimeout(() => ctl.abort(), 8000); signal.addEventListener('abort', () => clearTimeout(to));
  if (domestic && naverProxy) {
    try {
      const r = await fetch(`${naverProxy}?query=${encodeURIComponent(q)}`, { signal });
      if (r.ok) {
        const j = await r.json();
        const items = (j.items || []).map((x) => ({
          name: x.title.replace(/<[^>]+>/g, ''), addr: x.roadAddress || x.address,
          lat: +x.mapy / 1e7, lng: +x.mapx / 1e7, src: 'naver', cat: x.category,
        }));
        if (items.length) return items;
      }
    } catch (e) { if (e.name === 'AbortError') throw e; }
  }
  let url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=10`;
  if (domestic) url += `&bbox=${KR_BBOX}`;
  else if (near) url += `&lat=${near.lat}&lon=${near.lng}&location_bias_scale=0.3`;
  const r = await fetch(url, { signal });
  if (!r.ok) throw new Error('search ' + r.status);
  const j = await r.json();
  const seen = new Set(); const out = [];
  for (const f of j.features || []) { const x = fmtPhoton(f); const k = x.name + x.addr; if (!x.name || seen.has(k)) continue; seen.add(k); out.push(x); }
  return out;
}
export async function reverse(lat, lng) {
  try {
    const r = await fetch(`https://photon.komoot.io/reverse?lat=${lat}&lon=${lng}&limit=1`, { signal: AbortSignal.timeout(4000) });
    const j = await r.json(); const f = (j.features || [])[0]; return f ? fmtPhoton(f) : null;
  } catch (e) { return null; }
}
