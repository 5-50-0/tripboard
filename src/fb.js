import { initializeApp } from 'firebase/app';
import {
  initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, onAuthStateChanged, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, sendPasswordResetEmail, signOut, updateProfile, updatePassword, EmailAuthProvider,
  reauthenticateWithCredential,
} from 'firebase/auth';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, onSnapshot, setDoc, deleteDoc,
  writeBatch, getDocsFromServer,
} from 'firebase/firestore';
import { firebaseConfig } from './config.js';
import { clone } from './util.js';

const app = initializeApp(firebaseConfig);
export const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
auth.languageCode = 'ko';
let db;
try {
  db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
} catch (e) {
  db = initializeFirestore(app, {});
}

export const D = { user: null, trips: new Map(), places: [], profile: {}, ready: false, pending: false, fromCache: true };
const subs = [];
let listeners = [];
export const onData = (fn) => listeners.push(fn);
const emit = () => listeners.forEach((f) => f());

function base() { return `users/${D.user.uid}`; }

export function watchAuth(cb) {
  onAuthStateChanged(auth, (u) => {
    subs.splice(0).forEach((f) => f());
    D.user = u; D.trips = new Map(); D.places = []; D.profile = {}; D.ready = false;
    if (u) start();
    cb(u);
  });
}
function start() {
  let a = false, b = false;
  const done = () => { if (a && b && !D.ready) D.ready = true; emit(); };
  subs.push(onSnapshot(collection(db, base() + '/trips'), { includeMetadataChanges: true }, (snap) => {
    const m = new Map(); snap.forEach((d) => m.set(d.id, d.data()));
    D.trips = m; D.pending = snap.metadata.hasPendingWrites; D.fromCache = snap.metadata.fromCache; a = true; done();
  }, (e) => { console.error(e); a = true; D.error = e.code; done(); }));
  subs.push(onSnapshot(doc(db, base() + '/meta/places'), (d) => {
    D.places = d.exists() ? d.data().list || [] : []; b = true; done();
  }, () => { b = true; done(); }));
  subs.push(onSnapshot(doc(db, base() + '/meta/profile'), (d) => { D.profile = d.exists() ? d.data() : {}; emit(); }, () => {}));
}

const writeErr = (e) => { console.error(e); window.dispatchEvent(new CustomEvent('tb-write-error', { detail: e && e.code })); };
export function saveTrip(t) {
  t.updatedAt = Date.now();
  const data = clone(t);
  D.trips.set(t.id, data); emit();
  setDoc(doc(db, base() + '/trips/' + t.id), data).catch(writeErr);
}
export function removeTrip(id) {
  D.trips.delete(id); emit();
  deleteDoc(doc(db, base() + '/trips/' + id)).catch(writeErr);
}
export function savePlaces(list) {
  D.places = clone(list); emit();
  setDoc(doc(db, base() + '/meta/places'), { list: clone(list), updatedAt: Date.now() }).catch(writeErr);
}
export function saveProfile(p) {
  D.profile = Object.assign({}, D.profile, p); emit();
  setDoc(doc(db, base() + '/meta/profile'), clone(D.profile)).catch(writeErr);
}
/* merge import: add trips that don't exist, keep existing ones untouched unless overwrite */
export async function importTrips(trips, places, overwriteIds) {
  const batchSize = 400; let i = 0;
  while (i < trips.length) {
    const b = writeBatch(db);
    for (const t of trips.slice(i, i + batchSize)) {
      if (D.trips.has(t.id) && !(overwriteIds && overwriteIds.has(t.id))) continue;
      b.set(doc(db, base() + '/trips/' + t.id), clone(t));
    }
    await b.commit(); i += batchSize;
  }
  if (places && places.length) {
    const ids = new Set(D.places.map((p) => p.id));
    const merged = D.places.concat(places.filter((p) => !ids.has(p.id)));
    await setDoc(doc(db, base() + '/meta/places'), { list: clone(merged), updatedAt: Date.now() });
  }
}
export async function serverCheck() {
  const s = await getDocsFromServer(collection(db, base() + '/trips'));
  return s.size;
}

const MSG = {
  'auth/invalid-email': '이메일 형식을 확인해 주세요',
  'auth/missing-password': '비밀번호를 넣어 주세요',
  'auth/invalid-credential': '이메일이나 비밀번호가 맞지 않아요',
  'auth/wrong-password': '비밀번호가 맞지 않아요',
  'auth/user-not-found': '가입하지 않은 이메일이에요',
  'auth/email-already-in-use': '이미 가입한 이메일이에요',
  'auth/weak-password': '비밀번호는 6자 이상으로 해 주세요',
  'auth/too-many-requests': '시도가 너무 많아요. 잠시 뒤에 다시 해 주세요',
  'auth/network-request-failed': '인터넷 연결을 확인해 주세요',
  'auth/requires-recent-login': '다시 로그인한 뒤에 바꿀 수 있어요',
  'auth/unauthorized-domain': '이 주소가 Firebase 승인된 도메인에 없어요',
};
export const authMsg = (e) => MSG[e && e.code] || '잠시 뒤에 다시 해 주세요';
export const login = (email, pw) => signInWithEmailAndPassword(auth, email, pw);
export async function signup(name, email, pw) {
  const c = await createUserWithEmailAndPassword(auth, email, pw);
  if (name) { await updateProfile(c.user, { displayName: name }); }
  D.user = c.user;
  if (name) saveProfile({ name });
  return c;
}
export const resetPw = (email) => sendPasswordResetEmail(auth, email);
export const logout = () => signOut(auth);
export async function changePw(oldPw, newPw) {
  const u = auth.currentUser; await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, oldPw));
  await updatePassword(u, newPw);
}
