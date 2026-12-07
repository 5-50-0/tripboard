import { h, ic } from './util.js';
import { login, signup, resetPw, authMsg } from './fb.js';

export function viewAuth(mode = 'login', root) {
  const draw = (m) => root.replaceChildren(viewAuth(m, root));
  const err = h('p', { class: 'err', role: 'alert' });
  const fld = (label, type, ac) => { const i = h('input', { type, autocomplete: ac, required: true }); return { el: h('label', null, label, i), i }; };
  const perf = h('div', { class: 'perf', 'aria-hidden': 'true' }, h('i'), h('i'), h('b'));
  let fields, title, cta, links, submit;
  if (mode === 'signup') {
    const n = fld('이름', 'text', 'name'), e = fld('이메일', 'email', 'email'), p = fld('비밀번호', 'password', 'new-password'), p2 = fld('비밀번호 확인', 'password', 'new-password');
    fields = [n, e, p, p2]; title = '계정 만들기'; cta = '계정 만들기';
    links = h('div', { class: 'pl c' }, h('button', { type: 'button', onclick: () => draw('login') }, '로그인으로 돌아가기'));
    submit = async () => { if (p.i.value !== p2.i.value) { err.textContent = '비밀번호가 서로 달라요'; return; } await signup(n.i.value.trim(), e.i.value.trim(), p.i.value); };
  } else if (mode === 'find') {
    const e = fld('가입한 이메일', 'email', 'email'); fields = [e]; title = '비밀번호 찾기'; cta = '재설정 메일 보내기';
    links = h('div', { class: 'pl c' }, h('button', { type: 'button', onclick: () => draw('login') }, '로그인으로 돌아가기'));
    submit = async () => { await resetPw(e.i.value.trim()); err.className = 'err ok'; err.textContent = '메일을 보냈어요'; };
  } else {
    const e = fld('이메일', 'email', 'email'), p = fld('비밀번호', 'password', 'current-password'); fields = [e, p]; title = '탑승권'; cta = '로그인';
    links = h('div', { class: 'pl' }, h('button', { type: 'button', class: 'strong', onclick: () => draw('signup') }, '계정 만들기'), h('button', { type: 'button', onclick: () => draw('find') }, '비밀번호 찾기'));
    submit = async () => { await login(e.i.value.trim(), p.i.value); };
  }
  const btn = h('button', { type: 'submit' }, cta);
  const form = h('form', { class: 'pass', novalidate: true },
    h('div', { class: 'ph' }, h('span', null, title), ic('plane', 22, 2)),
    h('div', { class: 'pf' }, fields.map((f) => f.el), err), perf,
    h('div', { class: 'pb' + (mode === 'login' ? '' : ' one') }, btn, mode === 'login' ? h('div', { class: 'bc', 'aria-hidden': 'true' }) : null), links);
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault(); err.className = 'err'; err.textContent = ''; btn.disabled = true;
    try { await submit(); } catch (e) { err.textContent = authMsg(e); } finally { btn.disabled = false; }
  });
  setTimeout(() => { const i = form.querySelector('input'); if (i && innerWidth >= 900) i.focus(); }, 50);
  return h('div', { class: 'authwrap' }, form);
}
