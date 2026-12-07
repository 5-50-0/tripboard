const KEY = 'tb-mode';
export const getMode = () => { try { return localStorage.getItem(KEY) || 'dark'; } catch (e) { return 'dark'; } };
export function setMode(m) { try { localStorage.setItem(KEY, m); } catch (e) { /* */ } applyTheme(); }
const mq = window.matchMedia ? matchMedia('(prefers-color-scheme: light)') : null;
export function applyTheme() {
  const m = getMode(); const light = m === 'light' || (m === 'auto' && mq && mq.matches);
  document.documentElement.classList.toggle('light', !!light);
  const meta = document.querySelector('meta[name=theme-color]'); if (meta) meta.content = light ? '#F3F2EE' : '#1B1E21';
  window.dispatchEvent(new Event('tb-theme'));
}
if (mq) (mq.addEventListener ? mq.addEventListener('change', applyTheme) : mq.addListener(applyTheme));
