import { geoOrthographic, geoPath, geoContains, geoCentroid } from 'd3-geo';
import { G } from './geo.js';

const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
let rotation = null; let rotFocus; let userRotated = false;

export function globe(size, V, onPick) {
  const c = document.createElement('canvas'); c.className = 'globe'; c.setAttribute('role', 'img');
  c.setAttribute('aria-label', '다녀온 나라가 칠해진 지구본');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = size * dpr; c.height = size * dpr; c.style.width = size + 'px'; c.style.height = size + 'px';
  const ctx = c.getContext('2d'); ctx.scale(dpr, dpr);
  const proj = geoOrthographic().scale(size / 2 - 4).translate([size / 2, size / 2]).clipAngle(90);
  const fk = V && V.focus ? String(V.focus) : '';
  if (!rotation || (!userRotated && fk !== rotFocus)) {
    rotFocus = fk;
    const focus = V && V.focus ? G.countries.find((f) => String(f.id) === String(V.focus)) : null;
    const cen = focus ? geoCentroid(focus) : [110, 30];
    rotation = [-cen[0], -Math.max(-40, Math.min(40, cen[1])) * 0.6];
  }
  proj.rotate(rotation);
  const path = geoPath(proj, ctx);
  const col = { land: css('--land'), ocean: css('--ocean'), border: css('--border'), gr: css('--gr'), am: css('--am'), line: css('--line') };
  function draw() {
    ctx.clearRect(0, 0, size, size);
    ctx.beginPath(); path({ type: 'Sphere' }); ctx.fillStyle = col.ocean; ctx.fill();
    ctx.lineWidth = 0.6;
    for (const f of G.countries) {
      const id = String(f.id); ctx.beginPath(); path(f);
      const n = id === '410' ? 0 : (V.c.get(id) || 0);
      if (n) { ctx.fillStyle = col.gr; ctx.globalAlpha = Math.min(1, 0.55 + 0.15 * (n - 1)); ctx.fill(); ctx.globalAlpha = 1; }
      else if (V.plannedC.has(id) && id !== '410') { ctx.fillStyle = col.am; ctx.globalAlpha = 0.22; ctx.fill(); ctx.globalAlpha = 1; }
      else { ctx.fillStyle = col.land; ctx.fill(); }
      ctx.strokeStyle = col.border; ctx.stroke();
    }
    ctx.setLineDash([3, 2]); ctx.lineWidth = 1.2; ctx.strokeStyle = col.am;
    for (const f of G.countries) { const id = String(f.id); if (id !== '410' && V.plannedC.has(id) && !V.c.get(id)) { ctx.beginPath(); path(f); ctx.stroke(); } }
    ctx.setLineDash([]);
    if (V.s.size || V.plannedS.size) {
      for (const f of G.siguns) {
        const id = String(f.id); const n = V.s.get(id) || 0;
        if (!n && !V.plannedS.has(id)) continue;
        ctx.beginPath(); path(f);
        if (n) { ctx.fillStyle = col.gr; ctx.globalAlpha = Math.min(1, 0.55 + 0.15 * (n - 1)); ctx.fill(); ctx.globalAlpha = 1; }
        else { ctx.fillStyle = col.am; ctx.globalAlpha = 0.3; ctx.fill(); ctx.globalAlpha = 1; }
      }
    }
    ctx.beginPath(); path({ type: 'Sphere' }); ctx.lineWidth = 1; ctx.strokeStyle = col.line; ctx.stroke();
  }
  draw();
  let drag = null, moved = 0, raf = 0;
  c.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, r: proj.rotate() }; moved = 0; c.setPointerCapture(e.pointerId); });
  c.addEventListener('pointermove', (e) => {
    if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; moved = Math.max(moved, Math.abs(dx) + Math.abs(dy));
    const k = 120 / proj.scale();
    if (moved > 6) userRotated = true;
    rotation = [drag.r[0] + dx * k * 0.75, Math.max(-70, Math.min(70, drag.r[1] - dy * k * 0.75))];
    proj.rotate(rotation); cancelAnimationFrame(raf); raf = requestAnimationFrame(draw);
  });
  const end = (e) => {
    if (!drag) return; drag = null;
    if (moved < 6 && onPick) {
      const r = c.getBoundingClientRect(); const p = proj.invert([(e.clientX - r.left) * (size / r.width), (e.clientY - r.top) * (size / r.height)]);
      if (!p) return;
      const s = G.siguns.find((f) => (V.s.get(String(f.id)) || V.plannedS.has(String(f.id))) && geoContains(f, p));
      if (s) { onPick('sigun', String(s.id)); return; }
      const f = G.countries.find((f) => geoContains(f, p)); if (f) onPick('country', String(f.id));
    }
  };
  c.addEventListener('pointerup', end); c.addEventListener('pointercancel', () => { drag = null; });
  return c;
}
export function resetGlobe() { rotation = null; userRotated = false; }
