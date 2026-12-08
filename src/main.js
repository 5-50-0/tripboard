import './app.css';
import { h, toast } from './util.js';
import { watchAuth, onData, D } from './fb.js';
import { loadGeo, whenGeo } from './geo.js';
import { R, setRender, go } from './router.js';
import { viewHome, viewTrips, ensureStamps } from './home.js';
import { viewTrip } from './trip.js';
import { viewWish, viewSettings } from './pages.js';
import { viewAuth } from './auth.js';
import { applyTheme } from './theme.js';
import { sheetOpen, closeSheet } from './ui.js';
import { isNative } from './platform.js';

applyTheme();
const root = document.getElementById('app');
let authed = null;

function render() {
  if (authed === null) { root.replaceChildren(h('div', { class: 'boot' }, h('span', { class: 'muted' }, ''))); return; }
  if (!authed) { if (!root.querySelector('.authwrap')) root.replaceChildren(viewAuth('login', root)); return; }
  const y = window.scrollY;
  let v;
  if (R.name === 'trip') v = viewTrip(R.params.id, R.params.tab);
  else if (R.name === 'wish') v = viewWish();
  else if (R.name === 'settings') v = viewSettings();
  else if (R.name === 'trips') v = viewTrips();
  else v = viewHome();
  root.replaceChildren(v);
  window.scrollTo(0, y);
}
setRender(render);
let raf = 0;
const schedule = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(render); };
onData(() => { if (D.ready && R.name === 'home') ensureStamps(); if (!sheetOpen()) schedule(); else pendingRender = true; });
let pendingRender = false;
setInterval(() => { if (pendingRender && !sheetOpen()) { pendingRender = false; schedule(); } }, 300);
window.addEventListener('tb-theme', schedule);
let rzT = 0; let lastW = innerWidth, lastH = innerHeight;
window.addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { if (R.name === 'home' && !sheetOpen() && (Math.abs(innerWidth - lastW) > 40 || (innerWidth >= 900 && Math.abs(innerHeight - lastH) > 40))) { lastW = innerWidth; lastH = innerHeight; schedule(); } }, 200); });
window.addEventListener('tb-write-error', (e) => toast(e.detail === 'permission-denied' ? '저장 권한이 없어요 · 보안 규칙 확인' : '저장하지 못했어요'));

watchAuth((u) => { authed = !!u; if (u && R.name !== 'home' && R.name !== 'trip') { /* keep */ } render(); });
loadGeo().then(() => schedule());

/* android back button */
if (isNative()) {
  import('@capacitor/app').then(({ App }) => {
    App.addListener('backButton', () => {
      if (sheetOpen()) { closeSheet(); return; }
      if (R.name !== 'home') { go('#/'); return; }
      App.exitApp();
    });
  });
}
render();
