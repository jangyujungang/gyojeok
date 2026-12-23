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
  function updateLastTiming() {
    try { const a = JSON.parse(localStorage.getItem('gj_timing') || '[]'); if (a[0]) { a[0].marks = marks.slice(); localStorage.setItem('gj_timing', JSON.stringify(a)); } } catch (e) { /* 무시 */ }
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
  const verEmail = (id, ver) => idEmail(normId(id) + (ver > 1 ? '~' + ver : ''));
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
    me = null; myAU = undefined; myAUFor = '';
    try { await F.signInWithEmailAndPassword(auth, idEmail(n), password); }
    catch (e) {
      // 카카오톡 등에서 비밀번호를 복사해 붙이면 앞뒤에 빈칸이 따라오는 일이 있음
      const t = String(password).trim();
      if (t !== password && t && (e && e.code || '').match(/invalid-credential|wrong-password/)) {
        try { await F.signInWithEmailAndPassword(auth, idEmail(n), t); return; } catch (e2) { throw pwError(e2); }
      }
      throw pwError(e);
    }
  }
  // 담임목사가 다른 분의 아이디를 만듦: 보조 앱으로 만들어서 지금 로그인(담임목사)은 그대로 둠
  async function createIdUser(id, password, ver = 1, after = null) {   // after(u): 계정을 만든 직후 할 일(권한 저장). 실패하면 계정을 되돌림    // ver: 전화번호부 전용(비밀번호를 새로 정한 횟수). 보통은 1
    await load();
    const n = checkId(id);
    if (String(password || '').length < 6) throw new Error('처음 비밀번호는 6자 이상으로 정해 주세요.');
    const name = 'maker-' + Date.now();
    const app2 = F.initializeApp(CFG.FIREBASE, name);
    await appCheck(app2);
    const auth2 = F.getAuth(app2);
    if (EMU) F.connectAuthEmulator(auth2, 'http://127.0.0.1:9099', { disableWarnings: true });
    try {
      try { await F.setPersistence(auth2, F.inMemoryPersistence); } catch (e) { /* 무시 */ }
      const email = verEmail(n, ver);
      const cred = await F.createUserWithEmailAndPassword(auth2, email, password);
      const u = { uid: cred.user.uid, email, loginId: n };
      if (after) {
        try { await after(u); }
        catch (e) { try { await F.deleteUser(cred.user); } catch (x) { console.warn('만든 계정을 되돌리지 못했습니다:', x); } throw e; }
      }
      return u;
    } catch (e) { throw e && e.code && String(e.code).startsWith('auth/') ? pwError(e) : e; }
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
    // 교회 장부(appUsers)에 '처음 비밀번호를 바꿈'을 적어 둠 → 다른 기기에서도 안내가 뜨지 않음
    const at = now();
    lsSet('gj_pwok:' + u.uid, at);                  // 규칙을 아직 안 고쳤을 때를 위한 이 기기 표시
    try { await F.updateDoc(auRef(u.email), { pwChangedAt: at }); if (myAU) myAU.pwChangedAt = at; }
    catch (e) { console.warn('비밀번호 바꾼 날을 장부에 적지 못했습니다(보안 규칙 확인):', e); }
  }
  // 아이디로 들어온 분이 아직 처음 비밀번호를 쓰는지 (true 면 바꾸라는 안내를 띄움)
  async function needPwChange() {
    await load();
    const u = auth.currentUser;
    if (!u || !isIdEmail(u.email)) return false;
    if (lsGet('gj_pwok:' + u.uid)) return false;
    const au = await appUser();
    return !!au && !au.pwChangedAt;
  }

  /* ---------- 사용자 권한 (appUsers) ---------- */
  const auRef = email => F.doc(db, 'appUsers', String(email).toLowerCase());
  let myAU, myAUFor = '';                     // undefined: 아직 안 읽음. 찾은 권한만 기억(누구 것인지 함께)
  async function appUser() {
    const who = mail();
    if (!who) return null;
    if (myAU && myAUFor === who) return myAU;
    // 로그인 직후에는 서버가 새 로그인을 아직 모를 수 있어 '권한 없음'이 잠깐 나올 수 있음 → 한 번 더 확인
    for (let i = 0; i < 2; i++) {
      try {
        const d = await F.getDoc(auRef(who));
        const r = d.exists() ? d.data() : null;
        const ok = r && r.active !== false && r.active !== '0' ? r : null;
        if (ok) { myAU = ok; myAUFor = who; }
        return ok;                             // 없음(null)은 기억하지 않음: 다음에 다시 확인
      } catch (e) {
        if (i === 0 && (e && e.code || '').match(/permission|unavailable|unauthenticated/)) {
          try { await auth.currentUser.getIdToken(true); } catch (x) { /* 무시 */ }
          await new Promise(r => setTimeout(r, 800));
          continue;
        }
        console.warn('사용자 권한을 읽지 못했습니다:', e);
        return null;
      }
    }
    return null;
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
      pwChangedAt: String(row.pwChangedAt || ''),          // 처음 비밀번호를 바꾼 때 (본인이 적음, 고칠 때도 그대로 둠)
      gyojeok: ['staff', 'viewer'].includes(row.gyojeok) ? row.gyojeok : '',
      finance: ['clerk', 'manager'].includes(row.finance) ? row.finance : '',
      active: row.active !== false, updatedAt: now(), updatedBy: mail()
    };
    if (!data.name) throw new Error('이름을 적어 주세요.');
    await F.setDoc(auRef(email), data).catch(e => { throw friendly(e); });
    return { ...data, id: String(email).toLowerCase() };
  }

  async function removeAppUser(email) {
    await load();
    await F.deleteDoc(auRef(email)).catch(e => { throw friendly(e); });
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
    me = null; myAU = undefined; myAUFor = '';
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

  async function signOut() { await load(); me = null; myAU = undefined; myAUFor = ''; sheetsToken = null; await F.signOut(auth); await resetCache(); }

  /* ---------- 기기 캐시 비우기 (로그아웃·계정 바뀜) ----------
   * Firestore 기기 저장(IndexedDB)과 동기화 기록(gj_sync:…)을 지움. 다른 창이 열려 있어 못 지우면 다음 시작 때 지움. */
  async function resetCache() {
    Object.keys(localStorage).filter(k => /^gj_(sync|finonly|me):/.test(k)).forEach(lsDel);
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
  const FULL_EVERY = 7 * 864e5;               // 서버에서 전체 받기: 일주일에 한 번 (또는 [새로 불러오기])
  // tombs: 지움 표시 배열(또는 그 약속). 받아 온 뒤에 걸러 냄 → 지움 표시와 동시에 받을 수 있음
  async function syncCol(name, col, field, { force = false, tombs = null } = {}) {
    let st0 = null; try { st0 = JSON.parse(lsGet(syncKey(name))); } catch (e) { st0 = null; }
    const stale = !st0 || !st0.fullAt || Date.now() - st0.fullAt > FULL_EVERY;
    let mode = force || stale ? 'full' : 'delta', list = null;
    if (mode === 'delta') {
      try {
        const cached = await F.getDocsFromCache(col);
        if (cached.size < Math.floor((st0.n || 0) * 0.9)) mode = 'full';          // 브라우저가 캐시를 지웠음
        else {
          const since = F.Timestamp.fromMillis(Math.max(0, (st0.last || 0) - OVERLAP));
          const ch = await F.getDocs(F.query(col, F.where(field, '>=', since)));
          const map = new Map(cached.docs.map(d => [d.id, d.data()]));
          ch.docs.forEach(d => map.set(d.id, d.data()));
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
    lsSet(syncKey(name), JSON.stringify({ fullAt: mode === 'full' ? Date.now() : st0.fullAt, last, n: list.length }));
    return dropTombs(list, field, await tombs);
  }
  // 다른 기기에서 지운 것 빼기 (지움 표시가 문서 수정 시각보다 나중이면)
  function dropTombs(list, field, tl) {
    if (!tl || !tl.length) return list;
    const at = new Map(tl.map(t => [t.id, t.at]));
    return list.filter(d => !at.has(d.id) || (isTs(d[field]) && d[field].toMillis() > at.get(d.id)));
  }
  // 기기 캐시에서만 꺼내기 (서버에 묻지 않음 → 요금·기다림 없음). 지움 표시도 캐시에서
  async function cacheCol(col, field, tl) {
    const sn = await F.getDocsFromCache(col);
    return dropTombs(sn.docs.map(d => ({ ...d.data(), id: d.id })), field, tl);
  }
  // 지움 표시: 교적 문서를 지울 때 같은 묶음으로 남김 → 다른 기기가 '바뀐 것만' 물을 때 알아챔
  const tombRef = (table, id) => F.doc(db, ...ROOT, 'deleted', table + '__' + id);
  async function readTombs(force) {
    return tombsBy(await syncCol('deleted', F.collection(db, ...ROOT, 'deleted'), 'updated', { force }));
  }
  function tombsBy(list) {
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
  const meKey = () => 'gj_me:' + (auth.currentUser ? auth.currentUser.uid : '');
  const sigOf = d => [d.me.role, d.me.finRole, d.members.length, d.households.length, d.visits.length, d.notes.length,
    ...['members', 'households', 'visits', 'notes'].map(k => d[k].map(x => x.id + (x.updated || '')).join(','))].join('|');
  let bgUpdate = null;                         // 앱이 넣어 줌: 뒤에서 서버 확인이 끝나고 바뀐 게 있으면 부름

  // 열기: 기기에 저장된 자료가 있으면 그걸로 바로 화면을 띄우고, 서버 확인(권한·바뀐 것)은 뒤에서
  async function bootstrap(force) {
    await checkCacheOwner();
    let cachedMe = null; try { cachedMe = JSON.parse(lsGet(meKey())); } catch (e) { cachedMe = null; }
    if (!force && cachedMe && !cachedMe.financeOnly && lsGet(syncKey('members'))) {
      try {
        const quick = await fromCache(cachedMe);
        mark('기기 저장 자료로 화면 준비');
        openStats = { ...statsOf(quick.members), cacheFirst: true };
        const sig0 = sigOf(quick);
        serverOpen(false, cachedMe).then(d => {                 // 뒤에서 서버 확인
          mark('뒤에서 서버 확인 끝'); updateLastTiming();
          if (sigOf(d) !== sig0 && bgUpdate) bgUpdate(d);
        }).catch(e => { if (bgUpdate) bgUpdate({ error: friendly(e), denied: denied(e) }); });
        return quick;
      } catch (e) { /* 캐시가 비었으면 아래(서버)로 */ }
    }
    return serverOpen(force, cachedMe);
  }

  function shape(me0, st, staff, mem, hh, vis, nts) {
    const admin = me0.role === 'admin';
    (hh || []).forEach(h => hhAddr.set(h.id, fullAddrOf(h)));
    photoSplitOn = !!(st && st.photoStore === 'split');
    const users = staff.map(u => ({ id: u.email || u.id, loginId: u.email || u.id, name: u.name, role: u.role, active: u.active || '1' }));
    const names = {}; users.forEach(u => { names[u.id] = u.name; });
    const oi = ownerInfo || me0.ownerInfo;
    if (oi && !names[oi.email]) names[oi.email] = oi.name;
    const withName = r => ({ ...r, ownerName: names[(r.owner || '').toLowerCase()] || r.authorName || '' });
    return {
      me: me0,
      settings: st || {},
      members: mem.filter(m => !m.id.startsWith('_')).map(m => { remember(m); return { ...m, memberId: m.memberId || m.id }; }),
      households: hh,
      visits: vis.map(withName),
      notes: nts.map(withName),
      users: admin ? users : []
    };
  }
  const statsOf = mem => { let pb = 0, pn = 0; mem.forEach(m => { if (m.photo) { pn++; pb += String(m.photo).length; } }); return { members: mem.length, photoN: pn, photoKB: Math.round(pb / 1024) }; };
  const P = (l, f) => l.map(d => plain(d, d.id));

  async function fromCache(me0) {
    me = me0;
    const tl = tombsBy(await cacheCol(F.collection(db, ...ROOT, 'deleted'), 'updated', null));
    const [mem, hh, vis, nts, st, staff] = await Promise.all([
      cacheCol(F.collection(db, 'members'), 'updated', tl.members).then(P),
      cacheCol(sub('households'), 'updated', tl.households).then(P),
      cacheCol(sub('visits'), 'updated', tl.visits).then(P),
      cacheCol(sub('notes'), 'updated', tl.notes).then(P),
      F.getDocFromCache(cfgDoc('settings')).then(d => d.exists() ? d.data() : {}),
      F.getDocsFromCache(sub('staff')).then(rows)
    ]);
    if (!mem.length) throw new Error('캐시 비었음');
    return shape(me0, st, staff, mem, hh, vis, nts);
  }

  async function serverOpen(force, cachedMe) {
    // 재정 전용으로 알려진 계정이 아니면 권한 확인과 자료 받기를 동시에 (지난번 권한을 아는 경우)
    const known0 = cachedMe && !cachedMe.financeOnly && cachedMe.role;
    const pWho = whoami().then(r => { mark('권한 확인(whoami)'); return r; });
    const pFin = finRole().then(r => { mark('재정 권한(finRole)'); return r; });
    let pData = null;
    const startData = () => {
      const pT = readTombs(force).then(t => { mark('지움 표시(readTombs)'); return t; });
      return Promise.all([
        syncCol('members', F.collection(db, 'members'), 'updated', { force, tombs: pT.then(t => t.members) }).then(P),
        syncCol('households', sub('households'), 'updated', { force, tombs: pT.then(t => t.households) }).then(P),
        // 심방·메모: 교적을 쓰는 분(담임목사·교역자)이 모두 같이 봄 — 캐시 + 바뀐 것만
        syncCol('visits', sub('visits'), 'updated', { force, tombs: pT.then(t => t.visits) }).then(P),
        syncCol('notes', sub('notes'), 'updated', { force, tombs: pT.then(t => t.notes) }).then(P),
        F.getDoc(cfgDoc('settings')).then(d => d.exists() ? d.data() : {}),
        F.getDocs(sub('staff')).then(rows)
      ]);
    };
    if (known0) { pData = startData(); pData.catch(() => {}); }
    let me0;
    try { me0 = await pWho; }
    catch (e) {
      // 교적(members)이 규칙에 막힌 계정 → 재정 권한이 있으면 재정만
      const r = await pFin;
      if (!r) throw e;
      me = { id: mail(), email: mail(), name: r.name || (auth.currentUser.displayName || (isIdEmail(mail()) ? idOf(mail()) : mail())), role: 'finance', finRole: r.role, financeOnly: true, idLogin: isIdEmail(mail()) };
      lsSet(meKey(), JSON.stringify({ financeOnly: true }));
      meterReport('재정 전용 계정 열기');
      return { me };
    }
    me = me0;
    if (me.needsSetup) return { me };
    if (me.role === 'admin') { me.finRole = 'owner'; pFin.catch(() => {}); }   // 담임목사(교적 관리자) = 재정 관리자
    else { const r = await pFin.catch(() => null); if (r) me.finRole = r.role; }
    if (!pData) pData = startData();
    let mem, hh, vis, nts, st, staff;
    try { [mem, hh, vis, nts, st, staff] = await pData; } catch (e) { throw friendly(e); }
    lsSet(meKey(), JSON.stringify({ ...me, ownerInfo }));
    meterReport(force ? '교적 새로 불러오기(전체)' : '교적 열기');
    mark('자료 다 받음');
    if (!openStats) openStats = { ...statsOf(mem), full: syncLog.slice(-6).some(x => x.name === 'members' && x.mode === 'full') };
    return shape(me, st, staff, mem, hh, vis, nts);
  }


  /* ---------- 교인 사진 따로 보관 ----------
   * 큰 사진: members/_gyojeok/photos/{교인ID} = { photo, v, updated }  (members 보안 규칙이 그대로 적용됨)
   * 교인 문서: photo = 목록용 작은 사진(3KB 안팎), photoFull = '1', photoV = 큰 사진의 판 번호
   * 큰 사진은 상세·인쇄·교인 앱 사본을 만들 때만 읽고, 한 번 읽은 것은 기기 캐시에 남음 */
  const BIG = 15000;
  let photoSplitOn = false;                            // 설정 photoStore === 'split' (전체 옮기기를 마친 뒤 켜짐)                                   // 이보다 길면 '큰 사진'으로 봄 (작은 사진은 4~6천 자)
  const photoRef = id => F.doc(db, ...ROOT, 'photos', String(id));
  const photoMem = new Map();                          // 교인ID → { v, src } (이번 실행 중)
  function thumbOf(src) {
    if (!src || !/^data:image\//.test(src)) return Promise.resolve('');
    return new Promise(res => {
      const img = new Image();
      img.onload = () => {
        const sc = Math.min(1, 96 / img.naturalWidth);
        const w = Math.max(1, Math.round(img.naturalWidth * sc)), h = Math.max(1, Math.round(img.naturalHeight * sc));
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h);
        let q = 0.72, out = c.toDataURL('image/jpeg', q);
        while (out.length > 5200 && q > 0.3) { q -= 0.08; out = c.toDataURL('image/jpeg', q); }
        res(out);
      };
      img.onerror = () => res('');
      img.src = src;
    });
  }
  // 큰 사진 가져오기: 이번 실행 기억 → 기기 캐시(판 번호가 같을 때) → 서버
  async function fullPhoto(m) {
    if (!m) return '';
    if (m.photoFull !== '1') return m.photo || '';
    const v = String(m.photoV || ''), hit = photoMem.get(m.id);
    if (hit && hit.v === v) return hit.src;
    let d = null;
    try { const c = await F.getDocFromCache(photoRef(m.id)); if (c.exists() && String(c.data().v || '') === v) d = c.data(); } catch (e) { /* 캐시에 없음 */ }
    if (!d) { try { const sv = await F.getDoc(photoRef(m.id)); if (sv.exists()) d = sv.data(); } catch (e) { d = null; } }
    const src = d && d.photo ? d.photo : (m.photo || '');
    photoMem.set(m.id, { v, src });
    return src;
  }
  // 저장할 교인 줄에 큰 사진이 들어 있으면: 큰 사진은 따로, 교인 문서엔 작은 사진
  async function splitPhoto(row, writes) {
    if (!('photo' in row)) return;
    const src = String(row.photo || '');
    if (!src) {                                      // 사진 지움
      if (known.get(row.id)?.photoFull) writes.push({ ref: photoRef(row.id), del: true });
      row.photoFull = ''; row.photoV = '';
      return;
    }
    if (src.length <= BIG) return;                   // 이미 작은 사진(따로 보관 중이면 그대로)
    if (!photoSplitOn) { row.photoFull = ''; row.photoV = ''; return; }   // 아직 전체를 옮기기 전: 예전처럼 교인 문서에
    const k = known.get(row.id); if (k && k.photoSig === sig(src) && !k.photoFull) return;
    const v = String(Date.now());
    writes.push({ ref: photoRef(row.id), data: { photo: src, v, updated: F.serverTimestamp() } });
    photoMem.set(row.id, { v, src });
    row.photo = await thumbOf(src) || src.slice(0, 0);
    row.photoFull = '1'; row.photoV = v;
  }
  // 관리자 도구: 교인 문서 안의 큰 사진을 따로 옮기기 (limit: 몇 명까지, ids: 이 분들만) / 되돌리기
  async function photoStatus() {
    await load(); if (!me) me = await whoami();
    const snap = await F.getDocsFromServer(F.collection(db, 'members'));
    const all = snap.docs.filter(d => !d.id.startsWith('_')).map(d => ({ id: d.id, ...d.data() }));
    return { total: all.length, inline: all.filter(m => String(m.photo || '').length > BIG).length, moved: all.filter(m => m.photoFull === '1').length, none: all.filter(m => !m.photo).length };
  }
  async function movePhotos({ limit = 5, onStep } = {}) {
    await load(); if (!me) me = await whoami();
    if (me.role !== 'admin') throw new Error('관리자만 할 수 있습니다.');
    const last = Number(lsGet('gj_backup_at') || 0);
    if (Date.now() - last > 3 * 864e5) throw new Error('먼저 [교적 백업 내려받기]로 백업을 받아 주세요. (최근 3일 안의 백업이 필요합니다)');
    const snap = await F.getDocsFromServer(F.collection(db, 'members'));
    const todo = snap.docs.filter(d => !d.id.startsWith('_') && String(d.data().photo || '').length > BIG).slice(0, limit);
    const done = [];
    for (let i = 0; i < todo.length; i += 50) {
      const part = todo.slice(i, i + 50), b = F.writeBatch(db), items = [];
      for (const d of part) {
        const full = d.data().photo, v = String(Date.now()) + i, th = await thumbOf(full);
        if (!th) continue;                                      // 그림으로 읽히지 않는 사진은 건너뜀(그대로 둠)
        b.set(photoRef(d.id), { photo: full, v, updated: F.serverTimestamp() });
        b.set(F.doc(db, 'members', d.id), { photo: th, photoFull: '1', photoV: v, updated: F.serverTimestamp() }, { merge: true });
        items.push({ id: d.id, name: d.data().name || '', len: full.length, th: th.length });
      }
      await b.commit().catch(e => { throw friendly(e); });
      done.push(...items);
      onStep && onStep(`${done.length} / ${todo.length}명 옮김`);
    }
    // 확인: 서버에서 다시 읽어 큰 사진 글자 수가 원래와 같은지
    let ok = 0;
    for (const it of done) { const sv = await F.getDocFromServer(photoRef(it.id)); if (sv.exists() && String(sv.data().photo || '').length === it.len) ok++; }
    if (limit >= 100000 && ok === done.length) {
      const left = (await F.getDocsFromServer(F.collection(db, 'members'))).docs.filter(d => !d.id.startsWith('_') && String(d.data().photo || '').length > BIG).length;
      if (!left) { await F.setDoc(cfgDoc('settings'), { photoStore: 'split' }, { merge: true }); photoSplitOn = true; }
    }
    return { moved: done.length, verified: ok, sample: done.slice(0, 5).map(x => ({ name: x.name, fullKB: Math.round(x.len / 1024), thumbKB: Math.round(x.th / 1024 * 10) / 10 })) };
  }
  async function unmovePhotos({ limit = 5, onStep } = {}) {
    await load(); if (!me) me = await whoami();
    if (me.role !== 'admin') throw new Error('관리자만 할 수 있습니다.');
    const snap = await F.getDocsFromServer(F.collection(db, 'members'));
    const todo = snap.docs.filter(d => d.data().photoFull === '1').slice(0, limit);
    let n = 0;
    for (const d of todo) {
      const ph = await F.getDocFromServer(photoRef(d.id));
      if (!ph.exists() || !ph.data().photo) continue;
      const b = F.writeBatch(db);
      b.set(F.doc(db, 'members', d.id), { photo: ph.data().photo, photoFull: '', photoV: '', updated: F.serverTimestamp() }, { merge: true });
      b.delete(photoRef(d.id));
      await b.commit().catch(e => { throw friendly(e); });
      photoMem.delete(d.id); n++;
      onStep && onStep(`${n}명 되돌림`);
    }
    return { restored: n };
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
    for (const sb of ['households', 'visits', 'notes', 'staff', 'config', 'deleted', 'photos']) out.parts['_gyojeok/' + sb] = await take(sb, F.collection(db, ...ROOT, sb));
    const counts = Object.fromEntries(Object.entries(out.parts).map(([k, v]) => [k, v.length]));
    const photos = out.parts.members.filter(d => d.data.photo).length;
    out.note = '사진: photoFull 이 1 인 교인의 큰 사진은 parts["_gyojeok/photos"] 에 있음';
    out.counts = counts; out.photos = photos;
    const text = JSON.stringify(out);
    const p2 = n => String(n).padStart(2, '0'), d = new Date();
    const name = `gyojeok-backup-members-${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}.json`;
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    lsSet('gj_backup_at', String(Date.now()));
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
    const d = { name: String(m.name || '').trim(), photo: await smallPhoto(await fullPhoto(m)), updatedAt: new Date().toISOString() };
    if (!cardsBasic) d.mokjang = String(m.group || '').trim().slice(0, 40);
    return d;
  };
  const basicOf = d => { const { mokjang, ...rest } = d; return rest; };
  const remember = m => known.set(m.id, { name: m.name || '', phone: m.phone || '', status: m.status || '', group: m.group || '', photoSig: sig(m.photo), photoFull: m.photoFull === '1',
    householdId: m.householdId || '', relation: m.relation || '', legacyId: String(m.legacyId || ''), birth: m.birth || '', office: m.office || '' });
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
   * 생년월일·전화·직분·메모·사진은 넣지 않음. 교인을 지워도 교인 명단는 active:false 로 남김(예전 재정 기록의 이름 유지).
   * address: 세대 주소(기부금 영수증 주소 칸 자동 채움). 규칙에 아직 address 가 없으면 빼고 다시 씀(dirAddrOn=false)
   */
  const hhAddr = new Map();                               // 세대ID → '주소 상세주소'
  const fullAddrOf = h => h ? [h.address, h.addressDetail].map(x => String(x || '').trim()).filter(Boolean).join(' ').slice(0, 200) : '';
  let dirAddrOn = true;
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
    ...(dirAddrOn ? { address: hhAddr.get(v.householdId || '') || '' } : {}),
    updatedAt: F.serverTimestamp()
  });
  const dirSig = d => [d.name, d.householdId, d.headName, d.relation, d.legacyId, d.active, d.address || ''].join('|');
  const noAddr = d => { const { address, ...rest } = d; return rest; };
  // 교인 명단 묶음 쓰기: address 칸이 규칙에 막히면 빼고 한 번 더
  async function writeDir(list) {             // list: [{ ref, data }]
    const go = async strip => {
      for (let i = 0; i < list.length; i += 400) {
        const b = F.writeBatch(db);
        list.slice(i, i + 400).forEach(w => b.set(w.ref, strip ? noAddr(w.data) : w.data));
        await b.commit();
      }
    };
    try { await go(false); }
    catch (e) { if (!denied2(e) || !dirAddrOn) throw e; dirAddrOn = false; await go(true); }
  }
  const denied2 = e => (e && e.code || '').includes('permission');

  // 교인 저장·삭제 뒤: 바뀐 분 + 같은 세대 식구(세대주 이름이 바뀔 수 있으므로)의 교인 명단를 맞춤
  async function syncDirectory(before, removedIds, addrHids = []) {
    const hids = new Set(addrHids);
    const ids = new Set();
    const force = new Set();                  // 세대 주소가 바뀐 식구: 무조건 다시 씀
    known.forEach((v, id) => { if (addrHids.includes(v.householdId)) force.add(id); });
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
      if (od && !force.has(id) && dirSig(od) === dirSig(nd)) return;
      writes.push({ ref: dirRef(id), data: nd });
    });
    if (!writes.length) return '';
    try {
      await writeDir(writes);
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
    const hs = await F.getDocs(sub('households')).catch(e => { throw friendly(e); });      // 세대 주소
    hs.docs.forEach(d => hhAddr.set(d.id, fullAddrOf(d.data())));
    const pool = new Map(all.map(m => [m.id, known.get(m.id)]));
    let done = 0;
    for (let i = 0; i < all.length; i += 400) {
      const part = all.slice(i, i + 400);
      await writeDir(part.map(m => ({ ref: dirRef(m.id), data: dirData(known.get(m.id), pool, false) })))
        .catch(e => { throw denied2(e) ? new Error('financeDirectory 보안 규칙이 아직 없어서 교인 명단을 만들 수 없습니다. 규칙을 먼저 게시해 주세요.') : friendly(e); });
      done += part.length;
      onProgress && onProgress(done, all.length);
    }
    return { total: all.length, active: all.filter(m => !GONE.includes(m.status)).length, withLegacy: all.filter(m => String(m.legacyId || '')).length, address: dirAddrOn };
  }

  /* ---------- 교인앱 전화번호부 (phonebook) ----------
   * 문서 ID = memberId. 칸: name, mokjang(목장), office(직분), phone(본인 휴대폰만), active, updatedAt
   * 주소·생년월일·세대·메모·사진·집전화는 넣지 않음.
   * 이탈·전출·별세·지운 분은 문서를 지우지 않고 active:false + phone:'' 로 남김(교인앱이 '바뀐 것만' 받아 가므로).
   * 보안 규칙이 아직 없으면 교인 저장 때는 조용히 건너뜀(알림 없음). [전화번호부 일괄 생성] 때만 알려 줌.
   */
  const pbRef = id => F.doc(db, 'phonebook', String(id));
  const pbData = (v, gone) => {
    const on = !gone && !GONE.includes(v.status);
    return {
      name: String(v.name || '').trim().slice(0, 50),
      mokjang: String(v.group || '').trim().slice(0, 40),
      office: String(v.office || '').trim().slice(0, 30),
      phone: on ? String(v.phone || '').trim().slice(0, 30) : '',
      active: on,
      updatedAt: F.serverTimestamp()
    };
  };
  const pbSig = d => [d.name, d.mokjang, d.office, d.phone, d.active].join('|');
  let pbOff = false;                                     // 규칙이 아직 없음 → 저장 때는 건너뜀
  async function writePb(list) {
    for (let i = 0; i < list.length; i += 400) {
      const b = F.writeBatch(db);
      list.slice(i, i + 400).forEach(w => b.set(w.ref, w.data));
      await b.commit();
    }
  }
  // 교인 저장·삭제 뒤: 바뀐 분만 맞춤 (before: id → 바뀌기 전 값 또는 null)
  async function syncPhonebook(before, removedIds) {
    if (pbOff) return;
    const writes = [];
    before.forEach((was, id) => {
      const now = known.get(id), gone = removedIds.includes(id) || !now;
      const v = now || was;
      if (!v) return;
      const nd = pbData(v, gone), od = was ? pbData(was, false) : null;
      if (od && pbSig(od) === pbSig(nd)) return;
      writes.push({ ref: pbRef(id), data: nd });
    });
    if (!writes.length) return;
    try { await writePb(writes); }
    catch (e) { if (denied2(e)) pbOff = true; }          // 실패해도 교인 저장은 그대로
  }
  async function buildPhonebook(onProgress) {
    if (!me) me = await whoami();
    if (me.role !== 'admin') throw new Error('관리자만 할 수 있습니다.');
    const snap = await F.getDocs(F.collection(db, 'members')).catch(e => { throw friendly(e); });
    const all = rows(snap).filter(m => !m.id.startsWith('_'));
    all.forEach(remember);
    const fail = e => { throw denied2(e) ? new Error('phonebook 보안 규칙이 아직 없어서 전화번호부를 만들 수 없습니다. 규칙을 먼저 게시해 주세요.') : friendly(e); };
    const old = await F.getDocs(F.collection(db, 'phonebook')).catch(fail);   // 교적에서 사라진 분 찾기
    const live = new Set(all.map(m => m.id));
    const stale = old.docs.filter(d => !live.has(d.id) && d.data().active !== false);
    const list = all.map(m => ({ ref: pbRef(m.id), data: pbData(known.get(m.id), false) }))
      .concat(stale.map(d => ({ ref: pbRef(d.id), data: { ...pbData(d.data(), true), mokjang: d.data().mokjang || '', office: d.data().office || '' } })));
    let done = 0;
    for (let i = 0; i < list.length; i += 400) {
      await writePb(list.slice(i, i + 400)).catch(fail);
      done = Math.min(list.length, i + 400);
      onProgress && onProgress(done, list.length);
    }
    pbOff = false;
    const act = all.filter(m => !GONE.includes(m.status));
    return { total: all.length, active: act.length, withPhone: act.filter(m => String(m.phone || '').replace(/\D/g, '').length >= 8).length, gone: all.length - act.length + stale.length };
  }

  /* ---------- 전화번호부만 볼 수 있는 분 (phonebookUsers) ----------
   * 목자처럼 교적은 못 보고 교인앱 '교인 전화번호 찾기'만 쓰는 분. 문서 ID = 로그인 이메일(아이디는 내부 이메일).
   * 사용자 권한(appUsers)과 따로 두어 교적·재정 권한에는 영향이 없음. 지우지 않고 active 로 켜고 끔. */
  const pbuRef = email => F.doc(db, 'phonebookUsers', String(email).toLowerCase());
  const pbuFail = e => { throw denied2(e) ? new Error('전화번호부 쓸 분(phonebookUsers) 보안 규칙이 아직 없습니다. 규칙을 먼저 게시해 주세요.') : friendly(e); };
  async function pbuAdmin() { if (!me) me = await whoami(); if (me.role !== 'admin') throw new Error('관리자만 할 수 있습니다.'); }
  /* 남의 비밀번호는 바꿀 수 없으므로, 새로 정하면 속으로 새 계정(아이디~2, ~3 …)을 만들고 옛 것은 removed 로 끔.
   * 쓰는 분의 아이디는 그대로이고, 교인앱이 로그인할 때 차례로 맞춰 봄(PB_VERS 는 교인앱 phonebook.js 와 같게). */
  const PB_VERS = 8;
  async function listPbUsers() {
    await pbuAdmin();
    const snap = await F.getDocs(F.collection(db, 'phonebookUsers')).catch(pbuFail);
    return snap.docs.map(d => ({ ...d.data(), id: d.id })).filter(u => !u.removed).sort((x, y) => String(x.name).localeCompare(String(y.name), 'ko'));
  }
  const pbuData = d => ({ active: true, removed: false, ...d, updatedAt: F.serverTimestamp(), updatedBy: mail() });
  const pbuName = n => { n = String(n || '').trim().slice(0, 50); if (!n) throw new Error('이름을 적어 주세요.'); return n; };
  // 이 아이디로 새 계정 만들기: 아직 안 쓴 번호를 찾음
  async function newPbLogin(loginId, password) {
    if (String(password || '').length < 6) throw new Error('비밀번호는 6자 이상으로 정해 주세요.');
    for (let ver = 1; ver <= PB_VERS; ver++) {
      const email = verEmail(loginId, ver);
      if ((await F.getDoc(pbuRef(email)).catch(pbuFail)).exists()) continue;
      if (ver === 1 && (await F.getDoc(auRef(email)).catch(pbuFail)).exists()) continue;     // 교적·재정에서 쓰는 아이디는 건드리지 않음
      try { const u = await createIdUser(loginId, password, ver); return { email, uid: u.uid }; }
      catch (e) { if (!/이미 만든 아이디/.test(e.message)) throw e; }
    }
    throw new Error('이 아이디는 비밀번호를 너무 여러 번 새로 정했습니다. 지우고 다른 아이디로 등록해 주세요.');
  }
  async function addPbUser({ name, login, id, password }) {
    await pbuAdmin();
    name = pbuName(name);
    const byId = login !== 'google', loginId = byId ? checkId(id) : '';
    let email = byId ? idEmail(loginId) : String(id || '').trim().toLowerCase();
    if (!byId && !/^[^\s@\/]+@[^\s@\/]+\.[^\s@\/]+$/.test(email)) throw new Error('구글 계정 주소를 다시 확인해 주세요.');
    if ((await listPbUsers()).some(u => byId ? u.login === 'id' && u.loginId === loginId : u.id === email)) throw new Error('이미 등록된 분입니다. 아래 목록에서 [고치기]를 눌러 주세요.');
    let uid = '', had = false;
    if (byId) {
      const au = await F.getDoc(auRef(email)).catch(pbuFail);              // 교적·재정에서 이미 쓰는 아이디면 그 아이디 그대로
      had = au.exists() && !!au.data().uid;
      if (had) uid = au.data().uid; else ({ email, uid } = await newPbLogin(loginId, password));
    }
    await F.setDoc(pbuRef(email), pbuData({ name, login: byId ? 'id' : 'google', loginId, uid })).catch(pbuFail);
    return { had };
  }
  // 이름 고치기 + (적었으면) 비밀번호 새로 정하기
  async function editPbUser(email, { name, password }) {
    await pbuAdmin();
    name = pbuName(name);
    const old = (await F.getDoc(pbuRef(email)).catch(pbuFail)).data();
    if (!password || old.login !== 'id') { await F.updateDoc(pbuRef(email), { name, updatedAt: F.serverTimestamp(), updatedBy: mail() }).catch(pbuFail); return; }
    const n = await newPbLogin(old.loginId, password);
    const b = F.writeBatch(db);
    b.set(pbuRef(n.email), pbuData({ name, login: 'id', loginId: old.loginId, uid: n.uid, active: old.active !== false }));
    b.update(pbuRef(email), { active: false, removed: true, updatedAt: F.serverTimestamp(), updatedBy: mail() });
    await b.commit().catch(pbuFail);
  }
  async function setPbUser(email, active, removed = false) {
    await pbuAdmin();
    await F.updateDoc(pbuRef(email), { active: !!active && !removed, removed: !!removed, updatedAt: F.serverTimestamp(), updatedBy: mail() }).catch(pbuFail);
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
    const writes = [], pend = [];
    ops.forEach(op => {
      if (!SUB[op.table] && op.table !== 'members') throw new Error('이 표는 바꿀 수 없습니다: ' + op.table);
      if ((op.table === 'members' || op.table === 'households') && !can) throw new Error('이 일을 할 권한이 없습니다.');
      if (op.op === 'remove') {
        (op.ids || []).forEach(id => {
          writes.push({ ref: docRef(op.table, id), del: true });
          if (op.table === 'members') writes.push({ ref: photoRef(id), del: true });     // 따로 둔 큰 사진도
          writes.push({ ref: tombRef(op.table, id), data: { table: op.table, rid: String(id), by: me.id, updated: F.serverTimestamp() } });
        });
      } else {
        (op.rows || []).forEach(r => {
          const row = clean({ ...r, updated: F.serverTimestamp() });
          if (op.table === 'members') { row.memberId = row.memberId || row.id; pend.push(row); }   // 바뀌지 않는 고유 번호
          if (op.table === 'visits' || op.table === 'notes') {
            const o = (row.owner || '').toLowerCase();
            row.owner = !o || o === 'owner' ? me.id : o;
            if (row.owner === me.id) row.authorName = me.name || '';      // 같이 보는 분께 작성자 이름 표시
          }
          writes.push({ ref: docRef(op.table, row.id), data: row });
          if (op.table !== 'members') out[op.table].push({ ...row, updated: now() });   // 화면에는 글자로
        });
      }
    });
    for (const row of pend) { await splitPhoto(row, writes); out.members.push({ ...row, updated: now() }); }
    await commit(writes);
    const memUp = out.members, memDel = ops.filter(o => o.op === 'remove' && o.table === 'members').flatMap(o => o.ids || []);
    const addrHids = [];                       // 세대 주소가 바뀐 세대 → 재정용 교인 명단 주소도 고침
    out.households.forEach(h => { const a = fullAddrOf(h); if ((hhAddr.get(h.id) || '') !== a) { hhAddr.set(h.id, a); addrHids.push(h.id); } });
    if (addrHids.length && !memUp.length && !memDel.length) out.dirWarn = await syncDirectory(new Map(), [], addrHids);
    if (memUp.length || memDel.length) {
      const before = new Map();
      memUp.forEach(m => before.set(m.id, known.get(m.id) ? { ...known.get(m.id) } : null));
      memDel.forEach(id => before.set(id, known.get(id) ? { ...known.get(id) } : null));
      out.cardWarn = (await syncCards(memUp, memDel)).join('\n');     // 여기서 known 이 새 값으로 바뀜
      out.dirWarn = await syncDirectory(before, memDel, addrHids);
      await syncPhonebook(before, memDel);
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
      members: table(1).map(r => ({ id: r['ID'] || '', name: r['이름'] || '', group: r['목장'] || '', kind: r['구분'] || '', phone: r['연락처'] || '', status: r['상태'] || '', since: r['등록일'] || '', removed: r['삭제일'] || '', reason: [r['삭제사유'], r['삭제메모']].filter(Boolean).join(' · ') })).filter(x => x.name)
    };
  }

  /* ---------- 목장 관리 앱의 '출석'·'모임보고' 탭 읽기 (읽기만) ----------
   * 목장원 ID 로 적힌 기록을 그대로 돌려줌. 돌봄 기록·결석 사유·기도제목은 가져오지 않음.
   */
  async function mokAttPull(settings) {
    const raw = String(settings.mokAttSheet || ''), m = raw.match(/\/d\/([a-zA-Z0-9_-]{20,})/), id = m ? m[1] : raw.trim();
    if (!id) throw new Error('설정에서 목장 관리 시트 주소를 먼저 넣어 주세요.');
    const roster = await mokjangPull(settings);
    const token = await sheetsAccess();
    const q = ['출석', '모임보고'].map(t => 'ranges=' + encodeURIComponent(t)).join('&');
    const res = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(id)}/values:batchGet?${q}&valueRenderOption=FORMATTED_VALUE`, { headers: { Authorization: 'Bearer ' + token } });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 404) throw new Error('목장 관리 시트를 찾을 수 없습니다. 주소를 확인해 주세요.');
      if (res.status === 403) throw new Error('이 구글 계정으로는 목장 관리 시트를 볼 수 없습니다.');
      if (/parse range/i.test(JSON.stringify(j))) throw new Error('이 시트에는 ‘출석’·‘모임보고’ 탭이 없습니다. 목장 편성 시트가 아니라 목장 관리 시트 주소인지 확인해 주세요.');
      throw new Error('목장 관리 시트를 읽지 못했습니다: ' + ((j.error && j.error.message) || res.status));
    }
    const table = (i, ...need) => {
      const v = (j.valueRanges[i] && j.valueRanges[i].values) || [], h = (v[0] || []).map(x => String(x).trim());
      if (need.some(k => !h.includes(k))) throw new Error('목장 관리 시트의 칸 제목이 다릅니다. 목장 관리 시트 주소가 맞는지 확인해 주세요.');
      return v.slice(1).map(row => k => { const x = row[h.indexOf(k)]; return x == null ? '' : String(x).trim(); });
    };
    const since = new Date(Date.now() - 190 * 864e5).toISOString().slice(0, 10);
    return {
      at: now(), groups: roster.groups, members: roster.members,
      att: table(0, '주일', '목장', '목원ID', '출석').map(g => ({ w: g('주일'), mk: g('목장'), id: g('목원ID'), here: /^true$/i.test(g('출석')) })).filter(x => x.id && x.w >= since),
      reps: table(1, '주일', '목장', '모임', '참석자').map(g => ({ w: g('주일'), mk: g('목장'), rest: g('모임') === '쉼', ids: g('참석자').split(',').map(x => x.trim()).filter(Boolean) })).filter(x => x.mk && x.w >= since)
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
      case 'mokAttPull': return mokAttPull(p.settings || {});
      case 'geocode': return null;
      case 'logout': return signOut();
      case 'changePassword': return changeIdPassword(p.oldPassword, p.newPassword);
      default: throw new Error('알 수 없는 요청: ' + action);
    }
  }

  window.GyojeokFB = { ready, loginError: () => redirectError, signIn, signInId, signOut, claimOwner, call, migrate, legacy, buildAllCards, buildDirectory, buildPhonebook, listPbUsers, addPbUser, editPbUser, setPbUser,
    idEmail, isIdEmail, idOf, normId, createIdUser, changeIdPassword, needPwChange, listAppUsers, saveAppUser, removeAppUser, calRelay,
    isIdLogin: () => !!(auth && auth.currentUser && isIdEmail(auth.currentUser.email)),
    hasLegacyToken: () => !!legacyToken, email: () => auth && auth.currentUser && auth.currentUser.email,
    fs: async () => { await load(); return { F, get db() { return db; }, get email() { return mail(); } }; },   // 재정 화면(finance.js)이 쓰는 통로 (캐시를 비운 뒤에도 새 db 를 보게)
    // 재정용 교인 명단: 캐시 + 바뀐 것만 (force: 서버에서 전체)
    syncDir: async force => { await load(); return (await syncCol('dir', F.collection(db, 'financeDirectory'), 'updatedAt', { force })).map(d => plain(d, d.id)); },
    onBackground: cb => { bgUpdate = cb; },
    openDone: () => { if (!openStats) return; mark('화면 표시'); saveTiming(openStats); openStats = null; },
    timing: () => { try { return JSON.parse(localStorage.getItem('gj_timing') || '[]'); } catch (e) { return []; } },
    backup: (onStep) => backup(onStep),
    photo: m => fullPhoto(m), photoStatus: () => photoStatus(), movePhotos: o => movePhotos(o), unmovePhotos: o => unmovePhotos(o),
    meter: () => ({ server: meter.server, cache: meter.cache, since: meter.since, log: syncLog.slice(-20) }),
    _meterReport: meterReport };   // 재정 화면(finance.js)이 쓰는 통로
})();
