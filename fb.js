/* 교적·재정 관리 — Firebase(Firestore + 구글 로그인) 저장소
 *
 * config.js 에 FIREBASE 설정이 있으면 구글 시트(Apps Script) 대신 이 파일이 자료를 저장합니다.
 * 앱(app.js)은 예전과 같은 요청 이름(bootstrap, batch, saveSettings …)으로 이 파일을 부릅니다.
 *
 * 저장 위치 (보안 규칙의 match /members/{document=**} 안에 모두 들어감)
 *   members/{memberId}                       교인 한 분 (memberId 는 바뀌지 않는 고유 번호)
 *   members/_gyojeok/households/{세대ID}       세대(주소)
 *   members/_gyojeok/visits/{심방ID}           심방·상담
 *   members/_gyojeok/notes/{메모ID}            메모
 *   members/_gyojeok/config/settings          설정
 *   members/_gyojeok/config/owner             담임(관리자) 계정
 *   members/_gyojeok/staff/{이메일}            함께 쓰는 사람과 권한
 * users 보관함은 읽지도 쓰지도 않습니다.
 *
 * 재정 쪽 (members 밖, 따로 규칙)
 *   financeRoles/{이메일}        재정 권한 (재정부장 manager / 회계 clerk) — 담임목사만 관리
 *   financeDirectory/{memberId}  재정용 교인 명단: 이름·세대·세대주 이름·관계·기존 ID·active (교적 저장 때 자동 갱신)
 *   finance/**                   재정 기록 (finance.js)
 *   appUsers/{로그인 이메일}      사용자 권한 (담임목사만 관리): 교적(staff·viewer) · 재정(clerk·manager) · 사용 여부
 *                                아이디·비밀번호로 들어오는 분은 '아이디'를 아래 ID_DOMAIN 의 내부 이메일로 바꿔 씀
 */
(() => {
  'use strict';
  const CFG = window.GYOJEOK_CONFIG || {};
  if (!CFG.FIREBASE) return;

  const V = '10.12.2';
  const ROOT = ['members', '_gyojeok'];
  const SUB = { households: 'households', visits: 'visits', notes: 'notes', staff: 'staff' };
  const SHEETS_SCOPE = 'https://www.googleapis.com/auth/spreadsheets.readonly';
  let F = null, app, auth, db, me = null, sheetsToken = null, sheetsTokenAt = 0, redirectError = '';
  // 내 컴퓨터 시험장(에뮬레이터)에서만: localhost 이고 localStorage.__emu === '1' 일 때
  const EMU = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && (() => { try { return localStorage.getItem('__emu') === '1'; } catch (e) { return false; } })();
  /* ---------- 첫 열기 시간 재기 (단계별, 페이지를 연 순간부터 몇 초) ---------- */
  const marks = [];
  const mark = k => { marks.push([k, Math.round(performance.now())]); };
  function saveTiming(extra) {
    const rec = { at: new Date().toLocaleString('ko-KR'), marks: marks.slice(), ...extra };
    try { const a = JSON.parse(localStorage.getItem('gj_timing') || '[]'); a.unshift(rec); localStorage.setItem('gj_timing', JSON.stringify(a.slice(0, 8))); } catch (e) { /* 무시 */ }
    console.info('[첫 열기 시간]', rec);
  }
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* 무시 */ } };
  const lsDel = k => { try { localStorage.removeItem(k); } catch (e) { /* 무시 */ } };

  /* 앱 확인(App Check): 요청에 "우리 앱에서 온 것" 표시를 붙입니다.
     지금은 표시만 붙이고 막지 않습니다(시행은 콘솔에서 따로). 실패해도 앱은 그대로 동작합니다.
     reCAPTCHA 키가 실제 주소(github.io)에서만 통하므로, 다른 주소(내 컴퓨터 시험 등)에서는 붙이지 않습니다. */
  async function appCheck(a) {
    if (!CFG.APP_CHECK_KEY || !/\.github\.io$/.test(location.hostname)) return;
    try {
      const m = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-app-check.js`);
      if (m.initializeAppCheck) m.initializeAppCheck(a, { provider: new m.ReCaptchaEnterpriseProvider(CFG.APP_CHECK_KEY), isTokenAutoRefreshEnabled: true });
    } catch (e) { console.warn('앱 확인(App Check)을 붙이지 못했습니다(앱은 그대로 동작):', e); }
  }

  async function load() {
    if (F) return F;
    const [a, au, fs] = await Promise.all([
      import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`),
      import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`),
      import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`)
    ]);
    F = { ...a, ...au, ...fs };
    mark('파이어베이스 불러옴');
    meterWrap();
    app = F.initializeApp(CFG.FIREBASE);
    await appCheck(app);
    mark('앱 확인(App Check) 준비');
    auth = F.getAuth(app);
    if (EMU) F.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    try { await F.setPersistence(auth, F.browserLocalPersistence); } catch (e) { /* 기본값 사용 */ }
    await makeDb();
    mark('저장소 준비');
    return F;
  }

  /* 기기 저장(오프라인 캐시)을 켠 Firestore. 지난번에 비우지 못한 캐시가 있으면 쓰기 전에 먼저 비움 */
  async function makeDb() {
    // terminate() 뒤에는 같은 앱에 새로 만들 수 있음(캐시를 비운 뒤 다시 열 때)
    try { db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) }); }
    catch (e) { db = F.getFirestore(app); }
    if (EMU) { try { F.connectFirestoreEmulator(db, '127.0.0.1', 8080); } catch (e) { /* 이미 연결됨 */ } }
    if (lsGet('gj_cache_dirty')) {
      try { await F.clearIndexedDbPersistence(db); lsDel('gj_cache_dirty'); } catch (e) { /* 다른 창이 열려 있으면 다음에 */ }
    }
  }

  /* ---------- 읽기 계측: 서버에서 받은 문서 수(요금이 붙는 읽기)와 기기 캐시에서 꺼낸 수 ---------- */
  const meter = { server: 0, cache: 0, since: Date.now(), last: [] };
  function meterAdd(label, server, n) {
    if (server) meter.server += n; else meter.cache += n;
    meter.last.push({ label, server, n });
    if (meter.last.length > 60) meter.last.shift();
  }
  const qName = q => { try { const p = (q._query || q).path; return p ? p.segments.join('/') : (q.path || ''); } catch (e) { return ''; } };
  function meterWrap() {
    const gd = F.getDocs, g1 = F.getDoc, gc = F.getDocsFromCache, cnt = F.getCountFromServer;
    F.getDocs = async q => { const s = await gd(q); s.metadata.fromCache ? meterAdd(qName(q), false, s.size) : meterAdd(qName(q), true, Math.max(1, s.size)); return s; };
    F.getDoc = async r => { const s = await g1(r); meterAdd(r.path, !s.metadata.fromCache, 1); return s; };
    F.getDocsFromCache = async q => { const s = await gc(q); meterAdd(qName(q), false, s.size); return s; };
    if (cnt) F.getCountFromServer = async q => { const s = await cnt(q); meterAdd('count ' + qName(q), true, Math.max(1, Math.ceil(s.data().count / 1000))); return s; };
  }
  function meterReport(tag) {
    const r = { tag, server: meter.server, cache: meter.cache };
    console.info(`[읽기 계측] ${tag}: 서버 ${r.server}건(요금) · 캐시 ${r.cache}건(무료)`, meter.last.slice());
    return r;
  }

  const sub = name => F.collection(db, ...ROOT, SUB[name]);
  const subDoc = (name, id) => F.doc(db, ...ROOT, SUB[name], String(id));
  const cfgDoc = id => F.doc(db, ...ROOT, 'config', id);
  const memberDoc = id => F.doc(db, 'members', String(id));
  const docRef = (table, id) => table === 'members' ? memberDoc(id) : subDoc(table, id);
  const now = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };
  const clean = o => { const r = {}; Object.keys(o || {}).forEach(k => { if (o[k] !== undefined && k !== 'ownerName') r[k] = o[k] == null ? '' : o[k]; }); return r; };
  const mail = () => (auth.currentUser && auth.currentUser.email || '').toLowerCase();

  /* ---------- 아이디·비밀번호 로그인 ----------
   * 아이디(한글 이름도 됨)를 UTF-8 16진수로 바꿔 내부 이메일을 만듭니다.  예) 김재원 → u ea b9 80 … @id.jangyujungang.github.io
   * 이 주소로는 메일이 가지 않습니다. 보안 규칙은 이 꼴의 주소 + appUsers 문서의 uid 가 맞아야 통과시킵니다. */
  const ID_DOMAIN = 'id.jangyujungang.github.io';
  const normId = id => String(id || '').normalize('NFC').replace(/\s+/g, '').toLowerCase();
  const idEmail = id => 'u' + Array.from(new TextEncoder().encode(normId(id))).map(b => b.toString(16).padStart(2, '0')).join('') + '@' + ID_DOMAIN;
  const isIdEmail = e => String(e || '').toLowerCase().endsWith('@' + ID_DOMAIN);
  const idOf = e => { const h = String(e || '').split('@')[0].slice(1); try { return new TextDecoder().decode(new Uint8Array(h.match(/../g).map(x => parseInt(x, 16)))); } catch (x) { return ''; } };
  function checkId(id) {
    const n = normId(id);
    if (!n) throw new Error('아이디를 적어 주세요.');
    if (new TextEncoder().encode(n).length > 30) throw new Error('아이디가 너무 깁니다. (한글 10자, 영문 30자까지)');
    return n;
  }
  function pwError(e) {
    const c = (e && e.code) || '';
    if (c.includes('invalid-credential') || c.includes('wrong-password') || c.includes('user-not-found') || c.includes('invalid-email')) return new Error('아이디 또는 비밀번호가 맞지 않습니다.');
    if (c.includes('too-many-requests')) return new Error('여러 번 틀려서 잠시 막혔습니다. 몇 분 뒤에 다시 해 주세요.');
    if (c.includes('operation-not-allowed')) return new Error('아이디·비밀번호 로그인이 아직 켜져 있지 않습니다. (파이어베이스 콘솔 → Authentication → 로그인 방법 → 이메일/비밀번호 사용 설정)');
    if (c.includes('email-already-in-use')) return new Error('이미 만든 아이디입니다. 다른 아이디를 정해 주세요. (예: 김재원2)');
    if (c.includes('weak-password')) return new Error('비밀번호는 6자 이상으로 정해 주세요.');
    if (c.includes('requires-recent-login')) return new Error('보안을 위해 다시 로그인한 뒤 바꿔 주세요.');
    return friendly(e);
  }
  async function signInId(id, password) {
    await load();
    const n = checkId(id);
    if (!password) throw new Error('비밀번호를 넣어 주세요.');
    try { await F.signInWithEmailAndPassword(auth, idEmail(n), password); }
    catch (e) { throw pwError(e); }
  }
  // 담임목사가 다른 분의 아이디를 만듦: 보조 앱으로 만들어서 지금 로그인(담임목사)은 그대로 둠
  async function createIdUser(id, password) {
    await load();
    const n = checkId(id);
    if (String(password || '').length < 6) throw new Error('처음 비밀번호는 6자 이상으로 정해 주세요.');
    const name = 'maker-' + Date.now();
    const app2 = F.initializeApp(CFG.FIREBASE, name);
    await appCheck(app2);
    const auth2 = F.getAuth(app2);
    try {
      try { await F.setPersistence(auth2, F.inMemoryPersistence); } catch (e) { /* 무시 */ }
      const cred = await F.createUserWithEmailAndPassword(auth2, idEmail(n), password);
      return { uid: cred.user.uid, email: idEmail(n), loginId: n };
    } catch (e) { throw pwError(e); }
    finally { try { await F.signOut(auth2); } catch (e) { /* 무시 */ } try { await F.deleteApp(app2); } catch (e) { /* 무시 */ } }
  }
  async function changeIdPassword(oldPw, newPw) {
    await load();
    const u = auth.currentUser;
    if (!u || !isIdEmail(u.email)) throw new Error('구글 계정으로 로그인하셨습니다. 비밀번호는 구글에서 바꿉니다.');
    if (String(newPw || '').length < 6) throw new Error('새 비밀번호는 6자 이상으로 정해 주세요.');
    try {
      await F.reauthenticateWithCredential(u, F.EmailAuthProvider.credential(u.email, oldPw));
      await F.updatePassword(u, newPw);
    } catch (e) { throw pwError(e); }
  }

  /* ---------- 사용자 권한 (appUsers) ---------- */
  const auRef = email => F.doc(db, 'appUsers', String(email).toLowerCase());
  let myAU;                                   // undefined: 아직 안 읽음 / null: 없음
  async function appUser() {
    if (myAU !== undefined) return myAU;
    try {
      const d = await F.getDoc(auRef(mail()));
      const r = d.exists() ? d.data() : null;
      myAU = r && r.active !== false && r.active !== '0' ? r : null;
    } catch (e) { myAU = null; }
    return myAU;
  }
  async function listAppUsers() {
    await load();
    const snap = await F.getDocs(F.collection(db, 'appUsers')).catch(e => { throw friendly(e); });
    return snap.docs.map(d => ({ ...d.data(), id: d.id, loginId: d.data().loginId || (isIdEmail(d.id) ? idOf(d.id) : '') }));
  }
  async function saveAppUser(email, row) {
    await load();
    const data = {
      name: String(row.name || '').trim(), memberId: String(row.memberId || ''), login: isIdEmail(email) ? 'id' : 'google',
      loginId: isIdEmail(email) ? (row.loginId || idOf(email)) : '', uid: String(row.uid || ''),
      gyojeok: ['staff', 'viewer'].includes(row.gyojeok) ? row.gyojeok : '',
      finance: ['clerk', 'manager'].includes(row.finance) ? row.finance : '',
      active: row.active !== false, updatedAt: now(), updatedBy: mail()
    };
    if (!data.name) throw new Error('이름을 적어 주세요.');
    await F.setDoc(auRef(email), data).catch(e => { throw friendly(e); });
    return { ...data, id: String(email).toLowerCase() };
  }

  function friendly(e) {
    const c = (e && e.code) || '';
    if (c.includes('permission-denied')) return new Error('이 계정은 교적·재정 관리를 쓸 수 있도록 허락되어 있지 않습니다. 담임목사님께 ‘사용자 권한 관리’에 등록해 달라고 말씀해 주세요.');
    if (c.includes('unavailable')) return new Error('인터넷 연결을 확인해 주세요.');
    if (c.includes('unauthorized-domain')) return new Error('이 주소는 파이어베이스 로그인 허용 도메인에 없습니다. (Authentication → 설정 → 승인된 도메인)');
    if (c.includes('popup-closed') || c.includes('cancelled-popup')) return new Error('로그인 창이 닫혔습니다. 다시 눌러 주세요.');
    if (c.includes('popup-blocked')) return new Error('브라우저가 로그인 창을 막았습니다. 팝업을 허용한 뒤 다시 눌러 주세요.');
    // API 키의 웹사이트 제한에 로그인 중계 페이지(…firebaseapp.com)가 빠져 있으면 생기는 오류
    if (c.includes('requests-from-referer') || c.includes('api-key-not-valid') || c.includes('invalid-api-key') || /referer|requested action is invalid/i.test(e && e.message || ''))
      return new Error('구글 로그인 설정 문제입니다. 구글 클라우드 콘솔 → API 및 서비스 → 사용자 인증 정보 → 브라우저 키(API 키)의 웹사이트 제한에 https://' + (CFG.FIREBASE.authDomain || '프로젝트.firebaseapp.com') + '/* 를 추가해 주세요.');
    return e instanceof Error ? e : new Error(String(e));
  }

  /* ---------- 로그인 ---------- */
  async function ready() {
    await load();
    // 휴대폰에서 다른 방식(리디렉트)으로 로그인한 뒤 돌아왔을 때 생긴 오류는 로그인 화면에 보여 줌
    try { await F.getRedirectResult(auth); redirectError = ''; } catch (e) { redirectError = friendly(e).message; }
    await new Promise(res => { const off = F.onAuthStateChanged(auth, () => { off(); res(); }); });
    mark('로그인 확인');
    return auth.currentUser;
  }

  async function signIn() {
    await load();
    const p = new F.GoogleAuthProvider();
    p.setCustomParameters({ prompt: 'select_account' });
    try {
      await F.signInWithPopup(auth, p);
    } catch (e) {
      const c = e && e.code || '';
      if (c.includes('popup-blocked') || c.includes('operation-not-supported')) { await F.signInWithRedirect(auth, p); return; }
      throw friendly(e);
    }
  }

  async function signOut() { await load(); me = null; myAU = undefined; sheetsToken = null; await F.signOut(auth); await resetCache(); }

  /* ---------- 기기 캐시 비우기 (로그아웃·계정 바뀜) ----------
   * Firestore 기기 저장(IndexedDB)과 동기화 기록(gj_sync:…)을 지움. 다른 창이 열려 있어 못 지우면 다음 시작 때 지움. */
  async function resetCache() {
    Object.keys(localStorage).filter(k => /^gj_(sync|finonly):/.test(k)).forEach(lsDel);
    lsDel('gj_cache_uid');
    known.clear();
    try { await F.terminate(db); } catch (e) { /* 무시 */ }
    try { await F.clearIndexedDbPersistence(db); } catch (e) { lsSet('gj_cache_dirty', '1'); }
    await makeDb();
  }
  // 이 기기에서 다른 계정으로 들어왔으면 앞사람의 캐시를 먼저 비움
  async function checkCacheOwner() {
    const uid = auth.currentUser ? auth.currentUser.uid : '';
    const prev = lsGet('gj_cache_uid');
    if (prev && prev !== uid) await resetCache();
    if (uid) lsSet('gj_cache_uid', uid);
  }

  // 내 이름·권한 정하기. 담임(관리자)은 처음 들어온 허락된 계정이 등록합니다.
  let ownerInfo = null;                       // 담임목사 이메일·이름 (메모·심방 작성자 이름 표시용)
  async function whoami() {
    const email = mail();
    const foKey = 'gj_finonly:' + (auth.currentUser ? auth.currentUser.uid : '');
    const fo = Number(lsGet(foKey) || 0);
    if (fo && Date.now() - fo < 7 * 864e5) {          // 지난번에 교적이 막혔던 계정: 7일 동안은 바로 재정으로
      const au0 = await appUser();
      if (!au0 || !au0.gyojeok) throw Object.assign(new Error('재정 전용 계정'), { code: 'permission-denied' });
    }
    let owner;
    try { owner = await F.getDoc(cfgDoc('owner')); lsDel(foKey); }
    catch (e) { if ((e && e.code || '').includes('permission')) lsSet(foKey, String(Date.now())); throw friendly(e); }
    if (!owner.exists()) return { email, needsSetup: true };
    const o = owner.data();
    ownerInfo = { email: (o.email || '').toLowerCase(), name: o.name || '담임목사' };
    if ((o.email || '').toLowerCase() === email) return { id: email, email, name: o.name || '담임목사', role: 'admin' };
    const au = await appUser();
    if (au && au.gyojeok) return { id: email, email, name: au.name || email, role: au.gyojeok === 'staff' ? 'staff' : 'viewer', idLogin: isIdEmail(email) };
    const s = await F.getDoc(subDoc('staff', email));
    if (!s.exists()) return { id: email, email, name: auth.currentUser.displayName || email, role: 'viewer', unregistered: true };
    const d = s.data();
    if (d.active === '0') throw new Error('사용이 중지된 계정입니다. 관리자에게 문의해 주세요.');
    return { id: email, email, name: d.name || email, role: d.role || 'viewer' };
  }

  async function claimOwner(name) {
    await load();
    const email = mail();
    const ref = cfgDoc('owner');
    await F.runTransaction(db, async t => {
      const cur = await t.get(ref);
      if (cur.exists()) throw new Error('이미 관리자가 등록되어 있습니다.');
      t.set(ref, { email, name: name || '담임목사', at: now() });
      t.set(subDoc('staff', email), { email, name: name || '담임목사', role: 'admin', active: '1', updated: F.serverTimestamp() });
    }).catch(e => { throw friendly(e); });
  }

  /* ---------- 읽기 ---------- */
  const isTs = v => v && typeof v.toMillis === 'function';
  const tsText = v => { const d = v.toDate(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };
  const plain = (data, id) => { const o = { ...data, id }; ['updated', 'updatedAt'].forEach(k => { if (isTs(o[k])) o[k] = tsText(o[k]); }); return o; };
  const rows = snap => snap.docs.map(d => plain(d.data(), d.id));

  /* ---------- 동기화: 기기 캐시 + 바뀐 것만 ----------
   * 하루 첫 열기(또는 [새로 불러오기], 캐시가 비었을 때)는 서버에서 전체를 받음.
   * 그 뒤에는 기기 캐시에서 꺼내고, 서버에는 '수정 시각(서버 시계) ≥ 마지막으로 본 시각 − 5분'인 문서만 물음.
   * 다른 기기에서 지운 문서는 members/_gyojeok/deleted 의 지움 표시로 알아냄(교적 쪽만; 재정 명단은 지우지 않음).
   * 돌려주는 값: [{...data, id}] (수정 시각은 Timestamp 그대로) */
  const ymdNow = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const OVERLAP = 5 * 60 * 1000;
  const syncKey = name => 'gj_sync:' + (auth.currentUser ? auth.currentUser.uid : '') + ':' + name;
  const syncLog = [];
  function maxTs(list, field, start) { let t = start || 0; list.forEach(x => { if (isTs(x[field])) t = Math.max(t, x[field].toMillis()); }); return t; }
  async function syncCol(name, col, field, { force = false, tombs = null } = {}) {
    let st0 = null; try { st0 = JSON.parse(lsGet(syncKey(name))); } catch (e) { st0 = null; }
    let mode = force ? 'full' : !st0 || st0.day !== ymdNow() ? 'full' : 'delta', list = null;
    if (mode === 'delta') {
      try {
        const cached = await F.getDocsFromCache(col);
        if (cached.size < Math.floor((st0.n || 0) * 0.9)) mode = 'full';          // 브라우저가 캐시를 지웠음
        else {
          const since = F.Timestamp.fromMillis(Math.max(0, (st0.last || 0) - OVERLAP));
          const ch = await F.getDocs(F.query(col, F.where(field, '>=', since)));
          const map = new Map(cached.docs.map(d => [d.id, d.data()]));
          ch.docs.forEach(d => map.set(d.id, d.data()));
          (tombs || []).forEach(t => {                                            // 다른 기기에서 지운 것
            const cur = map.get(t.id);
            if (cur && (!isTs(cur[field]) || cur[field].toMillis() <= t.at)) map.delete(t.id);
          });
          list = [...map].map(([id, data]) => ({ ...data, id }));
          syncLog.push({ name, mode, cache: cached.size, changed: ch.size });
        }
      } catch (e) { mode = 'full'; }
    }
    if (mode === 'full') {
      const snap = await F.getDocs(col);
      list = snap.docs.map(d => ({ ...d.data(), id: d.id }));
      syncLog.push({ name, mode, server: snap.size });
    }
    mark(`${name}: ${mode === 'full' ? '전체 받음 ' + list.length + '건' : '바뀐 것만'}`);
    const last = maxTs(list, field, mode === 'full' ? 0 : st0.last);
    lsSet(syncKey(name), JSON.stringify({ day: mode === 'full' ? ymdNow() : st0.day, last, n: list.length }));
    return list;
  }
  // 지움 표시: 교적 문서를 지울 때 같은 묶음으로 남김 → 다른 기기가 '바뀐 것만' 물을 때 알아챔
  const tombRef = (table, id) => F.doc(db, ...ROOT, 'deleted', table + '__' + id);
  async function readTombs(force) {
    const list = await syncCol('deleted', F.collection(db, ...ROOT, 'deleted'), 'updated', { force });
    const by = {};
    list.forEach(t => { if (t.table && t.rid) (by[t.table] = by[t.table] || []).push({ id: t.rid, at: isTs(t.updated) ? t.updated.toMillis() : 0 }); });
    return by;
  }

  // 재정 권한: financeRoles/{내 이메일} (규칙상 자기 문서만 읽을 수 있음)
  async function finRole() {
    const au = await appUser();
    if (au && au.finance) return { role: au.finance === 'manager' ? 'manager' : 'clerk', name: au.name || '' };
    try {
      const d = await F.getDoc(F.doc(db, 'financeRoles', mail()));
      if (!d.exists()) return null;
      const r = d.data();
      return r.active === false || r.active === '0' ? null : { role: r.role === 'manager' ? 'manager' : 'clerk', name: r.name || '' };
    } catch (e) { return null; }
  }

  let openStats = null;
  async function bootstrap(force) {
    await checkCacheOwner();
    try { me = await whoami(); mark('권한 확인(whoami)'); }
    catch (e) {
      // 교적(members)이 규칙에 막힌 계정 → 재정 권한이 있으면 재정만
      const r = await finRole();
      if (!r) throw e;
      me = { id: mail(), email: mail(), name: r.name || (auth.currentUser.displayName || (isIdEmail(mail()) ? idOf(mail()) : mail())), role: 'finance', finRole: r.role, financeOnly: true, idLogin: isIdEmail(mail()) };
      meterReport('재정 전용 계정 열기');
      return { me };
    }
    if (me.needsSetup) return { me };
    if (me.role === 'admin') me.finRole = 'owner';            // 담임목사(교적 관리자) = 재정 관리자
    else { const r = await finRole(); if (r) me.finRole = r.role; }
    mark('재정 권한(finRole)');
    const admin = me.role === 'admin';
    let mem, hh, vis, nts, st, staff;
    try {
      const tombs = await readTombs(force);
      mark('지움 표시(readTombs)');
      [mem, hh, vis, nts, st, staff] = await Promise.all([
        syncCol('members', F.collection(db, 'members'), 'updated', { force, tombs: tombs.members }).then(l => l.map(d => plain(d, d.id))),
        syncCol('households', sub('households'), 'updated', { force, tombs: tombs.households }).then(l => l.map(d => plain(d, d.id))),
        // 심방·메모: 교적을 쓰는 분(담임목사·교역자)이 모두 같이 봄 — 캐시 + 바뀐 것만
        syncCol('visits', sub('visits'), 'updated', { force, tombs: tombs.visits }).then(l => l.map(d => plain(d, d.id))),
        syncCol('notes', sub('notes'), 'updated', { force, tombs: tombs.notes }).then(l => l.map(d => plain(d, d.id))),
        F.getDoc(cfgDoc('settings')),
        F.getDocs(sub('staff')).then(rows)
      ]);
    } catch (e) { throw friendly(e); }
    const users = staff.map(u => ({ id: u.email || u.id, loginId: u.email || u.id, name: u.name, role: u.role, active: u.active || '1' }));
    const names = {}; users.forEach(u => { names[u.id] = u.name; });
    if (ownerInfo && !names[ownerInfo.email]) names[ownerInfo.email] = ownerInfo.name;
    const withName = r => ({ ...r, ownerName: names[(r.owner || '').toLowerCase()] || r.authorName || '' });
    meterReport(force ? '교적 새로 불러오기(전체)' : '교적 열기');
    mark('자료 다 받음');
    let pb = 0, pn = 0; mem.forEach(m => { if (m.photo) { pn++; pb += String(m.photo).length; } });
    openStats = { members: mem.length, photoN: pn, photoKB: Math.round(pb / 1024), full: syncLog.slice(-5).some(x => x.name === 'members' && x.mode === 'full') };
    return {
      me,
      settings: st.exists() ? st.data() : {},
      members: mem.filter(m => !m.id.startsWith('_')).map(m => { remember(m); return { ...m, memberId: m.memberId || m.id }; }),
      households: hh,
      visits: vis.map(withName),
      notes: nts.map(withName),
      users: admin ? users : []
    };
  }

  /* ---------- 백업: members 보관함 전체(사진 포함)를 이 기기에 파일로 내려받기 (관리자) ----------
   * 서버에서 직접 읽음(캐시 안 씀). 서버에 아무것도 쓰지 않음. 수정 시각(Timestamp)은 {"_ts": 밀리초}로 적음. */
  async function backup(onStep) {
    await load();
    if (!me) me = await whoami();
    if (me.role !== 'admin') throw new Error('관리자만 백업할 수 있습니다.');
    const enc = v => isTs(v) ? { _ts: v.toMillis() } : Array.isArray(v) ? v.map(enc) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) : v;
    const take = async (label, ref) => { onStep && onStep(label + ' 읽는 중…'); const sn = await F.getDocsFromServer(ref); return sn.docs.map(d => ({ id: d.id, data: enc(d.data()) })); };
    const out = { kind: 'gyojeok-members-backup', version: 1, at: new Date().toISOString(), by: me.email, project: CFG.FIREBASE.projectId, parts: {} };
    out.parts.members = await take('교인(사진 포함)', F.collection(db, 'members'));
    for (const sb of ['households', 'visits', 'notes', 'staff', 'config', 'deleted']) out.parts['_gyojeok/' + sb] = await take(sb, F.collection(db, ...ROOT, sb));
    const counts = Object.fromEntries(Object.entries(out.parts).map(([k, v]) => [k, v.length]));
    const photos = out.parts.members.filter(d => d.data.photo).length;
    out.counts = counts; out.photos = photos;
    const text = JSON.stringify(out);
    const p2 = n => String(n).padStart(2, '0'), d = new Date();
    const name = `gyojeok-backup-members-${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}.json`;
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return { name, counts, photos, mb: Math.round(text.length / 1048576 * 10) / 10 };
  }

  /* ---------- 교인 앱용 사본 (memberCards) ----------
   * 문서 ID = SHA-256(hex)( NFC 정규화·공백 제거한 이름 + "|" + 본인 휴대폰 뒤 4자리 )
   * 필드는 name, photo(가로 150px·20KB 안팎), mokjang(목장 이름), updatedAt. 전화·주소·세대·메모는 넣지 않음.
   * 이탈·전출·별세인 분은 사본을 두지 않음(교인 앱 첫 로그인 확인에 쓰이므로).
   * 규칙이 아직 mokjang 을 허락하지 않으면 name·photo·updatedAt 셋만 씀.
   * members 문서는 고치지 않음. 규칙이 아직 없어 거절되면 교인 저장은 그대로 두고 경고만 돌려줌.
   */
  const known = new Map();                 // memberId → { name, phone, status, group, photoSig } (사본 바뀜 판단용)
  const GONE = ['이탈', '전출', '별세'];
  let cardsBasic = false;                  // true: 규칙이 mokjang 칸을 아직 받지 않음 → 세 칸만 씀
  const cardRef = id => F.doc(db, 'memberCards', id);
  const cardName = n => String(n || '').normalize('NFC').replace(/\s+/g, '');
  const tail4 = p => { const d = String(p || '').replace(/\D/g, ''); return d.length >= 4 ? d.slice(-4) : ''; };
  const sig = p => p ? p.length + ':' + p.slice(-24) : '';
  const shaCache = new Map();
  async function sha256hex(t) {
    if (shaCache.has(t)) return shaCache.get(t);
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
    const hex = Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    shaCache.set(t, hex);
    return hex;
  }
  async function cardId(m) {
    if (GONE.includes(m.status)) return '';            // 떠난 분은 사본 없음
    const n = cardName(m.name), t = tail4(m.phone);   // 본인 휴대폰(phone)만, 집전화·세대 번호는 쓰지 않음
    return n && t ? sha256hex(n + '|' + t) : '';
  }
  // 교적 사진(약 300px)을 가로 150px 안팎·20KB 안팎으로 다시 줄이기
  function smallPhoto(src) {
    if (!src || !/^data:image\//.test(src)) return Promise.resolve('');
    return new Promise(res => {
      const img = new Image();
      img.onload = () => {
        const sc = Math.min(1, 150 / img.naturalWidth);
        const w = Math.max(1, Math.round(img.naturalWidth * sc)), h = Math.max(1, Math.round(img.naturalHeight * sc));
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h);
        let q = 0.82, out = c.toDataURL('image/jpeg', q);
        while (out.length * 0.75 > 20500 && q > 0.3) { q -= 0.08; out = c.toDataURL('image/jpeg', q); }
        res(out);
      };
      img.onerror = () => res('');
      img.src = src;
    });
  }
  const cardData = async m => {
    const d = { name: String(m.name || '').trim(), photo: await smallPhoto(m.photo), updatedAt: new Date().toISOString() };
    if (!cardsBasic) d.mokjang = String(m.group || '').trim().slice(0, 40);
    return d;
  };
  const basicOf = d => { const { mokjang, ...rest } = d; return rest; };
  const remember = m => known.set(m.id, { name: m.name || '', phone: m.phone || '', status: m.status || '', group: m.group || '', photoSig: sig(m.photo),
    householdId: m.householdId || '', relation: m.relation || '', legacyId: String(m.legacyId || ''), birth: m.birth || '' });
  const denied = e => (e && e.code || '').includes('permission');
  // 사본 묶음 쓰기: mokjang 칸이 규칙에 막히면 세 칸으로 한 번 더
  async function writeCards(list) {            // list: [{ ref, data } | { ref, del:true }]
    const go = async basic => {
      for (let i = 0; i < list.length; i += 300) {
        const b = F.writeBatch(db);
        list.slice(i, i + 300).forEach(w => w.del ? b.delete(w.ref) : b.set(w.ref, basic ? basicOf(w.data) : w.data));
        await b.commit();
      }
    };
    try { await go(cardsBasic); }
    catch (e) {
      if (!denied(e) || cardsBasic || !list.some(w => w.data && 'mokjang' in w.data)) throw e;
      await go(true);                          // 세 칸으로는 됨 → 규칙이 아직 예전 것
      cardsBasic = true;
    }
  }

  // 교인 저장·삭제 뒤 사본 맞추기 (실패해도 교인 저장은 되돌리지 않음)
  async function syncCards(upserts, removedIds) {
    const writes = [], warn = [];
    const othersWith = async (id, exceptId) => {
      for (const [mid, v] of known) { if (mid !== exceptId && (await cardId(v)) === id) return true; }
      return false;
    };
    for (const id of removedIds) {
      const old = known.get(id);
      known.delete(id);
      const oid = old ? await cardId(old) : '';
      if (oid && !(await othersWith(oid, id))) writes.push({ ref: cardRef(oid), del: true });
    }
    for (const m of upserts) {
      const old = known.get(m.id);
      const [oid, nid] = [old ? await cardId(old) : '', await cardId(m)];
      const same = old && oid === nid && old.name === (m.name || '') && old.photoSig === sig(m.photo) && old.group === (m.group || '');   // 떠난 분이 되면 ID 가 '' 로 바뀌어 위에서 걸림
      remember(m);
      if (same) continue;                                     // 이름·번호·사진이 그대로면 사본도 그대로
      if (oid && oid !== nid && !(await othersWith(oid, m.id))) writes.push({ ref: cardRef(oid), del: true });
      if (!nid) continue;                                     // 휴대폰 4자리 없음·떠난 분 → 사본 없음
      if (await othersWith(nid, m.id)) { warn.push(`${m.name}: 이름·번호 뒤 4자리가 같은 분이 있어 교인 앱용 사본을 만들지 않았습니다.`); continue; }
      writes.push({ ref: cardRef(nid), data: await cardData(m), plain: true });
    }
    if (!writes.length) return warn;
    try { await writeCards(writes); }
    catch (e) {
      warn.push('교인 앱용 사본은 저장하지 못했습니다' + (denied(e) ? ' (memberCards 보안 규칙이 아직 없습니다)' : ': ' + e.message));
    }
    return warn;
  }

  // 등록된 교인 전체의 사본을 한 번에 만들기
  async function buildAllCards(onProgress) {
    if (!me) me = await whoami();
    if (me.role !== 'admin') throw new Error('관리자만 할 수 있습니다.');
    const snap = await F.getDocs(F.collection(db, 'members')).catch(e => { throw friendly(e); });
    const all = rows(snap).filter(m => !m.id.startsWith('_'));
    all.forEach(remember);
    const skipped = [], byId = new Map(), gone = [];
    let goneN = 0;
    for (const m of all) {
      if (GONE.includes(m.status)) {           // 떠난 분: 예전에 만든 사본이 있으면 지움
        goneN++;
        const n = cardName(m.name), t = tail4(m.phone);
        if (n && t) gone.push(await sha256hex(n + '|' + t));
        continue;
      }
      const d = String(m.phone || '').replace(/\D/g, '');
      if (d.length < 4) { skipped.push({ name: m.name || '(이름 없음)', reason: d ? '휴대폰 번호가 4자리 미만' : '휴대폰 번호 없음', status: m.status || '' }); continue; }
      const id = await cardId(m);
      if (!id) { skipped.push({ name: m.name || '(이름 없음)', reason: '이름 없음', status: m.status || '' }); continue; }
      (byId.get(id) || byId.set(id, []).get(id)).push(m);
    }
    const dups = [], todo = [];
    byId.forEach((list, id) => { if (list.length > 1) dups.push(list.map(m => ({ name: m.name, status: m.status || '' }))); else todo.push([id, list[0]]); });
    let made = 0;
    const fail = e => { throw denied(e) ? new Error('memberCards 보안 규칙이 아직 없어서 사본을 만들 수 없습니다. 규칙을 먼저 게시해 주세요.') : friendly(e); };
    for (let i = 0; i < todo.length; i += 100) {
      const part = todo.slice(i, i + 100);
      const list = [];
      for (const [id, m] of part) list.push({ ref: cardRef(id), data: await cardData(m) });
      await writeCards(list).catch(fail);
      made += part.length;
      onProgress && onProgress(made, todo.length);
    }
    const live = new Set(byId.keys());             // 지금 교적에 있는 분과 겹치는 ID 는 지우지 않음
    const del = [...new Set(gone)].filter(id => !live.has(id));
    if (del.length) await writeCards(del.map(id => ({ ref: cardRef(id), del: true }))).catch(fail);
    return { total: all.length, made, skipped, dups, gone: goneN, removed: del.length, withMokjang: !cardsBasic };
  }

  /* ---------- 재정용 교인 명단 (financeDirectory) ----------
   * 문서 ID = memberId. 칸: name, householdId, headName(세대주 이름 — 동명이인 구별), relation, legacyId, active, updatedAt
   * 생년월일·전화·주소·직분·메모·사진은 넣지 않음. 교인을 지워도 교인 명단는 active:false 로 남김(예전 재정 기록의 이름 유지).
   */
  const dirRef = id => F.doc(db, 'financeDirectory', String(id));
  const REL_ORDER = ['세대주', '배우자', '자녀', '부모', '형제자매', '손자녀', '기타'];
  const relRank = r => { const i = REL_ORDER.indexOf(r); return i < 0 ? 99 : i; };
  function headNameOf(hid, pool) {
    if (!hid) return '';
    const fam = [...pool.values()].filter(v => v.householdId === hid);
    fam.sort((a, b) => relRank(a.relation) - relRank(b.relation) || String(a.birth || '').localeCompare(String(b.birth || '')));
    return fam[0] ? String(fam[0].name || '').trim() : '';
  }
  const dirData = (v, pool, gone) => ({
    name: String(v.name || '').trim(),
    householdId: v.householdId || '',
    headName: headNameOf(v.householdId, pool),
    relation: v.relation || '',
    legacyId: String(v.legacyId || ''),
    active: !gone && !GONE.includes(v.status),
    updatedAt: F.serverTimestamp()
  });
  const dirSig = d => [d.name, d.householdId, d.headName, d.relation, d.legacyId, d.active].join('|');
  const denied2 = e => (e && e.code || '').includes('permission');

  // 교인 저장·삭제 뒤: 바뀐 분 + 같은 세대 식구(세대주 이름이 바뀔 수 있으므로)의 교인 명단를 맞춤
  async function syncDirectory(before, removedIds) {
    const hids = new Set();
    const ids = new Set();
    before.forEach((old, id) => { ids.add(id); if (old) hids.add(old.householdId); const now = known.get(id); if (now) hids.add(now.householdId); });
    removedIds.forEach(id => ids.add(id));
    known.forEach((v, id) => { if (hids.has(v.householdId)) ids.add(id); });
    // 바뀌기 전 상태(before 로 되돌린 known)
    const prev = new Map(known);
    before.forEach((old, id) => { if (old) prev.set(id, old); else prev.delete(id); });
    const writes = [];
    ids.forEach(id => {
      const now = known.get(id), was = prev.get(id);
      if (!now && !was) return;
      const nd = now ? dirData(now, known, false) : dirData(was, prev, true);     // 지운 분: active:false 로 남김
      const od = was ? dirData(was, prev, false) : null;
      if (od && dirSig(od) === dirSig(nd)) return;
      writes.push({ ref: dirRef(id), data: nd });
    });
    if (!writes.length) return '';
    try {
      for (let i = 0; i < writes.length; i += 400) {
        const b = F.writeBatch(db);
        writes.slice(i, i + 400).forEach(w => b.set(w.ref, w.data));
        await b.commit();
      }
      return '';
    } catch (e) {
      return '재정용 교인 명단는 저장하지 못했습니다' + (denied2(e) ? ' (financeDirectory 보안 규칙이 아직 없습니다)' : ': ' + e.message);
    }
  }

  async function buildDirectory(onProgress) {
    if (!me) me = await whoami();
    if (me.role !== 'admin') throw new Error('관리자만 할 수 있습니다.');
    const snap = await F.getDocs(F.collection(db, 'members')).catch(e => { throw friendly(e); });
    const all = rows(snap).filter(m => !m.id.startsWith('_'));
    all.forEach(remember);
    const pool = new Map(all.map(m => [m.id, known.get(m.id)]));
    let done = 0;
    for (let i = 0; i < all.length; i += 400) {
      const part = all.slice(i, i + 400);
      const b = F.writeBatch(db);
      part.forEach(m => b.set(dirRef(m.id), dirData(known.get(m.id), pool, false)));
      await b.commit().catch(e => { throw denied2(e) ? new Error('financeDirectory 보안 규칙이 아직 없어서 교인 명단을 만들 수 없습니다. 규칙을 먼저 게시해 주세요.') : friendly(e); });
      done += part.length;
      onProgress && onProgress(done, all.length);
    }
    return { total: all.length, active: all.filter(m => !GONE.includes(m.status)).length, withLegacy: all.filter(m => String(m.legacyId || '')).length };
  }

  /* ---------- 쓰기 ---------- */
  async function commit(writes) {
    for (let i = 0; i < writes.length; i += 400) {
      const b = F.writeBatch(db);
      writes.slice(i, i + 400).forEach(w => w.del ? b.delete(w.ref) : b.set(w.ref, w.data, { merge: true }));
      await b.commit().catch(e => { throw friendly(e); });
    }
  }

  async function batch(ops) {
    if (!me) me = await whoami();
    const can = me.role === 'admin' || me.role === 'staff';
    const out = { households: [], members: [], visits: [], notes: [] };
    const writes = [];
    ops.forEach(op => {
      if (!SUB[op.table] && op.table !== 'members') throw new Error('이 표는 바꿀 수 없습니다: ' + op.table);
      if ((op.table === 'members' || op.table === 'households') && !can) throw new Error('이 일을 할 권한이 없습니다.');
      if (op.op === 'remove') {
        (op.ids || []).forEach(id => {
          writes.push({ ref: docRef(op.table, id), del: true });
          writes.push({ ref: tombRef(op.table, id), data: { table: op.table, rid: String(id), by: me.id, updated: F.serverTimestamp() } });
        });
      } else {
        (op.rows || []).forEach(r => {
          const row = clean({ ...r, updated: F.serverTimestamp() });
          if (op.table === 'members') row.memberId = row.memberId || row.id;   // 바뀌지 않는 고유 번호
          if (op.table === 'visits' || op.table === 'notes') {
            const o = (row.owner || '').toLowerCase();
            row.owner = !o || o === 'owner' ? me.id : o;
            if (row.owner === me.id) row.authorName = me.name || '';      // 같이 보는 분께 작성자 이름 표시
          }
          writes.push({ ref: docRef(op.table, row.id), data: row });
          out[op.table].push({ ...row, updated: now() });                    // 화면에는 글자로
        });
      }
    });
    await commit(writes);
    const memUp = out.members, memDel = ops.filter(o => o.op === 'remove' && o.table === 'members').flatMap(o => o.ids || []);
    if (memUp.length || memDel.length) {
      const before = new Map();
      memUp.forEach(m => before.set(m.id, known.get(m.id) ? { ...known.get(m.id) } : null));
      memDel.forEach(id => before.set(id, known.get(id) ? { ...known.get(id) } : null));
      out.cardWarn = (await syncCards(memUp, memDel)).join('\n');     // 여기서 known 이 새 값으로 바뀜
      out.dirWarn = await syncDirectory(before, memDel);
    }
    return out;
  }

  async function saveSettings(s) {
    if (!me) me = await whoami();
    if (me.role !== 'admin') throw new Error('이 일을 할 권한이 없습니다.');
    const ref = cfgDoc('settings');
    await F.setDoc(ref, clean(s), { merge: true }).catch(e => { throw friendly(e); });
    const d = await F.getDoc(ref);
    return d.data();
  }

  async function saveUser(u) {
    if (!me) me = await whoami();
    if (me.role !== 'admin') throw new Error('이 일을 할 권한이 없습니다.');
    const email = String(u.loginId || '').trim().toLowerCase();
    if (!u.name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('이름과 구글 이메일 주소를 정확히 적어 주세요.');
    const row = { email, name: String(u.name).trim(), role: ['admin', 'staff', 'viewer'].includes(u.role) ? u.role : 'staff', active: u.active === '0' ? '0' : '1', updated: F.serverTimestamp() };
    const writes = [{ ref: subDoc('staff', email), data: row }];
    if (u.id && u.id !== email) writes.push({ ref: subDoc('staff', u.id), del: true });
    await commit(writes);
    return { id: email, loginId: email, name: row.name, role: row.role, active: row.active };
  }

  /* ---------- 목장 편성 시트 읽기 (구글 시트 읽기 권한을 한 번 더 받음) ---------- */
  async function sheetsAccess() {
    if (sheetsToken && Date.now() - sheetsTokenAt < 50 * 60 * 1000) return sheetsToken;
    const p = new F.GoogleAuthProvider();
    p.addScope(SHEETS_SCOPE);
    p.setCustomParameters({ login_hint: mail() });
    const res = await F.reauthenticateWithPopup(auth.currentUser, p).catch(e => { throw friendly(e); });
    const cred = F.GoogleAuthProvider.credentialFromResult(res);
    if (!cred || !cred.accessToken) throw new Error('구글 시트 읽기 권한을 받지 못했습니다.');
    sheetsToken = cred.accessToken; sheetsTokenAt = Date.now();
    return sheetsToken;
  }

  async function mokjangPull(settings) {
    const m = String(settings.mokjangSheet || '').match(/\/d\/([a-zA-Z0-9_-]{20,})/);
    const id = m ? m[1] : String(settings.mokjangSheet || '').trim();
    if (!id) throw new Error('설정에서 목장 편성 시트 주소를 먼저 넣어 주세요.');
    const token = await sheetsAccess();
    const base = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(id)}`;
    const get = async url => {
      const r = await fetch(url, { headers: { Authorization: 'Bearer ' + token } });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        if (r.status === 403 && /disabled|not been used/i.test(JSON.stringify(j))) throw new Error('구글 클라우드에서 "Google Sheets API"를 켜야 합니다. (파이어베이스 프로젝트와 같은 프로젝트)');
        if (r.status === 404) throw new Error('목장 편성 시트를 찾을 수 없습니다. 주소를 확인해 주세요.');
        throw new Error('목장 편성 시트를 읽지 못했습니다: ' + ((j.error && j.error.message) || r.status));
      }
      return j;
    };
    const meta = await get(`${base}?fields=properties.title`);
    const vals = await get(`${base}/values:batchGet?ranges=${encodeURIComponent('목장')}&ranges=${encodeURIComponent('목장원')}&valueRenderOption=FORMATTED_VALUE`);
    const table = i => {
      const v = (vals.valueRanges[i] && vals.valueRanges[i].values) || [];
      const h = v[0] || [];
      return v.slice(1).filter(r => r.some(x => String(x).trim())).map(r => { const o = {}; h.forEach((k, j) => { o[k] = r[j] == null ? '' : String(r[j]); }); return o; });
    };
    return {
      title: meta.properties.title,
      at: now(),
      groups: table(0).map(r => ({ order: r['순서'] || '', name: r['목장'] || '', leader: r['목자'] || '' })).filter(g => g.name),
      members: table(1).map(r => ({ id: r['ID'] || '', name: r['이름'] || '', group: r['목장'] || '', kind: r['구분'] || '', phone: r['연락처'] || '', status: r['상태'] || '', removed: r['삭제일'] || '', reason: [r['삭제사유'], r['삭제메모']].filter(Boolean).join(' · ') })).filter(x => x.name)
    };
  }

  /* ---------- 교인 앱 QR 출석 시트 읽기 (읽기만) ----------
   * '출석' 탭의 칸 제목으로 찾음: 날짜(없으면 타임스탬프) · 성명 · 소속 목장 · 연락처 뒷자리 · 예배 구분
   * 최근 1년치만 돌려줌. 탭이 없거나 비어 있어도 오류 없이 빈 목록.
   */
  async function attendPull(settings) {
    const raw = String(settings.attendSheet || '');
    const m = raw.match(/\/d\/([a-zA-Z0-9_-]{20,})/);
    const id = m ? m[1] : raw.trim();
    if (!id) throw new Error('설정에서 교인 앱 출석 시트 주소를 먼저 넣어 주세요.');
    const token = await sheetsAccess();
    const base = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(id)}`;
    const get = async url => {
      const r = await fetch(url, { headers: { Authorization: 'Bearer ' + token } });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        if (r.status === 403 && /disabled|not been used/i.test(JSON.stringify(j))) throw new Error('구글 클라우드에서 "Google Sheets API"를 켜야 합니다. (파이어베이스 프로젝트와 같은 프로젝트)');
        if (r.status === 404) throw new Error('출석 시트를 찾을 수 없습니다. 주소를 확인해 주세요.');
        if (r.status === 400 && /parse range|Unable to parse/i.test(JSON.stringify(j))) return null;   // '출석' 탭 없음
        throw new Error('출석 시트를 읽지 못했습니다: ' + ((j.error && j.error.message) || r.status));
      }
      return j;
    };
    const tab = String(settings.attendTab || '출석').trim() || '출석';
    const j = await get(`${base}/values/${encodeURIComponent(tab)}?valueRenderOption=FORMATTED_VALUE`);
    const v = (j && j.values) || [];
    const head = (v[0] || []).map(x => String(x).replace(/\s+/g, ''));
    const col = (...names) => { for (const n of names) { const i = head.indexOf(n); if (i >= 0) return i; } return -1; };
    const c = { date: col('날짜', '출석일'), ts: col('타임스탬프'), name: col('성명', '이름'), mok: col('소속목장', '목장'), p4: col('연락처뒷자리', '전화뒷자리', '뒷자리'), kind: col('예배구분', '예배') };
    const ymd = x => { const t = String(x || '').match(/(\d{4})\D{1,3}(\d{1,2})\D{1,3}(\d{1,2})/); return t ? `${t[1]}-${t[2].padStart(2, '0')}-${t[3].padStart(2, '0')}` : ''; };
    const since = new Date(Date.now() - 370 * 864e5).toISOString().slice(0, 10);
    const at = (r, i) => i >= 0 && r[i] != null ? String(r[i]).trim() : '';
    const rows = c.name < 0 ? [] : v.slice(1).map(r => ({
      date: ymd(at(r, c.date)) || ymd(at(r, c.ts)),
      name: at(r, c.name),
      mokjang: at(r, c.mok),
      p4: at(r, c.p4).replace(/\D/g, '').slice(-4),
      kind: at(r, c.kind)
    })).filter(r => r.name && r.date && r.date >= since);
    return { at: now(), tab, found: !!j, columnsOk: c.name >= 0 && (c.date >= 0 || c.ts >= 0), rows };
  }

  /* ---------- 구글 시트(예전 교적부)에서 옮겨오기 ---------- */
  async function migrate({ url, password, onProgress }) {
    if (!me) me = await whoami();
    if (me.role !== 'admin') throw new Error('관리자만 옮길 수 있습니다.');
    const ask = async (action, extra) => {
      const r = await fetch(url, { method: 'POST', body: JSON.stringify(Object.assign({ action }, extra)) });
      const j = await r.json();
      if (!j.ok) throw new Error(j.error === 'AUTH' ? '예전 교적부 로그인이 풀렸습니다.' : j.error);
      return j.data;
    };
    onProgress && onProgress('예전 교적부(구글 시트)에 접속하는 중…');
    const { token } = await ask('login', { loginId: '', password });
    const d = await ask('bootstrap', { token });
    const own = o => { const x = String(o || '').toLowerCase(); return !x || x === 'owner' ? me.id : x; };
    const writes = [];
    (d.members || []).forEach(m => writes.push({ ref: memberDoc(m.id), data: clean({ ...m, memberId: m.id, updated: F.serverTimestamp() }) }));   // 목장·구역 등 칸 그대로
    (d.households || []).forEach(h => writes.push({ ref: subDoc('households', h.id), data: clean({ ...h, updated: F.serverTimestamp() }) }));
    (d.visits || []).forEach(v => writes.push({ ref: subDoc('visits', v.id), data: clean({ ...v, owner: own(v.owner), legacyOwner: v.owner || '', updated: F.serverTimestamp() }) }));
    (d.notes || []).forEach(n => writes.push({ ref: subDoc('notes', n.id), data: clean({ ...n, owner: own(n.owner), updated: F.serverTimestamp() }) }));
    if (d.settings) writes.push({ ref: cfgDoc('settings'), data: clean(d.settings) });
    onProgress && onProgress(`옮기는 중… (${writes.length}건)`);
    await commit(writes);
    try { await ask('logout', { token }); } catch (e) { /* 무시 */ }
    return { members: (d.members || []).length, households: (d.households || []).length, visits: (d.visits || []).length, notes: (d.notes || []).length };
  }

  /* ---------- 예전 구글 시트 서버에 부탁 (디모데 사진 받기) ---------- */
  let legacyToken = null;
  async function legacy(action, extra, password) {
    const url = CFG.LEGACY_API_URL;
    if (!url) throw new Error('예전 교적부 서버 주소가 없습니다.');
    const post = async body => { const r = await fetch(url, { method: 'POST', body: JSON.stringify(body) }); return r.json(); };
    if (!legacyToken) {
      if (!password) throw Object.assign(new Error('예전 교적부 비밀번호가 필요합니다.'), { needPassword: true });
      const j = await post({ action: 'login', loginId: '', password });
      if (!j.ok) throw new Error(j.error);
      legacyToken = j.data.token;
    }
    const j = await post(Object.assign({ action, token: legacyToken }, extra));
    if (!j.ok) { if (j.error === 'AUTH') legacyToken = null; throw new Error(j.error === 'AUTH' ? '예전 교적부 로그인이 풀렸습니다.' : j.error); }
    return j.data;
  }

  /* ---------- 교회 캘린더 중계 (Apps Script 웹 앱) ----------
   * 로그인 증표(ID 토큰)를 함께 보내면, 중계가 그 증표로 교적 권한을 확인한 뒤 교회 캘린더를 읽고 씀. */
  async function calRelay(url, action, payload) {
    await load();
    if (!auth.currentUser) throw new Error('로그인이 필요합니다.');
    const idToken = await auth.currentUser.getIdToken();
    let r;
    try { r = await fetch(url, { method: 'POST', body: JSON.stringify({ ...(payload || {}), action, idToken }) }); }
    catch (e) { throw new Error('교회 캘린더 중계에 연결하지 못했습니다. (주소·배포 설정 확인)'); }
    let j; try { j = await r.json(); } catch (e) { throw new Error('교회 캘린더 중계의 답을 읽지 못했습니다. (웹 앱 액세스: 모든 사용자 로 배포했는지 확인)'); }
    if (!j.ok) throw new Error(j.error || '교회 캘린더 중계 오류');
    return j.data;
  }

  /* ---------- 앱이 부르는 창구 ---------- */
  async function call(action, p = {}) {
    await load();
    if (!auth.currentUser) throw Object.assign(new Error('AUTH'), { auth: true });
    switch (action) {
      case 'bootstrap': return bootstrap(!!p.force);
      case 'batch': return batch(p.ops || []);
      case 'saveSettings': return saveSettings(p.settings || {});
      case 'saveUser': return saveUser(p.user || {});
      case 'mokjangPull': return mokjangPull(p.settings || {});
      case 'attendPull': return attendPull(p.settings || {});
      case 'geocode': return null;
      case 'logout': return signOut();
      case 'changePassword': return changeIdPassword(p.oldPassword, p.newPassword);
      default: throw new Error('알 수 없는 요청: ' + action);
    }
  }

  window.GyojeokFB = { ready, loginError: () => redirectError, signIn, signInId, signOut, claimOwner, call, migrate, legacy, buildAllCards, buildDirectory,
    idEmail, isIdEmail, idOf, normId, createIdUser, changeIdPassword, listAppUsers, saveAppUser, calRelay,
    isIdLogin: () => !!(auth && auth.currentUser && isIdEmail(auth.currentUser.email)),
    hasLegacyToken: () => !!legacyToken, email: () => auth && auth.currentUser && auth.currentUser.email,
    fs: async () => { await load(); return { F, get db() { return db; }, get email() { return mail(); } }; },   // 재정 화면(finance.js)이 쓰는 통로 (캐시를 비운 뒤에도 새 db 를 보게)
    // 재정용 교인 명단: 캐시 + 바뀐 것만 (force: 서버에서 전체)
    syncDir: async force => { await load(); return (await syncCol('dir', F.collection(db, 'financeDirectory'), 'updatedAt', { force })).map(d => plain(d, d.id)); },
    openDone: () => { if (!openStats) return; mark('화면 표시'); saveTiming(openStats); openStats = null; },
    timing: () => { try { return JSON.parse(localStorage.getItem('gj_timing') || '[]'); } catch (e) { return []; } },
    backup: (onStep) => backup(onStep),
    meter: () => ({ server: meter.server, cache: meter.cache, since: meter.since, log: syncLog.slice(-20) }),
    _meterReport: meterReport };   // 재정 화면(finance.js)이 쓰는 통로
})();
