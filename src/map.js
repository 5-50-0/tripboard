import L from 'leaflet';

export const ROUTE_COLORS = ['#F0B44C', '#74CC97', '#73A0EA', '#E8675D', '#B3A3E6', '#5FC0C0', '#E89A5D'];
export function makeMap(el, opts = {}) {
  const m = L.map(el, Object.assign({ zoomControl: false, attributionControl: true, worldCopyJump: true }, opts));
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(m);
  m.attributionControl.setPrefix(false);
  return m;
}
export function numIcon(n, color) {
  return L.divIcon({ className: '', html: `<div class="mk" style="background:${color}">${n}</div>`, iconSize: [24, 24], iconAnchor: [12, 12] });
}
export function pinIcon() {
  return L.divIcon({ className: 'pinmk', html: '<svg width="32" height="40" viewBox="0 0 32 40"><path d="M16 38s-12-11-12-21A12 12 0 0 1 28 17c0 10-12 21-12 21z" fill="currentColor"/><circle cx="16" cy="16" r="4.5" fill="#1B1E21"/></svg>', iconSize: [32, 40], iconAnchor: [16, 38] });
}
export function dotIcon() {
  return L.divIcon({ className: '', html: '<div style="width:12px;height:12px;border-radius:50%;background:var(--mu);border:2px solid #fff"></div>', iconSize: [12, 12], iconAnchor: [6, 6] });
}
export { L };
/* Leaflet needs a size; call after element is in DOM */
export function whenAttached(el, fn) {
  const tick = () => { if (el.isConnected && el.offsetWidth) fn(); else requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}
