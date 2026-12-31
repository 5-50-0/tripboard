import { h, ic, flap, uid, clone, toast, tripDays, mdw, status, normTime } from './util.js';
import { D, savePlaces, saveProfile, importTrips, logout, changePw, authMsg, saveTrip } from './fb.js';
import { G, countryName, tripsSorted, searchCountries } from './geo.js';
import { openSheet, closeSheet, confirmSheet, field, fieldDiv, inp, select, timeInp, boardhead, pills, fab } from './ui.js';
import { go, rerender, R } from './router.js';
import { placeField, backupTrips } from './forms.js';
import { applyTheme, getMode, setMode } from './theme.js';

const TAGS = ['맛집', '카페', '명소', '숙소', '투어', '쇼핑', '기타'];
const backTop = (title) => h('div', { class: 'top' }, h('button', { type: 'button', class: 'iconbtn', 'aria-label': '뒤로', onclick: () => go('#/') }, ic('back', 22, 2)), h('h1', null, title));

/* ---------- wish ---------- */
export function viewWish() {
  const groups = new Map();
  const f = R.state.wf || 'all';
  const tags = [...new Set(D.places.map((p) => p.tag).filter(Boolean))];
  const list = f === 'all' ? D.places : D.places.filter((p) => p.tag === f);
  for (const p of list) { const k = [p.country ? countryName(p.country) : '', p.city].filter(Boolean).join(' · ') || '—'; (groups.get(k) || groups.set(k, []).get(k)).push(p); }
  return h('div', { class: 'page' }, backTop('가고 싶은 곳'),
    D.places.length ? h('div', { class: 'chipbar pills mono' }, [['all', `전체 ${D.places.length}`], ...tags.map((t) => [t, `${t} ${D.places.filter((p) => p.tag === t).length}`])].map(([k, l]) => h('button', { type: 'button', class: 'pill', 'aria-pressed': String(f === k), onclick: () => { R.state.wf = k; rerender(); } }, l))) : null,
    [...groups].sort((a, b) => a[0].localeCompare(b[0])).map(([k, arr]) => h('section', { class: 'sec', style: 'margin-top:18px' }, boardhead(k, 'am', String(arr.length)),
      arr.map((p) => h('div', { class: 'wrow' }, h('span', null, flap(p.tag || '기타', 'tx', 12)),
        h('button', { type: 'button', onclick: () => editPlace(p) }, h('b', null, p.name), p.memo ? h('small', null, p.memo) : null),
        h('button', { type: 'button', class: 'put', onclick: () => addPlaceToTrip(p) }, '여행에 넣기'))))),
    fab('장소 추가', () => editPlace(null)));
}
function editPlace(p) {
  const isNew = !p; p = p ? clone(p) : { id: uid(), name: '', country: '', city: '', tag: '', memo: '', lat: null, lng: null };
  const fName = inp(p.name, { 'aria-label': '이름' });
  const pf = placeField(p.lat != null || p.addr ? { name: p.name, addr: p.addr, lat: p.lat, lng: p.lng, src: p.src } : null, null, { query: () => fName.value.trim(), onPick: (pl) => { if (!fName.value.trim()) fName.value = pl.name; } });
  const cSel = select([['', '—'], ...G.countries.map((f) => [String(f.id), f.properties.n]).sort((a, b) => a[1].localeCompare(b[1]))], p.country);
  const fCity = inp(p.city, { 'aria-label': '도시' }); let tag = p.tag || '';
  const tagBox = h('div'); const drawTag = () => tagBox.replaceChildren(pills(TAGS.map((x) => [x, x]), (k) => k === tag, (k) => { tag = tag === k ? '' : k; drawTag(); }, 'wrap')); drawTag();
  const fMemo = h('textarea', { class: 'box', lang: 'ko', 'aria-label': '메모' }); fMemo.value = p.memo || '';
  const save = () => {
    const pl = pf.get(); const name = fName.value.trim() || (pl && pl.name); if (!name) { toast('이름을 넣어 주세요'); return; }
    Object.assign(p, { name, lat: pl ? pl.lat : null, lng: pl ? pl.lng : null, addr: pl ? pl.addr || '' : '', src: pl ? pl.src : '', country: cSel.value, city: fCity.value.trim(), tag, memo: fMemo.value.trim() });
    const L = clone(D.places); const i = L.findIndex((x) => x.id === p.id); if (i >= 0) L[i] = p; else L.push(p); closeSheet(); savePlaces(L);
  };
  openSheet({
    title: '가고 싶은 곳', body: h('div', { class: 'form' }, field('이름', fName), fieldDiv('장소', pf.el), h('div', { class: 'g2' }, field('나라', cSel), field('도시', fCity)), fieldDiv('분류', tagBox), field('메모', fMemo)),
    actions: [!isNew ? h('button', { type: 'button', class: 'btn danger', onclick: () => confirmSheet('이 장소를 지울까요?', '삭제', () => { closeSheet(); savePlaces(D.places.filter((x) => x.id !== p.id)); }) }, '삭제') : null,
      h('button', { type: 'button', class: 'btn primary', onclick: save }, '저장')],
  });
}
function addPlaceToTrip(p) {
  const trips = tripsSorted().filter((t) => status(t) !== 'done');
  if (!trips.length) { toast('계획 중인 여행이 없어요'); return; }
  const def = (trips.find((t) => (t.dest || []).some((d) => d.type === 'country' && d.id === p.country)) || trips[0]).id;
  const fT = select(trips.map((t) => [t.id, t.title]), def); const fD = select([], ''); const fTime = timeInp('');
  const fill = () => { const t = D.trips.get(fT.value); fD.replaceChildren(...tripDays(t).map((d, i) => h('option', { value: d }, `DAY ${i + 1} · ${mdw(d)}`))); }; fill(); fT.addEventListener('change', fill);
  openSheet({
    title: p.name, body: h('div', { class: 'form' }, field('여행', fT), h('div', { class: 'g2a' }, field('시각', fTime), field('날짜', fD))),
    actions: [h('button', { type: 'button', class: 'btn primary', onclick: () => {
      const tm = normTime(fTime.value); if (tm === null) return; const t = D.trips.get(fT.value); t.items = t.items || [];
      t.items.push({ id: uid(), day: fD.value, time: tm || '', title: p.name, place: p.lat != null || p.addr ? { name: p.name, addr: p.addr || '', lat: p.lat, lng: p.lng, src: p.src } : null, memo: p.memo || '', stars: 0, review: '' });
      closeSheet(); saveTrip(t); toast(`${t.title}에 넣었어요`);
    } }, '넣기')],
  });
}

/* ---------- settings ---------- */
function pickFile() {
  return new Promise((res) => { const f = h('input', { type: 'file', accept: '.json,application/json', style: 'display:none' }); f.addEventListener('change', async () => { const x = f.files[0]; f.remove(); if (!x) return res(null); try { res(JSON.parse(await x.text())); } catch (e) { toast('파일을 읽지 못했어요'); res(null); } }); document.body.append(f); f.click(); });
}
function normalizeAtlasTrip(t) {
  const o = clone(t);
  if (o.people) o.people = o.people.map((p) => ({ id: p.id, name: p.name }));
  if (!o.people || !o.people.length) o.people = [{ id: 'me', name: D.profile.name || '나' }];
  delete o.accent;
  return o;
}
async function importFlow() {
  const data = await pickFile(); if (!data) return;
  if (!data || !Array.isArray(data.trips)) { toast('백업 파일이 아니에요'); return; }
  const trips = data.trips.filter((t) => t && t.id).map(normalizeAtlasTrip);
  const exist = trips.filter((t) => D.trips.has(t.id)); const fresh = trips.filter((t) => !D.trips.has(t.id));
  const placeIds = new Set(D.places.map((p) => p.id)); const newPlaces = (data.places || []).filter((p) => p && p.id && !placeIds.has(p.id));
  const body = h('div', { class: 'form' },
    h('ul', { class: 'setlist' },
      h('li', null, h('div', null, h('span', null, '새로 들어올 여행'), h('b', null, String(fresh.length)))),
      h('li', null, h('div', null, h('span', null, '이미 있는 여행'), h('small', null, `${exist.length} · 그대로 둠`))),
      h('li', null, h('div', null, h('span', null, '가고 싶은 곳'), h('b', null, String(newPlaces.length))))),
    fresh.length ? h('div', null, fresh.slice(0, 12).map((t) => h('div', { class: 'muted', style: 'font-size:13px;padding:3px 0' }, `${t.start || ''} ${t.title || ''}`))) : null);
  const s = openSheet({
    title: '불러오기', body, actions: [h('button', { type: 'button', class: 'btn', onclick: () => s.close() }, '취소'),
      h('button', { type: 'button', class: 'btn primary', disabled: !fresh.length && !newPlaces.length ? true : null, onclick: async (e) => {
        e.currentTarget.disabled = true; try { await importTrips(fresh, newPlaces); s.close(); toast(`여행 ${fresh.length}개를 불러왔어요`); } catch (err) { console.error(err); toast('불러오지 못했어요 · ' + (err.code || '')); e.currentTarget.disabled = false; }
      } }, '합치기')],
  });
}
/* 기록 추가: 기존 여행에 지출·환전·공금 기록을 덧붙이기만. 이미 있는 id는 건너뜀 */
const ADD_KEYS = [['expenses', '지출'], ['fx', '환전'], ['pot', '공금'], ['bookings', '예약']];
async function appendFlow() {
  const data = await pickFile(); if (!data) return;
  if (!data || data.kind !== 'append' || !data.tripId) { toast('기록 추가 파일이 아니에요'); return; }
  const t0 = D.trips.get(data.tripId);
  if (!t0) { toast('이 기록이 들어갈 여행이 없어요'); return; }
  const plan = ADD_KEYS.map(([k, l]) => { const have = new Set((t0[k] || []).map((x) => x.id)); const all = (data[k] || []).filter((x) => x && x.id); const add = all.filter((x) => !have.has(x.id)); return { k, l, add, skip: all.length - add.length }; }).filter((p) => p.add.length || p.skip);
  const total = plan.reduce((a, p) => a + p.add.length, 0);
  const body = h('div', { class: 'form' },
    h('div', { style: 'font-weight:700;font-size:16px' }, t0.title || ''),
    h('ul', { class: 'setlist' }, plan.map((p) => h('li', null, h('div', null, h('span', null, p.l), h('b', null, `+${p.add.length}`), p.skip ? h('small', null, `이미 있음 ${p.skip}`) : null)))));
  const s = openSheet({
    title: '기록 추가', body, actions: [h('button', { type: 'button', class: 'btn', onclick: () => s.close() }, '취소'),
      h('button', { type: 'button', class: 'btn primary', disabled: total ? null : true, onclick: () => {
        const t = clone(D.trips.get(data.tripId)); if (!t) return;
        for (const p of plan) { const have = new Set((t[p.k] || []).map((x) => x.id)); t[p.k] = (t[p.k] || []).concat(p.add.filter((x) => !have.has(x.id)).map(clone)); }
        saveTrip(t); s.close(); toast(`${total}건을 추가했어요`);
      } }, '추가')],
  });
}
export function viewSettings() {
  const row = (a, b, onclick, cls) => h('li', null, h(onclick ? 'button' : 'div', onclick ? { type: 'button', onclick } : null, h('span', { class: cls || '' }, a), b != null ? h('small', null, b) : null));
  const mode = getMode();
  const modeSeg = h('div', { class: 'seg', style: 'margin:10px 0 4px' }, [['auto', '기기 설정'], ['dark', '다크'], ['light', '밝은 모드']].map(([k, l]) => h('button', { type: 'button', 'aria-pressed': String(mode === k), onclick: () => { setMode(k); rerender(); } }, l)));
  const name = D.profile.name || (D.user && D.user.displayName) || '';
  return h('div', { class: 'page' }, backTop('설정'),
    h('section', { class: 'setsec' }, boardhead('화면', 'gr'), modeSeg),
    h('section', { class: 'setsec' }, boardhead('백업', 'am'), h('ul', { class: 'setlist' },
      row('전체 백업 파일 저장', `여행 ${D.trips.size} · 장소 ${D.places.length}`, () => backupTrips(tripsSorted(), '트립보드 백업')),
      row('백업 파일 불러오기', null, importFlow),
      row('기록 추가하기', '기존 여행에 덧붙이기', appendFlow),
      row('여행 아틀라스에서 가져오기', null, importFlow))),
    h('section', { class: 'setsec' }, boardhead('계정', 'mu'), h('ul', { class: 'setlist' },
      row('이름', name || '—', editName),
      row('이메일', D.user ? D.user.email : ''),
      row('동기화', D.pending ? '올리는 중' : D.fromCache ? '기기에 저장됨' : '최신', null),
      row('비밀번호 바꾸기', null, editPw),
      row('로그아웃', null, () => confirmSheet('로그아웃할까요?', '로그아웃', () => logout(), false)))),
    h('p', { class: 'ver' }, `트립보드 ${__APP_VERSION__}`));
}
function editName() {
  const x = inp(D.profile.name || (D.user && D.user.displayName) || '', { 'aria-label': '이름' });
  const s = openSheet({ title: '', cls: 'confirm', body: h('div', { class: 'form' }, field('이름', x)), actions: [h('button', { type: 'button', class: 'btn', onclick: () => s.close() }, '취소'), h('button', { type: 'button', class: 'btn primary', onclick: () => { saveProfile({ name: x.value.trim() }); s.close(); } }, '저장')] });
}
function editPw() {
  const a = inp('', { type: 'password', autocomplete: 'current-password' }); const b = inp('', { type: 'password', autocomplete: 'new-password' });
  const s = openSheet({
    title: '비밀번호 바꾸기', body: h('div', { class: 'form' }, field('지금 비밀번호', a), field('새 비밀번호', b)),
    actions: [h('button', { type: 'button', class: 'btn primary', onclick: async () => { try { await changePw(a.value, b.value); s.close(); toast('비밀번호를 바꿨어요'); } catch (e) { toast(authMsg(e)); } } }, '바꾸기')],
  });
}
export { applyTheme };
