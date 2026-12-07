import { closeAllSheets, sheetOpen } from './ui.js';

export const R = { name: 'home', params: {}, state: {} };
let renderFn = () => {};
export const setRender = (f) => { renderFn = f; };
export const rerender = () => renderFn();

export function parse() {
  const p = (location.hash || '#/').slice(2).split('/').filter(Boolean).map(decodeURIComponent);
  if (p[0] === 'trip' && p[1]) return { name: 'trip', params: { id: p[1], tab: p[2] || 'plan' } };
  if (p[0] === 'wish') return { name: 'wish', params: {} };
  if (p[0] === 'settings') return { name: 'settings', params: {} };
  if (p[0] === 'trips') return { name: 'trips', params: {} };
  return { name: 'home', params: {} };
}
export function go(hash, replace) {
  const doIt = () => { if (replace) location.replace(hash); else location.hash = hash; };
  if (sheetOpen()) { closeAllSheets(); setTimeout(doIt, 60); } else doIt();
}
window.addEventListener('hashchange', () => {
  const n = parse(); const same = n.name === R.name && n.params.id === R.params.id;
  R.name = n.name; R.params = n.params; if (!same) { R.state = {}; window.scrollTo(0, 0); }
  renderFn();
});
Object.assign(R, parse());
