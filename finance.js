/* 교적·재정 관리 — 재정 화면
 *
 * app.js 가 재정 권한이 있는 분에게만 이 파일을 불러옵니다.
 * 화면은 지금까지 쓰던 재정 프로그램(왼쪽 메뉴 + 오른쪽 작업 화면)과 같은 모양을 따릅니다.
 *
 * 읽고 쓰는 곳 (보안 규칙으로 막힘)
 *   financeDirectory/{memberId}        교인 명단 (읽기만) — 교적 원본(members)은 읽지 않음
 *   appUsers/{로그인 이메일}            사용자 권한 (담임목사만 관리, 교적·재정 함께)
 *   financeRoles/{이메일}               예전 방식 재정 권한 (새 방식으로 옮기면 지워짐)
 *   finance/_settings                  결산월·결재란 등
 *   finance/_settings/donors/{번호}     교인 외 헌금자 (9001번부터)
 *   finance/{회계}                      회계 (일반·건축·장학·선교 …)
 *   finance/{회계}/years/{회계연도}      그해 수입·지출 항목표 (+ 예산)
 *   finance/{회계}/entries/{ID}         수입·지출 기록 (지우기 = deleted 표시)
 *   finance/{회계}/log/{ID}             고친·지운 기록
 */
(() => {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));

  /* ---------- 기본값 ---------- */
  // 일반회계 기본 항목: 지금 쓰는 결산서의 코드·항목 그대로 (금액은 없음). [코드, 단계, 이름, 수입in/지출out]
  const GENERAL_ITEMS = [["100010",0,"일반재정","in"],["100020",1,"주정헌금","in"],["100030",1,"십일조","in"],["100040",1,"감사헌금","in"],["100050",2,"일반감사","in"],["100060",2,"생일감사","in"],["100070",2,"심방감사","in"],["100080",2,"자녀감사","in"],["100090",2,"신년감사","in"],["100100",1,"절기헌금","in"],["100110",2,"부활절","in"],["100120",2,"맥추절","in"],["100130",2,"추수감사절","in"],["100140",2,"성탄절","in"],["100160",1,"이자수입 외","in"],
    ["200010",0,"목회비","out"],["200020",1,"사례비","out"],["200030",2,"담임목사사례비","out"],["200031",2,"도서비","out"],["200032",2,"활동비","out"],["200033",2,"퇴직적립금","out"],["200034",2,"심방사례비","out"],["200040",2,"부목사 사례비","out"],["200041",2,"도서비","out"],["200042",2,"활동비","out"],["200043",2,"퇴직적립금","out"],["200050",2,"사례비(3)","out"],["200060",1,"연금","out"],["200070",2,"담임목사 연금","out"],["200080",2,"부목사 총회 연금","out"],["200090",2,"사모 연금","out"],["200100",1,"의료보험료","out"],["200110",2,"의료보험료(1)","out"],["200120",2,"의료보험료(2)","out"],["200130",0,"예배비","out"],["200140",1,"성례비","out"],["200150",1,"강단장식","out"],["200160",1,"성가대","out"],["200170",1,"찬양대","out"],["200180",1,"3040","out"],["200190",1,"업드림","out"],["200200",1,"방송사역","out"],["200210",0,"행정비","out"],["200220",1,"사무관리비","out"],["200230",1,"달력제작비","out"],["200240",1,"선물비","out"],["200250",1,"간사사례비","out"],["200260",0,"전도비/선교비","out"],["200270",1,"스포츠전도","out"],["200280",1,"해외선교지원비","out"],["200290",1,"새가족부","out"],["200300",0,"교육비","out"],["200320",1,"유초등부","out"],["200330",1,"청소년부","out"],["200340",1,"청년부","out"],["200350",1,"교육비","out"],["200351",1,"목장사역","out"],["200360",0,"회우비","out"],["200370",1,"경조비","out"],["200380",1,"상회비(노회)","out"],["200390",1,"연합/시찰회비","out"],["200400",1,"당회비","out"],["200410",1,"총회생활보장헌금","out"],["200420",1,"참가/교통비","out"],["200430",1,"상회비(총회)","out"],["200440",0,"관리비","out"],["200450",1,"비품/시설관리비","out"],["200470",2,"시설관리","out"],["200480",2,"주방/청소관리","out"],["200481",1,"식대","out"],["200482",2,"주일식대","out"],["200483",2,"직원식대","out"],["200484",2,"김장","out"],["200490",1,"전기요금","out"],["200500",2,"은혜관(교회)","out"],["200510",2,"심야","out"],["200520",2,"디모데관(구관)","out"],["200530",2,"만나관(1층)","out"],["200540",2,"사무실(2층)","out"],["200550",1,"통신요금","out"],["200580",1,"상하수도요금","out"],["200590",1,"연료비","out"],["200600",1,"사택관리비","out"],["200610",1,"차량유지비","out"],["200620",2,"차량보험료","out"],["200630",2,"자동차세","out"],["200640",2,"정비,유류비","out"],["200650",2,"도로비","out"],["200660",0,"행사비","out"],["200670",1,"추수감사절","out"],["200680",1,"성탄절","out"],["200690",1,"야외예배 및 수련회","out"],["200691",1,"총동원전도","out"],["200700",0,"기타","out"],["200740",1,"휴가비","out"],["200770",1,"접대비","out"],["200780",1,"외부강사 사례비","out"],["200800",1,"목회자자녀교육비","out"],["200810",1,"예비비","out"]];
  // 다른 회계: 캡처에서 본 항목 이름. 코드는 수입 목록에 보인 것(건축 101010, 선교 103010)을 기준으로 짐작 → 수입항목설정에서 고칠 수 있음
  const DEFAULT_BOOKS = [
    { id: 'general', name: '일반회계', order: 1, items: GENERAL_ITEMS },
    { id: 'building', name: '건축회계', order: 2, items: [['101000', 0, '건축재정', 'in'], ['101010', 1, '건축헌금', 'in'], ['101020', 1, '특별건축헌금', 'in'], ['101030', 1, '기타', 'in']] },
    { id: 'scholar', name: '장학회계', order: 3, items: [['102000', 0, '장학재정', 'in'], ['102010', 1, '장학헌금', 'in'], ['202000', 0, '장학재정', 'out'], ['202020', 1, '장학금', 'out'], ['202030', 2, '교내장학금', 'out']] },
    { id: 'mission', name: '선교회계', order: 4, items: [['103000', 0, '선교헌금', 'in'], ['103010', 1, '일반선교', 'in'], ['103020', 1, '기타부수입', 'in'], ['103100', 0, '목적헌금', 'in'], ['103110', 1, '특별헌금(1)', 'in'], ['103120', 1, '특별헌금(2)', 'in'],
      ['203000', 0, '선교재정', 'out'], ['203010', 1, '일반선교', 'out'], ['203011', 2, '선교후원', 'out'], ['203012', 2, '기타', 'out']] }
  ];
  const CHANNELS = ['오프라인', '온라인'];
  const DONOR_START = 9001;

  const MENU_MAIN = [
    ['income', '5.수입(헌금)기록'], ['incomeSearch', '6.수입검색'], ['expense', '7.지출기록 및 검색'],
    ['period', '기간단위검색(결산)'], ['weekbook', '주간 재정장부(전체 인쇄)'], ['board', '전재정보고용 출력(제직회)'], ['journal', '분개장검색'], ['cashbook', '현금출납장'], ['weekly', '월간주별집계표'], ['monthly', '년간월별집계표'],
    ['family', '가족단위검색(기부금증명서)'], ['requests', '기부금증명서 신청함'], ['sign', '결재란설정']
  ];
  const MENU_YEAR = [['closeMonth', '1.결산월설정'], ['incomeItems', '2.수입항목설정'], ['expenseItems', '3.지출항목설정'], ['budget', '4.예산']];
  const MENU_ADMIN = [['guide', '📖 사용 설명서'], ['dir', '교인 찾기'], ['import', '옛 자료 가져오기', 'manage'], ['roles', '사용자 권한 관리', 'owner'], ['password', '비밀번호 바꾸기', 'idlogin'], ['security', '보안 점검'], ['match', '전체·개인 대조'], ['verify', '합계 대조 점검', 'manage'], ['theme', '화면 테마'], ['install', '휴대폰 홈 화면에 추가']];
  const STAGE = {};
  const PAY_CHANNELS = ['계좌이체', '현금', '카드', '자동이체'];
  const SIGN_DEFAULT = ['담임목사', '재정부장', '회계', '결제자'];

  let O = null;          // start() 에서 받은 것: me, churchName, fb, ui, onBack, onLogout
  let FS = null;         // { F, db, email }
  const st = {
    view: 'income', books: [], book: 'general', settings: { closeMonth: 12 }, years: {},
    dir: null, dirAt: 0, donors: null, showGone: false, q: '',
    rec: null, srch: null
  };
  const ls = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 무시 */ } } };
  st.view = ls.get('gj_fin_view', 'income'); st.book = ls.get('gj_fin_book2', 'general');

  const esc = s => O.ui.esc(s);
  const toast = m => O.ui.toast(m);
  const busy = b => O.ui.busy(b);
  const isOwner = () => O.me.finRole === 'owner';
  const canManage = () => O.me.finRole === 'owner' || O.me.finRole === 'manager';
  const roleName = r => ({ owner: '담임목사', manager: '재정부장', clerk: '회계' })[r] || '재정';
  const digits = s => String(s || '').replace(/\D/g, '');
  const norm = s => String(s || '').normalize('NFC').replace(/\s+/g, '');
  const won = n => (Number(n) || 0).toLocaleString('ko-KR');
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => ymd(new Date());
  const compact = s => String(s || '').replace(/-/g, '');                       // 2026-12-02 → 20261202
  const parseDay = s => { const t = digits(s); if (t.length !== 8) return ''; const d = new Date(+t.slice(0, 4), +t.slice(4, 6) - 1, +t.slice(6, 8)); return isNaN(d) || ymd(d) !== `${t.slice(0, 4)}-${t.slice(4, 6)}-${t.slice(6, 8)}` ? '' : ymd(d); };
  const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const nowIso = () => new Date().toISOString();
  const newId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  // 몇째 주: 그 날짜가 속한 주의 주일이 그달 몇 번째 주일인가 (11/29 주일 → 5, 12/2 수 → 그 주 주일 11/29 → 5)
  function weekOf(s) {
    if (!s) return '';
    const d = toDate(s);
    d.setDate(d.getDate() - d.getDay());
    return Math.ceil(d.getDate() / 7);
  }
  // 회계연도: 결산월이 12월이면 그해, 11월이면 12월부터 다음 해
  const fyOf = s => { if (!s) return ''; const [y, m] = s.split('-').map(Number); const cm = Number(st.settings.closeMonth) || 12; return m > cm ? y + 1 : y; };
  const fyRange = fy => { const cm = Number(st.settings.closeMonth) || 12; const end = new Date(fy, cm, 0); const start = new Date(fy - 1, cm, 1); return [ymd(start), ymd(end)]; };

  async function fs() { if (!FS) FS = await O.fb.fs(); return FS; }
  const denied = e => (e && e.code || '').includes('permission');
  const fail = (e, what) => new Error(denied(e) ? `${what} 권한이 없습니다. (보안 규칙을 확인해 주세요)` : `${what} 하지 못했습니다: ${e.message}`);

  /* ====================== 자료 ====================== */
  async function loadBooks() {
    const { F, db } = await fs();
    let snap;
    try { snap = await F.getDocs(F.collection(db, 'finance')); } catch (e) { throw fail(e, '재정 자료를 읽을'); }
    const docs = snap.docs.map(d => ({ ...d.data(), id: d.id }));
    const set = docs.find(d => d.id === '_settings');
    if (set) st.settings = { closeMonth: 12, ...set };
    st.books = docs.filter(d => !d.id.startsWith('_')).sort((a, b) => (a.order || 99) - (b.order || 99));
    if (!st.books.length && canManage()) await createDefaults();
    if (!st.books.find(b => b.id === st.book) && st.books[0]) st.book = st.books[0].id;
  }
  // 처음 한 번: 회계 4개 + 올해 항목표 (재정부장·담임목사만)
  async function createDefaults() {
    const { F, db } = await fs();
    const fy = fyOf(today());
    const b = F.writeBatch(db);
    b.set(F.doc(db, 'finance', '_settings'), { closeMonth: 12, createdAt: nowIso(), updatedBy: FS.email }, { merge: true });
    DEFAULT_BOOKS.forEach(bk => {
      b.set(F.doc(db, 'finance', bk.id), { name: bk.name, order: bk.order, createdAt: nowIso(), updatedBy: FS.email });
      b.set(F.doc(db, 'finance', bk.id, 'years', String(fy)), { items: bk.items.map(([code, level, name, kind]) => ({ code, level, name, kind })), budget: {}, updatedAt: nowIso(), updatedBy: FS.email });
    });
    try { await b.commit(); } catch (e) { throw fail(e, '기본 회계를 만들'); }
    st.books = DEFAULT_BOOKS.map(x => ({ id: x.id, name: x.name, order: x.order }));
    toast('기본 회계(일반·건축·장학·선교)와 항목을 만들었습니다');
  }
  const bookName = id => (st.books.find(b => b.id === id) || {}).name || id;

  // 그해 항목표. 없으면 가장 가까운 지난해 것을 씀(재정부장은 그대로 저장)
  async function loadYear(book, fy) {
    const key = book + '/' + fy;
    if (st.years[key]) return st.years[key];
    const { F, db } = await fs();
    const d = await F.getDoc(F.doc(db, 'finance', book, 'years', String(fy))).catch(e => { throw fail(e, '항목을 읽을'); });
    let data = d.exists() ? d.data() : null;
    if (!data) {
      for (let y = fy - 1; y >= fy - 5 && !data; y--) {
        const p = await F.getDoc(F.doc(db, 'finance', book, 'years', String(y))).catch(() => null);
        if (p && p.exists()) data = { items: p.data().items, budget: {}, copiedFrom: y };   // 항목표만 (지난해 전기이월은 가져오지 않음)
      }
      if (!data) { const def = DEFAULT_BOOKS.find(x => x.id === book); data = { items: def ? def.items.map(([code, level, name, kind]) => ({ code, level, name, kind })) : [], budget: {} }; }
      if (canManage()) await F.setDoc(F.doc(db, 'finance', book, 'years', String(fy)), { items: data.items, budget: data.budget || {}, updatedAt: nowIso(), updatedBy: FS.email }).catch(() => {});
    }
    data.items = (data.items || []).map((it, i, arr) => ({ ...it, parent: !!(arr[i + 1] && arr[i + 1].kind === it.kind && arr[i + 1].level > it.level) }));
    st.years[key] = data;
    return data;
  }
  const itemsOf = (yr, kind) => ((yr && yr.items) || []).filter(it => it.kind === kind);
  // 상위 항목을 고르면 그 아래 항목들까지
  function codesUnder(yr, code) {
    const list = (yr && yr.items) || [];
    const i = list.findIndex(it => it.code === code);
    if (i < 0) return [code];
    const out = [code];
    for (let j = i + 1; j < list.length && list[j].level > list[i].level && list[j].kind === list[i].kind; j++) out.push(list[j].code);
    return out;
  }
  const itemPath = (yr, code) => {        // '일반재정 주정헌금' 처럼 맨 위 항목 이름을 붙여 보여 줌
    const list = (yr && yr.items) || [];
    const i = list.findIndex(it => it.code === code);
    if (i < 0) return '';
    const names = [list[i].name];
    let lv = list[i].level;
    for (let j = i - 1; j >= 0 && lv > 0; j--) if (list[j].level < lv) { names.unshift(list[j].name); lv = list[j].level; }
    return names.length > 1 ? names[0] + ' ' + names[names.length - 1] : names[0];
  };

  // 재정용 교인 명단: 기기 캐시 + 바뀐 것만 서버에 물음(fb.js syncDir). 10분 안에는 다시 묻지 않음. force: 서버에서 전체
  async function loadDir(force) {
    if (st.dir && !force && Date.now() - st.dirAt < 10 * 60 * 1000) return st.dir;
    try {
      if (O.fb.syncDir) st.dir = await O.fb.syncDir(!!force);
      else { const { F, db } = await fs(); st.dir = (await F.getDocs(F.collection(db, 'financeDirectory'))).docs.map(d => ({ ...d.data(), id: d.id })); }   // 예전 fb.js
      st.dirAt = Date.now();
    } catch (e) {
      throw new Error(denied(e) ? '재정용 교인 명단을 읽을 수 없습니다. (financeDirectory 보안 규칙이 아직 없거나, 이 계정에 재정 권한이 없습니다)' : '교인 명단을 읽지 못했습니다: ' + e.message);
    }
    return st.dir;
  }
  async function loadDonors(force) {
    if (st.donors && !force) return st.donors;
    const { F, db } = await fs();
    try {
      const snap = await F.getDocs(F.collection(db, 'finance', '_settings', 'donors'));
      st.donors = snap.docs.map(d => ({ ...d.data(), id: d.id })).sort((a, b) => (a.no || 0) - (b.no || 0));
    } catch (e) { st.donors = []; if (!denied(e)) throw e; }
    return st.donors;
  }
  async function loadPeople() { await Promise.all([loadDir(), loadDonors()]); }

  /* ---------- 사람 (교인 + 교인 외) ---------- */
  const memberById = id => (st.dir || []).find(p => p.id === id);
  const donorById = id => (st.donors || []).find(d => d.id === String(id));
  function person(kind, x) {
    if (!x) return null;
    return kind === 'm'
      ? { kind: 'm', id: x.id, shownId: x.legacyId || '', name: x.name, headName: x.headName || '', relation: x.relation || '', householdId: x.householdId || '', address: x.address || '', active: x.active !== false }
      : { kind: 'd', id: x.id, shownId: String(x.no || x.id), name: x.name, headName: '', relation: '교인 외', householdId: '', active: x.active !== false };
  }
  // 이름(띄어쓰기 무시) · ID(숫자 그대로)로 찾기. 지난 교인은 새 입력 목록에서 숨김
  function findPeople(q, { includeGone = false } = {}) {
    const qs = norm(q), qd = digits(q);
    if (!qs) return [];
    const byId = qd && qd === qs;
    const ms = (st.dir || []).map(x => person('m', x)), ds = (st.donors || []).map(x => person('d', x));
    return ms.concat(ds).filter(p => (includeGone || p.active) && (byId ? p.shownId === qd : norm(p.name).includes(qs)))
      .sort((a, b) => (b.active - a.active) || ((norm(a.name) === qs ? 0 : 1) - (norm(b.name) === qs ? 0 : 1)) || String(a.name).localeCompare(String(b.name), 'ko'));
  }
  function spouseOf(p) {
    if (!p || p.kind !== 'm' || !p.householdId) return null;
    const fam = (st.dir || []).filter(x => x.householdId === p.householdId && x.id !== p.id);
    const want = p.relation === '세대주' ? '배우자' : p.relation === '배우자' ? '세대주' : '';
    const s = want && fam.find(x => x.relation === want);
    return s ? person('m', s) : null;
  }
  // 기록에 보일 이름 · ID (교적에서 이름이 바뀌면 따라감)
  function whoOf(e) {
    if (e.memberId) { const m = memberById(e.memberId); return { id: m ? (m.legacyId || '') : '', name: m ? m.name : '(교적에서 지워진 분)' }; }
    if (e.donorId) { const d = donorById(e.donorId); return { id: d ? String(d.no) : e.donorId, name: d ? d.name : '(교인 외)' }; }
    return { id: '0', name: e.nameText || '' };
  }
  const spouseName = e => e.spouseId ? ((memberById(e.spouseId) || {}).name || '') : '';

  /* ---------- 기록 ---------- */
  async function queryEntries(book, from, to, kind = 'in') {
    const { F, db } = await fs();
    const col = F.collection(db, 'finance', book, 'entries');
    let snap;
    try { snap = await F.getDocs(F.query(col, F.where('date', '>=', from), F.where('date', '<=', to))); }
    catch (e) { throw fail(e, '기록을 읽을'); }
    return snap.docs.map(d => ({ ...d.data(), id: d.id })).filter(e => !e.deleted && (e.kind || 'in') === kind)
      .sort((a, b) => b.date.localeCompare(a.date) || String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  }
  const strip = e => { const o = {}; ['date', 'fy', 'week', 'code', 'memberId', 'donorId', 'nameText', 'spouseId', 'amount', 'channel', 'memo', 'deleted'].forEach(k => { if (e[k] !== undefined) o[k] = e[k]; }); return o; };
  async function saveEntry(book, e, before) {
    const { F, db } = await fs();
    const id = e.id || newId('E');
    const data = { ...e, book, updatedAt: nowIso(), updatedBy: FS.email };
    delete data.id;
    if (!before) { data.createdAt = data.updatedAt; data.createdBy = FS.email; data.deleted = false; }
    const b = F.writeBatch(db);
    b.set(F.doc(db, 'finance', book, 'entries', id), data);
    if (before) b.set(F.doc(db, 'finance', book, 'log', newId('L')), { at: data.updatedAt, by: FS.email, action: data.deleted ? 'delete' : 'update', entryId: id, before: strip(before), after: strip(data) });
    try { await b.commit(); } catch (x) { throw fail(x, '저장'); }
    return { ...data, id };
  }
  async function saveMany(book, list, onProgress) {
    const { F, db } = await fs();
    for (let i = 0; i < list.length; i += 400) {
      if (onProgress) onProgress(i, list.length);
      const b = F.writeBatch(db);
      list.slice(i, i + 400).forEach(e => {
        const t = nowIso();
        b.set(F.doc(db, 'finance', book, 'entries', newId('E')), { ...e, book, createdAt: t, createdBy: FS.email, updatedAt: t, updatedBy: FS.email, deleted: false });
      });
      try { await b.commit(); } catch (x) { throw fail(x, '저장'); }
    }
  }

  /* ---------- 증빙서류 (지출 영수증 사진·파일) ----------
   * finance/{회계}/attach/{ID} 에 파일 하나씩 (data = base64). 지출 기록에는 files:[{id,name,type,size}] 만 둠.
   * 사진은 긴 변 1600px JPEG 로 줄여 500KB 안쪽, 그 밖의 파일은 512KB 이하 (옛 프로그램과 같은 기준)
   */
  const ATT_MAX = 4, ATT_FILE_MAX = 512 * 1024, ATT_IMG_MAX = 500 * 1024;
  const ATT_EXT = ['jpg', 'jpeg', 'gif', 'png', 'webp', 'heic', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'hwp', 'hwpx', 'pdf', 'zip'];
  const ATT_ACCEPT = 'image/*,' + ATT_EXT.map(x => '.' + x).join(',');
  const kb = n => n >= 1024 * 1024 ? (n / 1024 / 1024).toFixed(1) + 'MB' : Math.max(1, Math.round(n / 1024)) + 'KB';
  const b64Size = b => Math.floor(b.length * 3 / 4);
  const fileB64 = f => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1] || ''); fr.onerror = () => rej(new Error('파일을 읽지 못했습니다')); fr.readAsDataURL(f); });
  // 사진 → 줄인 JPEG (못 읽는 사진이면 null)
  function shrinkImage(f) {
    return new Promise(res => {
      const url = URL.createObjectURL(f), img = new Image();
      img.onload = () => {
        const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        let q = 0.85, out = c.toDataURL('image/jpeg', q);
        while (b64Size(out.split(',')[1]) > ATT_IMG_MAX && q > 0.35) { q -= 0.1; out = c.toDataURL('image/jpeg', q); }
        if (b64Size(out.split(',')[1]) > ATT_IMG_MAX) {             // 그래도 크면 크기를 더 줄임
          const c2 = document.createElement('canvas'); c2.width = Math.round(c.width * 0.7); c2.height = Math.round(c.height * 0.7);
          c2.getContext('2d').drawImage(c, 0, 0, c2.width, c2.height); out = c2.toDataURL('image/jpeg', 0.6);
        }
        res(out.split(',')[1]);
      };
      img.onerror = () => { URL.revokeObjectURL(url); res(null); };
      img.src = url;
    });
  }
  // 고른 파일 → 저장할 모양 { name, type, size, data } (안 되면 오류)
  async function prepAttach(f) {
    const ext = (f.name.split('.').pop() || '').toLowerCase();
    if (/^image\//.test(f.type) || ['jpg', 'jpeg', 'png', 'gif', 'webp', 'heic'].includes(ext)) {
      const data = await shrinkImage(f);
      if (data) return { name: f.name.replace(/\.[^.]+$/, '') + '.jpg', type: 'image/jpeg', size: b64Size(data), data };
    }
    if (!ATT_EXT.includes(ext)) throw new Error(`${f.name}: 이 종류의 파일은 넣을 수 없습니다 (사진, pdf, 한글, 워드, 엑셀, 파워포인트, zip)`);
    if (f.size > ATT_FILE_MAX) throw new Error(`${f.name}: 파일이 ${kb(f.size)}입니다. 512KB 이하만 넣을 수 있습니다 (사진은 자동으로 줄여 줌)`);
    return { name: f.name, type: f.type || 'application/octet-stream', size: f.size, data: await fileB64(f) };
  }
  async function uploadAttach(book, entryId, a) {
    const { F, db } = await fs();
    const id = newId('A');
    try {
      await F.setDoc(F.doc(db, 'finance', book, 'attach', id), { entryId, name: a.name, type: a.type, size: a.size, data: a.data, createdAt: nowIso(), createdBy: FS.email });
    } catch (e) {
      throw new Error(denied(e) ? '증빙서류를 저장할 권한이 없습니다. (보안 규칙에 attach 묶음이 아직 없습니다. 담임목사님께 말씀해 주세요)' : '증빙서류를 올리지 못했습니다: ' + e.message);
    }
    return { id, name: a.name, type: a.type, size: a.size };
  }
  async function openAttach(book, meta) {
    const { F, db } = await fs();
    const d = await F.getDoc(F.doc(db, 'finance', book, 'attach', meta.id));
    if (!d.exists()) throw new Error('증빙서류를 찾지 못했습니다');
    const v = d.data(), bin = atob(v.data), u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return URL.createObjectURL(new Blob([u8], { type: v.type || 'application/octet-stream' }));
  }
  // 증빙서류 보기 창
  function showAttach(book, e) {
    const box = document.createElement('div');
    box.className = 'fin-modal';
    box.innerHTML = `<div class="fin-modal-in fin-attview">
      <h3>증빙서류 <span class="fin-muted">${esc(compact(e.date))} · ${esc(e.payee || e.itemName || '')} · ${won(e.amount)}원</span></h3>
      <div data-alist>${(e.files || []).map((f, i) => `<div class="fin-attitem" data-ai="${i}"><div class="fin-attname">${/^image\//.test(f.type) ? '🖼' : '📄'} ${esc(f.name)} <span class="fin-muted">${kb(f.size || 0)}</span></div><div class="fin-attbody">불러오는 중…</div></div>`).join('')}</div>
      <div class="fin-actions"><button class="fb fb-gray" data-close>닫기</button></div></div>`;
    (document.querySelector(".fin") || document.body).appendChild(box);
    const urls = [];
    const close = () => { urls.forEach(u => URL.revokeObjectURL(u)); box.remove(); };
    $('[data-close]', box).addEventListener('click', close);
    box.addEventListener('click', ev => { if (ev.target === box) close(); });
    (e.files || []).forEach(async (f, i) => {
      const body = $(`[data-ai="${i}"] .fin-attbody`, box);
      try {
        const url = await openAttach(book, f); urls.push(url);
        body.innerHTML = /^image\//.test(f.type)
          ? `<a href="${url}" target="_blank" rel="noopener"><img src="${url}" alt="${esc(f.name)}"></a>`
          : `<a class="fb fb-blue" href="${url}" target="_blank" rel="noopener">열기</a> <a class="fb fb-gray" href="${url}" download="${esc(f.name)}">내려받기</a>`;
      } catch (x) { body.innerHTML = `<span class="fin-bad">${esc(x.message)}</span>`; }
    });
  }

  /* ====================== 화면 틀 ====================== */
  function shell() {
    document.body.classList.add('fin-mode');
    document.title = `${O.churchName} 교적·재정 — 재정`;
    const item = ([k, label, need]) => (need === 'owner' && !isOwner()) || (need === 'manage' && !canManage()) || (need === 'idlogin' && !(O.fb.isIdLogin && O.fb.isIdLogin())) ? '' :
      `<li><a href="#" data-go="${k}" class="${st.view === k ? 'on' : ''}">${esc(label)}</a></li>`;
    $('#root').innerHTML = `
      <div class="fin" data-ftheme="${finTheme()}">
        <aside class="fin-side">
          <div class="fin-box fin-user">
            <div><b>${esc(O.me.name)}</b>님, 로그인하셨습니다.<div class="fin-role">${esc(roleName(O.me.finRole))}</div></div>
            <div class="fin-btns">
              ${O.onBack ? '<button class="fb fb-blue" data-back>교적으로</button>' : ''}
              <button class="fb fb-blue" data-out>로그아웃</button>
            </div>
            <div class="fin-btns fin-wideonly"><button class="fb fb-gray" data-newtab>새탭에서 열기</button><button class="fb fb-gray" data-go="guide">📖 설명서</button></div>
            <label class="fin-book">재정종류 : <select data-book></select></label>
          </div>
          <button class="fin-menubtn" data-menutoggle aria-expanded="false"><span class="fin-burger">☰</span> 메뉴<span class="fin-cur" data-curlabel>${esc(menuLabel(st.view))}</span><span class="fin-caret">▾</span></button>
          <div class="fin-box fin-navbox">
            <div class="fin-h"># 주요 메뉴</div>
            <ul class="fin-menu">${MENU_MAIN.map(item).join('')}</ul>
            <div class="fin-h"># 1년에 1회 설정</div>
            <ul class="fin-menu">${MENU_YEAR.map(item).join('')}</ul>
            <div class="fin-h"># 관리</div>
            <ul class="fin-menu">${MENU_ADMIN.map(item).join('')}</ul>
          </div>
        </aside>
        <main class="fin-main" id="finMain"><div class="fin-panel">불러오는 중…</div></main>
      </div>`;
    $('[data-back]')?.addEventListener('click', back);
    $('[data-out]').addEventListener('click', () => { leave(); O.onLogout(); });
    $('[data-newtab]').addEventListener('click', () => window.open(location.href, '_blank', 'noopener'));
    $('[data-book]').addEventListener('change', e => { st.book = e.target.value; ls.set('gj_fin_book2', st.book); if (st.rec) { st.rec.list = []; st.rec.searched = false; st.rec.code = ''; st.rec.editing = null; } if (st.srch) { st.srch.list = []; st.srch.searched = false; st.srch.code = ''; } render(); yearAgain(); });
    $$('[data-go]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); go(a.dataset.go); }));
    slimWatch();
    $('[data-menutoggle]').addEventListener('click', () => menuOpen(!$('.fin').classList.contains('menu-open')));
    boot();
    pwNudge();
  }
  /* 처음 받은 비밀번호를 아직 쓰는 분께: 이름 아래 노란 안내 (바꿀 때까지 로그인할 때마다) */
  const pwNoteOff = () => { const n = $('[data-pwnote]'); if (n) n.parentNode.removeChild(n); };
  async function pwNudge() {
    let need = false;
    try { need = O.fb && O.fb.needPwChange ? await O.fb.needPwChange() : false; } catch (e) { need = false; }
    let later = false; try { later = !!sessionStorage.getItem('gj_pwlater'); } catch (e) { /* 무시 */ }
    if (!need || later) return;
    const box = $('.fin-user'); if (!box || $('[data-pwnote]')) return;
    box.insertAdjacentHTML('beforeend', `<div data-pwnote style="margin-top:10px;padding:12px;border-radius:10px;background:#fff6d6;border:2px solid #e0b100;color:#3a2e00;font-size:16px;line-height:1.5;text-align:left">
        🔑 <b>처음 받은 비밀번호를 쓰고 계십니다.</b><br>다른 사람이 알 수 있는 비밀번호이니, 내 비밀번호로 바꿔 주세요.
        <div style="display:flex;gap:8px;margin-top:8px"><button class="fb fb-blue" data-pwnow style="flex:1;font-size:16px;padding:10px">지금 바꾸기</button><button class="fb fb-gray" data-pwlater style="flex:1;font-size:16px;padding:10px">다음에</button></div></div>`);
    $('[data-pwnow]').addEventListener('click', () => go('password'));
    $('[data-pwlater]').addEventListener('click', () => { try { sessionStorage.setItem('gj_pwlater', '1'); } catch (e) { /* 무시 */ } pwNoteOff(); });
  }
  async function boot() {
    try { await loadBooks(); }
    catch (e) { $('#finMain').innerHTML = `<div class="fin-panel fin-err">${esc(e.message)}</div>`; return; }
    fillBookSelect();
    render();
    reqBadge();
    orgAddrFill();
    yearNudge();
  }
  // 교회 소재지: 영수증 단체 정보에 아직 없으면 교적 설정의 교회 주소로 한 번 채워 둠 (재정부 계정도 쓰도록 재정 설정에 저장)
  async function orgAddrFill() {
    const org = st.settings.org || {};
    if (org.addr || !O.churchAddress || !canManage()) return;
    try {
      const { F, db } = await fs();
      const next = { ...org, name: org.name || O.churchName, addr: O.churchAddress };
      await F.setDoc(F.doc(db, 'finance', '_settings'), { org: next, updatedAt: nowIso(), updatedBy: FS.email }, { merge: true });
      st.settings.org = next;
    } catch (e) { /* 권한이 없으면 넘어감 (인쇄 창에서는 교회 주소가 그대로 들어감) */ }
  }
  function fillBookSelect() {
    const sel = $('[data-book]');
    if (!sel) return;
    sel.innerHTML = st.books.length ? st.books.map(b => `<option value="${esc(b.id)}" ${b.id === st.book ? 'selected' : ''}>${esc(b.name)}</option>`).join('') : '<option>(회계 없음)</option>';
  }
  function leave() { document.body.classList.remove('fin-mode'); }
  function back() { leave(); O.onBack(); }
  /* 휴대폰: 내역 표는 기본 칸(날짜·항목·이름·금액·수정·삭제)만, [자세히 보기]를 켜면 모두 */
  const XCOLS = new Set(['No.', '회계년도', '주', 'CODE', '코드', 'ID', '배우자', '입금구분', '지급구분', '비 고', '재정', '구분', '적요', '발급번호', '발급자', '기간']);
  const NUMCOLS = new Set(['금 액', '금액', '수입', '지출', '잔액', '합계']);
  const ITEMCOLS = new Set(['항 목', '항목', '계정과목', '분류항목']);
  const topNames = () => { const out = new Set(); Object.values(st.years || {}).forEach(y => ((y && y.items) || []).forEach(it => { if (!it.level) out.add(it.name); })); return out; };
  const showAll = () => ls.get('gj_fin_showall', false) === true;
  function slimTable(t) {
    if (t.dataset.slim) return;
    t.dataset.slim = '1';
    const ths = [...t.querySelectorAll('thead th')], hs = ths.map(th => th.dataset.keep ? '#' + th.textContent.trim() : th.textContent.trim());
    const kind = h => h[0] === '#' ? 'c-txt' : XCOLS.has(h) ? 'fx' : h === '날짜' ? 'c-date' : h === '건수' ? 'c-cnt' : NUMCOLS.has(h) ? 'c-num' : /^(수 ?정|삭 ?제|증빙)$/.test(h) ? 'c-ico' : ITEMCOLS.has(h) ? 'c-item' : 'c-txt';
    const tops = topNames();
    t.querySelectorAll('tr').forEach(tr => [...tr.children].forEach((c, i) => {
      if (i >= hs.length) return;
      const k = kind(hs[i]); c.classList.add(k);
      if (c.tagName !== 'TD') return;
      const v = c.textContent.trim();
      if (k === 'c-date' && /^\d{8}$/.test(v)) c.innerHTML = `<span class="fd-long">${v}</span><span class="fd-short">${Number(v.slice(4, 6))}.${Number(v.slice(6))}</span>`;
      if (k === 'c-item') { const sp = v.indexOf(' '); if (sp > 0 && tops.has(v.slice(0, sp))) c.innerHTML = `<span class="fd-long">${esc(v)}</span><span class="fd-short">${esc(v.slice(sp + 1))}</span>`; }
      if (k !== 'c-ico' && v) c.title = v;
    }));
    if (t.dataset.nobar) return;
    const bar = document.createElement('label');
    bar.className = 'fin-slimbar';
    bar.innerHTML = `<input type="checkbox" data-showall ${showAll() ? 'checked' : ''}> 자세히 보기 <small>(코드·구분·비고 등 모든 칸)</small>`;
    t.before(bar);
  }
  function slimWatch() {
    const f = $('.fin'); if (!f) return;
    f.classList.toggle('fin-showall', showAll());
    const run = () => $$('table.fin-entries', f).forEach(slimTable);
    new MutationObserver(run).observe(f, { childList: true, subtree: true });
    f.addEventListener('change', e => {
      if (!e.target.matches('[data-showall]')) return;
      ls.set('gj_fin_showall', e.target.checked);
      f.classList.toggle('fin-showall', e.target.checked);
      $$('[data-showall]', f).forEach(x => { x.checked = e.target.checked; });
    });
  }
  function menuLabel(v) {
    const all = MENU_MAIN.concat(MENU_YEAR, MENU_ADMIN);
    return ((all.find(x => x[0] === v) || all[0])[1]).replace(/^📖\s*/, '');
  }
  function menuOpen(on) {
    const f = $('.fin'); if (!f) return;
    f.classList.toggle('menu-open', on);
    $('[data-menutoggle]')?.setAttribute('aria-expanded', on ? 'true' : 'false');
  }
  function go(v) {
    st.view = v; ls.set('gj_fin_view', v);
    $$('[data-go]').forEach(a => a.classList.toggle('on', a.dataset.go === v));
    const cl = $('[data-curlabel]'); if (cl) cl.textContent = menuLabel(v);
    menuOpen(false);
    render();
    window.scrollTo(0, 0);
    const yp = $('[data-yearprep]'); if (yp) yp.hidden = true;                      // 메뉴를 누르면 새해 준비 창은 숨음
  }
  const footer = () => `<div class="fin-foot">Copyrights® ${esc(O.churchName)} · 교적·재정 관리</div>`;
  const title = t => `<h2 class="fin-title">${esc(t)}</h2>`;

  function render() {
    const m = $('#finMain');
    if (!m) return;
    if (!st.books.length && !['dir', 'roles', 'password', 'guide', 'theme', 'security', 'verify', 'install', 'donors'].includes(st.view)) {
      m.innerHTML = `${title('재정')}<div class="fin-panel">아직 회계가 만들어지지 않았습니다. 재정부장이나 담임목사가 재정 화면을 한 번 열면 기본 회계가 만들어집니다.</div>${footer()}`;
      return;
    }
    const views = { import: viewImport, expense: viewExpense, journal: m2 => viewLedger(m2, 'journal'), cashbook: m2 => viewLedger(m2, 'cash'), weekly: m2 => viewAgg(m2, 'week'), monthly: m2 => viewAgg(m2, 'month'), family: viewFamily, requests: viewRequests, weekbook: viewWeekBook, board: viewBoard, period: viewReport, budget: viewBudget, sign: viewSign, income: viewIncome, incomeSearch: viewSearch, incomeItems: m2 => viewItems(m2, 'in'), expenseItems: m2 => viewItems(m2, 'out'), closeMonth: viewCloseMonth, password: viewPassword, guide: viewGuide, theme: viewTheme, dir: viewDir, donors: viewDonors, security: viewSecurity, verify: viewVerify, match: viewMatch, install: viewInstall };
    if (st.view === 'roles' && isOwner()) return viewRoles(m);
    if (views[st.view]) return views[st.view](m);
    const all = MENU_MAIN.concat(MENU_YEAR, MENU_ADMIN);
    const label = ((all.find(x => x[0] === st.view) || all[0])[1]).replace(/^\d+\./, '');
    m.innerHTML = `${title(label)}
      <div class="fin-panel fin-soon"><b>${esc(bookName(st.book))} · ${esc(label)}</b>
        <p>이 화면은 <b>${STAGE[st.view] || '다음'}단계</b>에서 지금 쓰시는 프로그램과 같은 모양으로 만듭니다.</p></div>${footer()}`;
  }

  /* ---------- 공용: 항목 고르기 ---------- */
  function itemOptions(yr, kind, cur, { leafOnly = true, blank = true } = {}) {
    return (blank ? '<option value=""></option>' : '') + itemsOf(yr, kind).map(it =>
      `<option value="${esc(it.code)}" ${it.code === cur ? 'selected' : ''} ${leafOnly && it.parent ? 'disabled' : ''}>${'　　'.repeat(it.level)}${esc(it.name)}</option>`).join('');
  }
  function fySelect(cur) {
    const now = fyOf(today());
    const ys = [];
    for (let y = now + 1; y >= now - 6; y--) ys.push(y);
    return ys.map(y => `<option ${y === Number(cur) ? 'selected' : ''}>${y}</option>`).join('');
  }
  // 기간 빠르게 고르기
  function periodOf(kind) {
    const t = new Date(), d0 = new Date(t);
    if (kind === 'today') return [today(), today()];
    if (kind === 'week') { d0.setDate(t.getDate() - t.getDay()); return [ymd(d0), today()]; }
    if (kind === 'lastweek') { d0.setDate(t.getDate() - t.getDay() - 7); const e = new Date(d0); e.setDate(d0.getDate() + 6); return [ymd(d0), ymd(e)]; }
    if (kind === 'month') return [ymd(new Date(t.getFullYear(), t.getMonth(), 1)), today()];
    if (kind === 'lastmonth') return [ymd(new Date(t.getFullYear(), t.getMonth() - 1, 1)), ymd(new Date(t.getFullYear(), t.getMonth(), 0))];
    if (kind === 'fy') return fyRange(fyOf(today()));
    if (kind === 'lastfy') return fyRange(fyOf(today()) - 1);
    return [today(), today()];
  }
  const PERIODS = [['today', '오늘'], ['week', '이번 주'], ['lastweek', '지난 주'], ['month', '이번 달'], ['lastmonth', '지난 달'], ['fy', '올해(회계연도)'], ['lastfy', '지난해']];
  function bindPeriod(m, onPick) {
    const btn = $('[data-pbtn]', m), menu = $('[data-pmenu]', m);
    btn.addEventListener('click', e => { e.stopPropagation(); menu.hidden = !menu.hidden; if (!menu.hidden) document.addEventListener('click', () => { menu.hidden = true; }, { once: true }); });
    $$('[data-p]', menu).forEach(b => b.addEventListener('click', () => { menu.hidden = true; onPick(periodOf(b.dataset.p)); }));
  }
  const segHtml = t => t.split(' · ').map(x => { const m = x.match(/^(\D+?) (-?[\d,]+)$/); return m ? `<span class="fin-nw" data-k="${esc(m[1])}"><small>${esc(m[1])}</small> <b>${esc(m[2])}</b></span>` : `<span class="fin-nw">${esc(x)}</span>`; }).join('');
  const periodHtml = () => `<i class="fin-br"></i><span class="fin-pwrap"><button class="fb fb-blue" data-pbtn>기간선택</button>
    <span class="fin-pmenu" data-pmenu hidden>${PERIODS.map(([k, l]) => `<button type="button" data-p="${k}">${l}</button>`).join('')}</span></span>`;

  /* ---------- 공용: 엑셀·CSV 내려받기 ---------- */
  function download(name, text, type) {
    const blob = new Blob([text], { type });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  // 지금 쓰는 프로그램처럼 HTML 표 형식의 .xls (엑셀에서 그대로 열림)
  function downloadXls(name, head, rows, caption) {
    const cell = (v, num) => `<td${num ? ' style="mso-number-format:\\#\\,0;text-align:right"' : ''}>${esc(v)}</td>`;
    const html = `<meta http-equiv=Content-Type content="text/html; charset=utf-8"><style>td{mso-number-format:\\@;}</style>${caption ? `<p>${esc(caption)}</p>` : ''}
<table border="1"><tr>${head.map(h => `<td style="background:#eeeeee;text-align:center">${esc(h.t)}</td>`).join('')}</tr>
${rows.map(r => `<tr>${r.map((v, i) => cell(head[i].num ? (Number(v) || 0) : v, head[i].num)).join('')}</tr>`).join('\n')}</table>`;
    download(name + '.xls', '﻿' + html, 'application/vnd.ms-excel;charset=utf-8');
  }
  function downloadCsv(name, head, rows) {
    const q = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    download(name + '.csv', '﻿' + [head.map(h => h.t)].concat(rows).map(r => r.map(q).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
  }

  /* ====================== 5. 수입(헌금)기록 ====================== */
  function recState() {
    if (!st.rec) {
      const [from, to] = periodOf('week');
      st.rec = { from, to, date: today(), week: weekOf(today()), fy: fyOf(today()), code: '', channel: '오프라인', unit: 1,
        who: null, nameText: '', amount: '', memo: '', spouseOn: true, keepMemo: false, keepAmount: false, keepName: false,
        quickSave: false, live: true, idMode: false, list: [], searched: false, last: '', editing: null };
    }
    return st.rec;
  }
  async function viewIncome(m) {
    const r = recState();
    m.innerHTML = `${title('수입헌금기록')}<div class="fin-panel">불러오는 중…</div>`;
    let yr;
    try { [yr] = await Promise.all([loadYear(st.book, r.fy), loadPeople()]); }
    catch (e) { m.innerHTML = `${title('수입헌금기록')}<div class="fin-panel fin-err">${esc(e.message)}</div>`; return; }
    const unitTxt = u => u === 1 ? '₩0' : u === 1000 ? '₩1,000' : '₩10,000';
    m.innerHTML = `${title('수입헌금기록')}
      <div class="fin-note fin-kbdnote">※ 금액 입력시 키보드입력 R : 숫자*100 , T : 숫자*1000 , Y : 숫자*10000 으로 입력 입니다.</div>
      <table class="fin-form fin-rec">
        <tr><th>기간검색</th>
          <td><input class="fi fi-date" data-from value="${compact(r.from)}"> ~ <input class="fi fi-date" data-to value="${compact(r.to)}"> ${periodHtml()} <button class="fb fb-red" data-search>검색</button></td>
          <td colspan="2" class="fin-bookcell"><span class="fin-booklbl">재정종류 :</span> <span class="fin-bookname">${esc(bookName(st.book))}</span>
            <button class="fb fb-sky" data-multi>다중 입력하기</button></td></tr>
        <tr><th>날짜</th><td><input class="fi fi-date fi-yellow" data-date value="${compact(r.date)}"></td>
          <th>예배시간</th><td><select class="fi" data-week><option value=""></option>${[1, 2, 3, 4, 5].map(w => `<option ${Number(r.week) === w ? 'selected' : ''}>${w}</option>`).join('')}</select> 주
            <span class="fin-hint">※ 날짜를 넣으면 몇째 주가 자동으로 들어갑니다. 직접 바꿀 수도 있습니다.</span></td></tr>
        <tr><th>수입항목</th>
          <td><select class="fi" data-fy>${fySelect(r.fy)}</select>
            <select class="fi fi-item" data-code>${itemOptions(yr, 'in', r.code)}</select>
            <input class="fi fi-yellow" data-iname placeholder="항목명을 입력하세요" style="width:140px">
            <input class="fi" data-icode placeholder="코드를 입력하세요" style="width:120px"></td>
          <th>입금(은행)구분</th><td><select class="fi" data-channel>${CHANNELS.map(c => `<option ${c === r.channel ? 'selected' : ''}>${c}</option>`).join('')}</select></td></tr>
        <tr><th><label><input type="radio" name="idm" value="id" ${r.idMode ? 'checked' : ''}>ID</label> <label><input type="radio" name="idm" value="name" ${r.idMode ? '' : 'checked'}>이름</label></th>
          <td class="fin-who"><input class="fi fi-gray" data-pid placeholder="아이디" style="width:80px" value="${esc(r.who ? r.who.shownId : (r.nameText ? '0' : ''))}">
            <input class="fi" data-pname placeholder="이름" style="width:130px" value="${esc(r.who ? r.who.name : r.nameText)}"><button class="fb fb-gray fb-sm" data-psearch>검색</button>
            <label class="fin-chk"><input type="checkbox" data-quick ${r.quickSave ? 'checked' : ''}>이름 선택 후 바로 저장</label>
            <div class="fin-pop" data-pop hidden></div></td>
          <th>금 액</th><td><input class="fi fi-amt" data-amt value="${esc(r.amount)}"> <input class="fi fi-gray fi-amt2" data-amt2 readonly tabindex="-1">
            ${[1, 1000, 10000].map(u => `<label class="fin-chk fin-unit"><input type="radio" name="unit" value="${u}" ${r.unit === u ? 'checked' : ''}>${unitTxt(u)}</label>`).join('')}</td></tr>
        <tr><th>비 고</th>
          <td><input class="fi" data-memo style="width:100%;max-width:420px" value="${esc(r.memo)}"></td>
          <th>배 우 자</th><td><input class="fi" data-spouse readonly tabindex="-1" style="width:120px"> <label class="fin-chk" title="체크하면 배우자를 함께 적습니다"><input type="checkbox" data-spon ${r.spouseOn ? 'checked' : ''}>함께</label></td></tr>
        <tr><td colspan="4" class="fin-keeps">
          <label class="fin-chk"><input type="checkbox" data-keep="keepMemo" ${r.keepMemo ? 'checked' : ''}><b>비고 입력값 유지</b></label>
          <label class="fin-chk"><input type="checkbox" data-keep="keepAmount" ${r.keepAmount ? 'checked' : ''}><b>금액 입력값 유지</b></label>
          <label class="fin-chk"><input type="checkbox" data-keep="keepName" ${r.keepName ? 'checked' : ''}><b>이름 입력값 유지</b></label></td></tr>
      </table>
      <table class="fin-form fin-savebar"><tr>
        <td class="fin-savecell"><button class="fb fb-save" data-save>💾 ${r.editing ? '수정 저장' : '저장'}</button>
          ${r.editing ? '<button class="fb fb-gray" data-cancel>수정 취소</button>' : ''}
          <button class="fb fb-isum" data-isum>헌금항목별합계</button>
          <button class="fb fb-green" data-xls>엑셀실행</button> <button class="fb fb-gray" data-csv>CSV</button> <button class="fb fb-blue" data-bulk>엑셀일괄입력</button></td>
        <td class="fin-lastcell"><span class="fin-lastline">최종입력 : <span data-last>${esc(r.last || '-')}</span></span>
          <label class="fin-chk"><input type="checkbox" data-live ${r.live ? 'checked' : ''}>입력 내용 실시간 보기</label> <span class="fin-sep">|</span> <b data-count class="fin-cnt"></b></td>
      </tr></table>
      <div data-list></div>${footer()}`;

    const el = s => $(s, m);
    const curYr = () => st.years[st.book + '/' + r.fy];
    // 날짜 → 주 · 회계연도 자동
    const onDate = () => {
      const d = parseDay(el('[data-date]').value);
      if (!d) return;
      const changed = d !== r.date;
      r.date = d;
      if (changed || r.week === '') { r.week = weekOf(d); el('[data-week]').value = String(r.week); }
      const fy = fyOf(d);
      if (fy !== r.fy) { r.fy = fy; el('[data-fy]').value = String(fy); reloadItems(); }
    };
    el('[data-date]').addEventListener('change', onDate);
    el('[data-date]').addEventListener('keyup', () => { if (digits(el('[data-date]').value).length === 8) onDate(); });
    el('[data-week]').addEventListener('change', e => { r.week = e.target.value ? Number(e.target.value) : ''; });
    const reloadItems = async () => {
      const y = await loadYear(st.book, r.fy).catch(err => { toast(err.message); return null; });
      if (!y) return;
      el('[data-code]').innerHTML = itemOptions(y, 'in', r.code);
    };
    el('[data-fy]').addEventListener('change', e => { r.fy = Number(e.target.value); reloadItems(); });
    el('[data-code]').addEventListener('change', e => { r.code = e.target.value; el('[data-icode]').value = r.code; el('[data-iname]').value = ''; });
    el('[data-iname]').addEventListener('input', e => {
      const q = norm(e.target.value); if (!q) return;
      const it = itemsOf(curYr(), 'in').find(x => !x.parent && norm(x.name) === q) || itemsOf(curYr(), 'in').find(x => !x.parent && norm(x.name).includes(q));
      if (it) { r.code = it.code; el('[data-code]').value = it.code; el('[data-icode]').value = it.code; }
    });
    el('[data-icode]').addEventListener('input', e => {
      const it = itemsOf(curYr(), 'in').find(x => x.code === e.target.value.trim());
      if (it && !it.parent) { r.code = it.code; el('[data-code]').value = it.code; }
    });
    if (r.code) el('[data-icode]').value = r.code;
    el('[data-channel]').addEventListener('change', e => { r.channel = e.target.value; });
    $$('input[name=idm]', m).forEach(x => x.addEventListener('change', () => { r.idMode = x.value === 'id' && x.checked; (r.idMode ? el('[data-pid]') : el('[data-pname]')).focus(); }));
    // 금액: 단위 · R/T/Y
    const showAmt = () => { const n = Number(digits(el('[data-amt]').value)) * r.unit; el('[data-amt2]').value = n ? won(n) : ''; };
    el('[data-amt]').addEventListener('input', e => { const v = digits(e.target.value); e.target.value = v ? won(v) : ''; r.amount = e.target.value; showAmt(); });
    el('[data-amt]').addEventListener('keydown', e => {
      const mul = { r: 100, t: 1000, y: 10000 }[String(e.key).toLowerCase()];
      if (mul) { e.preventDefault(); const v = Number(digits(e.target.value)) || 0; e.target.value = v ? won(v * mul) : ''; r.amount = e.target.value; showAmt(); }
      if (e.key === 'Enter') { e.preventDefault(); save(); }
    });
    $$('input[name=unit]', m).forEach(x => x.addEventListener('change', () => { r.unit = Number(x.value); showAmt(); }));
    showAmt();
    el('[data-memo]').addEventListener('input', e => { r.memo = e.target.value; });
    el('[data-memo]').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); save(); } });
    $$('[data-keep]', m).forEach(x => x.addEventListener('change', () => { r[x.dataset.keep] = x.checked; }));
    el('[data-quick]').addEventListener('change', e => { r.quickSave = e.target.checked; });
    el('[data-live]').addEventListener('change', e => { r.live = e.target.checked; });
    el('[data-spon]').addEventListener('change', e => { r.spouseOn = e.target.checked; showSpouse(); });
    const showSpouse = () => { const s = r.spouseOn && r.who ? spouseOf(r.who) : null; el('[data-spouse]').value = s ? s.name : ''; };
    showSpouse();

    // 사람 고르기
    const pop = el('[data-pop]');
    const pick = p => {
      r.who = p; r.nameText = '';
      el('[data-pid]').value = p.shownId; el('[data-pname]').value = p.name;
      pop.hidden = true; showSpouse();
      if (r.quickSave) save(); else el('[data-amt]').focus();
    };
    const setNameOnly = () => {
      r.who = null; r.nameText = el('[data-pname]').value.trim();
      el('[data-pid]').value = '0'; pop.hidden = true; showSpouse(); el('[data-amt]').focus();
    };
    const search = () => {
      const q = r.idMode ? el('[data-pid]').value.trim() : el('[data-pname]').value.trim();
      if (!q) return;
      if (r.idMode && q === '0') { el('[data-pname]').focus(); return; }
      const list = findPeople(q).slice(0, 30);
      if (list.length === 1 && (r.idMode || norm(list[0].name) === norm(q))) { pick(list[0]); return; }
      pop.innerHTML = (list.length ? list.map((p, i) => `<button type="button" data-i="${i}" class="${p.kind === 'd' ? 'donor' : ''}"><b>${esc(p.name)}</b>
          <span>ID ${esc(p.shownId || '-')}</span><span>${p.kind === 'd' ? '교인 외' : `세대주 ${esc(p.headName || '-')} · ${esc(p.relation || '-')}`}</span></button>`).join('')
        : `<div class="fin-pop-empty">‘${esc(q)}’ 교인을 찾지 못했습니다.</div>`) +
        (r.idMode ? '' : `<div class="fin-pop-foot"><button type="button" class="fb fb-blue fb-sm" data-zero>무아이디(0번)로 이름만 적기</button>
          <span class="fin-muted">교인이 아닌 분은 0번으로 저장합니다. 나중에 교인으로 등록되면 가족단위검색의 [무ID검색]으로 새 ID에 연결합니다.</span></div>`);
      pop.hidden = false;
      $$('[data-i]', pop).forEach(b => b.addEventListener('click', () => pick(list[Number(b.dataset.i)])));
      $('[data-zero]', pop)?.addEventListener('click', setNameOnly);
    };
    el('[data-psearch]').addEventListener('click', search);
    el('[data-pname]').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); search(); } });
    el('[data-pid]').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); r.idMode = true; $('input[name=idm][value=id]', m).checked = true; search(); } });
    el('[data-pname]').addEventListener('input', () => { if (r.who) { r.who = null; el('[data-pid]').value = ''; showSpouse(); } r.nameText = ''; });

    // 저장
    const save = async () => {
      onDate();
      const amount = Number(digits(el('[data-amt]').value)) * r.unit;
      const it = itemsOf(curYr(), 'in').find(x => x.code === r.code);
      if (!r.date) return toast('날짜를 확인해 주세요 (예: 20261202)');
      if (!it || it.parent) return toast('수입항목을 골라 주세요');
      if (!r.who && !el('[data-pname]').value.trim()) return toast('이름을 넣어 주세요');
      if (!r.who && !r.nameText) { if (el('[data-pid]').value.trim() !== '0') return toast('이름 옆 [검색]으로 교인을 고르거나, ID 0으로 이름만 적어 주세요'); r.nameText = el('[data-pname]').value.trim(); }
      if (!amount) return toast('금액을 넣어 주세요');
      const sp = r.spouseOn && r.who ? spouseOf(r.who) : null;
      const e = {
        kind: 'in', fy: r.fy, week: r.week === '' ? weekOf(r.date) : Number(r.week), date: r.date, code: r.code, itemName: it.name,
        memberId: r.who && r.who.kind === 'm' ? r.who.id : '', donorId: r.who && r.who.kind === 'd' ? r.who.id : '',
        nameText: r.who ? '' : r.nameText, householdId: r.who ? r.who.householdId : '', spouseId: sp ? sp.id : '',
        amount, channel: r.channel, memo: el('[data-memo]').value.trim()
      };
      busy(true);
      try {
        const before = r.editing;
        const saved = await saveEntry(st.book, before ? { ...before, ...e } : e, before);
        r.last = `${compact(saved.date)} ${it.name} ${whoOf(saved).name} ${won(saved.amount)}`;
        toast(before ? '고쳤습니다' : '저장했습니다');
        r.editing = null;
        if (!r.keepMemo) r.memo = '';
        if (!r.keepAmount) r.amount = '';
        if (!r.keepName) { r.who = null; r.nameText = ''; }
        if (r.live) {
          if (saved.date < r.from) r.from = saved.date;
          if (saved.date > r.to) r.to = saved.date;
          r.list = await queryEntries(st.book, r.from, r.to);
        }
        await viewIncome(m);
        const f = r.keepName ? '[data-amt]' : (r.idMode ? '[data-pid]' : '[data-pname]');
        $(f, m)?.focus();
      } catch (x) { toast(x.message); }
      finally { busy(false); }
    };
    el('[data-save]').addEventListener('click', save);
    el('[data-cancel]')?.addEventListener('click', () => { r.editing = null; r.who = null; r.nameText = ''; r.amount = ''; r.memo = ''; viewIncome(m); });

    // 검색 · 목록
    const runSearch = async () => {
      const a = parseDay(el('[data-from]').value), b = parseDay(el('[data-to]').value);
      if (!a || !b || a > b) return toast('기간을 확인해 주세요 (예: 20261129 ~ 20261202)');
      r.from = a; r.to = b;
      busy(true);
      try { r.list = await queryEntries(st.book, a, b); r.searched = true; drawList(); } catch (x) { toast(x.message); } finally { busy(false); }
    };
    el('[data-search]').addEventListener('click', runSearch);
    bindPeriod(m, ([a, b]) => { el('[data-from]').value = compact(a); el('[data-to]').value = compact(b); runSearch(); });
    const HEAD = [{ t: 'No.' }, { t: '회계년도' }, { t: '주' }, { t: '날짜' }, { t: 'CODE' }, { t: '항 목' }, { t: 'ID' }, { t: '이 름' }, { t: '금 액', num: true }, { t: '배우자' }, { t: '입금구분' }, { t: '비 고' }];
    const rowsOf = () => r.list.map((e, i) => { const w = whoOf(e); return [r.list.length - i, e.fy, e.week, compact(e.date), e.code, itemPath(st.years[st.book + '/' + e.fy] || curYr(), e.code) || e.itemName || '', w.id, w.name, e.amount, spouseName(e), e.channel, e.memo || '']; });
    const drawList = () => {
      const total = r.list.reduce((s, e) => s + (Number(e.amount) || 0), 0);
      el('[data-count]').textContent = `검색결과 (${r.list.length}건, 합계 : ${won(total)})`;
      el('[data-list]').innerHTML = r.list.length ? `<table class="fin-list fin-entries"><thead><tr>${HEAD.map(h => `<th>${h.t}</th>`).join('')}<th>수 정</th><th>삭 제</th></tr></thead><tbody>
        ${rowsOf().map((row, i) => `<tr class="${r.editing && r.editing.id === r.list[i].id ? 'editing' : ''}">${row.map((v, j) => `<td class="${j === 8 ? 'num' : j === 5 || j === 11 ? 'left' : ''}">${esc(j === 8 ? won(v) : v)}</td>`).join('')}
          <td><button class="fin-ico ok" data-edit="${i}" title="수정">✔</button></td><td><button class="fin-ico del" data-del="${i}" title="삭제">✖</button></td></tr>`).join('')}</tbody></table>`
        : '<div class="fin-panel"><b>검색된 수입기록이 없습니다.</b></div>';
      $$('[data-edit]', m).forEach(b => b.addEventListener('click', () => {
        const e = r.list[Number(b.dataset.edit)];
        r.editing = e; r.date = e.date; r.week = e.week; r.fy = e.fy; r.code = e.code; r.channel = e.channel || '오프라인';
        r.who = e.memberId ? person('m', memberById(e.memberId)) : e.donorId ? person('d', donorById(e.donorId)) : null;
        r.nameText = e.nameText || ''; r.unit = 1; r.amount = won(e.amount); r.memo = e.memo || ''; r.spouseOn = !!e.spouseId || !r.who;
        viewIncome(m).then(() => window.scrollTo(0, 0));
      }));
      $$('[data-del]', m).forEach(b => b.addEventListener('click', async () => {
        const e = r.list[Number(b.dataset.del)];
        if (!confirm(`${compact(e.date)} ${whoOf(e).name} ${won(e.amount)}원 기록을 삭제할까요?`)) return;
        busy(true);
        try { await saveEntry(st.book, { ...e, deleted: true, deletedAt: nowIso(), deletedBy: FS.email }, e); r.list = r.list.filter(x => x.id !== e.id); drawList(); toast('삭제했습니다'); }
        catch (x) { toast(x.message); } finally { busy(false); }
      }));
    };
    el('[data-xls]').addEventListener('click', () => downloadXls(`수입헌금기록_${bookName(st.book)}_${compact(r.from)}-${compact(r.to)}`, HEAD, rowsOf(), `${bookName(st.book)} 수입헌금기록 · 기간 : ${compact(r.from)}~${compact(r.to)}`));
    el('[data-csv]').addEventListener('click', () => downloadCsv(`수입헌금기록_${bookName(st.book)}_${compact(r.from)}-${compact(r.to)}`, HEAD, rowsOf()));
    el('[data-isum]').addEventListener('click', () => openItemSums({ list: r.list, from: r.from, to: r.to }, st.years[st.book + '/' + r.fy] || curYr()));   // 입력 칸의 입금구분과는 상관없이 '전체'로 시작
    el('[data-multi]').addEventListener('click', () => openMulti(m));
    el('[data-bulk]').addEventListener('click', () => openBulk(m));
    if (!r.searched) { r.searched = true; try { r.list = await queryEntries(st.book, r.from, r.to); } catch (x) { toast(x.message); } }
    drawList();
  }

  /* ---------- 교인 외 헌금자 등록 ---------- */
  async function addDonor(name, memo = '') {
    name = String(name || '').trim();
    if (!name) { toast('이름을 먼저 넣어 주세요'); return null; }
    await loadDonors(true);
    const same = st.donors.filter(d => norm(d.name) === norm(name));
    if (same.length && !confirm(`교인 외 헌금자에 ‘${name}’(${same.map(d => d.no).join(', ')}번)이 이미 있습니다. 그래도 새로 등록할까요?`)) return null;
    if (!same.length && !confirm(`‘${name}’ 님을 교인 외 헌금자로 등록할까요?\n(교적에는 들어가지 않고 재정에만 등록됩니다)`)) return null;
    const { F, db } = await fs();
    busy(true);
    try {
      for (let t = 0; t < 5; t++) {
        const no = Math.max(DONOR_START - 1, ...st.donors.map(d => Number(d.no) || 0)) + 1 + t;
        const ref = F.doc(db, 'finance', '_settings', 'donors', String(no));
        const ok = await F.runTransaction(db, async tx => {
          const cur = await tx.get(ref);
          if (cur.exists()) return false;
          tx.set(ref, { no, name, memo, active: true, createdAt: nowIso(), createdBy: FS.email, updatedBy: FS.email });
          return true;
        });
        if (ok !== false) { await loadDonors(true); toast(`${name} 님을 ${no}번으로 등록했습니다`); return st.donors.find(d => d.no === no) || { id: String(no), no, name, active: true }; }
      }
      throw new Error('번호를 정하지 못했습니다. 다시 눌러 주세요.');
    } catch (e) { toast(denied(e) ? '등록 권한이 없습니다 (보안 규칙에 donors 줄이 있는지 확인해 주세요)' : e.message); return null; }
    finally { busy(false); }
  }
  async function viewDonors(m) {
    m.innerHTML = `${title('교인 외 헌금자')}
      <div class="fin-note">※ 교적에 없는 분(타교인·가족 중 비교인·단체 등)을 재정에만 등록합니다. ${DONOR_START}번부터 번호가 붙고, 기부금 영수증도 교인과 똑같이 발급됩니다.</div>
      <table class="fin-form"><tr><th>이름</th><td><input class="fi" data-dname style="width:180px"> 비고 <input class="fi" data-dmemo style="width:260px" placeholder="예: 타교인, 단체"></td>
        <td class="fin-right"><button class="fb fb-blue" data-dadd>등록</button></td></tr></table>
      <div data-dlist><div class="fin-panel">불러오는 중…</div></div>${footer()}`;
    const draw = async () => {
      try { await loadDonors(true); } catch (e) { $('[data-dlist]', m).innerHTML = `<div class="fin-panel fin-err">${esc(e.message)}</div>`; return; }
      $('[data-dlist]', m).innerHTML = `<div class="fin-count">교인 외 헌금자 ${st.donors.length}명</div>
        <table class="fin-list"><thead><tr><th>ID</th><th>이 름</th><th>비 고</th><th>등록일</th><th>사용</th></tr></thead><tbody>
        ${st.donors.length ? st.donors.map(d => `<tr class="${d.active === false ? 'gone' : ''}"><td>${esc(d.no)}</td><td>${esc(d.name)}</td><td class="left">${esc(d.memo || '')}</td><td>${esc(String(d.createdAt || '').slice(0, 10))}</td>
          <td><button class="fb fb-gray fb-sm" data-tog="${esc(d.id)}">${d.active === false ? '다시 쓰기' : '그만 쓰기'}</button></td></tr>`).join('')
          : '<tr><td colspan="5" class="fin-empty">아직 등록한 분이 없습니다.</td></tr>'}</tbody></table>`;
      $$('[data-tog]', m).forEach(b => b.addEventListener('click', async () => {
        const d = st.donors.find(x => x.id === b.dataset.tog);
        const { F, db } = await fs();
        const { id, ...rest } = d;
        try { await F.setDoc(F.doc(db, 'finance', '_settings', 'donors', id), { ...rest, active: d.active === false, updatedAt: nowIso(), updatedBy: FS.email }); draw(); }
        catch (e) { toast(denied(e) ? '권한이 없습니다' : e.message); }
      }));
    };
    $('[data-dadd]', m).addEventListener('click', async () => { if (await addDonor($('[data-dname]', m).value, $('[data-dmemo]', m).value.trim())) { $('[data-dname]', m).value = ''; $('[data-dmemo]', m).value = ''; draw(); } });
    draw();
  }

  /* ---------- 다중 입력하기: 날짜·항목·구분은 같고, 사람·금액만 여러 줄 ---------- */
  async function openMulti(m) {
    const r = recState();
    const yr = st.years[st.book + '/' + r.fy];
    const it = itemsOf(yr, 'in').find(x => x.code === r.code && !x.parent);
    if (!it) { toast('먼저 위에서 수입항목을 골라 주세요'); return; }
    const box = document.createElement('div');
    box.className = 'fin-modal';
    const N = 15;
    box.innerHTML = `<div class="fin-modal-in">
      <h3>다중 입력하기 <span class="fin-muted">${esc(bookName(st.book))} · ${compact(r.date)} (${r.week}주) · ${esc(it.name)} · ${esc(r.channel)}</span></h3>
      <div class="fin-hint">이름 또는 ID를 넣고 Tab을 누르면 교인을 찾습니다. 금액은 R·T·Y 단축키를 쓸 수 있습니다. 찾지 못한 이름은 ID 0(이름만)으로 저장됩니다.</div>
      <table class="fin-list fin-multi"><thead><tr><th>No.</th><th>ID / 이름</th><th>찾은 분</th><th>금액</th><th>비고</th></tr></thead><tbody>
      ${Array.from({ length: N }, (_, i) => `<tr data-row="${i}"><td>${i + 1}</td><td><input class="fi" data-q></td><td class="left" data-found></td><td><input class="fi fi-amt" data-a></td><td><input class="fi" data-memo></td></tr>`).join('')}
      </tbody></table>
      <div class="fin-actions"><button class="fb fb-save" data-ok>모두 저장</button> <button class="fb fb-gray" data-close>닫기</button> <b data-sum></b></div></div>`;
    (document.querySelector(".fin") || document.body).appendChild(box);
    const rows = $$('[data-row]', box).map(tr => ({ tr, who: null, name: '' }));
    const sum = () => { const t = rows.reduce((s, x) => s + (Number(digits($('[data-a]', x.tr).value)) || 0), 0); $('[data-sum]', box).textContent = `합계 ${won(t)}원`; };
    rows.forEach(x => {
      const q = $('[data-q]', x.tr), a = $('[data-a]', x.tr), f = $('[data-found]', x.tr);
      q.addEventListener('change', () => {
        const v = q.value.trim(); x.who = null; x.name = '';
        if (!v) { f.textContent = ''; return; }
        const byId = digits(v) === norm(v);
        const exact = findPeople(v).filter(p => byId || norm(p.name) === norm(v));
        if (exact.length === 1) { x.who = exact[0]; f.innerHTML = `${esc(x.who.name)} <span class="fin-muted">ID ${esc(x.who.shownId || '-')} · ${esc(x.who.kind === 'd' ? '교인 외' : '세대주 ' + (x.who.headName || '-'))}</span>`; }
        else if (exact.length > 1) { f.innerHTML = `<select class="fi" data-dup>${exact.map((p, i) => `<option value="${i}">${esc(p.name)} (ID ${esc(p.shownId || '-')} · 세대주 ${esc(p.headName || '-')})</option>`).join('')}</select>`; x.who = exact[0]; $('[data-dup]', f).addEventListener('change', e => { x.who = exact[Number(e.target.value)]; }); }
        else if (byId) { f.innerHTML = `<span class="fin-bad">ID ${esc(v)} 없음</span>`; }
        else { x.name = v; f.innerHTML = `<span class="fin-muted">ID 0 · ${esc(v)} (이름만)</span>`; }
      });
      a.addEventListener('input', () => { const v = digits(a.value); a.value = v ? won(v) : ''; sum(); });
      a.addEventListener('keydown', e => { const mul = { r: 100, t: 1000, y: 10000 }[String(e.key).toLowerCase()]; if (mul) { e.preventDefault(); const v = Number(digits(a.value)) || 0; a.value = v ? won(v * mul) : ''; sum(); } });
    });
    const close = () => box.remove();
    $('[data-close]', box).addEventListener('click', close);
    $('[data-ok]', box).addEventListener('click', async () => {
      const list = rows.map(x => ({ x, amount: Number(digits($('[data-a]', x.tr).value)) || 0, memo: $('[data-memo]', x.tr).value.trim() })).filter(y => y.amount && (y.x.who || y.x.name));
      if (!list.length) { toast('저장할 줄이 없습니다'); return; }
      if (!confirm(`${list.length}건을 저장합니다. 계속할까요?`)) return;
      const entries = list.map(({ x, amount, memo }) => {
        const sp = x.who ? spouseOf(x.who) : null;
        return { kind: 'in', fy: r.fy, week: Number(r.week) || weekOf(r.date), date: r.date, code: it.code, itemName: it.name,
          memberId: x.who && x.who.kind === 'm' ? x.who.id : '', donorId: x.who && x.who.kind === 'd' ? x.who.id : '', nameText: x.who ? '' : x.name,
          householdId: x.who ? x.who.householdId : '', spouseId: sp ? sp.id : '', amount, channel: r.channel, memo };
      });
      busy(true);
      try {
        await saveMany(st.book, entries);
        toast(`${entries.length}건을 저장했습니다`);
        close();
        if (r.date < r.from) r.from = r.date;
        if (r.date > r.to) r.to = r.date;
        r.list = await queryEntries(st.book, r.from, r.to);
        viewIncome(m);
      } catch (e) { toast(e.message); } finally { busy(false); }
    });
    $('[data-q]', rows[0].tr).focus();
  }

  /* ---------- 엑셀일괄입력 ---------- */
  async function openBulk(m) {
    const r = recState();
    const box = document.createElement('div');
    box.className = 'fin-modal';
    box.innerHTML = `<div class="fin-modal-in">
      <h3>엑셀일괄입력 <span class="fin-muted">${esc(bookName(st.book))}</span></h3>
      <div class="fin-hint">엑셀 첫 줄에 칸 제목을 넣어 주세요: <b>날짜 · 코드(또는 항목) · ID · 이름 · 금액 · 입금구분 · 비고</b> (주·회계년도는 날짜로 자동). ID가 있으면 ID로, 없으면 이름으로 교인을 찾습니다.</div>
      <div class="fin-actions"><input type="file" accept=".xls,.xlsx,.csv" data-file> <button class="fb fb-gray" data-sample>보기 파일 내려받기</button></div>
      <div data-prev></div>
      <div class="fin-actions"><button class="fb fb-save" data-ok disabled>저장</button> <button class="fb fb-gray" data-close>닫기</button></div></div>`;
    (document.querySelector(".fin") || document.body).appendChild(box);
    const close = () => box.remove();
    $('[data-close]', box).addEventListener('click', close);
    $('[data-sample]', box).addEventListener('click', () => downloadXls('엑셀일괄입력_보기', ['날짜', '코드', 'ID', '이름', '금액', '입금구분', '비고'].map(t => ({ t })), [[compact(today()), '100020', '', '홍길동', '10000', '오프라인', '']]));
    let ready = [];
    $('[data-file]', box).addEventListener('change', async e => {
      const file = e.target.files[0];
      if (!file) return;
      busy(true);
      try {
        const grids = await O.ui.readGrids(file);
        const grid = grids.find(g => g.some(row => row.some(c => /금액/.test(String(c))))) || grids[0] || [];
        const hi = grid.findIndex(row => row.some(c => /금액/.test(String(c))));
        if (hi < 0) throw new Error('‘금액’ 칸 제목을 찾지 못했습니다.');
        const H = grid[hi].map(h => norm(h).toLowerCase());
        const col = (...names) => H.findIndex(h => names.some(n => h === n || h.includes(n)));
        const c = { date: col('날짜', '일자'), code: col('코드', 'code'), item: col('항목'), id: col('id', '아이디'), name: col('이름', '성명'), amt: col('금액'), ch: col('입금구분', '구분'), memo: col('비고', '메모') };
        const out = [];
        for (const row of grid.slice(hi + 1)) {
          const get = k => c[k] >= 0 ? String(row[c[k]] ?? '').trim() : '';
          const amount = Number(digits(get('amt')));
          if (!amount) continue;
          const date = parseDay(get('date')) || r.date;
          const fy = fyOf(date);
          const yr = await loadYear(st.book, fy);
          let it = itemsOf(yr, 'in').find(x => x.code === get('code') && !x.parent) || itemsOf(yr, 'in').find(x => !x.parent && get('item') && norm(x.name) === norm(get('item').split(' ').pop()));
          if (!it && !get('code') && !get('item') && r.code) it = itemsOf(yr, 'in').find(x => x.code === r.code && !x.parent);
          let who = null, nameText = '', note = '';
          const id = digits(get('id'));
          if (id && id !== '0') { const l = findPeople(id, { includeGone: true }); if (l.length === 1) who = l[0]; else note = `ID ${id} 없음`; }
          if (!who && get('name')) {
            const l = findPeople(get('name'), { includeGone: true }).filter(p => norm(p.name) === norm(get('name')));
            if (l.length === 1) who = l[0]; else { nameText = get('name'); note = note || (l.length > 1 ? `같은 이름 ${l.length}명 → 이름만` : '교인 아님 → ID 0'); }
          }
          const sp = who ? spouseOf(who) : null;
          out.push({ ok: !!it && !!(who || nameText), note: it ? note : '항목 코드 없음', who, e: { kind: 'in', fy, week: weekOf(date), date, code: it ? it.code : '', itemName: it ? it.name : '',
            memberId: who && who.kind === 'm' ? who.id : '', donorId: who && who.kind === 'd' ? who.id : '', nameText, householdId: who ? who.householdId : '', spouseId: sp ? sp.id : '',
            amount, channel: /온라인|계좌|이체/.test(get('ch')) ? '온라인' : '오프라인', memo: get('memo') } });
        }
        ready = out.filter(x => x.ok).map(x => x.e);
        const total = ready.reduce((s, x) => s + x.amount, 0);
        $('[data-prev]', box).innerHTML = `<div class="fin-count">읽은 줄 ${out.length} · 저장할 줄 <b>${ready.length}</b> (합계 ${won(total)}원)${out.length - ready.length ? ` · <span class="fin-bad">빠지는 줄 ${out.length - ready.length}</span>` : ''}</div>
          <div class="fin-scroll"><table class="fin-list"><thead><tr><th>날짜</th><th>주</th><th>코드</th><th>항목</th><th>ID</th><th>이름</th><th>금액</th><th>구분</th><th>비고</th><th>확인</th></tr></thead><tbody>
          ${out.map(x => `<tr class="${x.ok ? '' : 'bad'}"><td>${compact(x.e.date)}</td><td>${x.e.week}</td><td>${esc(x.e.code)}</td><td>${esc(x.e.itemName)}</td><td>${esc(x.who ? x.who.shownId : '0')}</td><td>${esc(x.who ? x.who.name : x.e.nameText)}</td><td class="num">${won(x.e.amount)}</td><td>${esc(x.e.channel)}</td><td class="left">${esc(x.e.memo)}</td><td class="left">${esc(x.ok ? x.note : (x.note || '저장 안 됨'))}</td></tr>`).join('')}</tbody></table></div>`;
        $('[data-ok]', box).disabled = !ready.length;
      } catch (x) { $('[data-prev]', box).innerHTML = `<div class="fin-panel fin-err">${esc(x.message)}</div>`; }
      finally { busy(false); }
    });
    $('[data-ok]', box).addEventListener('click', async () => {
      if (!ready.length || !confirm(`${ready.length}건을 저장합니다. 계속할까요?`)) return;
      busy(true);
      try {
        await saveMany(st.book, ready);
        toast(`${ready.length}건을 저장했습니다`);
        const ds = ready.map(x => x.date).sort();
        if (ds[0] < r.from) r.from = ds[0];
        if (ds[ds.length - 1] > r.to) r.to = ds[ds.length - 1];
        r.list = await queryEntries(st.book, r.from, r.to);
        close(); viewIncome(m);
      } catch (x) { toast(x.message); } finally { busy(false); }
    });
  }

  /* ====================== 6. 수입검색 ====================== */
  const GROUPS = [['list', '목록'], ['item', '항목별 합계'], ['person', '개인별 합계'], ['week', '주별 합계'], ['month', '월별 합계'], ['channel', '입금구분별 합계']];
  // 수입검색 정렬: 날짜 · 코드 · 이름(ㄱㄴㄷ) · 금액 · 항목(이름) · 입력순
  const SORT_KEYS = [['date', '날짜'], ['code', '코드'], ['name', '이름'], ['amount', '금액'], ['item', '항목'], ['input', '입력순']];
  const tsOf = e => { const c = e.createdAt; return !c ? 0 : typeof c.toMillis === 'function' ? c.toMillis() : c.seconds ? c.seconds * 1000 : (typeof c === 'number' ? c : Date.parse(c) || 0); };
  function sortEntries(list, keys, yr) {
    const ko = (a, b) => a === b ? 0 : !a ? 1 : !b ? -1 : a.localeCompare(b, 'ko');
    const val = {
      date: e => e.date || '', code: e => String(e.code || ''), amount: e => Number(e.amount) || 0, input: e => tsOf(e),
      name: e => whoOf(e).name || '', item: e => itemPath(st.years[st.book + '/' + e.fy] || yr, e.code) || e.itemName || ''
    };
    const cmp = {
      date: (a, b) => a.localeCompare(b), code: (a, b) => a.localeCompare(b), amount: (a, b) => a - b, input: (a, b) => a - b, name: ko, item: ko
    };
    const ks = (keys || []).filter(k => k[0] && val[k[0]]);
    const memo = new Map(list.map(e => [e, ks.map(([k]) => val[k](e))]));
    list.sort((a, b) => {
      const va = memo.get(a), vb = memo.get(b);
      for (let i = 0; i < ks.length; i++) {
        const [k, d] = ks[i];
        let r = cmp[k](va[i], vb[i]);
        // 이름·항목이 빈 것은 오름·내림 상관없이 맨 뒤
        if ((k === 'name' || k === 'item') && (!va[i] || !vb[i])) { if (r) return r; continue; }
        if (r) return d === 'desc' ? -r : r;
      }
      return tsOf(a) - tsOf(b) || String(a.id).localeCompare(String(b.id));
    });
    return list;
  }
  async function viewSearch(m) {
    if (!st.srch) { const [from, to] = periodOf('month'); st.srch = { from, to, code: '', q: '', channel: '', memo: '', group: 'list', list: [], searched: false, fy: fyOf(today()) }; }
    const s = st.srch;
    if (!s.sort) s.sort = ls.get('gj_fin_sort', null) || [['date', 'desc'], ['input', 'desc'], ['', 'asc']];
    m.innerHTML = `${title('수입검색')}<div class="fin-panel">불러오는 중…</div>`;
    let yr;
    try { [yr] = await Promise.all([loadYear(st.book, s.fy), loadPeople()]); } catch (e) { m.innerHTML = `${title('수입검색')}<div class="fin-panel fin-err">${esc(e.message)}</div>`; return; }
    m.innerHTML = `${title('수입검색')}
      <table class="fin-form fin-rec">
        <tr><th>기간</th><td><input class="fi fi-date" data-from value="${compact(s.from)}"> ~ <input class="fi fi-date" data-to value="${compact(s.to)}"> ${periodHtml()}</td>
          <th>재정종류</th><td><b>${esc(bookName(st.book))}</b></td></tr>
        <tr><th>수입항목</th><td><select class="fi" data-fy>${fySelect(s.fy)}</select> <select class="fi fi-item" data-code>${itemOptions(yr, 'in', s.code, { leafOnly: false })}</select>
            <span class="fin-hint">위 항목을 고르면 그 아래 항목까지 함께 찾습니다</span></td>
          <th>입금구분</th><td><select class="fi" data-ch><option value="">전체</option>${CHANNELS.map(c => `<option ${c === s.channel ? 'selected' : ''}>${c}</option>`).join('')}</select></td></tr>
        <tr><th>이름·ID</th><td><input class="fi" data-q value="${esc(s.q)}" placeholder="이름 또는 ID (비우면 전체)" style="width:200px"> <span class="fin-lbl">비고</span> <input class="fi" data-memo value="${esc(s.memo)}" style="width:180px"></td>
          <th>보기</th><td><select class="fi" data-group>${GROUPS.map(([k, l]) => `<option value="${k}" ${k === s.group ? 'selected' : ''}>${l}</option>`).join('')}</select></td></tr>
        <tr data-sortrow><th>정렬</th><td colspan="3"><span class="fin-sortbar">${s.sort.map((x, i) => `<span class="fin-sortone"><b>${i + 1}</b><select class="fi" data-sk="${i}">${(i ? [['', '(없음)']] : []).concat(SORT_KEYS).map(([k, l]) => `<option value="${k}" ${k === x[0] ? 'selected' : ''}>${l}</option>`).join('')}</select><select class="fi" data-sd="${i}"><option value="asc" ${x[1] === 'asc' ? 'selected' : ''}>▲</option><option value="desc" ${x[1] === 'desc' ? 'selected' : ''}>▼</option></select></span>`).join('')}</span>
          <span class="fin-hint">▲ 작은 것·ㄱ부터, ▼ 큰 것·최근부터. 1번이 같으면 2번, 그다음 3번으로 정렬합니다</span></td></tr>
      </table>
      <div class="fin-actions"><button class="fb fb-red" data-go2>검색</button> <button class="fb fb-isum" data-isum>헌금항목별합계</button> <button class="fb fb-green" data-xls>엑셀실행</button> <button class="fb fb-gray" data-csv>CSV</button> <button class="fb fb-gray" data-print>인쇄</button> <b data-count></b></div>
      <div data-out></div>${footer()}`;
    const el = x => $(x, m);
    el('[data-fy]').addEventListener('change', async e => { s.fy = Number(e.target.value); const y = await loadYear(st.book, s.fy); el('[data-code]').innerHTML = itemOptions(y, 'in', s.code, { leafOnly: false }); });
    let table = { head: [], rows: [] };
    const draw = () => {
      const y = st.years[st.book + '/' + s.fy];
      const codes = s.code ? new Set(codesUnder(y, s.code)) : null;
      const qs = norm(s.q), qd = digits(s.q);
      const noCh = s.list.filter(e => (!codes || codes.has(e.code)) && (!s.memo || String(e.memo || '').includes(s.memo)) &&
        (!qs || (() => { const w = whoOf(e); return qd && qd === qs ? w.id === qd : norm(w.name).includes(qs); })()));
      const list = noCh.filter(e => !s.channel || e.channel === s.channel);
      s.shownNoCh = noCh;
      const total = list.reduce((t, e) => t + (Number(e.amount) || 0), 0);
      s.shown = list;
      el('[data-count]').textContent = `검색결과 (${list.length}건, 합계 : ${won(total)})`;
      el('[data-sortrow]').hidden = s.group !== 'list';
      if (s.group === 'list') sortEntries(list, s.sort, y);
      const groupBy = (keyFn, labelFn) => {
        const mp = new Map();
        list.forEach(e => { const k = keyFn(e); const g = mp.get(k) || { k, n: 0, sum: 0, e }; g.n++; g.sum += Number(e.amount) || 0; mp.set(k, g); });
        return [...mp.values()].map(g => ({ ...g, label: labelFn(g) }));
      };
      if (s.group === 'list') {
        table = { head: [{ t: 'No.' }, { t: '회계년도' }, { t: '주' }, { t: '날짜' }, { t: 'CODE' }, { t: '항 목' }, { t: 'ID' }, { t: '이 름' }, { t: '금 액', num: true }, { t: '배우자' }, { t: '입금구분' }, { t: '비 고' }],
          rows: list.map((e, i) => { const w = whoOf(e); return [i + 1, e.fy, e.week, compact(e.date), e.code, itemPath(st.years[st.book + '/' + e.fy] || y, e.code) || e.itemName, w.id, w.name, e.amount, spouseName(e), e.channel, e.memo || '']; }) };
      } else {
        let gs = [];
        if (s.group === 'item') gs = groupBy(e => e.code, g => [g.k, itemPath(y, g.k) || g.e.itemName]).sort((a, b) => a.k.localeCompare(b.k));
        if (s.group === 'person') gs = groupBy(e => e.memberId || (e.donorId ? 'D' + e.donorId : 'T' + e.nameText), g => { const w = whoOf(g.e); return [w.id, w.name]; }).sort((a, b) => b.sum - a.sum);
        if (s.group === 'week') gs = groupBy(e => e.date.slice(0, 7) + '-' + e.week, g => [g.k.slice(0, 7).replace('-', '년 ') + '월', g.e.week + '주']).sort((a, b) => a.k.localeCompare(b.k));
        if (s.group === 'month') gs = groupBy(e => e.date.slice(0, 7), g => [g.k.replace('-', '년 ') + '월', '']).sort((a, b) => a.k.localeCompare(b.k));
        if (s.group === 'channel') gs = groupBy(e => e.channel || '-', g => [g.k, '']);
        const h2 = { item: ['코드', '항목'], person: ['ID', '이름'], week: ['월', '주'], month: ['월', ''], channel: ['입금구분', ''] }[s.group];
        table = { head: [{ t: h2[0] }, { t: h2[1] }, { t: '건수', num: true }, { t: '합계', num: true }, { t: '비율' }],
          rows: gs.map(g => [g.label[0], g.label[1], g.n, g.sum, total ? (g.sum / total * 100).toFixed(1) + '%' : '']) };
        if (gs.length) table.rows.push(['합 계', '', list.length, total, '100%']);
      }
      el('[data-out]').innerHTML = table.rows.length ? `<table class="fin-list${s.group === 'list' ? ' fin-entries' : ''}"><thead><tr>${table.head.map(h => `<th>${h.t}</th>`).join('')}</tr></thead><tbody>
        ${table.rows.map((row, i) => `<tr class="${s.group !== 'list' && i === table.rows.length - 1 ? 'total' : ''}">${row.map((v, j) => `<td class="${table.head[j].num ? 'num' : ''}">${esc(table.head[j].num ? won(v) : v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`
        : '<div class="fin-panel"><b>검색된 수입기록이 없습니다.</b></div>';
    };
    const run = async () => {
      const a = parseDay(el('[data-from]').value), b = parseDay(el('[data-to]').value);
      if (!a || !b || a > b) return toast('기간을 확인해 주세요');
      Object.assign(s, { from: a, to: b, code: el('[data-code]').value, q: el('[data-q]').value.trim(), channel: el('[data-ch]').value, memo: el('[data-memo]').value.trim(), group: el('[data-group]').value });
      busy(true);
      try { s.list = await queryEntries(st.book, a, b); s.searched = true; draw(); } catch (e) { toast(e.message); } finally { busy(false); }
    };
    el('[data-go2]').addEventListener('click', run);
    el('[data-q]').addEventListener('keydown', e => { if (e.key === 'Enter') run(); });
    el('[data-group]').addEventListener('change', () => { s.group = el('[data-group]').value; if (s.searched) draw(); });
    $$('[data-sk], [data-sd]', m).forEach(x => x.addEventListener('change', () => {
      s.sort = s.sort.map((_, i) => [el(`[data-sk="${i}"]`).value, el(`[data-sd="${i}"]`).value]);
      ls.set('gj_fin_sort', s.sort);
      if (s.searched) draw();
    }));
    bindPeriod(m, ([a, b]) => { el('[data-from]').value = compact(a); el('[data-to]').value = compact(b); run(); });
    const fname = () => `수입검색_${bookName(st.book)}_${compact(s.from)}-${compact(s.to)}`;
    // 입금구분·항목·보기는 바꾸면 [검색] 없이 바로 다시 그림 (이미 받아 온 목록을 거르기만 함)
    el('[data-ch]').addEventListener('change', () => { s.channel = el('[data-ch]').value; if (s.searched) draw(); });
    el('[data-code]').addEventListener('change', () => { s.code = el('[data-code]').value; if (s.searched) draw(); });
    el('[data-isum]').addEventListener('click', async () => {
      // 위 칸에 지금 적힌 조건 그대로: 기간이 바뀌었으면 먼저 검색, 아니면 거르기만 다시
      const a = parseDay(el('[data-from]').value), b = parseDay(el('[data-to]').value);
      if (!s.searched || a !== s.from || b !== s.to) { await run(); if (!s.searched) return; }
      else { Object.assign(s, { code: el('[data-code]').value, q: el('[data-q]').value.trim(), channel: el('[data-ch]').value, memo: el('[data-memo]').value.trim() }); draw(); }
      const fil = s.code || s.q || s.memo;
      openItemSums({ list: s.shownNoCh || s.list, from: s.from, to: s.to, channel: s.channel }, st.years[st.book + '/' + s.fy], 'in',
        `검색한 기간(${compact(s.from)}~${compact(s.to)})의 ${esc(bookName(st.book))} 수입${fil ? ' 중 <b>항목·이름·비고 조건에 맞는 것만</b>' : ''} 합계입니다. 입금구분은 위에서 바로 바꿀 수 있습니다.`);
    });
    el('[data-xls]').addEventListener('click', () => downloadXls(fname(), table.head, table.rows, `${bookName(st.book)} 수입검색 · 기간 : ${compact(s.from)}~${compact(s.to)}`));
    el('[data-csv]').addEventListener('click', () => downloadCsv(fname(), table.head, table.rows));
    el('[data-print]').addEventListener('click', () => window.print());
    if (s.searched) draw();
  }

  /* ====================== 기간단위검색(결산) ======================
   * 지금 쓰는 결산서와 같은 계산
   *   예산 · 이전결산누계(회계연도 시작 ~ 기간 전날) · 기간결산 · 결산누계 · 달성률(수입)/집행률(지출) · 차액
   *   차액: 수입 = 결산누계 − 예산, 지출 = 예산 − 결산누계
   *   위 항목은 아래 항목의 합. 수입부총계/지출부총계 = 맨 위(0단계) 항목의 합
   *   전기이월: 기간결산 = 기간이 시작될 때 남은 돈, 결산누계 = 그해 처음 넘어온 돈(예산 화면에서 넣음)
   *   차기이월: 기간결산 = 기간이 끝날 때 남은 돈,   결산누계 = 지금까지 남은 돈
   *   총액(수입) = 수입부총계 + 전기이월, 총액(지출) = 지출부총계 + 차기이월 → 두 총액이 같아야 함
   */
  async function queryAll(book, from, to) {
    const { F, db } = await fs();
    let snap;
    try { snap = await F.getDocs(F.query(F.collection(db, 'finance', book, 'entries'), F.where('date', '>=', from), F.where('date', '<=', to))); }
    catch (e) { throw fail(e, '기록을 읽을'); }
    return snap.docs.map(d => ({ ...d.data(), id: d.id })).filter(e => !e.deleted);
  }
  // 반올림까지 디모데와 같게: ÷예산 ×100 ×10 순서로 곱하고, 정확히 반이면 짝수 쪽으로 (51.75→51.7, 59.25→59.2, 98.75→98.8)
  const pct = (a, b) => { if (!b) return '0%'; const x = a / b * 100 * 10, f = Math.floor(x), v = (x - f === 0.5 ? f + (f % 2 ? 1 : 0) : Math.round(x)) / 10; return (Number.isInteger(v) ? v : v.toFixed(1)) + '%'; };
  // 항목별 합계 → 위 항목은 아래 항목 합 (자기 코드로 직접 들어간 금액도 더함)
  function rollUp(items, own) {
    const out = items.map(it => ({ ...it, v: own[it.code] || 0 }));
    for (let i = out.length - 1; i >= 0; i--) {
      for (let j = i + 1; j < out.length && out[j].level > out[i].level; j++) if (out[j].level === out[i].level + 1) out[i].v += out[j].v;
    }
    return out;
  }
  function budgetOf(yr, items) {
    const b = (yr && yr.budget) || {};
    const leaf = {}; items.forEach(it => { if (!it.parent) leaf[it.code] = Number(b[it.code]) || 0; });
    const rolled = rollUp(items, leaf);
    // 아래 항목에 예산이 하나도 없으면 위 항목에 직접 넣은 예산을 씀
    return Object.fromEntries(rolled.map(it => [it.code, it.parent && !it.v ? (Number(b[it.code]) || 0) : it.v]));
  }
  async function buildReport(book, fy, from, to) {
    const yr = await loadYear(book, fy);
    const [fyStart] = fyRange(fy);
    const list = await queryAll(book, fyStart, to);
    const sumBy = (kind, a, b) => { const o = {}; list.forEach(e => { if ((e.kind || 'in') === kind && e.date >= a && e.date <= b) o[e.code] = (o[e.code] || 0) + (Number(e.amount) || 0); }); return o; };
    const dayBefore = d => { const x = toDate(d); x.setDate(x.getDate() - 1); return ymd(x); };
    const prevEnd = dayBefore(from);
    const side = kind => {
      const items = itemsOf(yr, kind);
      const bud = budgetOf(yr, items);
      const prev = rollUp(items, from > fyStart ? sumBy(kind, fyStart, prevEnd) : {});
      const cur = rollUp(items, sumBy(kind, from, to));
      const rows = items.map((it, i) => {
        const B = bud[it.code] || 0, P = prev[i].v, C = cur[i].v, T = P + C;
        return { code: it.code, name: it.name, level: it.level, B, P, C, T, rate: pct(T, B), diff: kind === 'in' ? T - B : B - T };
      });
      const tops = rows.filter(r => r.level === 0);
      const sub = ['B', 'P', 'C', 'T'].reduce((o, k) => { o[k] = tops.reduce((s2, r) => s2 + r[k], 0); return o; }, {});
      return { rows, sub, kind, items };
    };
    const inc = side('in'), exp = side('out');
    const carryIn = Number(yr.carryIn) || 0;                                     // 그해 처음 넘어온 돈
    const startBal = carryIn + inc.sub.P - exp.sub.P;                            // 기간 시작 때 남은 돈
    const endBal = startBal + inc.sub.C - exp.sub.C;                             // 기간 끝 남은 돈
    const nowBal = carryIn + inc.sub.T - exp.sub.T;                              // 누계로 남은 돈 (= endBal)
    const special = (code, name, B, P, C, T, kind) => ({ code, name, level: 0, B, P, C, T, rate: pct(T, B), diff: kind === 'in' ? T - B : B - T, special: true });
    inc.rows.push(special('999901', '수입부총계', inc.sub.B, inc.sub.P, inc.sub.C, inc.sub.T, 'in'));
    inc.rows.push({ ...special('999902', '전기이월', 0, null, startBal, carryIn, 'in'), rate: '0%' });   // 차액 = 결산누계 − 예산(0) (디모데와 같음)
    inc.rows.push({ ...special('999903', '총액', inc.sub.B, null, inc.sub.C + startBal, inc.sub.T + carryIn, 'in') });
    exp.rows.push(special('999901', '지출부총계', exp.sub.B, exp.sub.P, exp.sub.C, exp.sub.T, 'out'));
    exp.rows.push({ ...special('999902', '차기이월', 0, null, endBal, nowBal, 'out'), rate: '0%', diff: -nowBal });
    exp.rows.push(special('999903', '총액', exp.sub.B, null, exp.sub.C + endBal, exp.sub.T + nowBal, 'out'));
    return { fy, from, to, prevEnd, fyStart, list, inc, exp, count: list.length, ok: inc.rows[inc.rows.length - 1].T === exp.rows[exp.rows.length - 1].T };
  }
  const signLabels = () => (Array.isArray(st.settings.sign) && st.settings.sign.length ? st.settings.sign : SIGN_DEFAULT);
  const signBox = () => `<div id='signBox' align='right' class="fin-sign"><table border='1'><tr height='22' align='center'>${signLabels().map(l => `<td width='70'>${esc(l)}</td>`).join('')}</tr><tr height='80' align='center'>${signLabels().map(() => '<td></td>').join('')}</tr></table></div>`;
  const BG = ['#8b9dc3', '#dfe3ee', '#f7f7f7', '#ffffff'];
  // 화면 · 인쇄 · 엑셀이 모두 이 한 가지 모양을 씀
  // 인쇄 고르기: noSign 결재란 빼기 · noPrev 이전결산누계 빼기 · only 'in'/'out' 한쪽만 · maxLevel 몇 단계까지 · oneSheet 수입·지출을 한 장에
  function reportHtml(R, { forExcel = false, screen = false, noSign = false, noPrev = false, only = '', maxLevel = 9, oneSheet = false } = {}) {
    const n = v => v === null || v === undefined ? '' : won(v);
    const numTd = (v, c, dk) => `<td class="${c}${dk && v ? ' fin-dk' : ''}"${dk && v ? ` data-dk="${dk}" title="누르면 내역을 봅니다"` : ''} align="right" style="mso-number-format:\#\,0;text-align:right;">${n(v)}</td>`;
    // 휴대폰: 처음부터 본 결산이면 '예산·결산누계·달성률', 기간만 본 결산이면 '기간결산·결산누계·달성률'
    const fromStart = R.from === fyRange(R.fy)[0];
    const dk = (side, r, col) => screen && !r.special && side.kind ? `${side.kind}|${r.code}|${col}` : '';
    const name = r => screen ? `<td class="rn fin-lv" style="--lv:${r.level};text-align:left;white-space:nowrap;">${esc(r.name)}</td>`
      : `<td style="padding-left:5px;text-align:left;white-space:nowrap;">&nbsp;&nbsp;${'　　'.repeat(r.level)}${esc(r.name)}</td>`;
    const table = (side, rateLabel) => `<table width='100%' border='1' cellpadding='0' cellspacing='0' class="fin-rep${screen ? ` rep-slim ${fromStart ? 'rs-year' : 'rs-period'}` : ''}">
      <tr align="center" style="height:20px;"><td class="th cd" style="width:60px;">코드</td><td class="th rn" style="width:150px;">분류항목</td><td class="th rb" style="width:80px;">예산</td>${noPrev ? '' : '<td class="th rp" style="width:80px;">이전결산누계</td>'}<td class="th rc" style="width:80px;">기간결산</td><td class="th rt" style="width:80px;">결산누계</td><td class="th rr" style="width:60px;">${rateLabel}</td><td class="th rd" style="width:80px;">차액</td></tr>
      ${side.rows.filter(r => r.special || r.level <= maxLevel).map(r => `<tr style="height:20px;background-color:${r.special ? BG[0] : BG[Math.min(r.level, 3)]};">
        <td class="cd" style="padding-left:5px;text-align:left;">${esc(r.code)}</td>
        ${name(r)}
        ${numTd(r.B, 'rb')}${noPrev ? '' : numTd(r.P, 'rp', dk(side, r, 'P'))}${numTd(r.C, 'rc', dk(side, r, 'C'))}${numTd(r.T, 'rt', dk(side, r, 'T'))}<td class="rr" align="right">${esc(r.rate)}</td>${numTd(r.diff, 'rd')}</tr>`).join('')}
    </table>`;
    const bar = screen ? `<label class="fin-slimbar"><input type="checkbox" data-showall ${showAll() ? 'checked' : ''}> 자세히 보기 <small>(이전결산누계·${fromStart ? '기간결산' : '예산'}·차액까지)</small></label>` : '';
    const cap = `<p>회계년도 : ${R.fy}년, 기간 : ${compact(R.from)}~${compact(R.to)}</p>`;
    const sub = t => screen ? `<h3 class="fin-sub rep-sub">${t}</h3>` : '';
    const sb = () => noSign ? '' : signBox();
    const h = t => !screen && (only || oneSheet) ? `<h4 style="margin:8px 0 4px">${t}</h4>` : '';
    const inPart = `${sb()}<p></p>${sub('수입')}${h('수입')}${table(R.inc, '달성률')}`;
    const outPart = `${oneSheet ? '' : sb()}<p></p>${sub('지출')}${h('지출')}${table(R.exp, '집행률')}`;
    const body = only === 'in' ? cap + inPart : only === 'out' ? cap + outPart
      : `${cap}${bar}${inPart}${oneSheet ? '' : '<div class="fin-pagebreak"></div>'}${forExcel ? '<p></p>' : ''}${outPart}`;
    return forExcel ? `<meta http-equiv=Content-Type content="text/html; charset=utf-8"><style>td { mso-number-format:\@; } .th{background:#eeeeee;}</style>${body}` : body;
  }
  // 결산표 금액을 누르면: 그 항목(아래 항목 포함)의 기록을 날짜 순으로
  async function showDrill(R, key) {
    try { await loadPeople(); } catch (x) { /* 이름 없이 보여 줌 */ }
    const [kind, code, col] = key.split('|');
    const side = kind === 'in' ? R.inc : R.exp;
    const items = side.items || [];
    const i = items.findIndex(it => it.code === code);
    if (i < 0) return;
    const codes = new Set([code]);
    for (let j = i + 1; j < items.length && items[j].level > items[i].level; j++) codes.add(items[j].code);
    const nameOf = Object.fromEntries(items.map(it => [it.code, it.name]));
    const [a, b] = col === 'P' ? [R.fyStart, R.prevEnd] : col === 'C' ? [R.from, R.to] : [R.fyStart, R.to];
    const list = (R.list || []).filter(e => (e.kind || 'in') === kind && codes.has(e.code) && e.date >= a && e.date <= b)
      .sort((x, y) => x.date.localeCompare(y.date) || (Number(x.amount) || 0) - (Number(y.amount) || 0));
    const total = list.reduce((t, e) => t + (Number(e.amount) || 0), 0);
    const who = e => kind === 'in' ? whoOf(e).name : (e.payee || '');
    const sig = e => [e.date, Number(e.amount) || 0, e.code, e.memberId || e.donorId || e.nameText || e.payee || '', e.memo || ''].join('|');
    const cnt = {}; list.forEach(e => { const k = sig(e); cnt[k] = (cnt[k] || 0) + 1; });
    const dup = list.filter(e => cnt[sig(e)] > 1).length;
    const multi = codes.size > 1;
    const colName = { P: '이전결산누계', C: '기간결산', T: '결산누계' }[col];
    const box = document.createElement('div');
    box.className = 'fin-modal';
    box.innerHTML = `<div class="fin-modal-in fin-drill">
      <div class="fin-drillhead"><h3>${esc(nameOf[code] || code)} <span class="fin-muted">${colName} · ${compact(a)}~${compact(b)}</span></h3><button class="fb fb-gray fin-x" data-close aria-label="닫기">✕ 닫기</button></div>
      <p class="fin-drillsum">${list.length}건 · 합계 <b>${won(total)}</b>원${dup ? ` · <span class="fin-bad">같은 날·같은 금액·같은 내용 ${dup}건 (중복인지 확인해 주세요)</span>` : ''}</p>
      <div class="fin-aggwrap"><table class="fin-list fin-drilltab"><thead><tr><th>번호</th><th>날짜</th><th>금액</th><th>내역</th></tr></thead><tbody>
      ${list.map((e, n) => { const w = who(e); const t = [multi ? nameOf[e.code] || e.itemName || e.code : '', w, e.memo || ''].filter(Boolean).join(' · ');
        return `<tr class="${cnt[sig(e)] > 1 ? 'fin-dup' : ''}"><td>${n + 1}</td><td>${compact(e.date)}</td><td class="num">${won(e.amount)}</td><td class="left">${esc(t)}</td></tr>`; }).join('') || '<tr><td colspan="4">기록이 없습니다.</td></tr>'}
      </tbody><tfoot><tr class="total"><td colspan="2">합계</td><td class="num">${won(total)}</td><td></td></tr></tfoot></table></div>
      <div class="fin-actions"><button class="fb fb-gray" data-close>닫기</button></div></div>`;
    (document.querySelector('.fin') || document.body).appendChild(box);
    const esc2 = ev => { if (ev.key === 'Escape') close(); };
    const close = () => { box.remove(); document.removeEventListener('keydown', esc2); };
    $$('[data-close]', box).forEach(x => x.addEventListener('click', close));
    box.addEventListener('click', ev => { if (ev.target === box) close(); });
    document.addEventListener('keydown', esc2);
  }
  async function viewReport(m) {
    if (!st.rep) { const fy = fyOf(today()); const [a] = fyRange(fy); st.rep = { fy, from: a, to: today(), R: null }; }
    const s = st.rep;
    m.innerHTML = `${title('기간단위검색(결산)')}
      <table class="fin-form"><tr><th>회계년도</th><td><select class="fi" data-fy>${fySelect(s.fy)}</select></td>
        <th>기간</th><td><input class="fi fi-date" data-from value="${compact(s.from)}"> ~ <input class="fi fi-date" data-to value="${compact(s.to)}">
          <i class="fin-br"></i><button class="fb fb-blue" data-pbtn>기간선택</button></td>
        <th>재정종류</th><td><b>${esc(bookName(st.book))}</b></td></tr></table>
      <div class="fin-actions"><button class="fb fb-red" data-go2>검색</button> <button class="fb fb-gray" data-print>인쇄</button> <button class="fb fb-green" data-xls>엑셀 저장</button> <b data-msg></b></div>
      <div class="fin-report" data-out>${s.R ? '' : '<div class="fin-panel">회계년도와 기간을 고르고 [검색]을 눌러 주세요.</div>'}</div>${footer()}`;
    const el = x => $(x, m);
    const fixFy = () => { s.fy = Number(el('[data-fy]').value); };
    el('[data-fy]').addEventListener('change', () => { fixFy(); const [a, b] = fyRange(s.fy); el('[data-from]').value = compact(a); el('[data-to]').value = compact(b < today() ? b : (a > today() ? b : today())); });
    // 기간선택 창: 고른 기간의 회계연도로 맞추고, 회계연도를 넘으면 그 안으로 줄임
    el('[data-pbtn]').addEventListener('click', () => {
      fixFy();
      openPeriodPicker({ fy: s.fy, from: parseDay(el('[data-from]').value) || s.from, onPick: ([a, b], fyHint) => {
        const fy = fyHint || fyOf(a);
        const sel = el('[data-fy]');
        if (!$$('option', sel).some(o => Number(o.value || o.textContent) === fy)) sel.insertAdjacentHTML('beforeend', `<option>${fy}</option>`);
        sel.value = String(fy);
        const [fa, fz] = fyRange(fy);
        el('[data-from]').value = compact(a < fa ? fa : a); el('[data-to]').value = compact(b > fz ? fz : b); run();
      } });
    });
    const draw = () => {
      el('[data-out]').innerHTML = reportHtml(s.R, { screen: true });
      el('[data-out]').onclick = ev => { const td = ev.target.closest('[data-dk]'); if (td) showDrill(s.R, td.dataset.dk).catch(x => toast(x.message)); };
      el('[data-msg]').innerHTML = s.R.ok ? '' : '<span class="fin-bad">수입 총액과 지출 총액이 맞지 않습니다. 이월 금액을 확인해 주세요.</span>';
    };
    const run = async () => {
      fixFy();
      const a = parseDay(el('[data-from]').value), b = parseDay(el('[data-to]').value);
      const [fa, fz] = fyRange(s.fy);
      if (!a || !b || a > b) return toast('기간을 확인해 주세요');
      if (a < fa || b > fz) return toast(`기간은 ${s.fy} 회계연도(${compact(fa)}~${compact(fz)}) 안에서 골라 주세요`);
      s.from = a; s.to = b;
      busy(true);
      try { s.R = await buildReport(st.book, s.fy, a, b); s.R.book = st.book; s.book = st.book; draw(); } catch (e) { toast(e.message); } finally { busy(false); }
    };
    el('[data-go2]').addEventListener('click', run);
    el('[data-print]').addEventListener('click', () => { if (!s.R) return toast('먼저 [검색]을 눌러 주세요'); openReportPrint(s.R); });
    el('[data-xls]').addEventListener('click', () => { if (!s.R) return toast('먼저 [검색]을 눌러 주세요'); download(`결산서_${bookName(st.book)}_${compact(s.from)}-${compact(s.to)}.xls`, '﻿' + reportHtml(s.R, { forExcel: true }), 'application/vnd.ms-excel;charset=utf-8'); });
    if (s.R && s.book === st.book) draw();
  }
  // 인쇄: 결산서만 새 창에 같은 모양으로
  function printHtml(t, html) {
    const w = window.open('', '_blank');
    if (!w) { toast('팝업이 막혀 있습니다. 화면에서 Ctrl+P 로 인쇄해 주세요.'); window.print(); return; }
    w.document.write(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${esc(t)}</title><style>.fd-short,.fin-slimbar{display:none!important}.fin-lv{padding-left:calc(8px + var(--lv,0)*28px)} 
      body{font-family:'Malgun Gothic',sans-serif;font-size:12px;margin:16px;color:#000;background:#fff}
      table{border-collapse:collapse} .fin-rep td{border:1px solid #888;padding:2px 4px} .fin-rep td.th{background:#eeeeee;text-align:center}
      .fin-sign table{border-collapse:collapse;margin-left:auto} .fin-sign td{border:1px solid #888}
      .fin-pagebreak{page-break-before:always;break-before:page}
      @page{size:A4;margin:12mm} *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
    </style></head><body>${html}</body></html>`);
    w.document.close();
    w.focus();
    setTimeout(() => { try { w.print(); } catch (e) { /* 무시 */ } }, 300);
  }

  /* ====================== 인쇄용 공용 모양 ====================== */
  const PR_CSS = `<style>
    .pr{font-family:'Malgun Gothic',sans-serif;color:#000}
    .pr h2{font-size:18px;margin:0 0 4px;text-align:center} .pr h3{font-size:15px;margin:14px 0 6px;border-bottom:2px solid #333;padding-bottom:2px}
    .pr h4{font-size:13px;margin:10px 0 4px} .pr p.cap{margin:0 0 8px;text-align:center}
    .pr table.pt{width:100%;border-collapse:collapse;font-size:11px;margin:0 0 6px;background:#fff}
    .pr .pt td,.pr .pt th{border:1px solid #888;padding:2px 4px;text-align:left} .pr .pt th{background:#eee;text-align:center;white-space:nowrap}
    .pr .pt .n{text-align:right;white-space:nowrap} .pr .pt .c{text-align:center;white-space:nowrap}
    .pr .pt tr.gh td{background:#dfe3ee;font-weight:700} .pr .pt tr.st td{background:#f3f3f3;font-weight:700} .pr .pt tr.tt td{background:#8b9dc3;font-weight:800}
    .pr .pt tr{page-break-inside:avoid;break-inside:avoid} .pr .pt .lv1{padding-left:18px} .pr .pt .lv2{padding-left:32px} .pr .pt .lv3{padding-left:46px}
    .pr .pbk{page-break-before:always;break-before:page} .pr .none{color:#666;margin:4px 0 8px}
    .pr table.wk-in{table-layout:fixed} .pr .wk-in td{overflow:hidden;white-space:nowrap;text-overflow:ellipsis} .pr .wk-in tr.gh td,.pr .wk-in tr.st td,.pr .wk-in tr.tt td{white-space:normal} .pr .wsp{height:10px} .pr .wk-in col.cn{width:22%} .pr .wk-in col.ca{width:11.33%} .pr .wk-in td.wn{border-right:0} .pr .wk-in td.n{border-left:0}
    .pr .wk-in tbody tr:not(.gh):not(.st) td{border-top:1px solid #ddd;border-bottom:1px solid #ddd} .pr .wk-in tr.st td,.pr .wk-in tr.tt td{text-align:right}
    .pr .bs .pt .r{text-align:right;white-space:nowrap} .pr .bs h2{margin:16px 0 5px} .pr .bs h2.big{font-size:23px;margin:0 0 8px} .pr .bs p.lc{margin:0 0 3px} .pr .bs p.ft{margin:0;font-size:10px;color:#333} .pr .bs tr.b td{font-weight:700} .pr .bs .keep{break-inside:avoid;page-break-inside:avoid}
    .pr .bs .pt th{background:#d9d9d9;white-space:normal} .pr .bs .pt td{border-color:#444} .pr .bs .pt td.cd{font-size:9.5px;width:42px} .pr .bs .four table,.pr .bs .six table,.pr .bs .five table{table-layout:fixed;font-size:12.5px} .pr .bs .four td,.pr .bs .six td,.pr .bs .five td{padding:4px 7px;height:17px}
    .pr .on{font-size:12px} .pr .spl{font-weight:400;margin-left:6px} .pr h4 small{font-weight:400;margin-left:8px}
  </style>`;
  const prWrap = (html, landscape) => `${PR_CSS}${landscape ? '<style>@page{size:A4 landscape;margin:10mm}</style>' : ''}<div class="pr">${html}</div>`;
  const nTd = v => `<td class="n">${v === '' || v == null ? '' : won(v)}</td>`;
  const dayKo = s => { const d = toDate(s); return `${d.getMonth() + 1}월 ${d.getDate()}일(${'일월화수목금토'[d.getDay()]})`; };
  // 엑셀: 인쇄와 같은 표를 그대로 (.xls = HTML 표)
  function downloadHtmlXls(name, html) {
    download(name + '.xls', '﻿' + `<meta http-equiv=Content-Type content="text/html; charset=utf-8"><style>td{mso-number-format:\\@;} td.n{mso-number-format:\\#\\,0;text-align:right}</style>${html.replace(/<style>[\s\S]*?<\/style>/g, '').replace(/<table class="pt"/g, '<table class="pt" border="1"')}`, 'application/vnd.ms-excel;charset=utf-8');
  }

  /* ====================== 기간선택 창 (지금 쓰던 프로그램과 같은 모양) ======================
   * 연도 목록 · 오늘/이번주/당월(◀ ▶로 하루·한 주·한 달씩) · 분기 · 반기 · 전체 · 1~12월
   * 고르면 바로 검색. [계속검색]에 체크하면 창이 열린 채로 남아 계속 바꿔 볼 수 있음
   */
  function openPeriodPicker({ fy, from, onPick }) {
    const now = fyOf(today());
    const years = []; for (let y = Math.min(2016, now - 10); y <= now + 1; y++) years.push(y);
    let base = from || today();
    let keep = !!ls.get('gj_fin_pkeep', false), ws = Number(ls.get('gj_fin_wstart', 0)) || 0;
    const box = document.createElement('div');
    box.className = 'fin-modal';
    const b = (attr, t, cls = '') => `<button type="button" class="pp-b ${cls}" ${attr}>${t}</button>`;
    box.innerHTML = `<div class="fin-modal-in fin-pp">
      <div class="fin-drillhead"><h3>기간선택</h3><button class="fb fb-gray fin-x" data-close aria-label="닫기">✕</button></div>
      <div class="pp-body"><select class="pp-yr" size="10" data-yr>${years.map(y => `<option value="${y}" ${y === Number(fy) ? 'selected' : ''}>${y}</option>`).join('')}</select>
        <div class="pp-btns">
          <div class="pp-row">${b('data-mv="day:-1"', '&lt;')}${b('data-k="today"', '오늘', 'w')}${b('data-mv="day:1"', '&gt;')}</div>
          <div class="pp-row">${b('data-mv="week:-1"', '&lt;')}${b('data-k="week"', '이번주', 'w')}${b('data-mv="week:1"', '&gt;')}
            <select class="fi" data-ws><option value="0" ${ws === 0 ? 'selected' : ''}>일요일</option><option value="1" ${ws === 1 ? 'selected' : ''}>월요일</option></select></div>
          <div class="pp-row">${b('data-mv="month:-1"', '&lt;')}${b('data-k="month"', '당월', 'w')}${b('data-mv="month:1"', '&gt;')}</div>
          <div class="pp-row">${[1, 2, 3, 4].map(q => b(`data-s="q${q}"`, `${q}/4분기`, 'w')).join('')}</div>
          <div class="pp-row">${b('data-s="h1"', '상반기', 'w')}${b('data-s="h2"', '하반기', 'w')}${b('data-s="all"', '전체', 'w')}</div>
          <div class="pp-row pp-mon">${[1, 2, 3, 4, 5, 6].map(x => b(`data-s="m${x}"`, `${x}월`, 'm')).join('')}<label class="fin-chk"><input type="checkbox" data-keep ${keep ? 'checked' : ''}>계속검색</label></div>
          <div class="pp-row pp-mon">${[7, 8, 9, 10, 11, 12].map(x => b(`data-s="m${x}"`, `${x}월`, 'm')).join('')}${b('data-close', '닫기', 'x')}</div>
        </div></div>
      <p class="fin-muted pp-now" data-now></p></div>`;
    (document.querySelector('.fin') || document.body).appendChild(box);
    const esc2 = ev => { if (ev.key === 'Escape') close(); };
    const close = () => { box.remove(); document.removeEventListener('keydown', esc2); };
    $$('[data-close]', box).forEach(x => x.addEventListener('click', close));
    box.addEventListener('click', ev => { if (ev.target === box) close(); });
    document.addEventListener('keydown', esc2);
    const yrSel = $('[data-yr]', box);
    yrSel.querySelector('option:checked')?.scrollIntoView({ block: 'center' });
    $('[data-keep]', box).addEventListener('change', e => { keep = e.target.checked; ls.set('gj_fin_pkeep', keep); });
    $('[data-ws]', box).addEventListener('change', e => { ws = Number(e.target.value); ls.set('gj_fin_wstart', ws); });
    const weekOfD = d => { const x = toDate(d); x.setDate(x.getDate() - ((x.getDay() - ws + 7) % 7)); const e = new Date(x); e.setDate(x.getDate() + 6); return [ymd(x), ymd(e)]; };
    const monthOfD = d => { const x = toDate(d); return [ymd(new Date(x.getFullYear(), x.getMonth(), 1)), ymd(new Date(x.getFullYear(), x.getMonth() + 1, 0))]; };
    const pick = (range, fyHint) => {
      base = range[0];
      if (!fyHint) yrSel.value = String(fyOf(range[0]));                         // 오늘·이번주·당월로 고르면 연도 목록도 그 해로
      $('[data-now]', box).textContent = `고른 기간 : ${compact(range[0])} ~ ${compact(range[1])}`;
      onPick(range, fyHint);
      if (!keep) close();
    };
    $$('[data-k]', box).forEach(x => x.addEventListener('click', () => {
      const t = today();
      pick(x.dataset.k === 'today' ? [t, t] : x.dataset.k === 'week' ? weekOfD(t) : monthOfD(t));
    }));
    $$('[data-mv]', box).forEach(x => x.addEventListener('click', () => {
      const [unit, n] = x.dataset.mv.split(':'); const k = Number(n); const d = toDate(base);
      if (unit === 'day') { d.setDate(d.getDate() + k); pick([ymd(d), ymd(d)]); }
      else if (unit === 'week') { const [a] = weekOfD(base); const s0 = toDate(a); s0.setDate(s0.getDate() + 7 * k); pick(weekOfD(ymd(s0))); }
      else { pick(monthOfD(ymd(new Date(d.getFullYear(), d.getMonth() + k, 1)))); }
    }));
    $$('[data-s]', box).forEach(x => x.addEventListener('click', () => { const y = Number(yrSel.value) || fy; pick(shortRange(y, x.dataset.s), y); }));
  }

  /* ====================== 헌금항목별합계 (수입헌금기록에서) ======================
   * 지금 검색한 기간의 수입을 항목별로: 상위항목별 합계(맨 아래 항목마다 · 위 항목 이름을 붙여) / 항목별 합계(위 항목 소계까지 단계별로)
   */
  function itemSumRows(yr, list, mode, kind = 'in') {
    const items = itemsOf(yr, kind);
    const own = {}, cnt = {};
    list.forEach(e => { own[e.code] = (own[e.code] || 0) + (Number(e.amount) || 0); cnt[e.code] = (cnt[e.code] || 0) + 1; });
    const known = new Set(items.map(it => it.code));
    const extra = Object.keys(own).filter(c => !known.has(c)).map(c => ({ code: c, level: 0, name: (list.find(e => e.code === c) || {}).itemName || c, parent: false }));
    if (mode === 'tree') {
      const v = rollUp(items, own), n = rollUp(items, cnt);
      return v.map((it, i) => ({ code: it.code, name: it.name, level: it.level, parent: it.parent, n: n[i].v, v: it.v })).filter(r => r.v || r.n)
        .concat(extra.map(x => ({ ...x, n: cnt[x.code], v: own[x.code] })));
    }
    return items.filter(it => own[it.code] || cnt[it.code]).map(it => ({ code: it.code, name: fullPath(yr, it.code) || it.name, level: 0, n: cnt[it.code] || 0, v: own[it.code] || 0 }))
      .concat(extra.map(x => ({ ...x, n: cnt[x.code], v: own[x.code] })));
  }
  // kind: 'in' 헌금항목별합계 / 'out' 지출항목별합계. note: 어떤 목록을 합했는지 아래에 적는 말
  function openItemSums(r, yr, kind = 'in', note = '') {
    let mode = ls.get('gj_fin_isum', 'top') === 'tree' ? 'tree' : 'top';
    const all = (r.list || []).filter(e => (e.kind || 'in') === kind);
    let ch = kind === 'in' ? (r.channel || '') : '';                               // 입금구분: '' 전체 / 오프라인 / 온라인 — 창 안에서 바로 바꿈
    let list = all, total = 0;
    const word = kind === 'in' ? '수입' : '지출';
    const cap = `${kind === 'in' ? '헌금' : '지출'}항목별합계 [${compact(r.from)}~${compact(r.to)}]`;
    const pick = () => { list = ch ? all.filter(e => (e.channel || '오프라인') === ch) : all; total = list.reduce((t, e) => t + (Number(e.amount) || 0), 0); };
    pick();
    const tableHtml = () => {
      const rows = itemSumRows(yr, list, mode, kind);
      const leafSum = rows.filter(x => !x.parent || mode !== 'tree');
      return `<table class="pt"><thead><tr><th>No.</th><th>CODE</th><th>항 목</th><th>건 수</th><th>금 액</th></tr></thead><tbody>
        ${rows.map((x, i) => `<tr class="${mode === 'tree' && x.parent ? 'gh' : ''}"><td class="c">${i + 1}</td><td class="c">${esc(x.code)}</td><td class="${mode === 'tree' && x.level ? 'lv' + Math.min(3, x.level) : ''}">${esc(x.name)}</td><td class="n">${won(x.n)}</td><td class="n">${won(x.v)}</td></tr>`).join('') || `<tr><td colspan="5" class="c">이 기간에 ${word} 기록이 없습니다.</td></tr>`}
        </tbody><tfoot><tr class="tt"><td colspan="3" class="c">총합계</td><td class="n">${won(mode === 'tree' ? list.length : leafSum.reduce((t, x) => t + x.n, 0))}</td><td class="n">${won(total)}</td></tr></tfoot></table>`;
    };
    const printBody = () => `<h2>${esc(bookName(st.book))} ${esc(cap)}</h2><p class="cap">${mode === 'tree' ? '항목별 합계' : '상위항목별 합계'}${ch ? ` · 입금구분 : ${esc(ch)}` : ''} · ${esc(O.churchName)}</p>${tableHtml()}`;
    const box = document.createElement('div');
    box.className = 'fin-modal';
    box.innerHTML = `<div class="fin-modal-in fin-isum">
      <div class="fin-drillhead"><h3>${esc(cap)} <span class="fin-muted">${esc(bookName(st.book))}</span></h3>
        <button class="fb fin-isbtn fin-isprint" data-print>인쇄</button><button class="fb fin-isbtn fin-isxls" data-xls>엑셀</button><button class="fb fb-gray fin-x" data-close aria-label="닫기">✕</button></div>
      <p class="fin-isradio"><label class="fin-chk"><input type="radio" name="ism" value="top" ${mode === 'top' ? 'checked' : ''}> 상위항목별 합계</label>
        <label class="fin-chk"><input type="radio" name="ism" value="tree" ${mode === 'tree' ? 'checked' : ''}> 항목별 합계</label>
        ${kind === 'in' ? `<span class="fin-isch"><b>입금구분</b> ${[['', '전체'], ...CHANNELS.map(c => [c, c])].map(([v, l]) => `<label class="fin-chk"><input type="radio" name="isch" value="${v}" ${v === ch ? 'checked' : ''}> ${l}</label>`).join('')}</span>` : ''}</p>
      <div class="pr" data-tab></div>
      <p class="fin-muted">※ ${note || `위 [기간검색]으로 검색한 기간(${compact(r.from)}~${compact(r.to)})의 ${esc(bookName(st.book))} ${word}입니다. 다른 기간은 [기간검색]을 바꿔 [검색]한 뒤 다시 누르세요.`}</p>
      <div class="fin-actions"><button class="fb fb-gray" data-close>닫기</button></div></div>${PR_CSS}`;
    (document.querySelector('.fin') || document.body).appendChild(box);
    const draw = () => { $('[data-tab]', box).innerHTML = tableHtml(); };
    draw();
    $$('input[name=ism]', box).forEach(x => x.addEventListener('change', () => { mode = x.value; ls.set('gj_fin_isum', mode); draw(); }));
    $$('input[name=isch]', box).forEach(x => x.addEventListener('change', () => { ch = x.value; pick(); draw(); }));
    const esc2 = ev => { if (ev.key === 'Escape') close(); };
    const close = () => { box.remove(); document.removeEventListener('keydown', esc2); };
    $$('[data-close]', box).forEach(x => x.addEventListener('click', close));
    box.addEventListener('click', ev => { if (ev.target === box) close(); });
    document.addEventListener('keydown', esc2);
    $('[data-print]', box).addEventListener('click', () => printHtml(cap, prWrap(printBody())));
    $('[data-xls]', box).addEventListener('click', () => downloadHtmlXls(`${kind === 'in' ? '헌금' : '지출'}항목별합계_${bookName(st.book)}${ch ? '_' + ch : ''}_${compact(r.from)}-${compact(r.to)}`, printBody()));
  }

  /* ====================== 결산 인쇄 고르기 ====================== */
  const PRINT_KINDS = [
    ['formal', '정식 인쇄'], ['formalP', '정식 인쇄(이전결산누계 포함)'], ['formalIn', '정식 인쇄 - 수입항목'], ['formalOut', '정식 인쇄 - 지출항목'],
    ['status', '정식 인쇄 - 상황 보고서'], ['statusD', '정식 인쇄 - 상황 보고서(상세)'], ['detail', '상세 인쇄'],
    ['donors', '헌금항목별 교인목록'], ['donorsS', '헌금항목별 교인목록(배우자포함)'], ['donorsSE', '헌금항목별 교인목록(배우자,기타 포함)'],
    ['inList', '수입내역서(코드,항목,금액)'], ['outList', '지출내역서(코드,항목,적요,금액)'], ['monthly', '월간보고서']
  ];
  function reportPrintHtml(R, kind, noSign) {
    const book = bookName(R.book || st.book);
    const yr = st.years[(R.book || st.book) + '/' + R.fy];
    const head = t => `<h2>${esc(O.churchName)} ${esc(book)} ${esc(t)}</h2><p class="cap">회계년도 : ${R.fy}년 · 기간 : ${compact(R.from)} ~ ${compact(R.to)}</p>${noSign ? '' : signBox()}`;
    const period = R.list.filter(e => e.date >= R.from && e.date <= R.to);
    const kOf = e => e.kind || 'in';
    const ord = k => { const o = itemsOf(yr, k).map(it => it.code); return c => { const i = o.indexOf(c); return i < 0 ? 9999 : i; }; };
    const byItem = (k, list) => { const o = ord(k); return list.filter(e => kOf(e) === k).sort((x, y) => o(x.code) - o(y.code) || x.date.localeCompare(y.date)); };
    const path = c => fullPath(yr, c) || c;
    const opts = { noSign };
    if (['formal', 'formalP', 'formalIn', 'formalOut', 'status', 'statusD'].includes(kind)) {
      const o = { ...opts, noPrev: kind !== 'formalP', only: kind === 'formalIn' ? 'in' : kind === 'formalOut' ? 'out' : '', maxLevel: kind === 'status' ? 0 : kind === 'statusD' ? 1 : 9, oneSheet: kind === 'status' || kind === 'statusD' };
      const t = PRINT_KINDS.find(x => x[0] === kind)[1].replace('정식 인쇄 - ', '').replace(/^정식 인쇄.*/, '결산서');
      return { title: t, html: `<h2 style="text-align:center;margin:0 0 6px">${esc(O.churchName)} ${esc(book)} ${esc(t)}</h2>` + reportHtml(R, o) };
    }
    if (kind === 'detail') {
      const sec = (k, t) => { const l = byItem(k, period); let sum = 0;
        return `<h3>${t} 상세</h3><table class="pt"><thead><tr><th>날짜</th><th>코드</th><th>항목</th><th>내역</th><th>금액</th></tr></thead><tbody>
          ${l.map(e => { sum += Number(e.amount) || 0; return `<tr><td class="c">${compact(e.date)}</td><td class="c">${esc(e.code)}</td><td>${esc(path(e.code))}</td><td>${esc([k === 'in' ? whoOf(e).name : e.payee, e.memo].filter(Boolean).join(' · '))}</td>${nTd(e.amount)}</tr>`; }).join('') || '<tr><td colspan="5" class="c">기록 없음</td></tr>'}
          </tbody><tfoot><tr class="tt"><td colspan="4" class="c">${t} 합계 (${l.length}건)</td>${nTd(sum)}</tr></tfoot></table>`; };
      return { title: '상세 결산서', html: `<h2 style="text-align:center;margin:0 0 6px">${esc(O.churchName)} ${esc(book)} 결산서</h2>` + reportHtml(R, { ...opts, noPrev: false }) + `<div class="pbk"></div>${sec('in', '수입')}<div class="pbk"></div>${sec('out', '지출')}` };
    }
    if (kind.startsWith('donors')) {
      const withS = kind !== 'donors', withE = kind === 'donorsSE';
      const l = byItem('in', period);
      const groups = new Map();
      l.forEach(e => {
        const g = groups.get(e.code) || { code: e.code, ppl: new Map(), sum: 0 }; groups.set(e.code, g);
        const w = whoOf(e), key = e.memberId || e.donorId || ('0:' + (e.nameText || ''));
        const p = g.ppl.get(key) || { id: w.id, name: w.name, sp: '', n: 0, v: 0, memo: new Set() }; g.ppl.set(key, p);
        p.n++; p.v += Number(e.amount) || 0; g.sum += Number(e.amount) || 0;
        if (!p.sp) p.sp = spouseName(e); if (e.memo) p.memo.add(e.memo);
      });
      const cols = 4 + (withS ? 1 : 0) + (withE ? 1 : 0);
      let all = 0;
      const body = [...groups.values()].map(g => { all += g.sum; const ppl = [...g.ppl.values()];
        return `<tr class="gh"><td colspan="${cols}">${esc(g.code)} ${esc(path(g.code))} · ${ppl.length}명</td><td class="n">${won(g.sum)}</td></tr>` +
          ppl.map((p, i) => `<tr><td class="c">${i + 1}</td><td class="c">${esc(p.id)}</td><td>${esc(p.name)}</td>${withS ? `<td>${esc(p.sp)}</td>` : ''}<td class="n">${p.n}</td>${withE ? `<td>${esc([...p.memo].join(', '))}</td>` : ''}${nTd(p.v)}</tr>`).join(''); }).join('');
      return { title: '헌금항목별 교인목록', html: head('헌금항목별 교인목록') + `<table class="pt"><thead><tr><th>No.</th><th>ID</th><th>이름</th>${withS ? '<th>배우자</th>' : ''}<th>건수</th>${withE ? '<th>비고</th>' : ''}<th>금액</th></tr></thead><tbody>${body || `<tr><td colspan="${cols + 1}" class="c">기록 없음</td></tr>`}</tbody>
        <tfoot><tr class="tt"><td colspan="${cols}" class="c">합계</td>${nTd(all)}</tr></tfoot></table>` };
    }
    if (kind === 'inList' || kind === 'outList') {
      const k = kind === 'inList' ? 'in' : 'out', l = period.filter(e => kOf(e) === k).sort((x, y) => x.date.localeCompare(y.date) || ord(k)(x.code) - ord(k)(y.code));
      let sum = 0;
      const t = k === 'in' ? '수입내역서' : '지출내역서';
      return { title: t, html: head(t) + `<table class="pt"><thead><tr><th>No.</th><th>날짜</th><th>코드</th><th>항목</th>${k === 'out' ? '<th>적요</th>' : ''}<th>금액</th></tr></thead><tbody>
        ${l.map((e, i) => { sum += Number(e.amount) || 0; return `<tr><td class="c">${i + 1}</td><td class="c">${compact(e.date)}</td><td class="c">${esc(e.code)}</td><td>${esc(path(e.code))}</td>${k === 'out' ? `<td>${esc([e.payee, e.memo].filter(Boolean).join(' · '))}</td>` : ''}${nTd(e.amount)}</tr>`; }).join('') || `<tr><td colspan="${k === 'out' ? 6 : 5}" class="c">기록 없음</td></tr>`}
        </tbody><tfoot><tr class="tt"><td colspan="${k === 'out' ? 5 : 4}" class="c">합계 (${l.length}건)</td>${nTd(sum)}</tr></tfoot></table>` };
    }
    // 월간보고서: 기간 안의 달마다 항목별 금액 (위 항목은 아래 항목 합)
    const months = []; { const d = toDate(R.from); d.setDate(1); while (ymd(d) <= R.to) { months.push(ymd(d).slice(0, 7)); d.setMonth(d.getMonth() + 1); } }
    const side = (k, t) => {
      const items = itemsOf(yr, k);
      const per = months.map(mo => rollUp(items, period.filter(e => kOf(e) === k && e.date.slice(0, 7) === mo).reduce((o, e) => { o[e.code] = (o[e.code] || 0) + (Number(e.amount) || 0); return o; }, {})));
      const rows = items.map((it, i) => ({ it, v: per.map(p => p[i].v) })).filter(x => x.v.some(Boolean));
      const tops = items.map((it, i) => ({ it, i })).filter(x => x.it.level === 0);
      const tot = months.map((_, j) => tops.reduce((s, x) => s + per[j][x.i].v, 0));
      return `<h3>${t}</h3><table class="pt"><thead><tr><th>코드</th><th>항목</th>${months.map(mo => `<th>${Number(mo.slice(5))}월</th>`).join('')}<th>합계</th></tr></thead><tbody>
        ${rows.map(x => `<tr class="${x.it.level === 0 ? 'gh' : ''}"><td class="c">${esc(x.it.code)}</td><td class="${x.it.level ? 'lv' + Math.min(3, x.it.level) : ''}">${esc(x.it.name)}</td>${x.v.map(nTd).join('')}${nTd(x.v.reduce((a, c) => a + c, 0))}</tr>`).join('') || `<tr><td colspan="${months.length + 3}" class="c">기록 없음</td></tr>`}
        </tbody><tfoot><tr class="tt"><td colspan="2" class="c">${t} 합계</td>${tot.map(nTd).join('')}${nTd(tot.reduce((a, c) => a + c, 0))}</tr></tfoot></table>`;
    };
    return { title: '월간보고서', landscape: months.length > 6, html: head('월간보고서') + side('in', '수입') + side('out', '지출') };
  }
  function openReportPrint(R) {
    let kind = ls.get('gj_fin_pkind', 'formal'); if (!PRINT_KINDS.some(x => x[0] === kind)) kind = 'formal';
    let noSign = !!ls.get('gj_fin_nosign', false);
    const box = document.createElement('div');
    box.className = 'fin-modal';
    box.innerHTML = `<div class="fin-modal-in fin-prk">
      <div class="fin-prk-head"><b>인쇄</b> <label class="fin-chk"><input type="checkbox" data-nosign ${noSign ? 'checked' : ''}> 결재라인 숨기기</label></div>
      <div class="fin-prk-list">${PRINT_KINDS.map(([k, l]) => `<label><input type="radio" name="prk" value="${k}" ${k === kind ? 'checked' : ''}>${esc(l)}</label>`).join('')}</div>
      <p class="fin-muted">${esc(bookName(R.book || st.book))} · ${compact(R.from)} ~ ${compact(R.to)}</p>
      <div class="fin-prk-btns"><button class="fb fb-save" data-run>⟳ 실행</button><button class="fb fb-gray fin-prk-x" data-close>✕ 닫기</button></div></div>`;
    (document.querySelector('.fin') || document.body).appendChild(box);
    const esc2 = ev => { if (ev.key === 'Escape') close(); };
    const close = () => { box.remove(); document.removeEventListener('keydown', esc2); };
    $$('[data-close]', box).forEach(x => x.addEventListener('click', close));
    box.addEventListener('click', ev => { if (ev.target === box) close(); });
    document.addEventListener('keydown', esc2);
    $('[data-run]', box).addEventListener('click', async () => {
      kind = ($('input[name=prk]:checked', box) || {}).value || 'formal';
      noSign = $('[data-nosign]', box).checked;
      ls.set('gj_fin_pkind', kind); ls.set('gj_fin_nosign', noSign);
      if (kind.startsWith('donors') || kind === 'detail') { try { await loadPeople(); } catch (x) { /* 이름 없이 */ } }
      const P = reportPrintHtml(R, kind, noSign);
      printHtml(`${bookName(R.book || st.book)} ${P.title}`, prWrap(P.html, P.landscape));
    });
  }

  /* ====================== 주간 재정장부 (모든 회계 한꺼번에) ======================
   * 한 주(주일~토요일)의 모든 회계 수입(헌금자·금액)과 지출을 항목별로 모아 한 번에 인쇄
   * 회계마다: 지난주까지 남은 돈 → 이번 주 수입·지출 → 남은 돈
   */
  async function buildWeekBook(start) {
    const end = (() => { const d = toDate(start); d.setDate(d.getDate() + 6); return ymd(d); })();
    const fy = fyOf(start);
    const [fa] = fyRange(fy);
    await loadPeople().catch(() => {});
    const books = st.books.slice();
    const out = await Promise.all(books.map(async bk => {
      const yr = await loadYear(bk.id, fy);
      const all = await queryAll(bk.id, fa < start ? fa : start, end);
      const sum = (l, k) => l.filter(e => (e.kind || 'in') === k).reduce((t, e) => t + (Number(e.amount) || 0), 0);
      const before = all.filter(e => e.date < start), wk = all.filter(e => e.date >= start && e.date <= end);
      const open = (Number(yr.carryIn) || 0) + sum(before, 'in') - sum(before, 'out');
      const inS = sum(wk, 'in'), outS = sum(wk, 'out');
      return { id: bk.id, name: bk.name, yr, wk, open, inS, outS, close: open + inS - outS, outYtd: sum(all.filter(e => e.date >= fa && e.date <= end), 'out') };
    }));
    return { start, end, fy, books: out };
  }
  function weekBookHtml(W, { sign = true, spouse = true, memo = true } = {}) {
    const T = { open: 0, inS: 0, outS: 0, close: 0 };
    W.books.forEach(b => { T.open += b.open; T.inS += b.inS; T.outS += b.outS; T.close += b.close; });
    const head = `<h2>${esc(O.churchName)} 주간 재정장부</h2><p class="cap">${dayKo(W.start)} ~ ${dayKo(W.end)} · ${W.start.slice(0, 4)}년 · 회계년도 ${W.fy}</p>`;
    const summary = `<h3>회계별 요약</h3><table class="pt"><thead><tr><th>회계</th><th>지난주까지 잔액</th><th>이번 주 수입</th><th>이번 주 지출</th><th>잔액</th></tr></thead><tbody>
      ${W.books.map(b => `<tr><td>${esc(b.name)}</td>${nTd(b.open)}${nTd(b.inS)}${nTd(b.outS)}${nTd(b.close)}</tr>`).join('')}</tbody>
      <tfoot><tr class="tt"><td class="c">합 계</td>${nTd(T.open)}${nTd(T.inS)}${nTd(T.outS)}${nTd(T.close)}</tr></tfoot></table>`;
    // 간단 모양: 수입은 항목마다 '헌금자 (배우자) ✔ 금액'을 세 줄로 나란히 → 항목 합계(온라인·오프라인 따로)
    //           지출은 날짜 · 분류항목 · 금액 · 적요 → 항목 합계 → 소계 · 누계
    const bookSec = b => {
      const ordOf = k => { const o = itemsOf(b.yr, k).map(it => it.code); return c => { const i = o.indexOf(c); return i < 0 ? 9999 : i; }; };
      const isOn = e => e.channel === '온라인';
      const sumOf = l => l.reduce((t, e) => t + (Number(e.amount) || 0), 0);
      const split = l => { const on = sumOf(l.filter(isOn)); return `온라인 ${won(on)} · 오프라인 ${won(sumOf(l) - on)}`; };
      const groupsOf = (k, cmp) => { const o = ordOf(k); const l = b.wk.filter(e => (e.kind || 'in') === k).sort((x, y) => o(x.code) - o(y.code) || cmp(x, y));
        const g = []; l.forEach(e => { let x = g[g.length - 1]; if (!x || x.code !== e.code) { x = { code: e.code, l: [] }; g.push(x); } x.l.push(e); }); return { l, g }; };
      const nm = c => fullPath(b.yr, c) || c;
      const inc = (() => {
        const { l, g } = groupsOf('in', (x, y) => whoOf(x).name.localeCompare(whoOf(y).name, 'ko') || (Number(y.amount) || 0) - (Number(x.amount) || 0));
        if (!l.length) return '<h4>수입</h4><p class="none">이번 주 수입 기록이 없습니다.</p>';
        const cell = e => { const sp = spouse ? spouseName(e) : ''; return `<td class="wn">${esc(whoOf(e).name)}${sp ? ` (${esc(sp)})` : ''}${isOn(e) ? ' <b class="on">✔</b>' : ''}</td>${nTd(e.amount)}`; };
        const body = g.map(x => {
          const rows = []; for (let i = 0; i < x.l.length; i += 3) rows.push(x.l.slice(i, i + 3));
          return `<tr class="gh"><td colspan="6">${esc(nm(x.code))}</td></tr>` + rows.map(r => `<tr>${r.map(cell).join('')}${'<td class="wn"></td><td class="n"></td>'.repeat(3 - r.length)}</tr>`).join('') +
            `<tr class="st"><td colspan="6" class="n">${esc(nm(x.code))} 합계 : ${won(sumOf(x.l))} <span class="spl">(${split(x.l)})</span></td></tr>`;
        }).join('');
        return `<h4>수입 <small>✔ = 온라인 입금</small></h4><table class="pt wk-in"><colgroup>${'<col class="cn"><col class="ca">'.repeat(3)}</colgroup><tbody>${body}</tbody>
          <tfoot><tr class="tt"><td colspan="6" class="n">수입 총합계 : ${won(sumOf(l))} <span class="spl">(${split(l)})</span></td></tr></tfoot></table>`;
      })();
      const out = (() => {
        const { l, g } = groupsOf('out', (x, y) => x.date.localeCompare(y.date));
        if (!l.length) return '<h4>지출</h4><p class="none">이번 주 지출 기록이 없습니다.</p>';
        const body = g.map(x => x.l.map(e => `<tr><td class="c">${compact(e.date)}</td><td>${esc(nm(x.code))}</td>${nTd(e.amount)}<td>${esc([e.payee, e.memo].filter(Boolean).join(' · '))}</td></tr>`).join('') +
          `<tr class="st"><td></td><td>${esc(nm(x.code))} 합계</td>${nTd(sumOf(x.l))}<td></td></tr>`).join('');
        return `<h4>지출</h4><table class="pt"><thead><tr><th>날짜</th><th>분류항목</th><th>금액</th><th>적요</th></tr></thead><tbody>${body}</tbody>
          <tfoot><tr class="tt"><td></td><td>소 계</td>${nTd(sumOf(l))}<td></td></tr><tr class="tt"><td></td><td>누 계 <small>(회계연도 처음부터)</small></td>${nTd(b.outYtd)}<td></td></tr></tfoot></table>`;
      })();
      return `<div class="wsp"></div><h3>${esc(b.name)} <small style="font-weight:400">— 지난주까지 ${won(b.open)} · 수입 ${won(b.inS)} · 지출 ${won(b.outS)} · 잔액 ${won(b.close)}</small></h3>${inc}${out}`;
    };
    return head + (sign ? signBox() : '') + summary + W.books.filter(b => b.wk.length).map(bookSec).join('') +
      (W.books.some(b => !b.wk.length) ? `<p class="none">이번 주 기록이 없는 회계: ${W.books.filter(b => !b.wk.length).map(b => esc(b.name)).join(', ')}</p>` : '');
  }
  async function viewWeekBook(m) {
    if (!st.wkb) { const d = toDate(today()); d.setDate(d.getDate() - d.getDay()); st.wkb = { start: ymd(d), W: null, sign: ls.get('gj_fin_wbsign', true), spouse: ls.get('gj_fin_wbsp', true), memo: ls.get('gj_fin_wbmemo', true) }; }
    const s = st.wkb;
    m.innerHTML = `${title('주간 재정장부 (모든 회계 인쇄)')}
      <div class="fin-note">한 주(주일~토요일)의 <b>모든 회계</b>(일반·건축·장학·선교 …)를 한 번에 인쇄합니다. 수입은 항목마다 ‘헌금자(배우자) 금액’을 세 칸씩 나란히, 항목 합계 옆에 온라인·오프라인 합계를 따로 적습니다. <b>✔</b> 표시는 온라인 입금입니다. 지출은 날짜·항목·금액·적요와 항목 합계, 소계·누계입니다. 그 주 입력을 모두 마친 뒤 기록용으로 뽑아 두세요.</div>
      <table class="fin-form"><tr><th>주일 날짜</th><td><button class="fb fb-gray" data-mv="-7">◀ 지난 주</button>
          <input class="fi fi-date" data-start value="${compact(s.start)}"> <button class="fb fb-gray" data-mv="7">다음 주 ▶</button> <button class="fb fb-blue" data-this>이번 주</button>
          <span class="fin-hint" data-range></span></td></tr>
        <tr><th>넣을 것</th><td><label class="fin-chk"><input type="checkbox" data-o="sign" ${s.sign ? 'checked' : ''}>결재란</label>
          <label class="fin-chk"><input type="checkbox" data-o="spouse" ${s.spouse ? 'checked' : ''}>배우자</label></td></tr></table>
      <div class="fin-actions"><button class="fb fb-red" data-go2>만들기</button> <button class="fb fb-gray" data-print>인쇄</button> <button class="fb fb-green" data-xls>엑셀 저장</button></div>
      <div class="fin-report fin-wkb" data-out><div class="fin-panel">주일 날짜를 고르고 [만들기]를 누르세요.</div></div>${footer()}`;
    const el = x => $(x, m);
    const norm7 = v => { const d = toDate(v); d.setDate(d.getDate() - d.getDay()); return ymd(d); };
    const showRange = () => { const e = toDate(s.start); e.setDate(e.getDate() + 6); el('[data-range]').textContent = `${dayKo(s.start)} ~ ${dayKo(ymd(e))}`; };
    const setStart = v => { s.start = norm7(v); el('[data-start]').value = compact(s.start); showRange(); };
    showRange();
    const draw = () => { el('[data-out]').innerHTML = prWrap(weekBookHtml(s.W, s)); };
    const run = async () => {
      const d = parseDay(el('[data-start]').value); if (!d) return toast('날짜를 확인해 주세요 (예: 20261213)');
      setStart(d);
      busy(true);
      try { s.W = await buildWeekBook(s.start); draw(); } catch (e) { toast(e.message); } finally { busy(false); }
    };
    $$('[data-mv]', m).forEach(b => b.addEventListener('click', () => { const d = toDate(parseDay(el('[data-start]').value) || s.start); d.setDate(d.getDate() + Number(b.dataset.mv)); setStart(ymd(d)); run(); }));
    el('[data-this]').addEventListener('click', () => { setStart(today()); run(); });
    el('[data-start]').addEventListener('change', () => { const d = parseDay(el('[data-start]').value); if (d) setStart(d); });
    $$('[data-o]', m).forEach(x => x.addEventListener('change', () => { s[x.dataset.o] = x.checked; ls.set({ sign: 'gj_fin_wbsign', spouse: 'gj_fin_wbsp', memo: 'gj_fin_wbmemo' }[x.dataset.o], x.checked); if (s.W) draw(); }));
    el('[data-go2]').addEventListener('click', run);
    const ready = () => { if (s.W && s.W.start === s.start) return true; toast('먼저 [만들기]를 눌러 주세요'); return false; };
    el('[data-print]').addEventListener('click', () => { if (ready()) printHtml(`주간 재정장부 ${compact(s.W.start)}`, prWrap(weekBookHtml(s.W, s))); });
    el('[data-xls]').addEventListener('click', () => { if (ready()) downloadHtmlXls(`주간재정장부_${compact(s.W.start)}-${compact(s.W.end)}`, weekBookHtml(s.W, s)); });
    if (s.W && s.W.start === s.start) draw();
  }

  /* ====================== 전재정보고용 출력 (제직회) ======================
   * 기간 한 번만 고르면 모든 회계의 보고 양식을 한꺼번에: ① 일반회계 수입(작년 같은 기간 대비)·상황보고서
   * ② 일반회계 지출 내역 ③ 다른 회계 상황보고서 ④ 회계별 요약. 재정 간사가 엑셀로 만들던 양식과 같은 순서·같은 칸
   */
  const BR_PARTS = [['g', '일반회계 수입·상황보고서'], ['e', '일반회계 지출 내역'], ['o', '다른 회계 상황보고서'], ['s', '회계별 요약']];
  const shortDay = d => `${d.slice(2, 4)}.${d.slice(5, 7)}.${d.slice(8)}`;
  const monthEnd = (y, m) => ymd(new Date(y, m, 0));                              // m: 1~12
  const lastSundayIn = d => { const x = toDate(monthEnd(+d.slice(0, 4), +d.slice(5, 7))); x.setDate(x.getDate() - x.getDay()); return ymd(x); };
  const wholeTo = d => d >= lastSundayIn(d);                                       // 그 달 마지막 주일까지 들어 있으면 한 달을 다 본 것
  // 작년 같은 기간: 달 끝 주일까지 본 보고면 작년도 그 달 말일까지 (주일 날짜가 해마다 달라 한 주가 빠지지 않게)
  function lastYearOf(from, to) {
    const back = d => { const y = +d.slice(0, 4) - 1, m = +d.slice(5, 7), z = monthEnd(y, m), v = `${y}${d.slice(4)}`; return v > z ? z : v; };
    return [back(from), wholeTo(to) ? monthEnd(+to.slice(0, 4) - 1, +to.slice(5, 7)) : back(to)];
  }
  // 지난해 항목표는 읽기만 함 (없다고 새로 만들지 않음)
  async function peekYear(book, fy) {
    const c = st.years[book + '/' + fy]; if (c) return c;
    const { F, db } = await fs();
    const d = await F.getDoc(F.doc(db, 'finance', book, 'years', String(fy))).catch(e => { throw fail(e, '지난해 항목을 읽을'); });
    return d.exists() ? d.data() : null;
  }
  const ownSum = (list, kind) => list.reduce((o, e) => { if ((e.kind || 'in') === kind) o[e.code] = (o[e.code] || 0) + (Number(e.amount) || 0); return o; }, {});
  async function buildBoard(fy, from, to, lf, lt) {
    const main = (st.books.find(b => b.id === 'general') || st.books[0]).id;
    const books = await Promise.all(st.books.map(async bk => {
      const isMain = bk.id === main, lfy = fyOf(lf), [lStart] = fyRange(lfy);
      const [R, lyr, lAll] = await Promise.all([buildReport(bk.id, fy, from, to), peekYear(bk.id, lfy), queryAll(bk.id, isMain ? lStart : lf, lt)]);
      const yr = st.years[bk.id + '/' + fy], lItems = (lyr && lyr.items) || yr.items || [];
      const cur = R.list.filter(e => e.date >= from && e.date <= to), last = lAll.filter(e => e.date >= lf && e.date <= lt);
      const side = kind => {
        const items = itemsOf(yr, kind), li = lItems.filter(it => it.kind === kind), has = c => items.some(it => it.code === c);
        const own = ownSum(last, kind), put = {}, gone = [];
        let sub = 0;
        Object.entries(own).forEach(([c, v]) => {
          sub += v;
          if (has(c)) { put[c] = (put[c] || 0) + v; return; }
          const i = li.findIndex(it => it.code === c); let up = '';               // 올해 없어진 항목: 올해도 있는 위 항목에 더함
          for (let j = i - 1, lv = i < 0 ? 0 : li[i].level; j >= 0 && lv > 0 && !up; j--) if (li[j].level < lv) { lv = li[j].level; if (has(li[j].code)) up = li[j].code; }
          if (up) put[up] = (put[up] || 0) + v;
          gone.push({ code: c, name: i < 0 ? c : li[i].name, v, lost: !up });
        });
        const by = Object.fromEntries(rollUp(items, put).map(it => [it.code, it.v]));
        const renamed = li.filter(l => own[l.code] && items.some(it => it.code === l.code && norm(it.name) !== norm(l.name))).map(l => ({ from: l.name, to: items.find(it => it.code === l.code).name }));
        return { by, sub, gone, renamed };
      };
      const inc = side('in'), exp = side('out');
      let lOpen = null;                                                           // 작년 같은 기간이 시작될 때 남아 있던 돈 (일반회계만)
      if (isMain && lyr && lyr.carryIn !== undefined && lyr.carryIn !== null) {
        const b4 = lAll.filter(e => e.date < lf), t = k => Object.values(ownSum(b4, k)).reduce((a, v) => a + v, 0);
        lOpen = (Number(lyr.carryIn) || 0) + t('in') - t('out');
      }
      const open = R.inc.rows[R.inc.rows.length - 2].C, close = R.exp.rows[R.exp.rows.length - 2].C;
      return { id: bk.id, name: bk.name, isMain, R, yr, lItems, cur, last, inc, exp, lOpen, open, close, inS: R.inc.sub.C, outS: R.exp.sub.C };
    }));
    return { fy, from, to, lf, lt, books, main: books.find(b => b.isMain), hasLast: books.some(b => b.last.length) };
  }
  // 작년대비: 작년 금액 기준이 기본. 'ty' 는 예전 엑셀에서 쓰던 식(올해 금액으로 나눔)
  const growth = (now, old, base) => { const d = base === 'ty' ? now : old; return d ? (Math.round((now - old) / d * 1000) / 10).toLocaleString('ko-KR', { minimumFractionDigits: 1 }) + '%' : ''; };
  function boardTitle(B) {
    const a = +B.from.slice(5, 7), z = +B.to.slice(5, 7), y = B.from.slice(0, 4);
    if (B.from.slice(8) !== '01' || !wholeTo(B.to) || y !== B.to.slice(0, 4)) return `${y}년 재정보고 (${shortDay(B.from)}~${shortDay(B.to)})`;
    return `${y}년 ${a === z ? a : `${a}-${z}`}월 재정보고`;
  }
  // 다른 회계: 금액이 있는 항목만 한 줄씩. memo 면 비고(적요)별로 나눔
  function boardLines(b, kind, memo) {
    const out = new Map(), items = itemsOf(b.yr, kind), li = b.lItems.filter(it => it.kind === kind);
    const add = (list, k) => list.forEach(e => {
      if ((e.kind || 'in') !== kind) return;
      let i = items.findIndex(it => it.code === e.code); const it = items[i] || li.find(x => x.code === e.code);
      if (!it) return;                                                            // 항목표에 없는 코드는 결산 합계에도 들지 않음
      const nm = memo ? String((kind === 'out' ? e.memo || e.payee : e.memo) || '').trim() : '';
      const key = e.code + '|' + norm(nm), r = out.get(key) || { ord: i < 0 ? 9999 : i, code: e.code, name: nm || it.name, plain: !nm, yr: i < 0 ? { items: li } : b.yr, C: 0, L: 0 };
      r[k] += Number(e.amount) || 0; out.set(key, r);
    });
    add(b.cur, 'C'); add(b.last, 'L');
    const l = [...out.values()].filter(r => r.C || r.L).sort((x, y) => x.ord - y.ord);
    l.forEach(r => { if (r.plain && l.filter(x => x.plain && x.name === r.name).length > 1) r.full = fullPath(r.yr, r.code); });   // 같은 이름이 둘이면 위 항목까지
    return l.map(r => ({ name: r.full || r.name, C: r.C, L: r.L }));
  }
  function boardHtml(B, { sign = false, base = 'ly', memo = true, parts = {} } = {}) {
    const on = k => parts[k] !== false, G = B.main, yy = B.lf.slice(2, 4), L = B.hasLast;
    const g = ' style="background:#d9d9d9"', cap = `<p class="lc">회계년도 : ${B.fy}년, 기간 : ${compact(B.from)}~${compact(B.to)}</p>`;
    const range = `(${shortDay(B.from)}~${shortDay(B.to)})`, neg = v => `<td class="n"${v < 0 ? ' style="color:#c00"' : ''}>${won(v)}</td>`;
    const td = t => `<td>${t}</td>`, e2 = td('') + td('');
    const nameTd = r => `<td style="white-space:nowrap">${'　'.repeat(r.level)}${esc(r.name)}</td>`;
    const pages = [];
    if (on('g')) {
      const lt = G.lOpen === null ? null : G.inc.sub + G.lOpen;
      const row = r => {
        const l = !L ? null : r.code === '999901' ? G.inc.sub : r.code === '999902' ? G.lOpen : r.code === '999903' ? lt : G.inc.by[r.code] || 0;
        const cmp = l !== null && r.code !== '999902';
        return `<tr${r.special || r.level === 0 ? g : ''}${!r.special && r.level < 2 ? ' class="b"' : ''}><td class="cd">${esc(r.code)}</td>${nameTd(r)}${nTd(r.B)}${nTd(l)}${nTd(r.C)}<td class="r" align="right">${cmp ? growth(r.C, l, base) : ''}</td><td class="r" align="right">${esc(r.rate)}</td>${cmp ? neg(r.C - l) : td('')}</tr>`;
      };
      const tops = k => G.R[k].rows.filter(r => !r.special && r.level === 0), ti = tops('inc'), to = tops('exp');
      const lines = Array.from({ length: Math.max(ti.length, to.length) }, (_, i) => `<tr>${ti[i] ? td(esc(ti[i].name)) + nTd(ti[i].C) : e2}${to[i] ? td(esc(to[i].name)) + nTd(to[i].C) : e2}</tr>`).join('');
      pages.push(`<h2 class="big">${boardTitle(B)}</h2>${sign ? signBox() : ''}${cap}<table class="pt"><thead><tr><th>코드</th><th>분류항목</th><th>예산</th><th>${yy}년 동월결산</th><th>기간결산</th><th>작년대비</th><th>달성률</th><th>차액<br><small>(금년도-작년도)</small></th></tr></thead>
        <tbody>${G.R.inc.rows.map(row).join('')}</tbody></table>
        ${L ? `<p class="ft">${yy}년 동월결산 기간 : ${compact(B.lf)}~${compact(B.lt)} · 작년대비 = (올해 − 작년) ÷ ${base === 'ty' ? '올해' : '작년'} · 달성률 = 올해 누계 ÷ 예산</p>` : ''}
        <h2>${esc(G.name)} 상황보고서${range}</h2><div class="four"><table class="pt"><thead><tr><th>수입항목</th><th>금액</th><th>지출항목</th><th>금액</th></tr></thead><tbody>${lines}
        <tr${g}>${td('수입합계')}${nTd(G.inS)}${td('지출합계')}${nTd(G.outS)}</tr><tr${g}>${td('이월금')}${nTd(G.open)}${td('현금잔고')}${nTd(G.close)}</tr><tr${g}>${td('수입총계')}${nTd(G.inS + G.open)}${td('지출총계')}${nTd(G.outS + G.close)}</tr></tbody></table></div>`);
    }
    // 지출 표 바탕색: 결산서와 같은 색. 맨 위 항목·합계는 진하게, 아래 항목이 있는 둘째 단계는 옅게
    const shade = (r, i) => { const nx = G.R.exp.rows[i + 1], c = r.special || r.level === 0 ? BG[0] : r.level === 1 && nx && !nx.special && nx.level > 1 ? BG[1] : ''; return c ? ` style="background:${c}"` : ''; };
    if (on('e')) pages.push(`<h2>${esc(G.name)} 지출 내역</h2>${cap}<table class="pt"><thead><tr><th>코드</th><th>분류항목</th><th>예산</th><th>이전결산누계</th><th>기간결산</th><th>결산누계</th><th>집행률</th><th>차액</th></tr></thead>
      <tbody>${G.R.exp.rows.map((r, i) => `<tr${shade(r, i)}><td class="cd">${esc(r.code)}</td>${nameTd(r)}${nTd(r.B)}${nTd(r.P)}${nTd(r.C)}${nTd(r.T)}<td class="r" align="right">${esc(r.rate)}</td>${neg(r.diff)}</tr>`).join('')}</tbody></table>`);
    const mid = [];
    if (on('o')) B.books.filter(b => !b.isMain).forEach(b => {
      const split = memo && /특별/.test(b.name), I = boardLines(b, 'in', split), O2 = boardLines(b, 'out', split), last = b.last.length > 0;
      const cell = r => r ? td(esc(r.name)) + nTd(r.C) + nTd(last ? r.L : null) : e2 + td('');
      const sum = (now, old) => nTd(now) + `<td class="r" align="right">${last ? `${won(old)}${growth(now, old, base) ? ` <small>(${growth(now, old, base)})</small>` : ''}` : ''}</td>`;
      mid.push(`<div class="keep six"><h2>${esc(b.name)} 상황보고서${range}</h2><table class="pt"><thead><tr><th>수입항목</th><th>금액</th><th>${yy}년 동월</th><th>지출항목</th><th>금액</th><th>${yy}년 동월</th></tr></thead><tbody>
        ${Array.from({ length: Math.max(I.length, O2.length, 1) }, (_, i) => `<tr>${cell(I[i])}${cell(O2[i])}</tr>`).join('')}
        <tr${g}>${td('수입합계')}${sum(b.inS, b.inc.sub)}${td('지출합계')}${sum(b.outS, b.exp.sub)}</tr>
        <tr${g}>${td('이월금')}${nTd(b.open)}${td('')}${td('현금잔고')}${nTd(b.close)}${td('')}</tr><tr${g}>${td('수입총계')}${nTd(b.inS + b.open)}${td('')}${td('지출총계')}${nTd(b.outS + b.close)}${td('')}</tr></tbody></table></div>`);
    });
    if (on('s')) {
      const T = k => B.books.reduce((t, b) => t + b[k], 0);
      mid.push(`<div class="keep five"><h2>회계별 요약${range}</h2><table class="pt"><thead><tr><th>구분</th><th>전 보고시 이월금</th><th>수입</th><th>지출</th><th>잔액</th></tr></thead><tbody>
        ${B.books.map(b => `<tr>${td(esc(b.name))}${nTd(b.open)}${nTd(b.inS)}${nTd(b.outS)}${nTd(b.close)}</tr>`).join('')}
        <tr class="b"${g}>${td('합계')}${nTd(T('open'))}${nTd(T('inS'))}${nTd(T('outS'))}${nTd(T('close'))}</tr></tbody></table></div>`);
    }
    if (mid.length) pages.push(mid.join(''));
    return `<div class="bs">${pages.join('<div class="pbk"></div>')}</div>`;
  }
  // 1원 검산: 표를 만드는 계산과 따로, 기록을 한 줄씩 다시 더해 모든 합계와 맞춰 봄. 틀린 곳을 돌려줌
  function boardCheck(B, memo) {
    const bad = [], raw = (l, k) => l.reduce((t, e) => (e.kind || 'in') === k ? t + (Number(e.amount) || 0) : t, 0);
    let n = 0;
    const eq = (what, a, b) => { n++; if (a !== b) bad.push(`${what}: ${won(a)}원 / 기록을 다시 더하면 ${won(b)}원 (${won(a - b)}원 차이)`); };
    B.books.forEach(b => {
      const carry = Number(b.yr.carryIn) || 0, all = b.R.list, before = all.filter(e => e.date < B.from), split = memo && /특별/.test(b.name);
      eq(`${b.name} 수입합계`, b.inS, raw(b.cur, 'in')); eq(`${b.name} 지출합계`, b.outS, raw(b.cur, 'out'));
      eq(`${b.name} 이월금`, b.open, carry + raw(before, 'in') - raw(before, 'out')); eq(`${b.name} 잔액`, b.close, carry + raw(all, 'in') - raw(all, 'out'));
      eq(`${b.name} 작년 수입`, b.inc.sub, raw(b.last, 'in')); eq(`${b.name} 작년 지출`, b.exp.sub, raw(b.last, 'out'));
      [['in', b.R.inc, b.inc], ['out', b.R.exp, b.exp]].forEach(([k, R, L]) => {
        const w = `${b.name} ${k === 'in' ? '수입' : '지출'}`, S = (f, l) => l.reduce((t, x) => t + f(x), 0);
        if (b.isMain) {
          eq(`${w} 누계`, R.sub.T, raw(all, k));
          const known = Object.fromEntries(R.rows.map(x => [x.code, x])), own = ownSum(b.cur, k);
          b.yr.items.filter(it => it.kind === k).forEach(it => eq(`${w} ${it.name}`, known[it.code].C, codesUnder(b.yr, it.code).reduce((t, c) => t + (own[c] || 0), 0)));
          if (k === 'in') eq(`${w} 작년 항목 합`, S(x => L.by[x.code] || 0, R.rows.filter(x => !x.special && x.level === 0)) + S(x => x.v, L.gone.filter(x => x.lost)), raw(b.last, k));
        } else { const l = boardLines(b, k, split); eq(`${w} 항목 합`, S(x => x.C, l), raw(b.cur, k)); eq(`${w} 작년 항목 합`, S(x => x.L, l), raw(b.last, k)); }
      });
    });
    return { n, bad };
  }
  // 인쇄물에는 넣지 않고 화면에만 알리는 것
  function boardNotes(B) {
    const n = [];
    if (!B.hasLast) n.push(`<b>${B.lf.slice(0, 4)}년 같은 기간(${compact(B.lf)}~${compact(B.lt)}) 기록이 앱에 없어</b> 작년 칸을 비워 두었습니다. 디모데의 그해 자료를 [옛 자료 가져오기]로 넣으면 채워집니다.`);
    else {
      const no = B.books.filter(b => !b.last.length && b.cur.length).map(b => esc(b.name));
      if (no.length) n.push(`작년 같은 기간 기록이 없는 회계: ${no.join(', ')}`);
      if (B.main.lOpen === null) n.push('일반회계 작년 전기이월이 앱에 없어, 총액 줄의 작년 금액을 비워 두었습니다.');
    }
    B.books.forEach(b => [['in', '수입', b.inc], ['out', '지출', b.exp]].forEach(([, t, x]) => {
      if (b.isMain && t === '지출') return;                                       // 일반 지출은 작년과 비교하지 않음
      if (x.gone.length) n.push(`${esc(b.name)} ${t}: 작년에만 있던 항목 ${x.gone.map(i => `${esc(i.name)} ${won(i.v)}원`).join(', ')}. 작년 합계에는 들어 있습니다.`);
      if (x.renamed.length) n.push(`${esc(b.name)} ${t}: 같은 코드인데 이름이 바뀐 항목 ${x.renamed.map(i => `${esc(i.from)} → ${esc(i.to)}`).join(', ')}. 같은 항목이 맞는지 봐 주세요.`);
    }));
    return n.length ? `<div class="fin-panel" style="text-align:left"><b>☞ 확인해 볼 것</b><br>${n.map(x => '· ' + x).join('<br>')}</div>` : '';
  }
  async function viewBoard(m) {
    if (!st.brd) {                                                                 // 처음에는 가장 최근에 끝난 두 달
      const t = toDate(today()); let y = t.getFullYear(), k = Math.floor(t.getMonth() / 2);
      if (today() < lastSundayIn(monthEnd(y, k * 2 + 2))) { k--; if (k < 0) { k = 5; y--; } }
      const from = `${y}-${pad(k * 2 + 1)}-01`, to = monthEnd(y, k * 2 + 2);
      const o = ls.get('gj_fin_board', {}) || {};
      st.brd = { from, to, last: lastYearOf(from, to), B: null, sign: !!o.sign, base: o.base === 'ty' ? 'ty' : 'ly', memo: o.memo !== false, parts: o.parts || {} };
    }
    const s = st.brd, pairs = [1, 3, 5, 7, 9, 11];
    m.innerHTML = `${title('전재정보고용 출력 (제직회)')}
      <div class="fin-note">제직회 재정보고 양식을 <b>모든 회계</b> 한꺼번에 만듭니다. 기간만 고르고 <b>[만들기]</b>를 누르세요. 작년 같은 기간도 저절로 찾아 비교합니다.</div>
      <table class="fin-form"><tr><th>기간</th><td><select class="fi" data-y>${fySelect(+s.from.slice(0, 4))}</select>
          ${pairs.map(a => `<button class="fb fb-blue" data-pair="${a}">${a}-${a + 1}월</button>`).join(' ')}
          <i class="fin-br"></i><span class="fin-brd"><input class="fi fi-date" data-from value="${compact(s.from)}" aria-label="시작 날짜"> ~ <input class="fi fi-date" data-to value="${compact(s.to)}" aria-label="끝 날짜"></span> <button class="fb fb-blue" data-pbtn>기간선택</button></td></tr>
        <tr><th>작년 기간</th><td><input class="fi fi-date" data-lf value="${compact(s.last[0])}" aria-label="작년 시작 날짜"> ~ <input class="fi fi-date" data-lt value="${compact(s.last[1])}" aria-label="작년 끝 날짜"> <span class="fin-hint">위 기간을 고르면 저절로 맞춰집니다.</span></td></tr>
        <tr><th>작년대비 계산</th><td><label class="fin-chk"><input type="radio" name="brbase" value="ly" ${s.base === 'ly' ? 'checked' : ''}>작년 금액 기준</label> <label class="fin-chk"><input type="radio" name="brbase" value="ty" ${s.base === 'ty' ? 'checked' : ''}>올해 금액 기준(예전 엑셀 방식)</label></td></tr>
        <tr><th>넣을 것</th><td>${BR_PARTS.map(([k, l]) => `<label class="fin-chk"><input type="checkbox" data-part="${k}" ${s.parts[k] !== false ? 'checked' : ''}>${l}</label>`).join(' ')}
          <i class="fin-br"></i><label class="fin-chk"><input type="checkbox" data-o="memo" ${s.memo ? 'checked' : ''}>특별회계는 비고(적요)별로 나누기</label> <label class="fin-chk"><input type="checkbox" data-o="sign" ${s.sign ? 'checked' : ''}>결재란</label></td></tr></table>
      <div class="fin-actions"><button class="fb fb-red" data-go2>만들기</button> <button class="fb fb-gray" data-print>인쇄</button> <button class="fb fb-green" data-xls>엑셀 저장</button></div>
      <div data-notes></div>
      <div class="fin-report fin-wkb" data-out><div class="fin-panel">기간을 고르고 [만들기]를 누르세요.</div></div>${footer()}`;
    const el = x => $(x, m), val = k => parseDay(el(`[data-${k}]`).value);
    const save = () => ls.set('gj_fin_board', { sign: s.sign, base: s.base, memo: s.memo, parts: s.parts });
    const draw = () => {
      s.C = boardCheck(s.B, s.memo);
      el('[data-notes]').innerHTML = (s.C.bad.length ? `<div class="fin-panel fin-err" style="text-align:left"><b class="fin-bad">✕ 합계가 맞지 않습니다. 바로잡기 전에는 인쇄되지 않습니다.</b><br>${s.C.bad.map(x => '· ' + esc(x)).join('<br>')}<br><small>항목표에 없는 코드로 들어간 기록이 있으면 이렇게 됩니다. [2.수입항목설정]·[3.지출항목설정]을 확인해 주세요.</small></div>`
        : `<div class="fin-panel" style="text-align:left"><b class="fin-ok">✔</b> 기록을 한 줄씩 다시 더해 <b>합계 ${s.C.n}곳을 확인했고, 1원도 다르지 않습니다.</b></div>`) + boardNotes(s.B); el('[data-out]').innerHTML = prWrap(boardHtml(s.B, s));
    };
    const same = () => s.B && s.B.from === val('from') && s.B.to === val('to') && s.B.lf === val('lf') && s.B.lt === val('lt');
    const setP = (a, b) => { s.from = a; s.to = b; s.last = lastYearOf(a, b); el('[data-from]').value = compact(a); el('[data-to]').value = compact(b); el('[data-lf]').value = compact(s.last[0]); el('[data-lt]').value = compact(s.last[1]); };
    const run = async () => {
      const a = val('from'), b = val('to'), c = val('lf'), d = val('lt');
      if (!a || !b || a > b || !c || !d || c > d) return toast('기간을 확인해 주세요 (예: 20270101)');
      const fy = fyOf(a);
      if (fyOf(b) !== fy) return toast('기간은 한 회계연도 안에서 골라 주세요');
      if (fyOf(c) !== fyOf(d) || d >= a) return toast('작년 기간을 확인해 주세요');
      s.from = a; s.to = b; s.last = [c, d];
      busy(true);
      try { s.B = await buildBoard(fy, a, b, c, d); draw(); } catch (e) { toast(e.message); } finally { busy(false); }
    };
    $$('[data-pair]', m).forEach(x => x.addEventListener('click', () => { const y = +el('[data-y]').value, a = +x.dataset.pair; setP(`${y}-${pad(a)}-01`, monthEnd(y, a + 1)); run(); }));
    // 기간선택 창: 결산 화면과 같음. 고른 기간의 회계연도로 맞추고, 넘으면 그 안으로 줄임
    el('[data-pbtn]').addEventListener('click', () => {
      const a0 = val('from') || s.from;
      openPeriodPicker({ fy: fyOf(a0), from: a0, onPick: ([a, b], fyHint) => {
        const fy = fyHint || fyOf(a), [fa, fz] = fyRange(fy), x = a < fa ? fa : a, z = b > fz ? fz : b, y = x.slice(0, 4), sel = el('[data-y]');
        if (!$$('option', sel).some(o => o.textContent === y)) sel.insertAdjacentHTML('beforeend', `<option>${y}</option>`);
        sel.value = y; setP(x, z); run();
      } });
    });
    ['from', 'to'].forEach(k => el(`[data-${k}]`).addEventListener('change', () => { const a = val('from'), b = val('to'); if (a && b && a <= b) setP(a, b); }));
    $$('[name=brbase]', m).forEach(x => x.addEventListener('change', () => { s.base = x.value; save(); if (s.B) draw(); }));
    $$('[data-part]', m).forEach(x => x.addEventListener('change', () => { s.parts = { ...s.parts, [x.dataset.part]: x.checked }; save(); if (s.B) draw(); }));
    $$('[data-o]', m).forEach(x => x.addEventListener('change', () => { s[x.dataset.o] = x.checked; save(); if (s.B) draw(); }));
    el('[data-go2]').addEventListener('click', run);
    const ready = () => { if (!same()) { toast('먼저 [만들기]를 눌러 주세요'); return false; } if (BR_PARTS.every(([k]) => s.parts[k] === false)) { toast('넣을 것을 하나 이상 골라 주세요'); return false; } if (s.C && s.C.bad.length) { toast('합계가 맞지 않아 인쇄할 수 없습니다. 위의 빨간 글을 확인해 주세요'); return false; } return true; };
    el('[data-print]').addEventListener('click', () => { if (ready()) printHtml(boardTitle(s.B), prWrap(boardHtml(s.B, s))); });
    el('[data-xls]').addEventListener('click', () => { if (ready()) downloadHtmlXls(`재정보고_${compact(s.B.from)}-${compact(s.B.to)}`, boardHtml(s.B, s)); });
    if (s.B && same()) draw();
  }

  /* ====================== 옛 자료 가져오기 (지금 쓰던 재정 프로그램의 엑셀) ======================
   * 받는 파일 (여러 개 한꺼번에)
   *   ① 기간단위검색 '상세' 결산 파일: 수입(날짜·분류항목·ID·이름·금액·비고) + 지출(날짜·분류항목·금액·비고)
   *   ② 지출검색 파일: 코드·날짜·분류항목·금액·비고 → 지출은 이 파일의 코드를 그대로 씀 (같은 이름 항목도 정확)
   *   ③ 수입검색 파일: 이름이 없어 가져오지 않고, 합계 확인에만 씀
   * 분류항목 글자(예: '일반재정 주정헌금')를 이 회계의 항목표와 맞춰 코드로 바꿈. ID 는 교적의 기존 ID 로 교인과 연결.
   * 같은 줄을 두 번 넣지 않도록 줄마다 importKey 를 남기고, 이미 있는 것은 건너뜀.
   */
  const htxt = x => String(x || '').replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
  function parseOld(text, fname) {
    const doc = new DOMParser().parseFromString(text, 'text/html');
    const cap = (doc.body.textContent || '').match(/회계년도\s*:\s*(\d{4})년\s*,\s*기간\s*:\s*(\d{8})\s*~\s*(\d{8})/);
    const out = { name: fname, fy: cap ? Number(cap[1]) : 0, to: cap ? parseDay(cap[3]) : '', inc: [], out: [], code: [], items: [], incList: [] };
    let mode = '', gkind = '', L = null;
    const money = x => { const v = parseFloat(String(x).replace(/[^\d.-]/g, '')); return isNaN(v) ? 0 : Math.round(v); };
    doc.querySelectorAll('tr').forEach(tr => {
      if (tr.querySelector('table')) return;                           // 바깥 표 줄은 건너뜀
      const c = Array.from(tr.children).map(td => htxt(td.textContent));
      const h = c.map(x => x.replace(/\s/g, '').toLowerCase()).join('|');
      if (h === '날짜|분류항목|id|이름|금액|비고') { mode = 'in'; return; }
      if (h === '날짜|분류항목|금액|비고') { mode = 'out'; return; }
      if (h === '코드|날짜|분류항목|금액|비고') { mode = 'code'; return; }
      // 목록 파일: 칸 이름으로 찾음
      if (/(^|\|)code(\||$)/.test(h) && h.includes('날짜') && h.includes('금액') && h.includes('항목')) {
        const H = c.map(x => x.replace(/\s/g, '').toLowerCase());
        const at = (...ns) => H.findIndex(x => ns.includes(x));
        L = { date: at('날짜'), code: at('code'), week: at('주'), path: at('항목'), id: at('id'), name: at('이름'), amount: at('금액'), spouse: at('배우자'),
          ich: at('입금구분'), och: at('출금구분'), rcv: at('수령인'), acct: at('예금주/거래처'), memo: at('비고', '적요') };
        mode = L.och >= 0 || L.rcv >= 0 ? 'olist' : 'ilist';
        return;
      }
      if ((mode === 'olist' || mode === 'ilist') && L) {
        const g = k => L[k] >= 0 ? (c[L[k]] || '') : '';
        if (!/^\d{8}$/.test(g('date')) || !/^\d{3,8}$/.test(g('code'))) return;
        const base = { code: g('code'), date: parseDay(g('date')), path: g('path'), amount: money(g('amount')), memo: g('memo'), week: Number(g('week')) || '' };
        if (mode === 'olist') out.code.push({ ...base, payee: [g('rcv'), g('acct')].filter(Boolean).join(' · '), channel: g('och') });
        else out.incList.push({ ...base, id: g('id'), name: g('name'), channel: g('ich') });
        return;
      }
      if (/^코드\|분류항목\|예산\|이전결산누계\|기간결산\|결산누계\|(달성률|집행률)\|차액$/.test(h)) { mode = 'gyeol'; gkind = h.includes('집행률') ? 'out' : 'in'; return; }
      if (mode === 'gyeol' && c.length === 8 && /^\d{3,8}$/.test(c[0])) {
        if (/^9999/.test(c[0])) {                                         // 부총계·이월·총액 줄은 계산 줄 (전기이월만 가져옴)
          if (gkind === 'in' && c[1].replace(/\s/g, '') === '전기이월') out.carryIn = Number(String(c[5]).replace(/[^\d-]/g, '')) || 0;
          return;
        }
        const raw = String(tr.children[1].textContent || '').replace(/\u00a0/g, ' ').replace(/^[ \t\r\n]+/, '');
        const lvl = Math.floor((raw.match(/^\u3000*/) || [''])[0].length / 2);
        out.items.push({ code: c[0], level: lvl, name: c[1].replace(/^\u3000+/, '').trim(), kind: gkind, budget: Number(String(c[2]).replace(/[^\d-]/g, '')) || 0, total: Number(String(c[5]).replace(/[^\d-]/g, '')) || 0 });
        return;
      }
      const amt = x => Number(String(x).replace(/[^\d-]/g, '')) || 0;
      if (mode === 'in' && c.length === 6 && /^\d{8}$/.test(c[0])) out.inc.push({ date: parseDay(c[0]), path: c[1], id: c[2], name: c[3], amount: amt(c[4]), memo: c[5] });
      else if (mode === 'out' && c.length === 4 && /^\d{8}$/.test(c[0])) out.out.push({ date: parseDay(c[0]), path: c[1], amount: amt(c[2]), memo: c[3] });
      else if (mode === 'code' && c.length === 5 && /^\d{3,8}$/.test(c[0]) && /^\d{8}$/.test(c[1])) out.code.push({ code: c[0], date: parseDay(c[1]), path: c[2], amount: amt(c[3]), memo: c[4] });
    });
    return out;
  }
  // 항목표 → '맨위 … 맨아래' 전체 경로
  function fullPaths(yr, kind) {
    const map = new Map(), stack = [];
    itemsOf(yr, kind).forEach(it => {
      stack.length = it.level; stack[it.level] = it.name;
      const pth = norm(stack.slice(0, it.level + 1).join(' '));
      map.set(pth, (map.get(pth) || []).concat(it.code));
    });
    return map;
  }
  // ['선교재정','일반선교','선교후원'] 을 항목표에 더함. 이미 있는 위 항목은 그대로 쓰고, 없는 것만 만듦
  function addPath(items, kind, segs, leafCode) {
    const used = new Set(items.map(i => i.code));
    const free = c => c && /^\d{3,8}$/.test(c) && !used.has(c);
    const newCode = (near) => {                                        // 가까운 코드 근처의 빈 번호, 없으면 같은 종류 맨 끝 + 10
      if (near) for (const c of [near.slice(0, -1) + '0', near.slice(0, -2) + '00', near.slice(0, -3) + '000']) if (free(c)) return c;
      const mine = items.filter(i => i.kind === kind).map(i => Number(i.code)).filter(Boolean);
      const other = items.find(i => i.kind !== kind && /^\d{6}$/.test(i.code));          // 같은 회계의 수입 101xxx → 지출 201000 부터
      let c = mine.length ? Math.max(...mine) + 10 : other ? Number((kind === 'out' ? '2' : '1') + other.code.slice(1, 3) + '000') : (kind === 'in' ? 100010 : 200010);
      while (used.has(String(c))) c += 10;
      return String(c);
    };
    let parentIdx = -1;
    segs.forEach((name, lvl) => {
      // 같은 위 항목 아래(또는 맨 위)에서 같은 이름 찾기
      const start = parentIdx + 1;
      let end = items.length;
      if (parentIdx >= 0) { end = start; while (end < items.length && items[end].level > items[parentIdx].level) end++; }
      let found = -1;
      for (let j = start; j < end; j++) if (items[j].kind === kind && items[j].level === lvl && norm(items[j].name) === norm(name)) { found = j; break; }
      if (found < 0) {
        const isLeaf = lvl === segs.length - 1;
        const code = isLeaf && free(leafCode) ? leafCode : newCode(isLeaf ? null : leafCode);
        used.add(code);
        // 넣을 자리: 위 항목 묶음 끝, 맨 위면 같은 종류 묶음 끝
        let at = end;
        if (parentIdx < 0) { at = items.length; for (let j = items.length - 1; j >= 0; j--) if (items[j].kind === kind) { at = j + 1; break; } if (kind === 'in' && !items.some(i => i.kind === 'in')) at = 0; }
        items.splice(at, 0, { code, level: lvl, name, kind });
        found = at;
      }
      parentIdx = found;
    });
  }
  const pathMap = new Map();          // '회계|수입or지출|분류항목' → 코드  (옛 이름 → 지금 항목)
  const pmKey = (kind, path) => st.book + '|' + kind + '|' + norm(path);
  // 이름이 비슷한 형제 항목 찾기 (예: '사랑관(구관)' ↔ '디모데관(구관)')
  function guessItem(yr, kind, path) {
    const segs = path.split(' ').filter(Boolean), last = norm(segs[segs.length - 1]), parent = norm(segs.slice(0, -1).join(' '));
    const all = []; const stack = [];
    itemsOf(yr, kind).forEach(it => { stack.length = it.level; stack[it.level] = it.name; if (!it.parent) all.push({ code: it.code, path: stack.slice(0, it.level + 1).join(' ') }); });
    const score = (a, b) => { let best = 0; for (let i = 0; i < a.length; i++) for (let j = i + 2; j <= a.length; j++) if (b.includes(a.slice(i, j))) best = Math.max(best, j - i); return best; };
    const sib = all.filter(x => norm(x.path.split(' ').slice(0, -1).join(' ')) === parent).map(x => ({ ...x, s: score(last, norm(x.path.split(' ').pop())) })).sort((a, b) => b.s - a.s);
    return { all, pick: sib.length && sib[0].s >= 2 && (sib.length === 1 || sib[0].s > sib[1].s) ? sib[0].code : '' };
  }
  async function viewImport(m) {
    m.innerHTML = `${title('옛 자료 가져오기')}
      <div class="fin-note">※ 지금까지 쓰던 재정 프로그램에서 내려받은 엑셀을 넣으면 <b>${esc(bookName(st.book))}</b>에 기록으로 옮깁니다. (왼쪽 위 재정종류를 먼저 맞춰 주세요)<br>
        넣을 파일: ① 기간단위검색의 <b>상세 결산</b> 파일(수입·지출 모두) ② <b>지출검색</b> 파일(지출 코드가 정확해짐) ③ 수입검색 파일(합계 확인용). 여러 개를 한꺼번에 골라도 됩니다.<br>
        같은 파일을 두 번 넣어도 이미 옮긴 줄은 건너뜁니다. 저장 전에 미리보기로 확인합니다.</div>
      ${isOwner() && !st.settings.liveSince ? `<div class="fin-panel" style="text-align:left;border:2px solid #d32f2f"><b>[시험 운용 기간에만] 한 해를 처음부터 다시 넣기</b> — 담임목사만 보입니다<br>
        <span class="fin-muted">옛 프로그램과 함께 쓰는 동안, 옛 프로그램의 최종 자료로 통째로 바꿀 때 씁니다. 이 회계의 그 해 기록을 모두 비운 뒤 아래에서 파일을 넣습니다.
          비운 기록은 ‘지움’ 표시로 남고 결산·검색에서는 빠집니다. 시험 삼아 직접 넣은 기록도 함께 비워집니다.</span><br>
        <select class="fi" data-cfy>${fySelect(fyOf(today()))}</select> 회계연도 <button class="fb fb-red" data-clear>${esc(bookName(st.book))}의 이 해 기록 비우기</button> <span data-cprog></span>
        <hr style="border:0;border-top:1px solid #ddd;margin:12px 0">
        <b>정식 운용 시작</b> — 옛 자료를 모두 맞춰 넣고 새 프로그램만 쓰기 시작할 때 누릅니다. <b>누르면 위 ‘비우기’ 기능이 영구히 사라집니다.</b>
        <button class="fb fb-blue" data-golive>정식 운용 시작</button></div>` : ''}
      <div class="fin-actions"><input type="file" accept=".xls,.html,.htm" multiple data-files></div>
      <div data-prev></div>${footer()}`;
    let plan = null;
    $('[data-golive]', m)?.addEventListener('click', async () => {
      const typed = prompt('정식 운용을 시작합니다.\n\n이제부터 ‘한 해 기록 비우기’는 어느 회계에서도, 누구도 쓸 수 없게 됩니다.\n옛 자료(2026년 최종 자료 등)를 모두 맞춰 넣으셨는지 확인해 주세요.\n\n계속하려면 ‘정식 운용’이라고 적어 주세요.');
      if (typed === null) return;
      if (typed.replace(/\s/g, '') !== '정식운용') return toast('‘정식 운용’이라고 적어야 합니다. 아무것도 바꾸지 않았습니다');
      const { F, db } = await fs();
      busy(true);
      try {
        const t = nowIso();
        await F.setDoc(F.doc(db, 'finance', '_settings'), { liveSince: t, liveBy: FS.email, updatedAt: t, updatedBy: FS.email }, { merge: true });
        st.settings.liveSince = t;
        toast('정식 운용을 시작했습니다'); viewImport(m);
      } catch (x) { toast(denied(x) ? '권한이 없습니다' : x.message); } finally { busy(false); }
    });
    $('[data-clear]', m)?.addEventListener('click', async () => {
      if (!isOwner() || st.settings.liveSince) return toast('정식 운용 중에는 쓸 수 없습니다');
      const fy = Number($('[data-cfy]', m).value), [from, to] = fyRange(fy), book = st.book, prog = $('[data-cprog]', m);
      const { F, db } = await fs();
      busy(true);
      let list;
      try {
        const snap = await F.getDocs(F.query(F.collection(db, 'finance', book, 'entries'), F.where('date', '>=', from), F.where('date', '<=', to)));
        list = snap.docs.map(d => ({ ...d.data(), id: d.id })).filter(e => !e.deleted);
      } catch (x) { busy(false); toast(denied(x) ? '권한이 없습니다' : x.message); return; }
      busy(false);
      if (!list.length) return toast(`${bookName(book)} ${fy} 회계연도에는 비울 기록이 없습니다`);
      const sum = k => list.filter(e => (e.kind || 'in') === k).reduce((t, e) => t + (Number(e.amount) || 0), 0);
      const n = k => list.filter(e => (e.kind || 'in') === k).length;
      const typed = prompt(`${bookName(book)} ${fy} 회계연도 (${compact(from)} ~ ${compact(to)}) 기록을 모두 비웁니다.\n\n수입 ${n('in').toLocaleString()}건 ${won(sum('in'))}원\n지출 ${n('out').toLocaleString()}건 ${won(sum('out'))}원\n\n비운 뒤에는 옛 자료 파일을 다시 넣어야 결산이 맞습니다.\n계속하려면 아래 칸에 ‘비우기’라고 적어 주세요.`);
      if (typed === null) return;
      if (typed.trim() !== '비우기') return toast('‘비우기’라고 적어야 비웁니다. 아무것도 바꾸지 않았습니다');
      busy(true);
      try {
        const t = nowIso();
        for (let i = 0; i < list.length; i += 400) {
          prog.textContent = `비우는 중… ${i.toLocaleString()} / ${list.length.toLocaleString()}`;
          const b = F.writeBatch(db);
          list.slice(i, i + 400).forEach(e => { const d = { ...e }; delete d.id; b.set(F.doc(db, 'finance', book, 'entries', e.id), { ...d, deleted: true, clearedFor: 'reimport', updatedAt: t, updatedBy: FS.email }); });
          await b.commit();
        }
        await F.setDoc(F.doc(db, 'finance', book, 'log', newId('L')), { at: t, by: FS.email, action: 'clearYear', fy, from, to, count: list.length, sumIn: sum('in'), sumOut: sum('out') });
        prog.innerHTML = `<span class="fin-ok">✔ ${list.length.toLocaleString()}건을 비웠습니다. 이제 아래에서 ${fy} 파일들을 넣어 주세요.</span>`;
        st.rec = null; st.srch = null; st.rep = null; st.exp = null;
        toast('비웠습니다');
      } catch (x) { toast(denied(x) ? '권한이 없습니다' : x.message); prog.textContent = '일부만 비워졌을 수 있습니다. 같은 단추를 한 번 더 눌러 주세요.'; }
      finally { busy(false); }
    });
    $('[data-files]', m).addEventListener('change', async e => {
      const files = Array.from(e.target.files || []);
      if (!files.length) return;
      busy(true);
      try {
        await loadPeople();
        const parsed = await readOldFiles(files);
        plan = await makePlan(parsed);
        drawPlan();
      } catch (x) { $('[data-prev]', m).innerHTML = `<div class="fin-panel fin-err">${esc(x.message)}</div>`; }
      finally { busy(false); }
    });

    async function makePlan(parsed) {
      const incList = parsed.flatMap(x => x.incList);
      const inc = incList.length ? incList : parsed.flatMap(x => x.inc), outDetail = parsed.flatMap(x => x.out), codeRows = parsed.flatMap(x => x.code);
      const itemFiles = parsed.filter(x => x.items.length);
      const fys = [...new Set(inc.concat(outDetail, codeRows).map(r => fyOf(r.date)).filter(Boolean))].sort();
      if (!fys.length && !itemFiles.length) throw new Error('파일에서 기록 줄을 찾지 못했습니다. 기간단위검색 상세 결산 파일, 지출·수입검색 파일, 결산서 파일인지 확인해 주세요.');
      const years = {};
      for (const fy of fys) years[fy] = await loadYear(st.book, fy);
      const kindOf = (fy, code) => (itemsOf(years[fy], 'in').some(it => it.code === code) ? 'in' : itemsOf(years[fy], 'out').some(it => it.code === code) ? 'out' : '');
      const codeOut = codeRows.filter(r => kindOf(fyOf(r.date), r.code) === 'out');
      const codeIn = codeRows.filter(r => kindOf(fyOf(r.date), r.code) === 'in');
      const codeUnknown = codeRows.filter(r => !kindOf(fyOf(r.date), r.code));
      const unknownCodes = [...new Map(codeUnknown.map(r => [r.code, r.path])).entries()];
      const P = { in: {}, out: {} };
      fys.forEach(fy => { P.in[fy] = fullPaths(years[fy], 'in'); P.out[fy] = fullPaths(years[fy], 'out'); });
      const unknownPath = new Map(), amb = new Map(), people = { linked: 0, zero: 0, missing: new Map() };
      const missing = new Map();                                        // 'kind|fy|경로' → { kind, fy, path }
      const knownCode = new Map(codeRows.map(r => [(/^2/.test(r.code) ? 'out' : 'in') + '|' + norm(r.path), r.code]));   // 분개장·지출검색 파일이 알려 주는 코드
      const miss = (kind, fy, path) => missing.set(kind + '|' + fy + '|' + norm(path), { kind, fy, path });
      codeUnknown.forEach(r => miss(/^2/.test(r.code) ? 'out' : 'in', fyOf(r.date), r.path));
      const entries = [];
      const seenKey = new Map();
      const keyOf = parts => { const k = parts.join('|'); const n = (seenKey.get(k) || 0) + 1; seenKey.set(k, n); return 'old|' + k + '|' + n; };
      // 수입 (상세 결산)
      inc.forEach(r => {
        const fy = fyOf(r.date), codes = r.code && itemsOf(years[fy], 'in').some(it => it.code === r.code) ? [r.code] : pathMap.has(pmKey('in', r.path)) ? [pathMap.get(pmKey('in', r.path))] : (P.in[fy].get(norm(r.path)) || []);
        if (codes.length !== 1) { unknownPath.set('수입 · ' + r.path, (unknownPath.get('수입 · ' + r.path) || 0) + 1); if (!codes.length) miss('in', fy, r.path); return; }
        let who = null, nameText = '';
        const id = digits(r.id);
        if (id && id !== '0') { who = (st.dir || []).find(x => String(x.legacyId || '') === id); who = who ? person('m', who) : null; if (!who) { people.missing.set(id + ' ' + r.name, (people.missing.get(id + ' ' + r.name) || 0) + 1); nameText = r.name; } else people.linked++; }
        else { nameText = r.name; people.zero++; }
        const sp = who ? spouseOf(who) : null;
        const it = itemsOf(years[fy], 'in').find(x => x.code === codes[0]);
        entries.push({ kind: 'in', fy, week: r.week || weekOf(r.date), date: r.date, code: codes[0], itemName: it.name, memberId: who ? who.id : '', donorId: '', nameText, householdId: who ? who.householdId : '', spouseId: sp ? sp.id : '',
          amount: r.amount, channel: r.channel || '', memo: r.memo, importKey: keyOf(['in', r.date, codes[0], id, r.name, r.amount, r.memo]) });
      });
      // 지출: 지출검색 파일이 있으면 그 코드, 없으면 상세 결산의 분류항목으로
      const outSrc = codeOut.length ? codeOut.map(r => ({ ...r, codes: [r.code] })) : outDetail.map(r => ({ ...r, codes: pathMap.has(pmKey('out', r.path)) ? [pathMap.get(pmKey('out', r.path))] : (P.out[fyOf(r.date)].get(norm(r.path)) || []) }));
      outSrc.forEach(r => {
        const fy = fyOf(r.date);
        if (!r.codes.length) { unknownPath.set('지출 · ' + r.path, (unknownPath.get('지출 · ' + r.path) || 0) + 1); miss('out', fy, r.path); return; }
        entries.push({ kind: 'out', fy, week: r.week || '', date: r.date, code: r.codes.length === 1 ? r.codes[0] : '', ambKey: r.codes.length > 1 ? fy + '|' + r.path : '', ambCodes: r.codes.length > 1 ? r.codes : null, pick: '', itemName: '', memberId: '', donorId: '', nameText: '', householdId: '', spouseId: '',
          payee: r.payee || '', amount: r.amount, channel: r.channel || '', memo: r.memo, importKey: keyOf(['out', r.date, r.path, r.amount, r.memo]) });
      });
      // 이미 옮긴 줄
      const ds = entries.map(x => x.date).sort();
      const have = new Set();
      if (ds.length) {
        const { F, db } = await fs();
        const snap = await F.getDocs(F.query(F.collection(db, 'finance', st.book, 'entries'), F.where('date', '>=', ds[0]), F.where('date', '<=', ds[ds.length - 1])));
        snap.docs.forEach(d => { const v = d.data(); if (v.importKey && !v.deleted) have.add(v.importKey); });
      }
      const fresh = entries.filter(x => !have.has(x.importKey));
      // 같은 이름 항목(도서비·활동비·퇴직적립금 등): 결산서 항목별 합계로 금액 묶음을 나눠 봄 → 안 되면 줄마다 고르게
      const totals = {};
      parsed.forEach(x => (x.items || []).forEach(it => { if (x.fy) totals[x.fy + '|' + it.kind + '|' + it.code] = it.total; }));
      fresh.filter(e => e.ambKey).forEach(e => {
        const a = amb.get(e.ambKey) || { key: e.ambKey, fy: e.fy, path: e.ambKey.split('|').slice(1).join('|'), codes: e.ambCodes, list: [], auto: false };
        a.list.push(e); amb.set(e.ambKey, a);
      });
      amb.forEach(a => {
        a.target = a.codes.map(c => totals[a.fy + '|out|' + c]);
        const groups = [...a.list.reduce((mp, e) => mp.set(e.amount, (mp.get(e.amount) || 0) + e.amount), new Map())];
        if (a.codes.length === 2 && a.target.every(t => t !== undefined) && groups.length <= 12) {
          const sols = [];
          for (let mask = 0; mask < (1 << groups.length); mask++) {
            const s0 = groups.reduce((t, g, i) => t + (mask >> i & 1 ? g[1] : 0), 0);
            if (s0 === a.target[0] && groups.reduce((t, g) => t + g[1], 0) - s0 === a.target[1]) sols.push(mask);
          }
          if (sols.length === 1) { const on = new Set(groups.filter((g, i) => sols[0] >> i & 1).map(g => g[0])); a.list.forEach(e => { e.pick = on.has(e.amount) ? a.codes[0] : a.codes[1]; }); a.auto = true; return; }
        }
        // 미리 채움: 금액이 큰 쪽을 첫 코드로 (줄마다 바꿀 수 있음)
        const amts = [...new Set(a.list.map(e => e.amount))].sort((x, y) => y - x);
        a.list.forEach(e => { e.pick = a.codes[Math.min(amts.indexOf(e.amount), a.codes.length - 1)]; });
      });
      // 합계 확인 (수입검색 파일과)
      const sumIn = inc.reduce((t, r) => t + r.amount, 0), sumCodeIn = codeIn.reduce((t, r) => t + r.amount, 0);
      return { incFrom: incList.length ? 'list' : 'detail', missing: [...missing.values()], knownCode, unknownCodes, itemFiles, files: parsed.map(x => x.name), years, entries, fresh, dup: entries.length - fresh.length, unknownPath, amb, people, codeIn, codeUnknown, sumIn, sumCodeIn, usedCodeOut: codeOut.length > 0, outDetailN: outDetail.length };
    }

    function drawPlan() {
      const p = plan, ins = p.fresh.filter(e => e.kind === 'in'), outs = p.fresh.filter(e => e.kind === 'out');
      const sum = l => l.reduce((t, e) => t + e.amount, 0);
      const ambList = [...p.amb.values()];
      const ambSum = a => a.codes.map(c => a.list.filter(e => e.pick === c).reduce((t, e) => t + e.amount, 0));
      const ambOk = a => a.target.every(t => t !== undefined) && ambSum(a).every((v, i) => v === a.target[i]);
      const yrOf = e => p.years[e.fy];
      const groups = new Map();
      p.fresh.forEach(e => { const code = e.code || e.pick || ''; const k = e.kind + '|' + code; const g = groups.get(k) || { kind: e.kind, code, name: code ? itemPath(yrOf(e), code) : '(아래에서 골라 주세요)', n: 0, sum: 0 }; g.n++; g.sum += e.amount; groups.set(k, g); });
      const gl = [...groups.values()].sort((a, b) => (a.kind + a.code).localeCompare(b.kind + b.code));
      const itemBox = p.itemFiles.map((f, i) => {
        const ins = f.items.filter(x => x.kind === 'in'), outs = f.items.filter(x => x.kind === 'out');
        const bud = f.items.reduce((t, x) => t + x.budget, 0);
        return `<div class="fin-panel" style="text-align:left"><b>결산서 파일: ${esc(f.name)}</b> (${f.fy || '?'} 회계연도) — 수입 항목 ${ins.length}개 · 지출 항목 ${outs.length}개 · 예산 적힌 칸 ${f.items.filter(x => x.budget).length}개<br>
          <span class="fin-muted">${esc(ins.slice(0, 4).map(x => x.code + ' ' + x.name).join(', '))}${ins.length > 4 ? ' …' : ''} / ${esc(outs.slice(0, 4).map(x => x.code + ' ' + x.name).join(', '))}${outs.length > 4 ? ' …' : ''}</span><br>
          <label class="fin-chk"><input type="checkbox" data-wbud="${i}" checked> 예산도 함께</label>
          ${f.carryIn !== undefined ? `<label class="fin-chk"><input type="checkbox" data-wcar="${i}" checked> 전기이월 ${won(f.carryIn)}원도 함께</label>` : ''}
          <button class="fb fb-blue" data-items="${i}" ${f.fy ? '' : 'disabled'}>${esc(bookName(st.book))} ${f.fy} 항목표${bud ? '·예산' : ''}을 이 결산서대로 바꾸기</button></div>`;
      }).join('');
      $('[data-prev]', m).innerHTML = `${itemBox}
        <table class="fin-form"><tr><th>읽은 파일</th><td>${p.files.map(esc).join('<br>')}</td></tr>
          <tr><th>수입</th><td>${ins.length.toLocaleString()}건 · 합계 <b>${won(sum(ins))}</b>원 (교인 연결 ${p.people.linked.toLocaleString()}건 · ID 0 이름만 ${p.people.zero}건)${p.incFrom === 'list' ? ' · 수입헌금기록 파일(입금구분·주 포함) 사용' : ''}
            ${p.codeIn.length && p.sumIn ? `<br>수입검색 파일 합계 ${won(p.sumCodeIn)}원 → ${p.sumCodeIn === p.sumIn ? '<span class="fin-ok">상세 결산과 같음 ✔</span>' : `<span class="fin-bad">상세 결산(${won(p.sumIn)})과 다름</span>`} (이름이 없어 이 파일은 확인에만 씀)` : ''}</td></tr>
          <tr><th>지출</th><td>${outs.length.toLocaleString()}건 · 합계 <b>${won(sum(outs))}</b>원 ${p.usedCodeOut ? (outs.some(e => e.payee || e.channel) ? '(지출기록 파일의 코드·주·수령인·출금구분 사용)' : '(지출검색 파일의 코드 사용)') : p.outDetailN ? '(상세 결산의 분류항목으로 맞춤)' : ''}</td></tr>
          ${p.dup ? `<tr><th>건너뜀</th><td>이미 옮긴 줄 ${p.dup.toLocaleString()}건</td></tr>` : ''}
          ${p.unknownPath.size ? `<tr><th class="fin-bad">못 맞춘 항목</th><td class="fin-bad">${[...p.unknownPath].map(([k, n]) => `${esc(k)} (${n}건)`).join('<br>')}<br>→ 아래 [모르는 항목을 항목표에 더하기]를 누르거나, [수입·지출 항목설정]에서 만든 뒤 다시 넣어 주세요. 그전에는 이 줄들을 옮기지 않습니다.</td></tr>` : ''}
          ${p.people.missing.size ? `<tr><th>교적에 없는 ID</th><td>${[...p.people.missing].map(([k, n]) => `${esc(k)} (${n}건)`).join(', ')} → 이름만(ID 0)으로 옮깁니다</td></tr>` : ''}
          ${p.codeUnknown.length ? `<tr><th class="fin-bad">항목표에 없는 코드</th><td>${p.codeUnknown.length}줄 — ${p.unknownCodes.map(([c, pth]) => `${esc(c)} ${esc(pth)}`).join(', ')}<br>→ 재정종류가 맞는지 확인하고, 맞다면 이 회계의 <b>결산서 파일</b>을 함께 넣어 항목표를 먼저 맞춰 주세요. 이 줄들은 옮기지 않습니다.</td></tr>` : ''}
          ${p.codeIn.length && !p.sumIn ? `<tr><th>수입검색 파일</th><td>이름이 없는 파일이라 수입은 옮기지 않습니다. 이 회계의 <b>상세 결산</b> 파일(이름·ID가 있는 것)을 넣어 주세요.</td></tr>` : ''}
        </table>
        ${ambList.length ? `<h3 class="fin-sub">같은 이름 항목 구분</h3>
          ${ambList.map((a, i) => { const sum = ambSum(a), good = ambOk(a), yr = p.years[a.fy];
            const head = a.codes.map((c, j) => `${esc(itemPath(yr, c) || c)} (${c}): <b>${won(sum[j])}</b>${a.target[j] !== undefined ? ` / 결산서 ${won(a.target[j])}` : ''}`).join(' · ');
            return `<div class="fin-panel" style="text-align:left"><b>${esc(a.path)}</b> ${a.list.length}건 — ${a.auto ? '<span class="fin-ok">결산서 금액으로 자동 구분 ✔</span>' : good ? '<span class="fin-ok">결산서와 맞음 ✔</span>' : a.target.every(t => t !== undefined) ? '<span class="fin-bad">결산서와 아직 다름 — 아래에서 줄마다 골라 주세요</span>' : '<span class="fin-muted">결산서가 없어 금액으로 미리 골라 두었습니다. 확인해 주세요</span>'}<br><span class="fin-muted">${head}</span>
              ${a.auto ? '' : `<div class="fin-scroll" style="max-height:260px;margin-top:6px"><table class="fin-list"><thead><tr><th>날짜</th><th>금액</th><th>비고</th><th>어느 항목인가요?</th></tr></thead><tbody>
                ${a.list.map((e, k) => `<tr><td>${compact(e.date)}</td><td class="num">${won(e.amount)}</td><td class="left">${esc(e.memo || '')}</td><td><select class="fi" data-ambrow="${i}:${k}">${a.codes.map(c => `<option value="${c}" ${e.pick === c ? 'selected' : ''}>${esc(itemPath(yr, c) || c)} (${c})</option>`).join('')}</select></td></tr>`).join('')}</tbody></table></div>`}</div>`; }).join('')}` : ''}
        ${p.missing.length && canManage() ? `<div class="fin-panel" style="text-align:left"><b>항목표에 없는 분류항목 ${p.missing.length}개</b> — 이름이 바뀐 항목이면 지금 항목을 고르고, 새 항목이면 그대로 두세요.
          <table class="fin-list" style="margin-top:6px"><thead><tr><th>구분</th><th>파일의 분류항목</th><th>건수</th><th>어느 항목인가요?</th></tr></thead><tbody>
          ${p.missing.map((x, i) => { const g = guessItem(p.years[x.fy], x.kind, x.path); x.choice = x.choice !== undefined ? x.choice : g.pick; const kc = p.knownCode.get(x.kind + '|' + norm(x.path));
            const n = p.unknownPath.get((x.kind === 'in' ? '수입 · ' : '지출 · ') + x.path) || '';
            return `<tr><td>${x.kind === 'in' ? '수입' : '지출'}</td><td class="left">${esc(x.path)}</td><td>${n}</td><td class="left"><select class="fi" data-mapsel="${i}" style="max-width:420px">
              <option value="">새 항목으로 더하기${kc ? ` (코드 ${esc(kc)})` : ' (코드 새로 붙임)'}</option>
              ${g.all.map(o => `<option value="${o.code}" ${x.choice === o.code ? 'selected' : ''}>= ${esc(o.path)} (${o.code})</option>`).join('')}</select></td></tr>`; }).join('')}</tbody></table>
          <div class="fin-actions"><button class="fb fb-blue" data-addmiss>고른 대로 맞추기</button></div></div>` : ''}
        <h3 class="fin-sub">항목별 합계 (옛 결산서와 비교해 보세요)</h3>
        <table class="fin-list"><thead><tr><th>구분</th><th>코드</th><th>항목</th><th>건수</th><th>합계</th></tr></thead><tbody>
          ${gl.map(g => `<tr><td>${g.kind === 'in' ? '수입' : '지출'}</td><td>${esc(g.code)}</td><td class="left">${esc(g.name)}</td><td>${g.n}</td><td class="num">${won(g.sum)}</td></tr>`).join('')}</tbody></table>
        <div class="fin-actions"><button class="fb fb-save" data-go3 ${p.fresh.length ? '' : 'disabled'}>${p.fresh.length.toLocaleString()}건 옮기기</button> <span data-prog></span></div>`;
      $$('[data-ambrow]', m).forEach(sel => sel.addEventListener('change', () => { const [i, k] = sel.dataset.ambrow.split(':').map(Number); ambList[i].list[k].pick = sel.value; const y = window.scrollY; drawPlan(); window.scrollTo(0, y); }));
      $$('[data-mapsel]', m).forEach(sel => sel.addEventListener('change', () => { p.missing[Number(sel.dataset.mapsel)].choice = sel.value; }));
      $('[data-addmiss]', m)?.addEventListener('click', async () => {
        const mapped = p.missing.filter(x => x.choice), added = p.missing.filter(x => !x.choice);
        if (!confirm(`${mapped.length ? `이름이 바뀐 항목 ${mapped.length}개는 고른 항목으로 맞추고` : ''}${mapped.length && added.length ? ', ' : ''}${added.length ? `새 항목 ${added.length}개는 ${bookName(st.book)} 항목표에 더합니다` : ''}. 계속할까요?`)) return;
        mapped.forEach(x => pathMap.set(pmKey(x.kind, x.path), x.choice));
        const { F, db } = await fs();
        busy(true);
        try {
          const byFy = new Map();
          added.forEach(x => byFy.set(x.fy, (byFy.get(x.fy) || []).concat(x)));
          for (const [fy, list] of byFy) {
            const yr = await loadYear(st.book, fy);
            const items = (yr.items || []).map(({ code, level, name, kind }) => ({ code, level, name, kind }));
            list.forEach(x => addPath(items, x.kind, x.path.split(' ').filter(Boolean), p.knownCode.get(x.kind + '|' + norm(x.path))));
            await F.setDoc(F.doc(db, 'finance', st.book, 'years', String(fy)), { items, updatedAt: nowIso(), updatedBy: FS.email }, { merge: true });
            delete st.years[st.book + '/' + fy];
          }
          toast('맞췄습니다. 미리보기를 새로 만듭니다.');
          const again = $('[data-files]', m); if (again.files.length) again.dispatchEvent(new Event('change'));
        } catch (x) { toast(denied(x) ? '권한이 없습니다' : x.message); } finally { busy(false); }
      });
      $$('[data-items]', m).forEach(btn => btn.addEventListener('click', async () => {
        const f = p.itemFiles[Number(btn.dataset.items)], withBud = $(`[data-wbud="${btn.dataset.items}"]`, m).checked;
        const withCar = f.carryIn !== undefined && !!$(`[data-wcar="${btn.dataset.items}"]`, m)?.checked;
        if (!confirm(`${bookName(st.book)} ${f.fy} 회계연도의 항목표${withBud ? '·예산' : ''}${withCar ? '·전기이월' : ''}을 이 결산서대로 바꿉니다.\n(이미 입력한 기록은 그대로 남고, 같은 코드면 새 이름으로 보입니다)`)) return;
        const items = f.items.map(({ code, level, name, kind }) => ({ code, level, name, kind }));
        // 예산은 아래 항목 것만 (위 항목은 자동 합계)
        const budget = {};
        if (withBud) f.items.forEach((x, i) => { const next = f.items[i + 1]; const parent = next && next.kind === x.kind && next.level > x.level; if (!parent && x.budget) budget[x.code] = x.budget; });
        const { F, db } = await fs();
        busy(true);
        try {
          const data = { items, updatedAt: nowIso(), updatedBy: FS.email };
          if (withBud) data.budget = budget;
          if (withCar) data.carryIn = f.carryIn;
          await F.setDoc(F.doc(db, 'finance', st.book, 'years', String(f.fy)), data, { merge: true });
          delete st.years[st.book + '/' + f.fy];
          toast('항목표를 바꿨습니다. 미리보기를 새로 만듭니다.');
          btn.disabled = true; btn.textContent = '✔ 바꿨습니다';
          const again = $('[data-files]', m); if (again.files.length) setTimeout(() => again.dispatchEvent(new Event('change')), 50);
        } catch (x) { toast(denied(x) ? '권한이 없습니다' : x.message); } finally { busy(false); }
      }));
      $('[data-go3]', m).addEventListener('click', async () => {
        const bad = ambList.filter(a => a.target.every(t => t !== undefined) && !ambOk(a));
        if (bad.length && !confirm(`같은 이름 항목 ${bad.map(a => a.path).join(', ')}의 합계가 결산서와 다릅니다. 그래도 옮길까요?`)) return;
        const list = p.fresh.map(e => { const x = { ...e }; if (!x.code) x.code = x.pick; delete x.ambKey; delete x.ambCodes; delete x.pick; const it = [...itemsOf(p.years[x.fy], x.kind)].find(i => i.code === x.code); x.itemName = it ? it.name : ''; return x; });
        if (!confirm(`${bookName(st.book)}에 ${list.length.toLocaleString()}건을 옮깁니다. 계속할까요?`)) return;
        const prog = $('[data-prog]', m);
        busy(true);
        try {
          await saveMany(st.book, list, (d, n) => { prog.textContent = `옮기는 중… ${d.toLocaleString()} / ${n.toLocaleString()}`; });
          prog.innerHTML = `<span class="fin-ok">✔ ${list.length.toLocaleString()}건을 옮겼습니다. [기간단위검색(결산)]에서 같은 기간 결산서를 뽑아 옛 결산서와 비교해 주세요.</span>`;
          toast('옮겼습니다');
          st.rec = null; st.srch = null; st.rep = null; st.exp = null;
          plan.dup += list.length; plan.fresh = [];
        } catch (x) { toast(x.message); prog.textContent = ''; } finally { busy(false); }
      });
    }
  }

  /* ====================== 7. 지출기록 및 검색 ======================
   * 수입헌금기록과 같은 모양. 주(週)는 자동으로 채우지 않고 손으로 넣음. 이름 대신 지급처(글자).
   */
  function expState() {
    if (!st.exp) {
      const [from, to] = periodOf('month');
      st.exp = { from, to, date: today(), week: '', fy: fyOf(today()), code: '', channel: '계좌이체', unit: 1, payee: '', amount: '', memo: '',
        keepMemo: false, keepAmount: false, keepPayee: false, live: true, list: [], searched: false, last: '', editing: null, fcode: '', fq: '', group: 'list' };
    }
    return st.exp;
  }
  async function viewExpense(m) {
    const r = expState();
    m.innerHTML = `${title('지출기록 및 검색')}<div class="fin-panel">불러오는 중…</div>`;
    let yr;
    try { yr = await loadYear(st.book, r.fy); } catch (e) { m.innerHTML = `${title('지출기록 및 검색')}<div class="fin-panel fin-err">${esc(e.message)}</div>`; return; }
    const unitTxt = u => u === 1 ? '₩0' : u === 1000 ? '₩1,000' : '₩10,000';
    const outItems = itemsOf(yr, 'out');
    m.innerHTML = `${title('지출기록 및 검색')}
      <div class="fin-note fin-kbdnote">※ 금액 입력시 키보드입력 R : 숫자*100 , T : 숫자*1000 , Y : 숫자*10000 으로 입력 입니다. 지출의 ‘주’는 직접 고릅니다.</div>
      ${outItems.length ? '' : `<div class="fin-panel fin-err">${esc(bookName(st.book))}에는 아직 지출 항목이 없습니다. [3.지출항목설정]에서 먼저 넣어 주세요.</div>`}
      <table class="fin-form fin-rec">
        <tr><th>기간검색</th>
          <td><input class="fi fi-date" data-from value="${compact(r.from)}"> ~ <input class="fi fi-date" data-to value="${compact(r.to)}"> ${periodHtml()} <button class="fb fb-red" data-search>검색</button></td>
          <td colspan="2" class="fin-bookcell"><span class="fin-booklbl">재정종류 :</span> <span class="fin-bookname">${esc(bookName(st.book))}</span></td></tr>
        <tr><th>날짜</th><td><input class="fi fi-date fi-yellow" data-date value="${compact(r.date)}"></td>
          <th>주</th><td><select class="fi" data-week><option value=""></option>${[1, 2, 3, 4, 5].map(w => `<option ${Number(r.week) === w ? 'selected' : ''}>${w}</option>`).join('')}</select> 주 <span class="fin-hint">※ 지출은 직접 고릅니다</span></td></tr>
        <tr><th>지출항목</th>
          <td><select class="fi" data-fy>${fySelect(r.fy)}</select>
            <select class="fi fi-item" data-code>${itemOptions(yr, 'out', r.code)}</select>
            <input class="fi fi-yellow" data-iname placeholder="항목명을 입력하세요" style="width:140px">
            <input class="fi" data-icode placeholder="코드를 입력하세요" style="width:120px" value="${esc(r.code)}"></td>
          <th>지급구분</th><td><select class="fi" data-channel>${PAY_CHANNELS.map(c => `<option ${c === r.channel ? 'selected' : ''}>${c}</option>`).join('')}</select></td></tr>
        <tr><th>지급처</th><td><input class="fi" data-payee value="${esc(r.payee)}" placeholder="예: 한국전력, ○○문구" style="width:240px"></td>
          <th>금 액</th><td><input class="fi fi-amt" data-amt value="${esc(r.amount)}"> <input class="fi fi-gray fi-amt2" data-amt2 readonly tabindex="-1">
            ${[1, 1000, 10000].map(u => `<label class="fin-chk fin-unit"><input type="radio" name="unit" value="${u}" ${r.unit === u ? 'checked' : ''}>${unitTxt(u)}</label>`).join('')}</td></tr>
        <tr><th>비 고</th><td colspan="3"><input class="fi" data-memo style="width:100%;max-width:520px" value="${esc(r.memo)}"></td></tr>
        <tr><th>증빙서류</th><td colspan="3"><label class="fb fb-gray fin-filebtn">📎 영수증 사진·파일 추가<input type="file" multiple accept="${ATT_ACCEPT}" data-files></label>
          <span class="fin-hint">최대 ${ATT_MAX}개 · 사진은 자동으로 줄여 저장 · 그 밖의 파일(pdf·한글·엑셀 등)은 512KB 이하</span>
          <div class="fin-files" data-flist></div></td></tr>
        <tr><td colspan="4" class="fin-keeps">
          <label class="fin-chk"><input type="checkbox" data-keep="keepMemo" ${r.keepMemo ? 'checked' : ''}><b>비고 입력값 유지</b></label>
          <label class="fin-chk"><input type="checkbox" data-keep="keepAmount" ${r.keepAmount ? 'checked' : ''}><b>금액 입력값 유지</b></label>
          <label class="fin-chk"><input type="checkbox" data-keep="keepPayee" ${r.keepPayee ? 'checked' : ''}><b>지급처 입력값 유지</b></label></td></tr>
      </table>
      <table class="fin-form fin-savebar"><tr>
        <td class="fin-savecell"><button class="fb fb-save" data-save ${outItems.length ? '' : 'disabled'}>💾 ${r.editing ? '수정 저장' : '저장'}</button>
          ${r.editing ? '<button class="fb fb-gray" data-cancel>수정 취소</button>' : ''}
          <button class="fb fb-isum" data-isum>지출항목별합계</button> <button class="fb fb-green" data-xls>엑셀실행</button> <button class="fb fb-gray" data-csv>CSV</button> <button class="fb fb-blue" data-bulk>엑셀일괄입력</button></td>
        <td class="fin-lastcell"><span class="fin-lastline">최종입력 : <span data-last>${esc(r.last || '-')}</span></span>
          <label class="fin-chk"><input type="checkbox" data-live ${r.live ? 'checked' : ''}>입력 내용 실시간 보기</label> <span class="fin-sep">|</span> <b data-count class="fin-cnt"></b></td>
      </tr></table>
      <table class="fin-form fin-rec fin-filter"><tr><th>목록 거르기</th><td><select class="fi fi-item" data-fcode>${itemOptions(yr, 'out', r.fcode, { leafOnly: false })}</select>
        <span class="fin-lbl">지급처·비고</span> <input class="fi" data-fq value="${esc(r.fq)}" style="width:160px">
        <span class="fin-lbl">보기</span> <select class="fi" data-group>${[['list', '목록'], ['item', '항목별 합계'], ['month', '월별 합계'], ['payee', '지급처별 합계']].map(([k, l]) => `<option value="${k}" ${k === r.group ? 'selected' : ''}>${l}</option>`).join('')}</select></td></tr></table>
      <div data-list></div>${footer()}`;

    const el = x => $(x, m);
    const curYr = () => st.years[st.book + '/' + r.fy];
    const onDate = () => { const d = parseDay(el('[data-date]').value); if (!d) return; r.date = d; const fy = fyOf(d); if (fy !== r.fy) { r.fy = fy; el('[data-fy]').value = String(fy); reloadItems(); } };
    const reloadItems = async () => { const y = await loadYear(st.book, r.fy).catch(err => { toast(err.message); return null; }); if (y) el('[data-code]').innerHTML = itemOptions(y, 'out', r.code); };
    el('[data-date]').addEventListener('change', onDate);
    el('[data-date]').addEventListener('keyup', () => { if (digits(el('[data-date]').value).length === 8) onDate(); });
    el('[data-week]').addEventListener('change', e => { r.week = e.target.value ? Number(e.target.value) : ''; });
    el('[data-fy]').addEventListener('change', e => { r.fy = Number(e.target.value); reloadItems(); });
    el('[data-code]').addEventListener('change', e => { r.code = e.target.value; el('[data-icode]').value = r.code; el('[data-iname]').value = ''; });
    el('[data-iname]').addEventListener('input', e => {
      const q = norm(e.target.value); if (!q) return;
      const it = itemsOf(curYr(), 'out').find(x => !x.parent && norm(x.name) === q) || itemsOf(curYr(), 'out').find(x => !x.parent && norm(x.name).includes(q));
      if (it) { r.code = it.code; el('[data-code]').value = it.code; el('[data-icode]').value = it.code; }
    });
    el('[data-icode]').addEventListener('input', e => { const it = itemsOf(curYr(), 'out').find(x => x.code === e.target.value.trim()); if (it && !it.parent) { r.code = it.code; el('[data-code]').value = it.code; } });
    el('[data-channel]').addEventListener('change', e => { r.channel = e.target.value; });
    el('[data-payee]').addEventListener('input', e => { r.payee = e.target.value; });
    const showAmt = () => { const n = Number(digits(el('[data-amt]').value)) * r.unit; el('[data-amt2]').value = n ? won(n) : ''; };
    el('[data-amt]').addEventListener('input', e => { const v = digits(e.target.value); e.target.value = v ? won(v) : ''; r.amount = e.target.value; showAmt(); });
    el('[data-amt]').addEventListener('keydown', e => {
      const mul = { r: 100, t: 1000, y: 10000 }[String(e.key).toLowerCase()];
      if (mul) { e.preventDefault(); const v = Number(digits(e.target.value)) || 0; e.target.value = v ? won(v * mul) : ''; r.amount = e.target.value; showAmt(); }
      if (e.key === 'Enter') { e.preventDefault(); save(); }
    });
    $$('input[name=unit]', m).forEach(x => x.addEventListener('change', () => { r.unit = Number(x.value); showAmt(); }));
    showAmt();
    el('[data-memo]').addEventListener('input', e => { r.memo = e.target.value; });
    el('[data-memo]').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); save(); } });
    $$('[data-keep]', m).forEach(x => x.addEventListener('change', () => { r[x.dataset.keep] = x.checked; }));
    el('[data-live]').addEventListener('change', e => { r.live = e.target.checked; });
    // 증빙서류: r.files = [{ id?(이미 올린 것), name, type, size, data?(새로 고른 것) }]
    if (!r.files) r.files = [];
    const drawFiles = () => {
      el('[data-flist]').innerHTML = r.files.map((f, i) => `<span class="fin-filechip">${/^image\//.test(f.type) ? '🖼' : '📄'} <a href="#" data-fview="${i}">${esc(f.name)}</a> <small>${kb(f.size || 0)}${f.id ? '' : ' · 새 파일'}</small> <button type="button" class="fin-ico del" data-frm="${i}" title="빼기">✖</button></span>`).join('');
      $$('[data-frm]', m).forEach(b => b.addEventListener('click', () => { r.files.splice(Number(b.dataset.frm), 1); drawFiles(); }));
      $$('[data-fview]', m).forEach(a => a.addEventListener('click', async ev => {
        ev.preventDefault();
        const f = r.files[Number(a.dataset.fview)];
        if (f.id) return showAttach(st.book, { ...(r.editing || {}), files: [f] });
        const bin = atob(f.data), u8 = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) u8[k] = bin.charCodeAt(k);
        window.open(URL.createObjectURL(new Blob([u8], { type: f.type })), '_blank');
      }));
    };
    drawFiles();
    el('[data-files]').addEventListener('change', async ev => {
      const picked = Array.from(ev.target.files || []); ev.target.value = '';
      if (!picked.length) return;
      if (r.files.length + picked.length > ATT_MAX) return toast(`증빙서류는 한 건에 ${ATT_MAX}개까지입니다`);
      busy(true);
      try { for (const f of picked) r.files.push(await prepAttach(f)); }
      catch (x) { toast(x.message); } finally { busy(false); drawFiles(); }
    });

    const save = async () => {
      onDate();
      const amount = Number(digits(el('[data-amt]').value)) * r.unit;
      const it = itemsOf(curYr(), 'out').find(x => x.code === r.code);
      if (!r.date) return toast('날짜를 확인해 주세요 (예: 20261202)');
      if (!it || it.parent) return toast('지출항목을 골라 주세요');
      if (!amount) return toast('금액을 넣어 주세요');
      const e = { kind: 'out', fy: r.fy, week: r.week === '' ? '' : Number(r.week), date: r.date, code: r.code, itemName: it.name,
        memberId: '', donorId: '', nameText: '', householdId: '', spouseId: '', payee: el('[data-payee]').value.trim(), amount, channel: r.channel, memo: el('[data-memo]').value.trim() };
      busy(true);
      try {
        const before = r.editing;
        const entryId = before ? before.id : newId('E');
        const files = [];
        for (const f of r.files) files.push(f.id ? { id: f.id, name: f.name, type: f.type, size: f.size } : await uploadAttach(st.book, entryId, f));
        e.files = files;
        if (!before) e.id = entryId;
        const saved = await saveEntry(st.book, before ? { ...before, ...e } : e, before);
        r.last = `${compact(saved.date)} ${it.name} ${saved.payee || ''} ${won(saved.amount)}${files.length ? ` 📎${files.length}` : ''}`;
        toast(before ? '고쳤습니다' : '저장했습니다');
        r.editing = null; r.files = [];
        if (!r.keepMemo) r.memo = '';
        if (!r.keepAmount) r.amount = '';
        if (!r.keepPayee) r.payee = '';
        if (r.live) { if (saved.date < r.from) r.from = saved.date; if (saved.date > r.to) r.to = saved.date; r.list = await queryEntries(st.book, r.from, r.to, 'out'); }
        await viewExpense(m);
        $('[data-payee]', m)?.focus();
      } catch (x) { toast(x.message); } finally { busy(false); }
    };
    el('[data-save]').addEventListener('click', save);
    el('[data-isum]').addEventListener('click', () => {
      const fil = r.fcode || r.fq;
      openItemSums({ list: filtered(), from: r.from, to: r.to }, st.years[st.book + '/' + r.fy], 'out',
        `위 [기간검색]으로 검색한 기간(${compact(r.from)}~${compact(r.to)})의 ${esc(bookName(st.book))} 지출${fil ? ' 중 <b>[목록 거르기]에 맞는 것만</b>' : ''} 합계입니다.`);
    });
    el('[data-cancel]')?.addEventListener('click', () => { r.editing = null; r.payee = ''; r.amount = ''; r.memo = ''; r.files = []; viewExpense(m); });

    const HEAD = [{ t: 'No.' }, { t: '회계년도' }, { t: '주' }, { t: '날짜' }, { t: 'CODE' }, { t: '항 목' }, { t: '지급처' }, { t: '금 액', num: true }, { t: '지급구분' }, { t: '비 고' }, { t: '증빙' }];
    let table = { head: HEAD, rows: [] };
    const filtered = () => {
      const codes = r.fcode ? new Set(codesUnder(curYr(), r.fcode)) : null;
      const q = norm(r.fq);
      return r.list.filter(e => (!codes || codes.has(e.code)) && (!q || norm((e.payee || '') + (e.memo || '')).includes(q)));
    };
    const drawList = () => {
      const list = filtered();
      const total = list.reduce((t, e) => t + (Number(e.amount) || 0), 0);
      el('[data-count]').textContent = `검색결과 (${list.length}건, 합계 : ${won(total)})`;
      if (r.group === 'list') {
        table = { head: HEAD, rows: list.map((e, i) => [list.length - i, e.fy, e.week, compact(e.date), e.code, itemPath(st.years[st.book + '/' + e.fy] || curYr(), e.code) || e.itemName, e.payee || '', e.amount, e.channel || '', e.memo || '', (e.files || []).length || '']) };
        el('[data-list]').innerHTML = list.length ? `<table class="fin-list fin-entries"><thead><tr>${HEAD.map(h => `<th>${h.t}</th>`).join('')}<th>수 정</th><th>삭 제</th></tr></thead><tbody>
          ${table.rows.map((row, i) => `<tr class="${r.editing && r.editing.id === list[i].id ? 'editing' : ''}">${row.map((v, j) => j === 10 ? `<td>${v ? `<button class="fin-ico att" data-att="${i}" title="증빙서류 ${v}개 보기">📎${v > 1 ? `<small>${v}</small>` : ''}</button>` : ''}</td>` : `<td class="${j === 7 ? 'num' : j === 5 || j === 6 || j === 9 ? 'left' : ''}">${esc(j === 7 ? won(v) : v)}</td>`).join('')}
            <td><button class="fin-ico ok" data-edit="${i}" title="수정">✔</button></td><td><button class="fin-ico del" data-del="${i}" title="삭제">✖</button></td></tr>`).join('')}</tbody></table>`
          : '<div class="fin-panel"><b>검색된 지출기록이 없습니다.</b></div>';
      } else {
        const mp = new Map();
        const keyOf2 = e => r.group === 'item' ? e.code : r.group === 'month' ? e.date.slice(0, 7) : (e.payee || '(지급처 없음)');
        list.forEach(e => { const k = keyOf2(e); const g = mp.get(k) || { k, n: 0, sum: 0, e }; g.n++; g.sum += Number(e.amount) || 0; mp.set(k, g); });
        const gs = [...mp.values()].sort((a, b) => r.group === 'payee' ? b.sum - a.sum : a.k.localeCompare(b.k));
        const h2 = { item: ['코드', '항목'], month: ['월', ''], payee: ['지급처', ''] }[r.group];
        table = { head: [{ t: h2[0] }, { t: h2[1] }, { t: '건수', num: true }, { t: '합계', num: true }, { t: '비율' }],
          rows: gs.map(g => [r.group === 'month' ? g.k.replace('-', '년 ') + '월' : g.k, r.group === 'item' ? itemPath(curYr(), g.k) || g.e.itemName : '', g.n, g.sum, total ? (g.sum / total * 100).toFixed(1) + '%' : '']) };
        if (gs.length) table.rows.push(['합 계', '', list.length, total, '100%']);
        el('[data-list]').innerHTML = table.rows.length ? `<table class="fin-list"><thead><tr>${table.head.map(h => `<th>${h.t}</th>`).join('')}</tr></thead><tbody>
          ${table.rows.map((row, i) => `<tr class="${i === table.rows.length - 1 ? 'total' : ''}">${row.map((v, j) => `<td class="${table.head[j].num ? 'num' : ''}">${esc(table.head[j].num ? won(v) : v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`
          : '<div class="fin-panel"><b>검색된 지출기록이 없습니다.</b></div>';
      }
      $$('[data-edit]', m).forEach(b => b.addEventListener('click', () => {
        const e = filtered()[Number(b.dataset.edit)];
        Object.assign(r, { editing: e, date: e.date, week: e.week, fy: e.fy, code: e.code, channel: e.channel || '계좌이체', payee: e.payee || '', unit: 1, amount: won(e.amount), memo: e.memo || '', files: (e.files || []).map(f => ({ ...f })) });
        viewExpense(m).then(() => window.scrollTo(0, 0));
      }));
      $$('[data-att]', m).forEach(b => b.addEventListener('click', () => showAttach(st.book, filtered()[Number(b.dataset.att)])));
      $$('[data-del]', m).forEach(b => b.addEventListener('click', async () => {
        const e = filtered()[Number(b.dataset.del)];
        if (!confirm(`${compact(e.date)} ${e.itemName} ${e.payee || ''} ${won(e.amount)}원 지출 기록을 삭제할까요?`)) return;
        busy(true);
        try { await saveEntry(st.book, { ...e, deleted: true, deletedAt: nowIso(), deletedBy: FS.email }, e); r.list = r.list.filter(x => x.id !== e.id); drawList(); toast('삭제했습니다'); }
        catch (x) { toast(x.message); } finally { busy(false); }
      }));
    };
    const runSearch = async () => {
      const a = parseDay(el('[data-from]').value), b = parseDay(el('[data-to]').value);
      if (!a || !b || a > b) return toast('기간을 확인해 주세요');
      r.from = a; r.to = b;
      busy(true);
      try { r.list = await queryEntries(st.book, a, b, 'out'); r.searched = true; drawList(); } catch (x) { toast(x.message); } finally { busy(false); }
    };
    el('[data-search]').addEventListener('click', runSearch);
    bindPeriod(m, ([a, b]) => { el('[data-from]').value = compact(a); el('[data-to]').value = compact(b); runSearch(); });
    el('[data-fcode]').addEventListener('change', e => { r.fcode = e.target.value; drawList(); });
    el('[data-fq]').addEventListener('input', e => { r.fq = e.target.value; drawList(); });
    el('[data-group]').addEventListener('change', e => { r.group = e.target.value; drawList(); });
    const fname = () => `지출기록_${bookName(st.book)}_${compact(r.from)}-${compact(r.to)}`;
    el('[data-xls]').addEventListener('click', () => downloadXls(fname(), table.head, table.rows, `${bookName(st.book)} 지출기록 · 기간 : ${compact(r.from)}~${compact(r.to)}`));
    el('[data-csv]').addEventListener('click', () => downloadCsv(fname(), table.head, table.rows));
    el('[data-bulk]').addEventListener('click', () => openBulkOut(m));
    if (!r.searched) { r.searched = true; try { r.list = await queryEntries(st.book, r.from, r.to, 'out'); } catch (x) { toast(x.message); } }
    drawList();
  }
  // 지출 엑셀일괄입력: 날짜 · 코드(또는 항목) · 지급처 · 금액 · 지급구분 · 비고 (· 주)
  function openBulkOut(m) {
    const r = expState();
    const box = document.createElement('div');
    box.className = 'fin-modal';
    box.innerHTML = `<div class="fin-modal-in">
      <h3>지출 엑셀일괄입력 <span class="fin-muted">${esc(bookName(st.book))}</span></h3>
      <div class="fin-hint">엑셀 첫 줄 칸 제목: <b>날짜 · 코드(또는 항목) · 지급처 · 금액 · 지급구분 · 비고</b> (주 칸이 있으면 그대로 씀)</div>
      <div class="fin-actions"><input type="file" accept=".xls,.xlsx,.csv" data-file> <button class="fb fb-gray" data-sample>보기 파일 내려받기</button></div>
      <div data-prev></div>
      <div class="fin-actions"><button class="fb fb-save" data-ok disabled>저장</button> <button class="fb fb-gray" data-close>닫기</button></div></div>`;
    (document.querySelector(".fin") || document.body).appendChild(box);
    const close = () => box.remove();
    $('[data-close]', box).addEventListener('click', close);
    $('[data-sample]', box).addEventListener('click', () => downloadXls('지출일괄입력_보기', ['날짜', '코드', '지급처', '금액', '지급구분', '비고'].map(t => ({ t })), [[compact(today()), '200490', '한국전력', '150000', '자동이체', '11월분']]));
    let ready = [];
    $('[data-file]', box).addEventListener('change', async e => {
      const file = e.target.files[0]; if (!file) return;
      busy(true);
      try {
        const grids = await O.ui.readGrids(file);
        const grid = grids.find(g => g.some(row => row.some(c => /금액/.test(String(c))))) || grids[0] || [];
        const hi = grid.findIndex(row => row.some(c => /금액/.test(String(c))));
        if (hi < 0) throw new Error('‘금액’ 칸 제목을 찾지 못했습니다.');
        const H = grid[hi].map(h => norm(h).toLowerCase());
        const col = (...names) => H.findIndex(h => names.some(n => h === n || h.includes(n)));
        const c = { date: col('날짜', '일자'), code: col('코드', 'code'), item: col('항목'), payee: col('지급처', '거래처', '사용처'), amt: col('금액'), ch: col('지급구분', '구분'), memo: col('비고', '메모', '적요'), week: col('주') };
        const out = [];
        for (const row of grid.slice(hi + 1)) {
          const get = k => c[k] >= 0 ? String(row[c[k]] ?? '').trim() : '';
          const amount = Number(digits(get('amt'))); if (!amount) continue;
          const date = parseDay(get('date')) || r.date, fy = fyOf(date);
          const yr = await loadYear(st.book, fy);
          const it = itemsOf(yr, 'out').find(x => x.code === get('code') && !x.parent) || itemsOf(yr, 'out').find(x => !x.parent && get('item') && norm(x.name) === norm(get('item').split(' ').pop()));
          const ch = PAY_CHANNELS.find(x => get('ch').includes(x)) || (get('ch') ? get('ch') : '계좌이체');
          out.push({ ok: !!it, e: { kind: 'out', fy, week: Number(digits(get('week'))) || '', date, code: it ? it.code : '', itemName: it ? it.name : '', memberId: '', donorId: '', nameText: '', householdId: '', spouseId: '', payee: get('payee'), amount, channel: ch, memo: get('memo') } });
        }
        ready = out.filter(x => x.ok).map(x => x.e);
        $('[data-prev]', box).innerHTML = `<div class="fin-count">읽은 줄 ${out.length} · 저장할 줄 <b>${ready.length}</b> (합계 ${won(ready.reduce((t, x) => t + x.amount, 0))}원)${out.length - ready.length ? ` · <span class="fin-bad">항목을 못 찾아 빠지는 줄 ${out.length - ready.length}</span>` : ''}</div>
          <div class="fin-scroll"><table class="fin-list"><thead><tr><th>날짜</th><th>주</th><th>코드</th><th>항목</th><th>지급처</th><th>금액</th><th>구분</th><th>비고</th></tr></thead><tbody>
          ${out.map(x => `<tr class="${x.ok ? '' : 'bad'}"><td>${compact(x.e.date)}</td><td>${esc(x.e.week)}</td><td>${esc(x.e.code || '없음')}</td><td>${esc(x.e.itemName)}</td><td>${esc(x.e.payee)}</td><td class="num">${won(x.e.amount)}</td><td>${esc(x.e.channel)}</td><td class="left">${esc(x.e.memo)}</td></tr>`).join('')}</tbody></table></div>`;
        $('[data-ok]', box).disabled = !ready.length;
      } catch (x) { $('[data-prev]', box).innerHTML = `<div class="fin-panel fin-err">${esc(x.message)}</div>`; }
      finally { busy(false); }
    });
    $('[data-ok]', box).addEventListener('click', async () => {
      if (!ready.length || !confirm(`${ready.length}건을 저장합니다. 계속할까요?`)) return;
      busy(true);
      try {
        await saveMany(st.book, ready); toast(`${ready.length}건을 저장했습니다`);
        const ds = ready.map(x => x.date).sort(); if (ds[0] < r.from) r.from = ds[0]; if (ds[ds.length - 1] > r.to) r.to = ds[ds.length - 1];
        r.list = await queryEntries(st.book, r.from, r.to, 'out'); close(); viewExpense(m);
      } catch (x) { toast(x.message); } finally { busy(false); }
    });
  }

  /* ====================== 분개장검색 · 현금출납장 ======================
   * 분개장: 기간 안의 수입·지출을 날짜순으로 한 장에
   * 현금출납장: 기간 시작 때 남은 돈(전기이월)에서 출발해 줄마다 잔액. 건별 또는 일별 합계
   */
  async function viewLedger(m, mode) {
    const key = mode === 'cash' ? 'cashS' : 'jrnS';
    if (!st[key]) { const fy = fyOf(today()); const [a] = fyRange(fy); st[key] = { fy, from: periodOf('month')[0] < a ? a : periodOf('month')[0], to: today(), kind: 'all', view: 'each', R: null }; }
    const s = st[key];
    const label = mode === 'cash' ? '현금출납장' : '분개장검색';
    m.innerHTML = `${title(label)}
      <table class="fin-form"><tr><th>회계년도</th><td><select class="fi" data-fy>${fySelect(s.fy)}</select></td>
        <th>기간</th><td><input class="fi fi-date" data-from value="${compact(s.from)}"> ~ <input class="fi fi-date" data-to value="${compact(s.to)}"> ${periodHtml()}</td>
        <th>${mode === 'cash' ? '보기' : '구분'}</th><td>${mode === 'cash'
          ? `<select class="fi" data-view><option value="each" ${s.view === 'each' ? 'selected' : ''}>건별</option><option value="day" ${s.view === 'day' ? 'selected' : ''}>일별 합계</option></select>`
          : `<select class="fi" data-kind><option value="all" ${s.kind === 'all' ? 'selected' : ''}>수입·지출</option><option value="in" ${s.kind === 'in' ? 'selected' : ''}>수입만</option><option value="out" ${s.kind === 'out' ? 'selected' : ''}>지출만</option></select>`}</td>
        <th>재정종류</th><td><b>${esc(bookName(st.book))}</b></td></tr></table>
      <div class="fin-actions"><button class="fb fb-red" data-go2>검색</button> <button class="fb fb-gray" data-print>인쇄</button> <button class="fb fb-green" data-xls>엑셀 저장</button> <button class="fb fb-gray" data-csv>CSV</button> <b data-count class="fin-sumgrid"></b></div>
      <div class="fin-report" data-out><div class="fin-panel">기간을 고르고 [검색]을 눌러 주세요.</div></div>${footer()}`;
    const el = x => $(x, m);
    let table = null;
    el('[data-fy]').addEventListener('change', () => { const fy = Number(el('[data-fy]').value); const [a, b] = fyRange(fy); el('[data-from]').value = compact(a); el('[data-to]').value = compact(b < today() ? b : today() < a ? b : today()); });
    bindPeriod(m, ([a, b]) => { el('[data-from]').value = compact(a); el('[data-to]').value = compact(b); run(); });
    const run = async () => {
      s.fy = Number(el('[data-fy]').value);
      const a = parseDay(el('[data-from]').value), b = parseDay(el('[data-to]').value);
      const [fa, fz] = fyRange(s.fy);
      if (!a || !b || a > b) return toast('기간을 확인해 주세요');
      if (a < fa || b > fz) return toast(`기간은 ${s.fy} 회계연도(${compact(fa)}~${compact(fz)}) 안에서 골라 주세요`);
      s.from = a; s.to = b;
      if (mode === 'cash') s.view = el('[data-view]').value; else s.kind = el('[data-kind]').value;
      busy(true);
      try {
        const yr = await loadYear(st.book, s.fy);
        await loadPeople();
        const all = await queryAll(st.book, fa, b);
        const before = all.filter(e => e.date < a), inP = all.filter(e => e.date >= a).sort((x, y) => x.date.localeCompare(y.date) || ((x.kind || 'in') === 'in' ? -1 : 1) || String(x.createdAt || '').localeCompare(String(y.createdAt || '')));
        const sumK = (l, k) => l.filter(e => (e.kind || 'in') === k).reduce((t, e) => t + (Number(e.amount) || 0), 0);
        const open = (Number(yr.carryIn) || 0) + sumK(before, 'in') - sumK(before, 'out');
        const desc = e => (e.kind || 'in') === 'in' ? [whoOf(e).name, e.memo].filter(Boolean).join(' · ') : [e.payee, e.memo].filter(Boolean).join(' · ');
        const yrOf = e => st.years[st.book + '/' + e.fy] || yr;
        const inS = sumK(inP, 'in'), outS = sumK(inP, 'out');
        if (mode === 'journal') {
          const list = inP.filter(e => s.kind === 'all' || (e.kind || 'in') === s.kind);
          const head = [{ t: 'No.' }, { t: '날짜' }, { t: '구분' }, { t: '코드' }, { t: '계정과목' }, { t: '적요' }, { t: '수입', num: true }, { t: '지출', num: true }];
          const rows = list.map((e, i) => [i + 1, compact(e.date), (e.kind || 'in') === 'in' ? '수입' : '지출', e.code, itemPath(yrOf(e), e.code) || e.itemName, desc(e), (e.kind || 'in') === 'in' ? e.amount : '', (e.kind || 'in') === 'out' ? e.amount : '']);
          const tIn = list.reduce((t, e) => t + ((e.kind || 'in') === 'in' ? Number(e.amount) || 0 : 0), 0), tOut = list.reduce((t, e) => t + ((e.kind || 'in') === 'out' ? Number(e.amount) || 0 : 0), 0);
          rows.push(['', '', '', '', '합 계', '', tIn, tOut]);
          table = { head, rows };
          el('[data-count]').innerHTML = segHtml(`${list.length}건 · 수입 ${won(tIn)} · 지출 ${won(tOut)}`);
        } else {
          const head = [{ t: '날짜' }, { t: '구분' }, { t: '코드' }, { t: '계정과목' }, { t: '적요' }, { t: '수입', num: true }, { t: '지출', num: true }, { t: '잔액', num: true }];
          const rows = [['', '', '', '전기이월', '기간 시작 때 남은 돈', '', '', open]];
          let bal = open;
          if (s.view === 'day') {
            const days = [...new Set(inP.map(e => e.date))];
            days.forEach(d => { const l = inP.filter(e => e.date === d); const i1 = sumK(l, 'in'), o1 = sumK(l, 'out'); bal += i1 - o1; rows.push([compact(d), '', '', '', `${l.length}건`, i1 || '', o1 || '', bal]); });
          } else {
            inP.forEach(e => { const isIn = (e.kind || 'in') === 'in'; bal += isIn ? Number(e.amount) || 0 : -(Number(e.amount) || 0); rows.push([compact(e.date), isIn ? '수입' : '지출', e.code, itemPath(yrOf(e), e.code) || e.itemName, desc(e), isIn ? e.amount : '', isIn ? '' : e.amount, bal]); });
          }
          rows.push(['', '', '', '합계 · 차기이월', '기간 끝 남은 돈', inS, outS, bal]);
          table = { head, rows };
          el('[data-count]').innerHTML = segHtml(`${inP.length}건 · 전기이월 ${won(open)} · 수입 ${won(inS)} · 지출 ${won(outS)} · 잔액 ${won(bal)}`);
        }
        const mobAt = h => mode === 'cash' && h.t === '잔액' ? '<th class="mobcol">금액</th>' : '';
        el('[data-out]').innerHTML = `<p>회계년도 : ${s.fy}년, 기간 : ${compact(a)}~${compact(b)} · ${esc(bookName(st.book))} ${label.replace('검색', '')}</p>
          <table class="fin-list fin-ledger fin-entries fl-${mode}"><thead><tr>${table.head.map(h => mobAt(h) + `<th${['수입', '지출'].includes(h.t) ? ' class="ldx"' : ''}${mode === 'journal' && h.t === '적요' ? ' data-keep="1"' : ''}>${h.t}</th>`).join('')}${mode === 'journal' ? '<th class="mobcol">금액</th>' : ''}</tr></thead><tbody>
          ${table.rows.map((row, i) => { const last = i === table.rows.length - 1, inV = row[table.head.findIndex(h => h.t === '수입')], outV = row[table.head.findIndex(h => h.t === '지출')];
            const has = v => v !== '' && v != null, net = (Number(inV) || 0) - (Number(outV) || 0);
            const mob = (last && mode === 'journal') || (!has(inV) && !has(outV)) ? '' : net >= 0 ? `<span class="amt-in">+${won(net)}</span>` : `<span class="amt-out">−${won(-net)}</span>`;
            const mobTd = `<td class="mobcol num">${mob}</td>`;
            return `<tr class="${last || (mode === 'cash' && i === 0) ? 'total' : ''}${last && mode === 'journal' ? ' jtotal' : ''}">${row.map((v, j) => (mode === 'cash' && table.head[j].t === '잔액' ? mobTd : '') + `<td class="${table.head[j].num ? 'num' : ['계정과목', '적요'].includes(table.head[j].t) ? 'left' : ''}${['수입', '지출'].includes(table.head[j].t) ? ' ldx' : ''}">${esc(table.head[j].num && v !== '' ? won(v) : v)}</td>`).join('')}${mode === 'journal' ? mobTd : ''}</tr>`; }).join('')}</tbody></table>`;
      } catch (e) { toast(e.message); } finally { busy(false); }
    };
    el('[data-go2]').addEventListener('click', run);
    const fname = () => `${label}_${bookName(st.book)}_${compact(s.from)}-${compact(s.to)}`;
    el('[data-print]').addEventListener('click', () => { if (!table) return toast('먼저 [검색]을 눌러 주세요'); printHtml(label, table ? `${el('[data-out] p')?.outerHTML || ''}<table class="fin-rep"><tr>${table.head.map(h => `<td class="th">${h.t}</td>`).join('')}</tr>${table.rows.map(row => `<tr>${row.map((v, j) => `<td${table.head[j].num ? ' align="right"' : ''}>${esc(table.head[j].num && v !== '' ? won(v) : v)}</td>`).join('')}</tr>`).join('')}</table>` : ''); });
    el('[data-xls]').addEventListener('click', () => { if (!table) return toast('먼저 [검색]을 눌러 주세요'); downloadXls(fname(), table.head, table.rows, `${bookName(st.book)} ${label} · 기간 : ${compact(s.from)}~${compact(s.to)}`); });
    el('[data-csv]').addEventListener('click', () => { if (!table) return toast('먼저 [검색]을 눌러 주세요'); downloadCsv(fname(), table.head, table.rows); });
  }

  /* ====================== 월간주별집계표 · 년간월별집계표 ======================
   * 항목(맨 아래 항목)별로 주(1~5주) 또는 달(회계연도 12달) 합계. 수입 / 지출 / 수입+지출
   * 주: 기록에 적힌 주를 쓰고, 비어 있으면(지출) 날짜로 셈
   */
  const fullPath = (yr, code) => {
    const list = (yr && yr.items) || [];
    const i = list.findIndex(it => it.code === code);
    if (i < 0) return '';
    const names = [list[i].name];
    let lv = list[i].level;
    for (let j = i - 1; j >= 0 && lv > 0; j--) if (list[j].level < lv) { names.unshift(list[j].name); lv = list[j].level; }
    return names.join(' ');
  };
  async function viewAgg(m, mode) {
    const key = mode === 'week' ? 'aggW' : 'aggM';
    if (!st[key]) { const fy = fyOf(today()); st[key] = { fy, mon: Number(today().slice(5, 7)), kind: 'in' }; }
    const s = st[key];
    const label = mode === 'week' ? '월간주별집계표' : '년간월별집계표';
    const cm = Number(st.settings.closeMonth) || 12;
    const months = Array.from({ length: 12 }, (_, i) => ((cm + i) % 12) + 1);          // 회계연도 달 순서
    const kinds = mode === 'week' ? [['in', '수입'], ['out', '지출'], ['all', '수입 + 지출']] : [['in', '수입'], ['out', '지출']];
    if (mode === 'month' && s.kind === 'all') s.kind = 'in';
    m.innerHTML = `${title(label)}
      <table class="fin-form fin-rec"><tr><th>회계년도</th><td><select class="fi" data-fy>${fySelect(s.fy)}</select>
          ${mode === 'week' ? `<span class="fin-lbl">달</span> <select class="fi" data-mon>${months.map(x => `<option value="${x}" ${x === s.mon ? 'selected' : ''}>${x}월</option>`).join('')}</select>` : ''}</td></tr>
        <tr><th>항목선택</th><td>${kinds.map(([k, l]) => `<label class="fin-chk"><input type="radio" name="aggk" value="${k}" ${s.kind === k ? 'checked' : ''}> ${l}</label>`).join(' ')}</td></tr></table>
      <div class="fin-actions"><button class="fb fb-red" data-go2>검색</button> <button class="fb fb-gray" data-print>인쇄</button> <button class="fb fb-green" data-xls>엑셀 저장</button></div>
      <div class="fin-report" data-out><div class="fin-panel">[검색]을 눌러 주세요.</div></div>${footer()}`;
    const el = x => $(x, m);
    let tables = [], cap = '';
    // 금액이 클수록 진하게 (그 표에서 가장 큰 칸 기준). 총계 줄 · 합계 칸 · 차액 표는 칠하지 않음
    const heat = (t, i, j, v) => !t.max || i === t.rows.length - 1 || j === t.rows[i].length - 1 || !(v > 0) ? '' : ` ag-heat" style="--h:${(0.06 + 0.5 * v / t.max).toFixed(3)}`;
    const run = async () => {
      s.fy = Number(el('[data-fy]').value);
      if (mode === 'week') s.mon = Number(el('[data-mon]').value);
      s.kind = ($('input[name=aggk]:checked', m) || {}).value || 'in';
      const [fa, fz] = fyRange(s.fy);
      let a = fa, b = fz;
      if (mode === 'week') { const y = s.mon > cm ? s.fy - 1 : s.fy; a = ymd(new Date(y, s.mon - 1, 1)); b = ymd(new Date(y, s.mon, 0)); }
      busy(true);
      try {
        const yr = await loadYear(st.book, s.fy);
        const all = await queryAll(st.book, a, b);
        const cols = mode === 'week' ? [1, 2, 3, 4, 5] : months;
        const colOf = e => mode === 'week' ? Math.min(5, Math.max(1, Number(e.week) || weekOf(e.date) || 1)) : Number(e.date.slice(5, 7));
        const colName = c => mode === 'week' ? c + '주' : pad(c) + '월';
        const build = k => {
          const list = all.filter(e => (e.kind || 'in') === k);
          const order = itemsOf(yr, k).map(it => it.code);
          const mp = new Map();
          list.forEach(e => { const g = mp.get(e.code) || { code: e.code, name: fullPath(yr, e.code) || e.itemName || e.code, v: {} }; const c = colOf(e); g.v[c] = (g.v[c] || 0) + (Number(e.amount) || 0); mp.set(e.code, g); });
          const gs = [...mp.values()].sort((x, y) => { const i = order.indexOf(x.code), j = order.indexOf(y.code); return (i < 0 ? 9999 : i) - (j < 0 ? 9999 : j) || String(x.code).localeCompare(String(y.code)); });
          const head = [{ t: '항목' }].concat(cols.map(c => ({ t: colName(c), num: true })), [{ t: '합계', num: true }]);
          const rows = gs.map(g => [g.name].concat(cols.map(c => g.v[c] || 0), [cols.reduce((t, c) => t + (g.v[c] || 0), 0)]));
          const tot = ['총계'].concat(cols.map(c => gs.reduce((t, g) => t + (g.v[c] || 0), 0)), [gs.reduce((t, g) => t + cols.reduce((u, c) => u + (g.v[c] || 0), 0), 0)]);
          rows.push(tot);
          return { k, title: k === 'in' ? '수입' : '지출', head, rows, n: gs.length };
        };
        tables = s.kind === 'all' ? [build('in'), build('out')] : [build(s.kind)];
        if (s.kind === 'all') {                                                         // 수입 − 지출
          const ti = tables[0].rows[tables[0].rows.length - 1], to = tables[1].rows[tables[1].rows.length - 1];
          tables.push({ k: 'net', title: '수입 − 지출', head: tables[0].head, rows: [['차액'].concat(ti.slice(1).map((v, i) => v - to[i + 1]))], n: 1 });
        }
        tables.forEach(t => { t.max = t.k === 'net' ? 0 : Math.max(0, ...t.rows.slice(0, -1).flatMap(r => r.slice(1, -1))); });
        cap = `${bookName(st.book)} ${label} · 회계년도 ${s.fy}${mode === 'week' ? ` · ${s.mon}월` : ''} · ${compact(a)}~${compact(b)}`;
        el('[data-out]').innerHTML = `<p>${esc(cap)}</p>` + tables.map(t => `${tables.length > 1 ? `<h4 class="fin-aggh">${t.title}</h4>` : ''}
          ${t.n || t.k === 'net' ? `<div class="fin-aggwrap"><table class="fin-list fin-agg fin-agg-${mode}"><thead><tr>${t.head.map(h => `<th>${h.t}</th>`).join('')}</tr></thead><tbody>
          ${t.rows.map((r, i) => `<tr class="${i === t.rows.length - 1 ? 'total' : ''}">${r.map((v, j) => j === 0 ? `<td class="left" title="${esc(v)}"><span class="ag-long">${esc(v)}</span><span class="ag-short">${esc(String(v).split(' ').pop())}</span></td>` : `<td class="num${v < 0 ? ' fin-bad' : v === 0 ? ' ag-zero' : ''}${heat(t, i, j, v)}">${won(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
          : `<div class="fin-panel">${t.title} 기록이 없습니다.</div>`}`).join('');
      } catch (e) { toast(e.message); } finally { busy(false); }
    };
    el('[data-go2]').addEventListener('click', run);
    $$('input[name=aggk]', m).forEach(x => x.addEventListener('change', () => { if (tables.length) run(); }));
    const asTable = t => `${tables.length > 1 ? `<h4 style="margin:10px 0 4px">${t.title}</h4>` : ''}<table class="fin-rep" style="width:100%"><tr>${t.head.map(h => `<td class="th">${h.t}</td>`).join('')}</tr>${t.rows.map((r, i) => `<tr${i === t.rows.length - 1 ? ' style="font-weight:700;background:#f3f3f3"' : ''}>${r.map((v, j) => j === 0 ? `<td>${esc(v)}</td>` : `<td style="text-align:right">${won(v)}</td>`).join('')}</tr>`).join('')}</table>`;
    el('[data-print]').addEventListener('click', () => {
      if (!tables.length) return toast('먼저 [검색]을 눌러 주세요');
      printHtml(label, `${mode === 'month' ? '<style>@page{size:A4 landscape;margin:10mm} body{font-size:11px}</style>' : ''}<h3 style="margin:0 0 6px">${esc(label)}</h3><p style="margin:0 0 8px">${esc(cap)}</p>${tables.map(asTable).join('')}`);
    });
    el('[data-xls]').addEventListener('click', () => {
      if (!tables.length) return toast('먼저 [검색]을 눌러 주세요');
      const rows = [];
      tables.forEach((t, i) => { if (tables.length > 1) rows.push(['[' + t.title + ']'].concat(t.head.slice(1).map(() => ''))); rows.push(...t.rows); if (i < tables.length - 1) rows.push(t.head.map(() => '')); });
      downloadXls(`${label}_${bookName(st.book)}_${s.fy}${mode === 'week' ? '_' + s.mon + '월' : ''}`, tables[0].head, rows, cap);
    });
    run();
  }

  /* ====================== 가족단위검색(기부금증명서) ======================
   * 헌금인 한 분을 고르면 개인 / 배우자포함 / 가족포함(지금 교적의 같은 세대) 합계를 함께 보여 줌
   * 기부금 영수증의 주민등록번호·주소는 인쇄할 때만 넣고 어디에도 저장하지 않음
   * 발급 대장(finance/_settings/receipts)에는 발급번호·이름·기간·금액·발급일만 남김
   */
  const SHORT = [['all', '전체(연간)'], ['h1', '상반기'], ['h2', '하반기'], ['q1', '1분기'], ['q2', '2분기'], ['q3', '3분기'], ['q4', '4분기']].concat(Array.from({ length: 12 }, (_, i) => ['m' + (i + 1), (i + 1) + '월']));
  function shortRange(fy, k) {
    const [a, z] = fyRange(fy), A = toDate(a);
    const mon = n => { const d = new Date(A); d.setMonth(A.getMonth() + n); return d; };
    const span = (n, len) => [ymd(mon(n)), ymd(new Date(mon(n + len).getFullYear(), mon(n + len).getMonth(), 0))];
    if (k === 'all') return [a, z];
    if (k === 'h1') return span(0, 6); if (k === 'h2') return span(6, 6);
    if (/^q\d$/.test(k)) return span((Number(k[1]) - 1) * 3, 3);
    if (/^m\d+$/.test(k)) { const mo = Number(k.slice(1)); const y = mo > (Number(st.settings.closeMonth) || 12) ? fy - 1 : fy; return [ymd(new Date(y, mo - 1, 1)), ymd(new Date(y, mo, 0))]; }
    return [a, z];
  }
  async function loadReceipts() {
    const { F, db } = await fs();
    try { const snap = await F.getDocs(F.collection(db, 'finance', '_settings', 'receipts')); return snap.docs.map(d => ({ ...d.data(), id: d.id })); }
    catch (e) { if (denied(e)) return []; throw e; }
  }
  function famInit() { const fy = fyOf(today()); const [a, z] = fyRange(fy); return { fy, short: 'all', from: a, to: z, who: null, scope: 'member', memo: '', allBooks: false, kind: 'self', print: 'normal', sort: 'date', rsort: 'no', hideVoid: true, list: [], noId: [], searched: false }; }
  async function viewFamily(m) {
    if (!st.fam) st.fam = famInit();
    const f = st.fam;
    m.innerHTML = `${title('가족단위 검색(기부금증명서)')}<div class="fin-panel">불러오는 중…</div>`;
    try { await loadPeople(); } catch (e) { m.innerHTML = `${title('가족단위 검색(기부금증명서)')}<div class="fin-panel fin-err">${esc(e.message)}</div>`; return; }
    const head = f.who && f.who.kind === 'm' ? (st.dir.find(x => x.householdId === f.who.householdId && x.relation === '세대주') || null) : null;
    const R = st.reqLink;
    m.innerHTML = `${title('가족단위 검색(기부금증명서)')}
      ${R ? `<div class="fin-reqbar">📮 <b>신청 처리 중</b> · ${esc(R.name)} · ${esc(R.year)}년 · ${R.scope === 'family' ? `가족 합산${R.family ? ` (${esc(R.family)})` : ''}` : '본인'}${R.memo ? ` · 남긴 말: ${esc(R.memo)}` : ''}
        <br>헌금인을 고르고 [기부금납입증명서 인쇄]로 발급하면 신청함에 <b>발급완료</b>로 표시됩니다. <button class="fb fb-gray fb-sm" data-requnlink>신청 연결 풀기</button></div>` : ''}
      <div class="fin-redline">※헌금 내역이 안 나올 때는 <b>무ID 헌금 내역</b>을 일괄 수정해주세요! ([무ID검색]으로 이름만 적힌 기록을 찾아 이 분께 연결합니다)</div>
      <table class="fin-form fin-fam">
        <tr><th>회계년도</th><td><select class="fi" data-fy>${fySelect(f.fy)}</select></td>
          <th>단기</th><td><select class="fi" data-short>${SHORT.map(([k, l]) => `<option value="${k}" ${k === f.short ? 'selected' : ''}>${l}</option>`).join('')}</select></td>
          <th>기 간</th><td><input class="fi fi-date" data-from value="${compact(f.from)}"> ~ <input class="fi fi-date" data-to value="${compact(f.to)}"></td></tr>
        <tr><th>헌금인</th><td colspan="3" class="fin-who"><input class="fi fi-gray" data-pid readonly style="width:70px" value="${esc(f.who ? f.who.shownId : '0')}">
            <input class="fi" data-pname placeholder="이름" style="width:130px" value="${esc(f.who ? f.who.name : '')}"><button class="fb fb-gray fb-sm" data-psearch>검색</button>
            <label class="fin-chk"><input type="radio" name="fscope" value="member" ${f.scope === 'member' ? 'checked' : ''}>교인</label>
            <label class="fin-chk" title="교인이 아닌 분: 무아이디(0번)로 적힌 기록을 이름으로 모음"><input type="radio" name="fscope" value="noid" ${f.scope === 'noid' ? 'checked' : ''}>보류(무ID)</label>
            <button class="fb fb-blue" data-reset>헌금인 초기화</button>
            <div class="fin-pop" data-pop hidden></div></td>
          <th>신앙세대주ID</th><td class="fam-head"><input class="fi fi-gray" readonly style="width:80px" value="${esc(head ? (head.legacyId || '') : '0')}"> ${head ? esc(head.name) : ''}</td></tr>
        <tr class="fam-optbtn"><td colspan="6"><button type="button" class="fin-optbtn" data-famopt><span>⚙ 증명서·인쇄 설정</span><small data-famsum></small><i>▾</i></button></td></tr>
        <tr class="fam-opt"><th>비고</th><td colspan="5"><input class="fi" data-memo style="width:100%;max-width:560px" value="${esc(f.memo)}" placeholder="증명서 비고란에 들어갑니다 (예: 연말정산용)"></td></tr>
        <tr class="fam-opt"><th>재정선택구분</th><td colspan="2"><label class="fin-chk"><input type="radio" name="fbooks" value="all" ${f.allBooks ? 'checked' : ''}>모든재정</label> <label class="fin-chk"><input type="radio" name="fbooks" value="one" ${f.allBooks ? '' : 'checked'}>선택재정만 (${esc(bookName(st.book))})</label></td>
          <th>기부금납입증명서 :</th><td colspan="2"><label class="fin-chk"><input type="radio" name="fkind" value="family" ${f.kind === 'family' ? 'checked' : ''}>가족포함</label> <label class="fin-chk"><input type="radio" name="fkind" value="self" ${f.kind === 'self' ? 'checked' : ''}>개인</label> <label class="fin-chk"><input type="radio" name="fkind" value="spouse" ${f.kind === 'spouse' ? 'checked' : ''}>배우자포함</label></td></tr>
        <tr class="fam-opt"><th>인쇄조건</th><td colspan="2"><label class="fin-chk"><input type="radio" name="fprint" value="normal" ${f.print === 'normal' ? 'checked' : ''}>일반</label> <label class="fin-chk"><input type="radio" name="fprint" value="monthly" ${f.print === 'monthly' ? 'checked' : ''}>년간월별</label></td>
          <td colspan="3"><span class="fin-lbl">헌금 내역 정렬</span><select class="fi" data-sort><option value="date" ${f.sort === 'date' ? 'selected' : ''}>날짜순</option><option value="item" ${f.sort === 'item' ? 'selected' : ''}>항목순</option></select>
            <span class="fin-lbl">기부금 발급내역 정렬</span> <select class="fi" data-rsort><option value="no" ${f.rsort === 'no' ? 'selected' : ''}>발급번호</option><option value="name" ${f.rsort === 'name' ? 'selected' : ''}>이름</option><option value="date" ${f.rsort === 'date' ? 'selected' : ''}>발급일</option></select>
            <button class="fb fb-gray" data-rsortgo>정렬</button> <label class="fin-chk">폐기제외 <input type="checkbox" data-hidevoid ${f.hideVoid ? 'checked' : ''}></label></td></tr>
        <tr><td colspan="6" class="fin-btnrow"><button class="fb fb-red" data-go2>검색</button> <button class="fb fb-blue" data-noid>무ID검색</button> <button class="fb fb-dark" data-print>인쇄</button>
          <button class="fb fb-gray2" data-head>세대주맞추기</button> <button class="fb fb-dark" data-cert>기부금납입증명서 인쇄</button></td></tr>
      </table>
      <table class="fin-form fin-totals"><tr><th>총 계(가족포함)</th><td data-t="family"></td><th>총 계(개인)</th><td data-t="self"></td><th>총 계(배우자포함)</th><td data-t="spouse"></td></tr></table>
      <h3 class="fin-sub">분류항목별 합계</h3><div data-sum></div>
      <div data-detail></div>
      <h3 class="fin-sub">기부금 발급내역</h3><div data-rec></div>${footer()}`;
    const el = x => $(x, m);
    const famSum = () => {
      const k = $('input[name=fkind]:checked', m), b = $('input[name=fbooks]:checked', m), pr = $('input[name=fprint]:checked', m);
      el('[data-famsum]').textContent = [k && { family: '가족포함', self: '개인', spouse: '배우자포함' }[k.value], b && (b.value === 'all' ? '모든재정' : bookName(st.book)), pr && (pr.value === 'monthly' ? '년간월별' : '일반')].filter(Boolean).join(' · ');
    };
    famSum();
    $$('.fam-opt input', m).forEach(x => x.addEventListener('change', famSum));
    el('[data-famopt]').addEventListener('click', () => el('.fin-fam').classList.toggle('opt-open'));
    const readForm = () => {
      f.fy = Number(el('[data-fy]').value); f.short = el('[data-short]').value;
      f.memo = el('[data-memo]').value.trim();
      f.scope = $('input[name=fscope]:checked', m).value; f.allBooks = $('input[name=fbooks]:checked', m).value === 'all';
      f.kind = $('input[name=fkind]:checked', m).value; f.print = $('input[name=fprint]:checked', m).value;
      f.sort = el('[data-sort]').value; f.rsort = el('[data-rsort]').value; f.hideVoid = el('[data-hidevoid]').checked;
      const a = parseDay(el('[data-from]').value), b = parseDay(el('[data-to]').value);
      if (a && b && a <= b) { f.from = a; f.to = b; }
    };
    const setRange = () => { const [a, b] = shortRange(Number(el('[data-fy]').value), el('[data-short]').value); el('[data-from]').value = compact(a); el('[data-to]').value = compact(b); };
    el('[data-fy]').addEventListener('change', setRange);
    el('[data-short]').addEventListener('change', setRange);
    // 헌금인 고르기: 지난 교인도 찾음 (예전 헌금 증명이 필요할 수 있으므로)
    const pop = el('[data-pop]');
    const pick = p => { f.who = p; f.list = []; f.searched = false; readForm(); viewFamily(m).then(() => run()); };
    const search = () => {
      const q = el('[data-pname]').value.trim(); if (!q) return;
      const scope = $('input[name=fscope]:checked', m).value;
      if (scope === 'noid') return pick({ kind: 't', id: norm(q), shownId: '0', name: q, headName: '', relation: '무아이디', householdId: '', active: true });
      const list = findPeople(q, { includeGone: true }).filter(p => p.kind === 'm' || p.kind === 'd').slice(0, 30);
      if (list.length === 1) return pick(list[0]);
      pop.innerHTML = list.length ? list.map((p, i) => `<button type="button" data-i="${i}" class="${p.kind === 'd' ? 'donor' : ''}"><b>${esc(p.name)}</b><span>ID ${esc(p.shownId || '-')}</span>
          <span>${p.kind === 'd' ? '교인 외' : `세대주 ${esc(p.headName || '-')} · ${esc(p.relation || '-')}`}${p.active ? '' : ' · 지난 교인'}</span></button>`).join('')
        : `<div class="fin-pop-empty">‘${esc(q)}’ 교인을 찾지 못했습니다. 교인이 아닌 분이면 ‘보류(무ID)’를 고르고 다시 [검색]을 눌러 주세요.</div>`;
      pop.hidden = false;
      $$('[data-i]', pop).forEach(b => b.addEventListener('click', () => pick(list[Number(b.dataset.i)])));
    };
    el('[data-psearch]').addEventListener('click', search);
    el('[data-pname]').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); search(); } });
    el('[data-reset]').addEventListener('click', () => { f.who = null; f.list = []; f.noId = []; f.searched = false; viewFamily(m); });

    // 대상 사람들
    const people = () => {
      if (!f.who) return { self: [], spouse: [], family: [] };
      const self = [f.who.kind === 'm' ? 'm:' + f.who.id : f.who.kind === 't' ? 't:' + f.who.id : 'd:' + f.who.id];
      if (f.who.kind !== 'm') return { self, spouse: self, family: self };
      const sp = spouseOf(f.who);
      const fam = f.who.householdId ? st.dir.filter(x => x.householdId === f.who.householdId).map(x => 'm:' + x.id) : self;
      return { self, spouse: sp ? self.concat('m:' + sp.id) : self, family: fam.length ? fam : self };
    };
    const keyOf = e => e.memberId ? 'm:' + e.memberId : e.donorId ? 'd:' + e.donorId : 't:' + norm(e.nameText);
    const books = () => f.allBooks ? st.books.map(b => b.id) : [st.book];
    let years = {};
    const pathOf = (e) => itemPath(years[e.book + '/' + e.fy] || null, e.code) || e.itemName || e.code;
    const totals = () => {
      const P = people(), sum = keys => f.list.filter(e => keys.includes(keyOf(e))).reduce((t, e) => t + (Number(e.amount) || 0), 0);
      el('[data-t="family"]').textContent = f.who ? won(sum(P.family)) : '';
      el('[data-t="self"]').textContent = f.who ? won(sum(P.self)) : '';
      el('[data-t="spouse"]').textContent = f.who ? won(sum(P.spouse)) : '';
    };
    const chosen = () => { const P = people(); const keys = P[f.kind]; return f.list.filter(e => keys.includes(keyOf(e))); };
    const drawResult = () => {
      totals();
      const list = chosen().slice().sort((a, b) => f.sort === 'item' ? (a.book + a.code).localeCompare(b.book + b.code) || a.date.localeCompare(b.date) : a.date.localeCompare(b.date));
      const g = new Map();
      list.forEach(e => { const k = e.book + '|' + e.code; const x = g.get(k) || { book: e.book, code: e.code, name: pathOf(e), n: 0, sum: 0 }; x.n++; x.sum += Number(e.amount) || 0; g.set(k, x); });
      const gs = [...g.values()].sort((a, b) => (a.book + a.code).localeCompare(b.book + b.code));
      const total = list.reduce((t, e) => t + (Number(e.amount) || 0), 0);
      el('[data-sum]').innerHTML = gs.length ? `<table class="fin-list fin-entries" data-nobar="1"><thead><tr>${f.allBooks ? '<th>재정</th>' : ''}<th>코드</th><th>분류항목</th><th>건수</th><th>합계</th></tr></thead><tbody>
        ${gs.map(x => `<tr>${f.allBooks ? `<td>${esc(bookName(x.book))}</td>` : ''}<td>${esc(x.code)}</td><td class="left">${esc(x.name)}</td><td>${x.n}</td><td class="num">${won(x.sum)}</td></tr>`).join('')}
        <tr class="total">${f.allBooks ? '<td></td>' : ''}<td></td><td class="left">합 계</td><td>${list.length}</td><td class="num">${won(total)}</td></tr></tbody></table>`
        : `<div class="fin-panel">${f.who ? '이 기간에 헌금 기록이 없습니다. 이름만 적힌 기록이 있는지 [무ID검색]으로 확인해 보세요.' : '헌금인을 고르고 [검색]을 눌러 주세요.'}</div>`;
      el('[data-detail]').innerHTML = list.length ? `<h3 class="fin-sub">헌금 내역 (${{ self: '개인', spouse: '배우자포함', family: '가족포함' }[f.kind]})</h3>
        <table class="fin-list fin-entries"><thead><tr><th>No.</th>${f.allBooks ? '<th>재정</th>' : ''}<th>날짜</th><th>주</th><th>코드</th><th>항 목</th><th>ID</th><th>이 름</th><th>금 액</th><th>입금구분</th><th>비 고</th></tr></thead><tbody>
        ${list.map((e, i) => { const w = whoOf(e); return `<tr><td>${i + 1}</td>${f.allBooks ? `<td>${esc(bookName(e.book))}</td>` : ''}<td>${compact(e.date)}</td><td>${esc(e.week)}</td><td>${esc(e.code)}</td><td class="left">${esc(pathOf(e))}</td><td>${esc(w.id)}</td><td>${esc(w.name)}</td><td class="num">${won(e.amount)}</td><td>${esc(e.channel || '')}</td><td class="left">${esc(e.memo || '')}</td></tr>`; }).join('')}</tbody></table>` : '';
      if (f.noId.length) drawNoId();
    };
    const fetchList = async () => {
      readForm();
      const bs = books();
      const all = await Promise.all(bs.map(b => queryEntries(b, f.from, f.to).then(l => l.map(e => ({ ...e, book: b })))));
      f.list = all.flat();
      years = {};
      for (const b of bs) for (const fy of [...new Set(f.list.filter(e => e.book === b).map(e => e.fy))]) years[b + '/' + fy] = await loadYear(b, fy).catch(() => null);
    };
    const run = async () => {
      if (!f.who) return toast('헌금인을 먼저 골라 주세요 (이름 넣고 [검색])');
      busy(true);
      try { await fetchList(); f.searched = true; f.noId = []; drawResult(); } catch (e) { toast(e.message); } finally { busy(false); }
    };
    el('[data-go2]').addEventListener('click', run);
    ['fkind', 'fbooks'].forEach(n => $$(`input[name=${n}]`, m).forEach(x => x.addEventListener('change', () => { readForm(); if (f.searched) (n === 'fbooks' ? run() : drawResult()); })));
    el('[data-sort]').addEventListener('change', () => { readForm(); if (f.searched) drawResult(); });

    // 무ID검색: 이름 글자로만 적힌(ID 0) 기록을 찾아 이 헌금인에게 연결
    const drawNoId = () => {
      const box = el('[data-detail]');
      const html = `<h3 class="fin-sub">무ID 헌금 내역 — ‘${esc(f.noIdName)}’ (${f.noId.length}건)</h3>
        ${f.noId.length ? `<table class="fin-list fin-entries" data-nobar="1"><thead><tr><th><input type="checkbox" data-allx checked></th>${f.allBooks ? '<th>재정</th>' : ''}<th>날짜</th><th>항 목</th><th>이름(글자)</th><th>금 액</th><th>비 고</th></tr></thead><tbody>
        ${f.noId.map((e, i) => `<tr><td><input type="checkbox" data-x="${i}" checked></td>${f.allBooks ? `<td>${esc(bookName(e.book))}</td>` : ''}<td>${compact(e.date)}</td><td class="left">${esc(pathOf(e))}</td><td>${esc(e.nameText)}</td><td class="num">${won(e.amount)}</td><td class="left">${esc(e.memo || '')}</td></tr>`).join('')}</tbody></table>
        <div class="fin-actions">${f.who && f.who.kind !== 't' ? `<button class="fb fb-blue" data-link>체크한 기록을 ${esc(f.who.name)} (ID ${esc(f.who.shownId || '-')}) 님께 연결</button>` : '<span class="fin-hint">교인으로 등록된 분을 위(교인)에서 고르면, 체크한 0번 기록을 그분 ID로 바꿀 수 있습니다.</span>'}</div>` : '<div class="fin-panel">이름만 적힌 기록이 없습니다.</div>'}`;
      box.innerHTML = html;
      el('[data-allx]')?.addEventListener('change', e => $$('[data-x]', box).forEach(x => { x.checked = e.target.checked; }));
      el('[data-link]')?.addEventListener('click', async () => {
        const pick2 = $$('[data-x]', box).filter(x => x.checked).map(x => f.noId[Number(x.dataset.x)]);
        if (!pick2.length) return toast('연결할 기록을 체크해 주세요');
        if (!confirm(`${pick2.length}건을 ${f.who.name} 님의 헌금으로 연결할까요?\n(이름 글자 대신 교인 번호로 바뀝니다. 고친 기록이 남습니다)`)) return;
        const sp = f.who.kind === 'm' ? spouseOf(f.who) : null;
        busy(true);
        try {
          for (const e of pick2) {
            const { book, ...rest } = e;
            await saveEntry(book, { ...rest, memberId: f.who.kind === 'm' ? f.who.id : '', donorId: f.who.kind === 'd' ? f.who.id : '', nameText: '', householdId: f.who.householdId || '', spouseId: sp ? sp.id : '' }, e);
          }
          toast(`${pick2.length}건을 연결했습니다`);
          await run();
        } catch (x) { toast(x.message); } finally { busy(false); }
      });
    };
    el('[data-noid]').addEventListener('click', async () => {
      const name = (f.who ? f.who.name : el('[data-pname]').value.trim());
      if (!name) return toast('찾을 이름을 넣어 주세요');
      busy(true);
      try {
        readForm();
        const bs = books();
        const all = await Promise.all(bs.map(b => queryEntries(b, f.from, f.to).then(l => l.map(e => ({ ...e, book: b })))));
        f.noIdName = name;
        f.noId = all.flat().filter(e => !e.memberId && !e.donorId && norm(e.nameText).includes(norm(name))).sort((a, b) => a.date.localeCompare(b.date));
        years = years || {};
        for (const b of bs) for (const fy of [...new Set(f.noId.filter(e => e.book === b).map(e => e.fy))]) years[b + '/' + fy] = await loadYear(b, fy).catch(() => null);
        drawNoId();
      } catch (x) { toast(x.message); } finally { busy(false); }
    });
    // 세대주맞추기: 이 가족 기록의 세대 번호를 지금 교적의 세대로 맞춤
    el('[data-head]').addEventListener('click', async () => {
      if (!f.who || f.who.kind !== 'm') return toast('교인을 먼저 고르고 [검색]을 눌러 주세요');
      if (!f.searched) await run();
      const P = people();
      const fix = f.list.filter(e => P.family.includes(keyOf(e)) && e.memberId && (memberById(e.memberId) || {}).householdId && e.householdId !== memberById(e.memberId).householdId);
      if (!fix.length) return toast('맞출 기록이 없습니다. 이 가족의 기록은 모두 지금 세대와 같습니다.');
      if (!confirm(`세대가 다르게 적힌 ${fix.length}건을 지금 교적의 세대로 맞출까요?`)) return;
      busy(true);
      try { for (const e of fix) { const { book, ...rest } = e; await saveEntry(book, { ...rest, householdId: memberById(e.memberId).householdId }, e); } toast(`${fix.length}건을 맞췄습니다`); await run(); }
      catch (x) { toast(x.message); } finally { busy(false); }
    });
    // 인쇄(내역)
    el('[data-print]').addEventListener('click', () => {
      if (!f.searched) return toast('먼저 [검색]을 눌러 주세요');
      readForm();
      printHtml(`가족단위 헌금 내역 ${f.who.name}`, `<p>${esc(O.churchName)} · ${f.allBooks ? '모든재정' : esc(bookName(st.book))} · 기간 : ${compact(f.from)}~${compact(f.to)} · 헌금인 : ${esc(f.who.name)} (${{ self: '개인', spouse: '배우자포함', family: '가족포함' }[f.kind]})</p>${el('[data-sum]').innerHTML}${el('[data-detail]').innerHTML}`);
    });
    // 기부금 영수증
    el('[data-cert]').addEventListener('click', () => { if (!f.searched) return toast('먼저 [검색]을 눌러 주세요'); readForm(); openCert(m, f, chosen(), people); });

    // 발급내역
    const drawRec = async () => {
      let rs = await loadReceipts().catch(() => []);
      if (f.hideVoid) rs = rs.filter(r => !r.voided);
      rs.sort((a, b) => f.rsort === 'name' ? String(a.name).localeCompare(String(b.name), 'ko') : f.rsort === 'date' ? String(b.issuedAt).localeCompare(String(a.issuedAt)) : String(b.no).localeCompare(String(a.no)));
      el('[data-rec]').innerHTML = rs.length ? `<table class="fin-list fin-entries" data-nobar="1"><thead><tr><th>발급번호</th><th>이름</th><th>구분</th><th>기간</th><th>금액</th><th>발급일</th><th>발급자</th><th>폐기</th></tr></thead><tbody>
        ${rs.map(r => `<tr class="${r.voided ? 'gone' : ''}"><td>${esc(r.no)}</td><td>${esc(r.name)}</td><td>${esc(r.scopeLabel || '')}</td><td>${compact(r.from)}~${compact(r.to)}</td><td class="num">${won(r.amount)}</td><td>${esc(String(r.issuedAt || '').slice(0, 10))}</td><td>${esc(r.by || '')}</td>
          <td>${r.voided ? '폐기됨' : (canManage() ? `<button class="fb fb-gray fb-sm" data-void="${esc(r.id)}">폐기</button>` : '')}</td></tr>`).join('')}</tbody></table>`
        : '<div class="fin-panel">발급한 증명서가 없습니다.</div>';
      $$('[data-void]', m).forEach(b => b.addEventListener('click', async () => {
        if (!confirm(`발급번호 ${b.dataset.void} 증명서를 폐기할까요? (기록은 남고 ‘폐기됨’으로 표시됩니다)`)) return;
        const { F, db } = await fs();
        try { await F.setDoc(F.doc(db, 'finance', '_settings', 'receipts', b.dataset.void), { voided: true, voidedAt: nowIso(), voidedBy: FS.email }, { merge: true }); drawRec(); }
        catch (e) { toast(denied(e) ? '재정부장·담임목사만 폐기할 수 있습니다' : e.message); }
      }));
    };
    el('[data-rsortgo]').addEventListener('click', () => { readForm(); drawRec(); });
    el('[data-hidevoid]').addEventListener('change', () => { readForm(); drawRec(); });
    f._drawRec = drawRec;
    drawRec();
    if (f.searched) drawResult();
    el('[data-requnlink]')?.addEventListener('click', () => { st.reqLink = null; viewFamily(m); });
    // 신청함에서 왔으면: 신청한 이름으로 한 번 찾아 줌 (한 분이면 바로 골라짐)
    if (R && !R.searched && !f.who) { R.searched = true; el('[data-pname]').value = R.name; search(); }
  }

  /* ---------- 기부금증명서 신청함 (교인앱 「기부금 영수증 신청」 + 전화·대면 직접 접수) ----------
   * 보관함 receiptRequests: 누구나 신청서 쓰기만, 읽기·처리는 재정부만 (보안 규칙)
   * 주민등록번호·주소는 받지 않음. 발급완료 뒤 1년이 지나면 이 화면을 열 때 지움 */
  const REQ_STATUS = { new: '신청', hold: '보류', done: '발급완료' };
  const reqCol = (F, db) => F.collection(db, 'receiptRequests');
  const two = n => String(n).padStart(2, '0');
  const telText = p => { const d = String(p || '').replace(/\D/g, ''); return d.length === 11 ? `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}` : d.length === 10 ? `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}` : d; };
  const reqWhen = t => { const d = t && t.toDate ? t.toDate() : t ? new Date(t) : null; return d && !isNaN(d) ? `${ymd(d)} ${two(d.getHours())}:${two(d.getMinutes())}` : ''; };
  async function setReq(id, data) { const { F, db } = await fs(); await F.updateDoc(F.doc(reqCol(F, db), id), data); }
  // 메뉴 옆 새 신청 수 (count 1회 = 읽기 1회)
  async function reqBadge() {
    try {
      const { F, db } = await fs();
      const n = (await F.getCountFromServer(F.query(reqCol(F, db), F.where('status', '==', 'new')))).data().count;
      $$('[data-go="requests"]').forEach(a => { a.querySelector('.fin-reqn')?.remove(); if (n) a.insertAdjacentHTML('beforeend', ` <span class="fin-reqn">${n}</span>`); });
    } catch (e) { /* 규칙이 아직 없으면 조용히 넘어감 */ }
  }
  async function viewRequests(m) {
    st.reqView = st.reqView || { show: 'open', adding: false };
    const V = st.reqView;
    m.innerHTML = `${title('기부금증명서 신청함')}<div class="fin-panel">불러오는 중…</div>`;
    const { F, db } = await fs();
    let all;
    try { all = (await F.getDocs(reqCol(F, db))).docs.map(d => ({ id: d.id, ...d.data() })); }
    catch (e) { m.innerHTML = `${title('기부금증명서 신청함')}<div class="fin-panel fin-err">${denied(e) ? '신청함을 읽을 수 없습니다. 보안 규칙에 receiptRequests 묶음이 들어갔는지 확인해 주세요.' : esc(e.message)}</div>${footer()}`; return; }
    // 발급완료 뒤 1년 지난 신청은 지움 (개인정보 줄이기)
    const old = all.filter(r => r.status === 'done' && r.doneAt && Date.now() - new Date(r.doneAt).getTime() > 365 * 864e5);
    for (const r of old) { try { await F.deleteDoc(F.doc(reqCol(F, db), r.id)); } catch (e) { /* 다음에 다시 */ } }
    all = all.filter(r => !old.includes(r));
    all.sort((a, b) => (a.status === 'done') - (b.status === 'done') || reqWhen(b.createdAt).localeCompare(reqWhen(a.createdAt)));
    const list = V.show === 'open' ? all.filter(r => r.status !== 'done') : all;
    const nNew = all.filter(r => r.status === 'new').length, nHold = all.filter(r => r.status === 'hold').length, nDone = all.filter(r => r.status === 'done').length;
    const yNow = Number(today().slice(0, 4)), yBase = Number(today().slice(5, 7)) >= 7 ? yNow : yNow - 1;
    m.innerHTML = `${title('기부금증명서 신청함')}
      <div class="fin-note">교인앱 「기부금 영수증 신청」으로 들어온 신청과 전화·대면으로 받은 신청을 모아 봅니다. <b>[발급하러 가기]</b>를 누르면 가족단위검색이 이름·연도가 채워진 채 열리고, 발급하면 여기에 발급완료로 표시됩니다.<br>※ 주민등록번호·주소는 받지 않습니다. 인쇄할 때 그 자리에서 넣습니다. 발급완료 1년 뒤 신청 내용은 지워집니다.</div>
      <div class="fin-actions">
        <span class="fin-lbl">새 신청 <b>${nNew}</b> · 보류 ${nHold} · 발급완료 ${nDone}</span>
        <label class="fin-chk"><input type="radio" name="rqshow" value="open" ${V.show === 'open' ? 'checked' : ''}>처리할 것만</label>
        <label class="fin-chk"><input type="radio" name="rqshow" value="all" ${V.show === 'all' ? 'checked' : ''}>모두</label>
        <button class="fb fb-blue" data-rqadd>${V.adding ? '직접 접수 닫기' : '+ 직접 접수 (전화·대면)'}</button>
        <button class="fb fb-gray" data-rqreload>새로 불러오기</button>
      </div>
      ${V.adding ? `<table class="fin-form" data-rqform>
        <tr><th>이름</th><td><input class="fi" data-a="name" maxlength="20" style="width:140px"></td><th>휴대폰</th><td><input class="fi" data-a="phone" maxlength="13" placeholder="없으면 비움" style="width:150px"></td></tr>
        <tr><th>연도</th><td><select class="fi" data-a="year">${[yBase, yBase - 1, yBase - 2].map(y => `<option value="${y}">${y}년</option>`).join('')}</select></td>
          <th>범위</th><td><label class="fin-chk"><input type="radio" name="rqscope" value="self" checked>본인</label> <label class="fin-chk"><input type="radio" name="rqscope" value="family">가족 합산</label></td></tr>
        <tr><th>가족 이름</th><td colspan="3"><input class="fi" data-a="family" maxlength="100" style="width:100%;max-width:420px" placeholder="가족 합산일 때 (예: 김영희(배우자))"></td></tr>
        <tr><th>받는 방법</th><td><label class="fin-chk"><input type="radio" name="rqhow" value="visit" checked>직접 받음</label> <label class="fin-chk"><input type="radio" name="rqhow" value="call">연락 후</label></td>
          <th>메모</th><td><input class="fi" data-a="memo" maxlength="200" style="width:100%"></td></tr>
        <tr><td colspan="4" class="fin-btnrow"><button class="fb fb-dark" data-rqsave>접수 저장</button></td></tr></table>` : ''}
      ${list.length ? `<table class="fin-list fin-entries" data-nobar="1"><thead><tr><th>신청일</th><th>이름</th><th>연락처</th><th>연도</th><th>범위</th><th>받는 방법</th><th>남긴 말</th><th>경로</th><th>상태</th><th>처리</th></tr></thead><tbody>
        ${list.map(r => `<tr class="${r.status === 'done' ? 'gone' : ''}"><td>${esc(reqWhen(r.createdAt))}</td><td><b>${esc(r.name)}</b></td>
          <td>${r.phone ? `<a href="tel:${esc(r.phone)}" style="white-space:nowrap">${esc(telText(r.phone))}</a>` : '-'}</td><td>${esc(r.year)}</td>
          <td class="left">${r.scope === 'family' ? `가족 합산${r.family ? `<br><small>${esc(r.family)}</small>` : ''}` : '본인'}</td>
          <td>${r.how === 'call' ? '연락 후' : '직접 받음'}</td><td class="left">${esc(r.memo || '')}</td><td>${r.source === 'direct' ? '직접 접수' : '교인앱'}</td>
          <td>${esc(REQ_STATUS[r.status] || r.status)}${r.receiptNo ? `<br><small>${esc(r.receiptNo)}</small>` : ''}</td>
          <td class="fin-nowrap">${r.status === 'done' ? `<button class="fb fb-gray fb-sm" data-rq="reopen" data-id="${esc(r.id)}">되돌리기</button>`
            : `<button class="fb fb-dark fb-sm" data-rq="issue" data-id="${esc(r.id)}">발급하러 가기</button>
               ${r.status === 'hold' ? `<button class="fb fb-gray fb-sm" data-rq="reopen" data-id="${esc(r.id)}">보류 풀기</button>` : `<button class="fb fb-gray fb-sm" data-rq="hold" data-id="${esc(r.id)}">보류</button>`}
               <button class="fb fb-gray fb-sm" data-rq="done" data-id="${esc(r.id)}">발급완료 표시</button>`}
            <button class="fb fb-gray fb-sm" data-rq="del" data-id="${esc(r.id)}">지우기</button></td></tr>`).join('')}</tbody></table>`
        : `<div class="fin-panel">${V.show === 'open' ? '처리할 신청이 없습니다.' : '신청이 없습니다.'}</div>`}${footer()}`;
    $$('input[name=rqshow]', m).forEach(x => x.addEventListener('change', () => { V.show = x.value; viewRequests(m); }));
    $('[data-rqreload]', m).addEventListener('click', () => { viewRequests(m); reqBadge(); });
    $('[data-rqadd]', m).addEventListener('click', () => { V.adding = !V.adding; viewRequests(m); });
    $('[data-rqsave]', m)?.addEventListener('click', async () => {
      const a = k => $(`[data-a="${k}"]`, m).value.trim();
      const name = a('name').normalize('NFC').replace(/\s+/g, ' '), phone = a('phone').replace(/\D/g, ''), scope = $('input[name=rqscope]:checked', m).value;
      if (name.length < 2) return toast('이름을 넣어 주세요');
      if (phone && !/^01\d{8,9}$/.test(phone)) return toast('휴대폰 번호를 확인해 주세요 (없으면 비워 두세요)');
      busy(true);
      try {
        await F.addDoc(reqCol(F, db), { name: name.slice(0, 20), phone, year: Number(a('year')), scope, family: scope === 'family' ? a('family').slice(0, 100) : '', how: $('input[name=rqhow]:checked', m).value, memo: a('memo').slice(0, 200), source: 'direct', status: 'new', createdAt: F.serverTimestamp() });
        V.adding = false; toast('접수했습니다'); viewRequests(m); reqBadge();
      } catch (e) { toast(denied(e) ? '저장할 수 없습니다 (receiptRequests 보안 규칙 확인)' : e.message); } finally { busy(false); }
    });
    $$('[data-rq]', m).forEach(b => b.addEventListener('click', async () => {
      const r = all.find(x => x.id === b.dataset.id); if (!r) return;
      const k = b.dataset.rq;
      if (k === 'issue') {
        st.reqLink = { id: r.id, name: r.name, year: Number(r.year), scope: r.scope, family: r.family || '', memo: r.memo || '' };
        st.fam = famInit();
        const y = Number(r.year) || Number(today().slice(0, 4)) - 1;
        st.fam.from = `${y}-01-01`; st.fam.to = `${y}-12-31`; st.fam.fy = fyOf(`${y}-12-31`);
        st.fam.kind = r.scope === 'family' ? 'family' : 'self';
        return go('family');
      }
      try {
        if (k === 'del') { if (!confirm(`${r.name} 님의 신청을 지울까요? (발급한 증명서 기록은 그대로 남습니다)`)) return; await F.deleteDoc(F.doc(reqCol(F, db), r.id)); }
        else if (k === 'hold') await setReq(r.id, { status: 'hold' });
        else if (k === 'reopen') await setReq(r.id, { status: 'new', receiptNo: '', doneAt: '', doneBy: '' });
        else if (k === 'done') { const no = prompt(`${r.name} 님 신청을 발급완료로 표시합니다.\n이미 발급한 증명서 번호가 있으면 적어 주세요 (없으면 비워 두고 확인)`, ''); if (no === null) return; await setReq(r.id, { status: 'done', receiptNo: no.trim().slice(0, 20), doneAt: nowIso(), doneBy: FS.email }); }
        viewRequests(m); reqBadge();
      } catch (e) { toast(denied(e) ? '처리할 권한이 없습니다' : e.message); }
    }));
  }

  // 영수증 주소: 교인이면 재정용 명단의 세대 주소(세대 주소가 비었으면 세대주 쪽), 교인 외는 비움
  function whoAddr(w) {
    if (!w || w.kind !== 'm') return '';
    const me2 = memberById(w.id);
    return (me2 && me2.address) || '';
  }
  /* ---------- 기부금 영수증 (소득세법 시행규칙 별지 제45호의2서식 모양) ---------- */
  function openCert(m, f, list, people) {
    const set = st.settings.org || {};
    if (!list.length) { toast('증명할 헌금 기록이 없습니다'); return; }
    const total = list.reduce((t, e) => t + (Number(e.amount) || 0), 0);
    const scopeLabel = { self: '개인', spouse: '배우자포함', family: '가족포함' }[f.kind];
    const box = document.createElement('div');
    box.className = 'fin-modal';
    box.innerHTML = `<div class="fin-modal-in">
      <h3>기부금납입증명서 인쇄 <span class="fin-muted">${esc(f.who.name)} · ${scopeLabel} · ${compact(f.from)}~${compact(f.to)} · ${won(total)}원</span></h3>
      <div class="fin-note">※ <b>주민등록번호와 주소는 인쇄할 때만 쓰고 어디에도 저장하지 않습니다.</b> 창을 닫으면 지워집니다. 발급 대장에는 발급번호·이름·기간·금액·발급일만 남습니다.</div>
      <table class="fin-form">
        <tr><th>기부자 성명</th><td><input class="fi" data-n value="${esc(f.who.name)}" style="width:140px"></td><th>주민등록번호</th><td><input class="fi" data-rrn placeholder="000000-0000000" autocomplete="off" style="width:150px"></td></tr>
        <tr><th>주소</th><td colspan="3"><input class="fi" data-addr autocomplete="off" style="width:100%" value="${esc(whoAddr(f.who))}" placeholder="교적의 세대 주소가 있으면 자동으로 들어갑니다"></td></tr>
        <tr><th>단체명</th><td><input class="fi" data-org value="${esc(set.name || O.churchName)}"></td><th>고유번호</th><td><input class="fi" data-orgno value="${esc(set.no || '')}" placeholder="000-00-00000"></td></tr>
        <tr><th>소재지</th><td colspan="3"><input class="fi" data-orgaddr value="${esc(set.addr || O.churchAddress || '')}" style="width:100%"></td></tr>
        <tr><th>대표자</th><td><input class="fi" data-orgrep value="${esc(set.rep || '')}"></td><th>발급일</th><td><input class="fi fi-date" data-day value="${compact(today())}"></td></tr>
        <tr><th>유형 · 코드</th><td><input class="fi" data-ctype value="${esc(ls.get('gj_fin_ctype', '교회헌금'))}" style="width:110px"> <input class="fi" data-ccode value="${esc(ls.get('gj_fin_ccode', '41'))}" style="width:50px"></td>
          <th>적요</th><td><input class="fi" data-cmemo value="${esc(f.memo || ls.get('gj_fin_cmemo', '십일조와 기타헌금'))}" style="width:180px"></td></tr>
        <tr><th>인쇄 위치</th><td colspan="3">아래로 <input class="fi" data-offy type="number" step="0.5" value="${Number(ls.get('gj_fin_offy', 0)) || 0}" style="width:70px"> mm · 오른쪽으로 <input class="fi" data-offx type="number" step="0.5" value="${Number(ls.get('gj_fin_offx', 0)) || 0}" style="width:70px"> mm
          <span class="fin-hint">교회 양식지(로고 인쇄된 종이)에 찍었을 때 칸이 어긋나면 조금씩 고치세요. (위로·왼쪽은 −) 고친 값은 이 기기에 기억됩니다.</span></td></tr>
      </table>
      <div class="fin-hint">단체 정보는 [결재란설정] 화면의 ‘기부금 영수증 단체 정보’에 한 번 넣어 두면 자동으로 채워집니다.</div>
      <div class="fin-actions"><button class="fb fb-gray fb-big" data-preview>미리보기 (발급 안 함)</button> <button class="fb fb-dark fb-big" data-go3>발급하고 인쇄</button> <button class="fb fb-gray" data-close>닫기</button></div>
      <div class="fin-hint">[미리보기]는 실제 영수증과 같은 모양으로 보여 주되 ‘미리보기’ 표시가 찍히고, 발급번호·발급 대장에 아무것도 남기지 않습니다.</div>
      <div class="fin-hint"><b>교회 양식지에 인쇄할 때</b>: 인쇄 창에서 용지 <b>A4</b>, 배율 <b>100%(기본값)</b>, <b>머리글/바닥글 끄기</b>로 인쇄하세요. 영수증은 양식지의 로고(위)와 주소(아래) 사이 자리에 맞춰 찍힙니다.</div></div>`;
    (document.querySelector(".fin") || document.body).appendChild(box);
    const close = () => box.remove();
    $('[data-close]', box).addEventListener('click', close);
    const v = k => $(`[data-${k}]`, box).value.trim();
    // 증명서 모양 (발급과 미리보기가 똑같이 씀). preview 면 번호 자리에 ‘미리보기’ 표시
    // 교회 기부금 영수증 서식(소득세법 시행규칙 별지 제45호의2) 그대로, 종이 위 자리를 mm 로 고정 → 로고가 인쇄된 교회 양식지 위에 그대로 찍힘
    const certHtml = (no, preview) => {
      const rrn = v('rrn'), day = parseDay(v('day')) || today();
      const ctype = v('ctype'), ccode = v('ccode'), cmemo = v('cmemo');
      ls.set('gj_fin_ctype', ctype); ls.set('gj_fin_ccode', ccode); if (!f.memo) ls.set('gj_fin_cmemo', cmemo);
      const offy = Number(v('offy')) || 0, offx = Number(v('offx')) || 0;
      ls.set('gj_fin_offy', offy); ls.set('gj_fin_offx', offx);
      const ym = d => `${d.slice(0, 4)}.${Number(d.slice(5, 7))}`;
      const rowsOut = [];
      if (f.print === 'monthly') {
        const byM = new Map(); list.forEach(e => { const k = e.date.slice(0, 7); byM.set(k, (byM.get(k) || 0) + (Number(e.amount) || 0)); });
        [...byM.keys()].sort().forEach(k => rowsOut.push([`${k.slice(0, 4)}.${Number(k.slice(5, 7))}`, byM.get(k)]));
      } else rowsOut.push([`${ym(f.from)}. ~ ${ym(f.to)}`, total]);
      const nRows = Math.max(5, rowsOut.length), extra = (nRows - 5) * 5.9;   // 줄이 5칸보다 많으면(월별) 아래 서명 칸을 그만큼 줄임
      const hA = Math.max(24, 41 - extra * 0.55), hB = Math.max(20, 36.5 - extra * 0.45);
      const D = day.split('-'), dd = `${D[0]}년 &nbsp;&nbsp;&nbsp;&nbsp; ${Number(D[1])}월 &nbsp;&nbsp;&nbsp; ${Number(D[2])}일`;
      const sp = t => esc(String(t || '').split('').join(' '));            // 맹 주 완 처럼 한 글자씩 띄움
      const nm = v('n');
      const body = [...rowsOut, ...Array(nRows - rowsOut.length).fill(null)].map(r => r
        ? `<tr class="r6"><td>${esc(ctype)}</td><td>${esc(ccode)}</td><td>${esc(r[0])}</td><td>${esc(cmemo)}</td><td class="amt">${won(r[1])}원</td></tr>`
        : '<tr class="r6"><td></td><td></td><td></td><td></td><td></td></tr>').join('');
      return `<div class="cert${preview ? ' preview' : ''}" style="--oy:${offy}mm;--ox:${offx}mm">${preview ? '<div class="c-wm">미리보기</div>' : ''}
        <div class="c-top"><table class="c-no"><tr><th>일련번호</th><td>${preview ? '<b class="pv">미리보기</b>' : esc(no)}</td></tr></table><h1>기 부 금 영 수 증</h1></div>
        ${preview ? '<div class="c-pvnote">미리보기 — 발급 전 (영수증으로 쓸 수 없음)</div>' : ''}
        <table class="c-t">
          <colgroup><col style="width:28mm"><col style="width:44.3mm"><col style="width:11.8mm"><col style="width:20.1mm"><col style="width:20mm"><col style="width:48.3mm"></colgroup>
          <tr class="sec" style="height:8mm"><td colspan="6">1. 기 부 자</td></tr>
          <tr style="height:7.3mm"><td class="lb">성 &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; 명</td><td class="big">${sp(nm)}</td><td colspan="2" class="c">주민등록번호</td><td colspan="2" class="rrn">${esc(rrn)}</td></tr>
          <tr style="height:7.3mm"><td class="lb">주 &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; 소</td><td colspan="5" class="c">${esc(v('addr'))}</td></tr>
          <tr class="sec" style="height:7.8mm"><td colspan="6">2. 기부금 단체</td></tr>
          <tr style="height:8.9mm"><td class="lb">단 &nbsp;&nbsp; 체 &nbsp;&nbsp; 명</td><td colspan="2" class="c sm">${esc(v('org'))}</td><td colspan="2" class="c two">주민등록번호<br>(사업자등록번호)</td><td class="c">${esc(v('orgno'))}</td></tr>
          <tr style="height:9.1mm"><td class="lb">소 &nbsp;&nbsp; 재 &nbsp;&nbsp; 지</td><td colspan="5" class="c">${esc(v('orgaddr'))}</td></tr>
          <tr class="sec" style="height:9.1mm"><td colspan="6">3. 기부금 모집처(언론기관 등)</td></tr>
          <tr style="height:8.9mm"><td class="lb">단 &nbsp;&nbsp; 체 &nbsp;&nbsp; 명</td><td colspan="2"></td><td colspan="2" class="c two">주민등록번호<br>(사업자등록번호)</td><td></td></tr>
          <tr style="height:9.1mm"><td class="lb">소 &nbsp;&nbsp; 재 &nbsp;&nbsp; 지</td><td colspan="5"></td></tr>
          <tr class="sec" style="height:8.7mm"><td colspan="6">4. 기부내용</td></tr>
          <tr><td colspan="6" class="inner"><table class="c-in"><colgroup><col style="width:32.2mm"><col style="width:21.9mm"><col style="width:43.4mm"><col style="width:43.2mm"><col style="width:31.8mm"></colgroup>
            <tr class="hd"><td>유 &nbsp; 형</td><td>코 &nbsp; 드</td><td>기 &nbsp;&nbsp; 간</td><td>적 &nbsp;&nbsp; 요</td><td>금 &nbsp;&nbsp; 액</td></tr>
            ${body}
            <tr class="sum"><td>합 &nbsp; 계</td><td></td><td></td><td></td><td class="amt">${won(total)}원</td></tr></table></td></tr>
          <tr style="height:${hA}mm"><td colspan="6" class="txt"><div class="box" style="height:${hA - 0.4}mm">
            <p class="ln" style="top:3.2mm"><b>소득세법</b> 제 34조, <b>조세특례제한법</b> 제58조·제76조·제88조의 4 및 <b>법인세법</b> 제24조에 따른</p>
            <p class="ln" style="top:9.6mm">기부금을 위와 같이 기부하였음을 증명하여 주시기 바랍니다.</p>
            <p class="ln dt" style="top:${hA * 0.36}mm">${dd}</p>
            <p class="ln" style="top:${hA * 0.68}mm"><span class="k" style="left:84mm">신청인</span><b class="nm" style="left:106mm">${sp(nm)}</b><span class="k" style="left:132mm">(서명 또는 인)</span></p></div></td></tr>
          <tr style="height:${hB}mm"><td colspan="6" class="txt"><div class="box" style="height:${hB - 0.4}mm">
            <p class="ln" style="top:2mm">위와 같이 기부금을 기부하였음을 증명합니다.</p>
            <p class="ln dt" style="top:${hB * 0.2}mm">${dd}</p>
            <p class="ln" style="top:${hB * 0.6}mm"><span class="k" style="left:65mm">기부금수령인</span><span class="org" style="left:94mm"><small>한국기독교장로회</small>${esc(String(v('org')).replace(/^한국기독교장로회\s*/, '') || O.churchName)}</span><span class="k" style="left:132mm">(서명 또는 인)</span></p></div></td></tr>
          <tr style="height:4.6mm"><td colspan="6" class="law">■소득세법 시행규칙 [별지 제 45호의2서식](개정 2023.3.20.)</td></tr>
        </table>
        <div class="c-paper">210mm×297mm(신문용지54g/m²(재활용품))</div>
      </div>`;
    };
    // 주민번호: 숫자만 치면 앞 6자리 뒤에 '-'가 저절로 들어감 (붙여넣기도 같음)
    $('[data-rrn]', box).setAttribute('inputmode', 'numeric');
    $('[data-rrn]', box).addEventListener('input', e => {
      const d = digits(e.target.value).slice(0, 13);
      const t = d.length > 6 ? d.slice(0, 6) + '-' + d.slice(6) : d.length === 6 && (/-$/.test(e.target.value) || !String(e.inputType || '').startsWith('delete')) ? d + '-' : d;
      if (t !== e.target.value) e.target.value = t;
    });
    const rrnOk = () => { const r = v('rrn'); if (r && !/^\d{6}-?\d{7}$/.test(r)) { toast('주민등록번호 모양을 확인해 주세요 (13자리)'); return false; } return true; };
    // 미리보기: 서버에 아무것도 쓰지 않음 (발급 대장·발급번호·신청함 그대로). 입력 창도 열어 둠
    $('[data-preview]', box).addEventListener('click', () => { if (!rrnOk()) return; printCert(certHtml('', true)); });
    $('[data-go3]', box).addEventListener('click', async () => {
      if (!rrnOk()) return;
      const day = parseDay(v('day')) || today();
      // 발급번호(일련번호): 회계연도-001 (예전 4자리 번호도 그대로 셈)
      const { F, db } = await fs();
      busy(true);
      let no = '';
      try {
        const rs = await loadReceipts();
        const fy = f.fy;
        let n = Math.max(0, ...rs.filter(r => String(r.no).startsWith(fy + '-')).map(r => Number(String(r.no).split('-')[1]) || 0));
        for (let t = 0; t < 5 && !no; t++) {
          n++;
          const cand = `${fy}-${String(n).padStart(3, '0')}`;                // 영수증 서식처럼 2026-001
          const ref = F.doc(db, 'finance', '_settings', 'receipts', cand);
          const okk = await F.runTransaction(db, async tx => { const c = await tx.get(ref); if (c.exists()) return false;
            tx.set(ref, { no: cand, fy, name: v('n'), memberId: f.who.kind === 'm' ? f.who.id : '', donorId: f.who.kind === 'd' ? f.who.id : '', scope: f.kind, scopeLabel, from: f.from, to: f.to, books: f.allBooks ? 'all' : st.book, amount: total, issuedAt: day, by: FS.email, voided: false });
            return true; });
          if (okk !== false) no = cand;
        }
        if (!no) throw new Error('발급번호를 정하지 못했습니다. 다시 눌러 주세요.');
      } catch (e) { busy(false); return toast(denied(e) ? '발급 권한이 없습니다 (보안 규칙의 receipts 줄 확인)' : e.message); }
      busy(false);
      const html = certHtml(no, false);
      close();                               // 주민등록번호·주소가 담긴 입력창은 바로 닫음
      printCert(html);
      toast(`발급번호 ${no}로 발급했습니다`);
      if (st.fam && st.fam._drawRec) st.fam._drawRec();
      if (st.reqLink) {                      // 신청함에서 온 발급이면 그 신청을 발급완료로
        const R = st.reqLink; st.reqLink = null;
        setReq(R.id, { status: 'done', receiptNo: no, doneAt: nowIso(), doneBy: FS.email })
          .then(() => { toast(`발급번호 ${no} · 신청함에 발급완료로 표시했습니다`); reqBadge(); $('.fin-reqbar')?.remove(); })
          .catch(e => toast('신청함 표시를 못 했습니다: ' + e.message));
      }
    });
  }
  function printCert(html) {
    const w = window.open('', '_blank');
    if (!w) { toast('팝업이 막혀 있습니다. 브라우저의 팝업 허용 후 다시 눌러 주세요.'); return; }
    w.document.write(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>기부금 영수증</title><style>
      @page{size:A4;margin:0} *{-webkit-print-color-adjust:exact;print-color-adjust:exact;box-sizing:border-box}
      html,body{margin:0;padding:0;background:#fff;color:#000}
      body{font-family:'Batang','바탕','BatangChe','Nanum Myeongjo','Noto Serif KR',serif}
      .cert{position:relative;width:210mm;height:296mm;overflow:hidden;page-break-after:always;break-after:page}
      .cert:last-child{page-break-after:auto;break-after:auto}
      .c-top{position:absolute;left:calc(27mm + var(--ox,0mm));top:calc(46.5mm + var(--oy,0mm));width:166mm;height:7mm}
      .c-no{position:absolute;left:0;top:0;border-collapse:collapse;border:1.5px solid #000;font-family:'Malgun Gothic','Dotum',sans-serif;font-size:10.5pt;font-weight:700}
      .c-no th{padding:0.6mm 2.5mm;border-right:1px solid #000;font-weight:700;background:none} .c-no td{padding:0.6mm 3mm;min-width:22mm;font-weight:700}
      .c-no .pv{color:#c00}
      .c-top h1{position:absolute;left:77mm;top:-1.2mm;margin:0;font:700 15pt 'Malgun Gothic','Dotum',sans-serif;letter-spacing:1.3mm;white-space:nowrap}
      .c-pvnote{position:absolute;left:calc(20.5mm + var(--ox,0mm));top:calc(54mm + var(--oy,0mm));color:#c00;font:700 9pt 'Malgun Gothic',sans-serif}
      .c-t{position:absolute;left:calc(20.5mm + var(--ox,0mm));top:calc(57.8mm + var(--oy,0mm));width:172.5mm;border-collapse:collapse;border:1.6px solid #000;table-layout:fixed;font-size:11pt}
      .c-t>tbody>tr>td,.c-t>tr>td{border:1px solid #000;padding:0 2mm;vertical-align:middle}
      .c-t .sec td{font:700 13pt 'Malgun Gothic','Dotum',sans-serif;padding-left:2.5mm}
      .c-t .lb{letter-spacing:0;white-space:nowrap}
      .c-t .c{text-align:center} .c-t .sm{font-size:10pt} .c-t .two{font-size:10pt;line-height:1.05}
      .c-t .big{text-align:center;font:700 13pt 'Malgun Gothic','Dotum',sans-serif}
      .c-t .rrn{text-align:center;font:700 12pt 'Malgun Gothic','Dotum',sans-serif;letter-spacing:1.4mm;white-space:nowrap;overflow:hidden;padding:0 1mm}
      .c-t .big{white-space:nowrap;overflow:hidden}
      .c-t td.inner{padding:0;border:0}
      .c-in{width:100%;border-collapse:collapse;table-layout:fixed}
      .c-in td{border:1px solid #000;border-top:0;height:5.9mm;padding:0 1.5mm;text-align:center;font-size:10.5pt;white-space:nowrap;overflow:hidden}
      .c-in tr td:first-child{border-left:0} .c-in tr td:last-child{border-right:0}
      .c-in .hd td{font:700 11pt 'Malgun Gothic','Dotum',sans-serif;border-top:1px solid #000}
      .c-in td.amt{text-align:right}
      .c-in .sum td{height:6.2mm;font:700 11pt 'Malgun Gothic','Dotum',sans-serif;border-bottom:0}
      .c-t td.txt{vertical-align:top;padding:0;font-size:11pt}
      .c-t td.txt .box{position:relative;overflow:hidden}
      .c-t td.txt p.ln{position:absolute;left:7mm;right:0;margin:0;white-space:nowrap;line-height:5mm;height:5mm}
      .c-t td.txt p.dt{left:91mm}
      .c-t td.txt p.ln>.k,.c-t td.txt p.ln>.nm,.c-t td.txt p.ln>.org{position:absolute;top:0}
      .c-t td.txt .nm{font:700 13pt 'Malgun Gothic','Dotum',sans-serif}
      .c-t .org{display:flex;flex-direction:column;line-height:1;font:800 16pt 'Malgun Gothic','Dotum',sans-serif;letter-spacing:-0.3mm;top:-3mm !important}
      .c-t .org small{font-size:7pt;font-weight:700;letter-spacing:1.1mm;margin-bottom:0.5mm}
      .c-t td.law{font-size:8.5pt;padding:0 0.5mm;white-space:nowrap}
      .c-paper{position:absolute;right:calc(17mm - var(--ox,0mm));top:calc(266.5mm + var(--oy,0mm));font-size:8.5pt}
      .c-wm{position:absolute;left:0;right:0;top:40%;text-align:center;font:800 100px 'Malgun Gothic',sans-serif;color:rgba(200,0,0,.13);transform:rotate(-24deg);pointer-events:none;letter-spacing:12px;z-index:5}
      @media screen{body{background:#888}.cert{margin:10px auto;background:#fff;box-shadow:0 2px 10px rgba(0,0,0,.4)}}
    </style></head><body>${html}<script>setTimeout(function(){window.print();},300);<\/script></body></html>`);
    w.document.close();
  }

  /* ====================== 새 회계연도 준비 창 ======================
   * 회계연도의 마지막 주일 다음 날(월요일, 예: 2026-12-28)부터 재정부장·담임목사에게 뜸. 모든 회계를 마칠 때까지.
   *   하는 일: 지난해 항목표를 새해에 맞추고, 지난해 차기이월을 새해 전기이월로 넣음
   *   지난해 기록은 건드리지 않음. 새해에 이미 예산이나 기록이 있거나 한 번 실행했으면 항목표는 그대로 둠
   *   '똑같이 적용' 체크를 지우면 새해 항목표를 건드리지 않음 (새해 항목표가 아예 없을 때만 지난해 것을 넣음)
   *   마친 표시: finance/{회계}/years/{새해} 의 rolledAt
   */
  const PREP_FROM = 2027;                                                        // 이 회계연도부터 씀
  const prepFy = (lead = 1) => {                                                         // 지금 준비할 회계연도: 마지막 주일 다음 날(월)부터는 다음 해
    const t = today(), fy = fyOf(t), d = toDate(fyRange(fy)[1]);
    d.setDate(d.getDate() - d.getDay() + lead);                                    // lead 0 = 마지막 주일부터 (4.예산의 단추로 직접 할 때)
    return t >= ymd(d) ? fy + 1 : fy;
  };
  const sameItems = (a, b) => { const k = l => JSON.stringify((l || []).map(it => [it.code, it.level, it.name, it.kind])); return k(a) === k(b); };
  async function yearNudge() {
    const fy = prepFy();
    if (!canManage() || fy < PREP_FROM || !st.books.length) return;
    if (ls.get('gj_fin_yeardone', 0) === fy) return;
    try {
      const { F, db } = await fs();
      const get = (b, y) => F.getDoc(F.doc(db, 'finance', b, 'years', String(y)));
      const now = await Promise.all(st.books.map(b => get(b.id, fy)));
      const left = st.books.filter((b, i) => !(now[i].exists() && now[i].data().rolledAt));
      const old = await Promise.all(left.map(b => get(b.id, fy - 1)));             // 올해 새로 만든 회계는 옮길 것이 없음
      if (!old.some(d => d.exists())) { ls.set('gj_fin_yeardone', fy); return; }
    } catch (e) { return; }
    const btns = $('.fin-user .fin-btns');
    if (btns && !$('[data-yearbar]')) {                                          // 창을 닫아도 마칠 때까지 남아 있는 빨간 단추
      btns.insertAdjacentHTML('afterend', `<button class="fb fb-red fin-yearbar" data-yearbar>${fy}년 새해 준비하기</button>`);
      $('[data-yearbar]').addEventListener('click', () => openYearPrep(fy, false));
    }
    if (btns && !$('[data-yearprep]') && ls.get('gj_fin_yearlater', '') !== today()) openYearPrep(fy, true);
  }
  async function yearPrepRows(fy) {
    const { F, db } = await fs();
    const [a, b] = fyRange(fy);
    return Promise.all(st.books.map(async bk => {
      const [od, nd] = await Promise.all([fy - 1, fy].map(y => F.getDoc(F.doc(db, 'finance', bk.id, 'years', String(y)))));
      if (!od.exists()) return { id: bk.id, name: bk.name, none: true };
      st.years[bk.id + '/' + (fy - 1)] = null;                                    // 다른 분이 고쳤을 수 있으니 새로 읽음
      const [R, recs] = await Promise.all([buildReport(bk.id, fy - 1, ...fyRange(fy - 1)), queryAll(bk.id, a, b)]);
      const cur = nd.exists() ? nd.data() : {};
      const items = (od.data().items || []).map(({ code, level, name, kind }) => ({ code, level, name, kind }));
      const carry = R.exp.rows.find(r => r.code === '999902').T;
      const used = recs.length > 0 || Object.values(cur.budget || {}).some(v => Number(v));
      const same = sameItems(items, cur.items), was = Number(cur.carryIn) || 0;
      return { id: bk.id, name: bk.name, items, carry, same, has: !!(cur.items && cur.items.length), lock: used || !!cur.rolledAt, done: !!cur.rolledAt, was,
        differ: was !== carry && (was !== 0 || !!cur.rolledAt) };
    }));
  }
  // 디모데처럼: 메뉴나 창 밖을 누르면 숨고(누른 것은 그대로 눌림), 재정종류를 바꾸면 하던 단계 그대로 다시 나타남
  function yearAgain() {
    const box = $('[data-yearprep]');
    if (box && ls.get('gj_fin_yearlater', '') !== today()) box.hidden = false;
  }
  function openYearPrep(fy, auto) {
    const old = $('[data-yearprep]');
    if (old) { old.hidden = false; return; }
    const [a, b] = fyRange(fy - 1);
    const box = document.createElement('div');
    box.className = 'fin-yp-wrap'; box.dataset.yearprep = '1';
    box.innerHTML = `<div class="fin-modal-in fin-yp" role="dialog" aria-label="${fy} 회계연도 준비">
      <button class="fin-yp-x" data-x aria-label="창 닫기">✕</button><h3>${fy} 회계연도 준비</h3>
      <p>1년에 한 번 꼭 해야 하는 일입니다. 모든 회계를 한꺼번에 합니다.</p>
      <ul class="fin-yp-do"><li>${fy - 1}년 <b>차기이월</b>을 ${fy}년 <b>전기이월</b>로 넣습니다.</li><li><label><input type="checkbox" data-same checked> ${fy - 1}년 <b>항목표</b>를 ${fy}년에도 똑같이 적용합니다.</label><small>새로 더하거나 바꿀 항목은 실행한 뒤 2.수입항목설정·3.지출항목설정에서 고치면 됩니다. ${fy}년 항목표를 이미 고쳐 두었으면 체크를 지우세요.</small></li></ul>
      <p class="fin-muted">${fy - 1}년 기록은 바뀌지 않습니다. ${fy}년에 이미 넣은 예산과 기록도 지워지지 않습니다.</p>
      <div data-body><label class="fin-yp-ok"><input type="checkbox" data-ok> ${fy - 1}년 입력을 모두 마쳤고, 결산서 차기이월이 통장과 맞습니다. <small>(${compact(a)} ~ ${compact(b)})</small></label></div>
      <div class="fin-yp-btns"><button class="fb fb-blue fb-big" data-next disabled>다음: 금액 확인하기</button><button class="fb fb-gray fb-big" data-close>${auto ? '오늘은 그만 보기' : '닫기'}</button></div></div>`;
    $('.fin').appendChild(box);
    const body = $('[data-body]', box), next = $('[data-next]', box);
    const close = () => { if (auto && !box.dataset.done) ls.set('gj_fin_yearlater', today()); box.remove(); };
    $('[data-close]', box).addEventListener('click', close);
    $('[data-x]', box).addEventListener('click', () => away());                      // 지금만 닫기
    const away = () => { if (box.dataset.done) box.remove(); else box.hidden = true; };
    const outside = e => {
      if (!box.isConnected) return document.removeEventListener('pointerdown', outside, true);
      if (!box.hidden && !box.contains(e.target) && !e.target.closest('[data-yearbar]')) away();
    };
    document.addEventListener('pointerdown', outside, true);
    $('[data-ok]', box).addEventListener('change', e => { next.disabled = !e.target.checked; });
    let rows = null;
    const copies = r => !r.has || (!r.same && !r.lock && $('[data-same]', box).checked);
    const itemTxt = r => !r.has ? `${fy - 1}년 것을 넣음` : r.same ? `${fy - 1}년과 같음` : r.lock ? `${fy}년 것 그대로 둠` : copies(r) ? `${fy - 1}년 것으로 바꿈<br><span class="fin-bad">${fy}년에 고친 항목은 없어짐</span>` : `${fy}년 것 그대로 둠`;
    $('[data-same]', box).addEventListener('change', () => { if (rows) $$('[data-it]', box).forEach(x => { x.innerHTML = itemTxt(rows.find(r => r.id === x.dataset.it)); }); });
    const picked = () => $$('[data-yb]', box).filter(x => x.checked).map(x => rows.find(r => r.id === x.dataset.yb));
    const show = () => {
      body.innerHTML = `<table class="fin-list"><thead><tr><th>실행</th><th>회계</th><th>${fy} 전기이월</th><th>항목표</th></tr></thead><tbody>
        ${rows.map(r => r.none ? `<tr class="gone"><td></td><td>${esc(r.name)}</td><td colspan="2">${fy - 1}년 자료가 없음</td></tr>`
          : `<tr><td><input type="checkbox" data-yb="${esc(r.id)}" aria-label="${esc(r.name)}" ${(r.done ? r.differ : !r.differ) ? 'checked' : ''}></td><td>${esc(r.name)}</td>
          <td class="num"><b>${won(r.carry)}</b>${r.differ ? `<br><span class="fin-bad">지금 ${won(r.was)}</span>` : r.done ? '<br><span class="fin-ok">마침 ✔</span>' : ''}</td>
          <td class="left" data-it="${esc(r.id)}">${itemTxt(r)}</td></tr>`).join('')}</tbody></table>
        <p class="fin-muted">금액이 ${fy - 1}년 결산서의 차기이월과 같은지 보고 [실행]을 눌러 주세요.${rows.some(r => r.differ) ? ' <b class="fin-bad">빨간 금액</b>은 지금 들어 있는 전기이월입니다. 그 회계에 표시하고 실행하면 굵은 금액으로 바뀝니다.' : ''}</p>`;
      const upd = () => { next.disabled = !picked().length; };
      $$('[data-yb]', box).forEach(x => x.addEventListener('change', upd));
      next.textContent = '실행'; upd();
    };
    next.addEventListener('click', async () => {
      if (box.dataset.done) { close(); st.budgetFy = fy; return go('budget'); }
      busy(true); next.disabled = true;
      try {
        if (!rows) { rows = await yearPrepRows(fy); show(); return; }
        const ids = picked().map(r => r.id), seen = JSON.stringify(rows.map(r => r.carry));
        rows = await yearPrepRows(fy);                                              // 그사이 기록을 고쳤을 수 있어 다시 계산
        if (JSON.stringify(rows.map(r => r.carry)) !== seen) { show(); toast('그사이 기록이 바뀌어 금액을 다시 계산했습니다. 확인하고 [실행]을 눌러 주세요.'); return; }
        const list = rows.filter(r => ids.includes(r.id)), { F, db } = await fs(), w = F.writeBatch(db), at = nowIso();
        list.forEach(r => w.set(F.doc(db, 'finance', r.id, 'years', String(fy)),
          { ...(copies(r) ? { items: r.items } : {}), carryIn: r.carry, rolledFrom: fy - 1, rolledAt: at, updatedAt: at, updatedBy: FS.email }, { merge: true }));
        await w.commit();
        list.forEach(r => { r.done = true; st.years[r.id + '/' + fy] = null; });
        const left = rows.filter(r => !r.none && !r.done);
        if (!left.length) { ls.set('gj_fin_yeardone', fy); const yb = $('[data-yearbar]'); if (yb) yb.parentNode.removeChild(yb); }
        box.dataset.done = '1'; $('.fin-yp-do', box).hidden = true;
        body.innerHTML = `<p class="fin-ok fin-yp-done">✔ ${list.map(r => esc(r.name)).join(' · ')} 준비를 마쳤습니다.</p>${left.length ? `<p class="fin-bad">아직 남은 회계: ${left.map(r => esc(r.name)).join(' · ')}</p>` : ''}
          <p>새로 더하거나 바꿀 항목이 있으면 <b>2.수입항목설정·3.지출항목설정</b>에서 고치고, <b>4.예산</b>에서 ${fy}년 예산을 넣으시면 됩니다.<br>${fy - 1}년 기록을 나중에 고치면 4.예산의 <b>[새 회계연도 준비]</b>를 다시 눌러 주세요.</p>`;
        next.textContent = '예산 넣으러 가기'; next.disabled = false; $('[data-close]', box).textContent = '닫기';
        render();
      } catch (e) { toast(denied(e) ? '권한이 없습니다' : e.message); next.disabled = false; } finally { busy(false); }
    });
  }

  /* ====================== 4. 예산 (+ 전기이월) ====================== */
  async function viewBudget(m) {
    const fy = st.budgetFy || fyOf(today());
    m.innerHTML = `${title('예산')}<div class="fin-panel">불러오는 중…</div>`;
    let yr;
    try { yr = await loadYear(st.book, fy); } catch (e) { m.innerHTML = `${title('예산')}<div class="fin-panel fin-err">${esc(e.message)}</div>`; return; }
    const ro = !canManage();
    const bud = { ...(yr.budget || {}) };
    let carry = Number(yr.carryIn) || 0;
    const was = { bud: { ...bud }, carry };                                        // 저장할 때 고친 것만 보내려고
    m.innerHTML = `${title('예산')}
      <div class="fin-note">※ ${esc(bookName(st.book))} · ${fy} 회계연도. 맨 아래 항목에 예산을 넣으면 위 항목은 자동으로 더해집니다. <b>전기이월</b>은 지난 회계연도에서 넘어온 돈입니다.
        ${ro ? '<br>재정부장·담임목사만 고칠 수 있습니다.' : ''}</div>
      <table class="fin-form"><tr><th>회계연도</th><td><select class="fi" data-fy>${fySelect(fy)}</select></td>
        <th>전기이월</th><td><input class="fi fi-amt" data-carry value="${won(carry)}" ${ro ? 'readonly' : ''}> 원
          ${ro ? '' : '<button class="fb fb-gray fb-sm" data-calc>지난해 결산으로 계산</button>'}${!ro && fy >= PREP_FROM && fy <= prepFy(0) ? ' <button class="fb fb-gray fb-sm" data-yprep>새 회계연도 준비</button>' : ''}</td></tr></table>
      <div class="fin-budtabs"><button data-bt="in"><small>수입 예산</small><b data-bti></b></button><button data-bt="out"><small>지출 예산</small><b data-bto></b></button></div>
      <div class="fin-budline" data-budline></div>
      <div class="fin-budget-grid" data-bgrid><div data-in></div><div data-out></div></div>
      ${ro ? '' : '<div class="fin-actions fin-budsave"><button class="fb fb-blue fb-big" data-save>저장</button> <b data-tot></b></div>'}${footer()}`;
    // 휴대폰: 수입·지출 예산을 탭으로 나눠 보기
    const tab = k => { st.budTab = k; $('[data-bgrid]', m).dataset.tab = k; $$('[data-bt]', m).forEach(b => b.classList.toggle('on', b.dataset.bt === k)); };
    $$('[data-bt]', m).forEach(b => b.addEventListener('click', () => tab(b.dataset.bt)));
    tab(st.budTab || 'in');
    const draw = () => {
      ['in', 'out'].forEach(kind => {
        const items = itemsOf(yr, kind), b = budgetOf({ budget: bud }, items);
        const total = items.filter(it => it.level === 0).reduce((s2, it) => s2 + (b[it.code] || 0), 0);
        $(kind === 'in' ? '[data-in]' : '[data-out]', m).innerHTML = `<table class="fin-list fin-items"><thead><tr><th class="cd">코드</th><th>${kind === 'in' ? '수입' : '지출'} 항목</th><th>예산</th></tr></thead><tbody>
          ${items.map(it => `<tr style="background:${BG[Math.min(it.level, 3)]}"><td class="cd">${esc(it.code)}</td><td class="left fin-lv" style="--lv:${it.level}">${esc(it.name)}</td>
            <td class="num">${it.parent ? `<b>${won(b[it.code])}</b>` : `<input class="fi fi-amt" data-b="${esc(it.code)}" value="${bud[it.code] ? won(bud[it.code]) : ''}" ${ro ? 'readonly' : ''}>`}</td></tr>`).join('')}
          <tr class="total"><td class="cd"></td><td class="left">${kind === 'in' ? '수입부총계' : '지출부총계'}</td><td class="num">${won(total)}</td></tr></tbody></table>`;
      });
      $$('[data-b]', m).forEach(inp => inp.addEventListener('change', () => { const v = Number(digits(inp.value)) || 0; if (v) bud[inp.dataset.b] = v; else delete bud[inp.dataset.b]; setTimeout(redraw, 0); }));
      $$('[data-b]', m).forEach(inp => inp.addEventListener('input', () => { const v = digits(inp.value); inp.value = v ? won(v) : ''; }));
      const tin = itemsOf(yr, 'in').filter(it => it.level === 0).reduce((s2, it) => s2 + (budgetOf({ budget: bud }, itemsOf(yr, 'in'))[it.code] || 0), 0);
      const tout = itemsOf(yr, 'out').filter(it => it.level === 0).reduce((s2, it) => s2 + (budgetOf({ budget: bud }, itemsOf(yr, 'out'))[it.code] || 0), 0);
      const tot = $('[data-tot]', m);
      if (tot) tot.innerHTML = `수입 예산 ${won(tin)} · 지출 예산 ${won(tout)} ${tin === tout ? '' : `<span class="fin-bad">(차이 ${won(tin - tout)})</span>`}`;
      $('[data-bti]', m).textContent = won(tin); $('[data-bto]', m).textContent = won(tout);
      $('[data-budline]', m).innerHTML = `<span>전기이월 <b>${won(carry)}</b></span>${tin === tout ? '<span class="fin-ok">수입·지출 예산이 맞습니다</span>' : `<span class="fin-bad">수입−지출 ${tin > tout ? '+' : '−'}${won(Math.abs(tin - tout))}</span>`}`;
    };
    // 다시 그린 뒤에도 입력하던 칸에 그대로 있도록
    const redraw = () => { const a = document.activeElement; const f = a && a.dataset ? a.dataset.b : null; draw(); if (f) { const x = $('[data-b="' + f + '"]', m); if (x) x.focus(); } };
    draw();
    $('[data-fy]', m).addEventListener('change', e => { st.budgetFy = Number(e.target.value); viewBudget(m); });
    $('[data-carry]', m).addEventListener('input', e => { const v = digits(e.target.value); e.target.value = v ? won(v) : ''; carry = Number(v) || 0; });
    $('[data-carry]', m).addEventListener('change', () => draw());
    $('[data-yprep]', m)?.addEventListener('click', () => openYearPrep(fy, false));
    $('[data-calc]', m)?.addEventListener('click', async () => {
      busy(true);
      try {
        const R = await buildReport(st.book, fy - 1, ...fyRange(fy - 1));
        const v = R.exp.rows.find(r => r.code === '999902').T;
        carry = v; $('[data-carry]', m).value = won(v);
        toast(`${fy - 1} 회계연도 차기이월 ${won(v)}원을 넣었습니다. [저장]을 눌러 주세요.`);
      } catch (e) { toast(e.message); } finally { busy(false); }
    });
    $('[data-save]', m)?.addEventListener('click', async () => {
      const { F, db } = await fs();
      busy(true);
      try {
        // 고친 칸만 저장: 그사이 다른 기기에서 넣은 전기이월·예산을 옛 값으로 덮지 않게. 지운 칸은 0으로 보내야 서버에서도 지워짐
        const diff = {};
        new Set([...Object.keys(was.bud), ...Object.keys(bud)]).forEach(c => { const v = Number(bud[c]) || 0; if (v !== (Number(was.bud[c]) || 0)) diff[c] = v; });
        await F.setDoc(F.doc(db, 'finance', st.book, 'years', String(fy)), { ...(Object.keys(diff).length ? { budget: diff } : {}), ...(carry !== was.carry ? { carryIn: carry } : {}), updatedAt: nowIso(), updatedBy: FS.email }, { merge: true });
        delete st.years[st.book + '/' + fy];
        toast('예산을 저장했습니다'); viewBudget(m);
      } catch (e) { toast(denied(e) ? '권한이 없습니다' : e.message); } finally { busy(false); }
    });
  }

  /* ====================== 결재란설정 ====================== */
  function viewSign(m) {
    const labels = signLabels().slice();
    const ro = !canManage();
    m.innerHTML = `${title('결재란설정')}
      <div class="fin-note">※ 결산서 위쪽 결재란의 칸 이름입니다. 칸은 2~6개까지 둘 수 있습니다.${ro ? '<br>재정부장·담임목사만 고칠 수 있습니다.' : ''}</div>
      <table class="fin-form"><tr><th>결재란</th><td data-labels></td></tr></table>
      ${ro ? '' : '<div class="fin-actions"><button class="fb fb-gray" data-add>칸 더하기</button> <button class="fb fb-gray" data-rm>마지막 칸 빼기</button> <button class="fb fb-gray" data-def>처음대로</button> <button class="fb fb-blue fb-big" data-save>저장</button></div>'}
      <h3 class="fin-sub">미리 보기</h3><div data-prev></div>
      <h3 class="fin-sub">기부금 영수증 단체 정보</h3>
      <table class="fin-form">
        <tr><th>단체명</th><td><input class="fi" data-o="name" value="${esc((st.settings.org || {}).name || O.churchName)}" style="width:220px" ${ro ? 'readonly' : ''}></td>
          <th>고유번호</th><td><input class="fi" data-o="no" value="${esc((st.settings.org || {}).no || '')}" placeholder="000-00-00000" ${ro ? 'readonly' : ''}></td></tr>
        <tr><th>소재지</th><td colspan="3"><input class="fi" data-o="addr" value="${esc((st.settings.org || {}).addr || O.churchAddress || '')}" style="width:100%" ${ro ? 'readonly' : ''}></td></tr>
        <tr><th>대표자</th><td><input class="fi" data-o="rep" value="${esc((st.settings.org || {}).rep || '')}" style="width:160px" ${ro ? 'readonly' : ''}></td>
          <th>근거법령</th><td><input class="fi" data-o="law" value="${esc((st.settings.org || {}).law || '')}" placeholder="지금 영수증에 적힌 그대로" style="width:260px" ${ro ? 'readonly' : ''}></td></tr>
      </table>
      <div class="fin-hint">지금 쓰시는 기부금 영수증에 적힌 내용을 그대로 옮겨 넣어 주세요. (근거법령 등은 세무 서식에 맞게)</div>
      ${ro ? '' : '<div class="fin-actions"><button class="fb fb-blue" data-osave>단체 정보 저장</button></div>'}${footer()}`;
    const draw = () => {
      $('[data-labels]', m).innerHTML = labels.map((l, i) => `<input class="fi" data-l="${i}" value="${esc(l)}" style="width:110px" ${ro ? 'readonly' : ''}>`).join(' ');
      $$('[data-l]', m).forEach(x => x.addEventListener('input', () => { labels[Number(x.dataset.l)] = x.value.trim(); preview(); }));
      preview();
    };
    const preview = () => { const keep = st.settings.sign; st.settings.sign = labels; $('[data-prev]', m).innerHTML = signBox(); st.settings.sign = keep; };
    draw();
    $('[data-add]', m)?.addEventListener('click', () => { if (labels.length < 6) { labels.push(''); draw(); } });
    $('[data-rm]', m)?.addEventListener('click', () => { if (labels.length > 2) { labels.pop(); draw(); } });
    $('[data-def]', m)?.addEventListener('click', () => { labels.splice(0, labels.length, ...SIGN_DEFAULT); draw(); });
    $('[data-save]', m)?.addEventListener('click', async () => {
      if (labels.some(l => !l)) return toast('빈 칸 이름이 있습니다');
      const { F, db } = await fs();
      busy(true);
      try { await F.setDoc(F.doc(db, 'finance', '_settings'), { sign: labels, updatedAt: nowIso(), updatedBy: FS.email }, { merge: true }); st.settings.sign = labels.slice(); toast('저장했습니다'); }
      catch (e) { toast(denied(e) ? '권한이 없습니다' : e.message); } finally { busy(false); }
    });
    $('[data-osave]', m)?.addEventListener('click', async () => {
      const org = {}; $$('[data-o]', m).forEach(x => { org[x.dataset.o] = x.value.trim(); });
      const { F, db } = await fs();
      busy(true);
      try { await F.setDoc(F.doc(db, 'finance', '_settings'), { org, updatedAt: nowIso(), updatedBy: FS.email }, { merge: true }); st.settings.org = org; toast('단체 정보를 저장했습니다'); }
      catch (e) { toast(denied(e) ? '권한이 없습니다' : e.message); } finally { busy(false); }
    });
  }

  /* ====================== 1. 결산월설정 ====================== */
  function booksBox() {
    return `<h3 class="fin-sub">재정종류(회계) 목록</h3>
      <table class="fin-list"><thead><tr><th>순서</th><th>이름</th>${canManage() ? '<th>바꾸기</th>' : ''}</tr></thead><tbody>
      ${st.books.map((b, i) => `<tr><td>${i + 1}</td><td>${canManage() ? `<input class="fi" data-bname="${esc(b.id)}" value="${esc(b.name)}" style="width:200px">` : esc(b.name)}</td>${canManage() ? `<td><button class="fb fb-gray fb-sm" data-bsave="${esc(b.id)}">이름 저장</button></td>` : ''}</tr>`).join('')}
      </tbody></table>
      ${canManage() ? `<div class="fin-actions"><input class="fi" data-bnew placeholder="새 회계 이름 (예: 기타회계)" style="width:220px"> <button class="fb fb-blue" data-badd>회계 더하기</button></div>` : ''}`;
  }
  function bindBooks(m, again) {
    $$('[data-bsave]', m).forEach(btn => btn.addEventListener('click', async () => {
      const id = btn.dataset.bsave, name = $(`[data-bname="${id}"]`, m).value.trim();
      if (!name) return toast('이름을 넣어 주세요');
      const { F, db } = await fs();
      try { await F.setDoc(F.doc(db, 'finance', id), { name, updatedAt: nowIso(), updatedBy: FS.email }, { merge: true }); st.books.find(b => b.id === id).name = name; fillBookSelect(); toast('저장했습니다'); }
      catch (e) { toast(denied(e) ? '권한이 없습니다' : e.message); }
    }));
    $('[data-badd]', m)?.addEventListener('click', async () => {
      const name = $('[data-bnew]', m).value.trim();
      if (!name) return toast('새 회계 이름을 넣어 주세요');
      if (st.books.some(b => b.name === name)) return toast('같은 이름의 회계가 있습니다');
      const id = 'b' + Date.now().toString(36);
      const { F, db } = await fs();
      try {
        await F.setDoc(F.doc(db, 'finance', id), { name, order: st.books.length + 1, createdAt: nowIso(), updatedBy: FS.email });
        st.books.push({ id, name, order: st.books.length + 1 }); fillBookSelect();
        toast(`${name}을(를) 더했습니다. 왼쪽 위 재정종류에서 고른 뒤 항목표를 넣어 주세요.`); again();
      } catch (e) { toast(denied(e) ? '권한이 없습니다' : e.message); }
    });
  }
  function viewCloseMonth(m) {
    const cm = Number(st.settings.closeMonth) || 12;
    const fy = fyOf(today()), [a, b] = fyRange(fy);
    m.innerHTML = `${title('결산월설정')}
      <div class="fin-note">※ 회계연도가 끝나는 달입니다. 12월이면 1월~12월, 11월이면 지난해 12월~올해 11월이 한 회계연도입니다. 해마다 바꾸지 마시고 처음에 한 번만 정해 주세요.</div>
      <table class="fin-form"><tr><th>결산월</th><td><select class="fi" data-cm ${canManage() ? '' : 'disabled'}>${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}" ${i + 1 === cm ? 'selected' : ''}>${i + 1}월</option>`).join('')}</select>
        <span class="fin-hint">지금 회계연도 ${fy} : ${compact(a)} ~ ${compact(b)}</span></td></tr></table>
      ${canManage() ? '<div class="fin-actions"><button class="fb fb-blue fb-big" data-save>저장</button></div>' : '<div class="fin-hint">재정부장·담임목사만 바꿀 수 있습니다.</div>'}
      ${booksBox()}${footer()}`;
    bindBooks(m, () => viewCloseMonth(m));
    $('[data-save]', m)?.addEventListener('click', async () => {
      const v = Number($('[data-cm]', m).value);
      if (!confirm(`결산월을 ${v}월로 저장할까요?\n(이미 입력한 기록의 회계연도는 바뀌지 않습니다)`)) return;
      const { F, db } = await fs();
      busy(true);
      try { await F.setDoc(F.doc(db, 'finance', '_settings'), { closeMonth: v, updatedAt: nowIso(), updatedBy: FS.email }, { merge: true }); st.settings.closeMonth = v; st.rec = null; st.srch = null; toast('저장했습니다'); viewCloseMonth(m); }
      catch (e) { toast(denied(e) ? '권한이 없습니다' : e.message); } finally { busy(false); }
    });
  }

  /* ====================== 2·3. 수입·지출 항목설정 ====================== */
  async function viewItems(m, kind) {
    const label = kind === 'in' ? '수입항목설정' : '지출항목설정';
    const fy = st.itemsFy || fyOf(today());
    m.innerHTML = `${title(label)}<div class="fin-panel">불러오는 중…</div>`;
    let yr;
    try { yr = await loadYear(st.book, fy); } catch (e) { m.innerHTML = `${title(label)}<div class="fin-panel fin-err">${esc(e.message)}</div>`; return; }
    const rows = itemsOf(yr, kind).map(({ code, level, name }) => ({ code, level, name }));
    const ro = !canManage();
    m.innerHTML = `${title(label)}
      <div class="fin-note">※ ${esc(bookName(st.book))} · ${fy} 회계연도. 단계 0 = 큰 항목, 1·2 = 아래 항목(들여쓰기). 아래 항목이 있는 항목은 입력 때 고를 수 없고 결산서에서 합계로 나옵니다.
        ${yr.copiedFrom ? `<br>올해 항목표가 없어 ${yr.copiedFrom}년 것을 가져왔습니다.` : ''}${ro ? '<br>재정부장·담임목사만 고칠 수 있습니다.' : ''}</div>
      <table class="fin-form"><tr><th>회계연도</th><td><select class="fi" data-fy>${fySelect(fy)}</select></td></tr></table>
      <table class="fin-list fin-items"><thead><tr><th>순서</th><th>코드</th><th>단계</th><th>항목명</th><th>보기</th>${ro ? '' : '<th>옮기기</th><th>삭제</th>'}</tr></thead><tbody data-rows></tbody></table>
      ${ro ? '' : `<div class="fin-actions"><button class="fb fb-gray" data-add>줄 더하기</button> <button class="fb fb-blue fb-big" data-save>저장</button></div>`}${footer()}`;
    const draw = () => {
      $('[data-rows]', m).innerHTML = rows.map((it, i) => `<tr data-i="${i}"><td>${i + 1}</td>
        <td><input class="fi" data-k="code" value="${esc(it.code)}" style="width:90px" ${ro ? 'readonly' : ''}></td>
        <td><select class="fi" data-k="level" ${ro ? 'disabled' : ''}>${[0, 1, 2, 3].map(l => `<option ${l === Number(it.level) ? 'selected' : ''}>${l}</option>`).join('')}</select></td>
        <td class="left"><input class="fi" data-k="name" value="${esc(it.name)}" style="width:240px" ${ro ? 'readonly' : ''}></td>
        <td class="left">${'　　'.repeat(Number(it.level) || 0)}${esc(it.name)}</td>
        ${ro ? '' : `<td><button class="fb fb-gray fb-sm" data-up>▲</button> <button class="fb fb-gray fb-sm" data-down>▼</button></td><td><button class="fin-ico del" data-rm>✖</button></td>`}</tr>`).join('');
      $$('[data-i]', m).forEach(tr => {
        const i = Number(tr.dataset.i);
        $$('[data-k]', tr).forEach(inp => inp.addEventListener('change', () => { rows[i][inp.dataset.k] = inp.dataset.k === 'level' ? Number(inp.value) : inp.value.trim(); setTimeout(draw, 0); }));
        $('[data-up]', tr)?.addEventListener('click', () => { if (i > 0) { [rows[i - 1], rows[i]] = [rows[i], rows[i - 1]]; draw(); } });
        $('[data-down]', tr)?.addEventListener('click', () => { if (i < rows.length - 1) { [rows[i + 1], rows[i]] = [rows[i], rows[i + 1]]; draw(); } });
        $('[data-rm]', tr)?.addEventListener('click', () => { if (confirm(`‘${rows[i].name}’ 항목을 지울까요? (이 해에 이 항목으로 입력한 기록이 있으면 저장되지 않습니다)`)) { rows.splice(i, 1); draw(); } });
      });
    };
    draw();
    $('[data-fy]', m).addEventListener('change', e => { st.itemsFy = Number(e.target.value); viewItems(m, kind); });
    $('[data-add]', m)?.addEventListener('click', () => { const last = rows[rows.length - 1]; rows.push({ code: last ? String(Number(last.code) + 10) : (kind === 'in' ? '100010' : '200010'), level: last ? last.level : 0, name: '새 항목' }); draw(); });
    $('[data-save]', m)?.addEventListener('click', async () => {
      const codes = rows.map(x => x.code);
      if (codes.some(c => !/^\d{3,8}$/.test(c))) return toast('코드는 숫자로 넣어 주세요');
      if (new Set(codes).size !== codes.length) return toast('같은 코드가 두 번 있습니다');
      if (rows.some(x => !x.name)) return toast('항목명이 빈 줄이 있습니다');
      const jump = rows.find((x, i) => Number(x.level) > (i ? Number(rows[i - 1].level) + 1 : 0));   // 단계를 건너뛰면 위 항목 합계에서 빠짐
      if (jump) return toast(`‘${jump.name}’의 단계가 바로 위 항목보다 두 단계 이상 깊습니다. 단계를 고쳐 주세요`);
      const cut = itemsOf(yr, kind).filter(it => !codes.includes(it.code));                          // 지웠거나 코드를 바꾼 항목
      if (cut.length) {                                                                              // 기록이 있으면 결산 합계에서 빠지므로 막음
        busy(true);
        let has; try { has = (await queryAll(st.book, ...fyRange(fy))).filter(e => (e.kind || 'in') === kind && cut.some(it => it.code === e.code)); } catch (e) { toast(e.message); return; } finally { busy(false); }
        if (has.length) { const c = cut.find(it => it.code === has[0].code); return alert(`‘${c.name}’(${c.code}) 항목에는 ${fy}년 기록이 있어서 지우거나 코드를 바꿀 수 없습니다.\n\n지우면 그 금액이 결산 합계에서 빠집니다. 먼저 기록의 항목을 다른 것으로 고쳐 주세요. (이름은 바꿔도 됩니다)`); }
      }
      const other = (yr.items || []).filter(it => it.kind !== kind).map(({ code, level, name, kind: k }) => ({ code, level, name, kind: k }));
      const mine = rows.map(({ code, level, name }) => ({ code, level: Number(level), name, kind }));
      const items = kind === 'in' ? mine.concat(other) : other.concat(mine);
      const { F, db } = await fs();
      busy(true);
      try {
        await F.setDoc(F.doc(db, 'finance', st.book, 'years', String(fy)), { items, updatedAt: nowIso(), updatedBy: FS.email }, { merge: true });
        delete st.years[st.book + '/' + fy];
        toast('저장했습니다'); viewItems(m, kind);
      } catch (e) { toast(denied(e) ? '권한이 없습니다' : e.message); } finally { busy(false); }
    });
  }

  /* ====================== 교인 찾기 (이름 · 기존 ID) ====================== */
  async function viewDir(m) {
    m.innerHTML = `${title('교인 찾기')}
      <div class="fin-note">※ 재정 화면에서는 교인의 <b>이름 · 세대주 · 관계 · ID</b>만 보입니다 (전화·주소 등은 보이지 않습니다). 이름이나 ID(예: 256)로 찾습니다.</div>
      <table class="fin-form"><tr>
        <th>이름·ID</th>
        <td><input class="fi" data-q placeholder="이름 또는 ID" value="${esc(st.q)}" style="width:220px"> <button class="fb fb-red" data-search>검색</button>
          <label class="fin-chk"><input type="checkbox" data-gone ${st.showGone ? 'checked' : ''}> 지난 교인(이탈·전출·별세) 포함</label></td>
        <td class="fin-right"><button class="fb fb-gray" data-reload>명단 새로 읽기</button></td>
      </tr></table>
      <div data-res><div class="fin-panel">불러오는 중…</div></div>${footer()}`;
    const res = $('[data-res]', m);
    try { await loadPeople(); } catch (e) { res.innerHTML = `<div class="fin-panel fin-err">${esc(e.message)}</div>`; return; }
    const draw = () => {
      const list = st.q ? findPeople(st.q, { includeGone: st.showGone }) : [];
      const total = st.dir.length, act = st.dir.filter(p => p.active !== false).length;
      res.innerHTML = `<div class="fin-count">전체 ${total}명 (현재 교인 ${act}명)${st.donors.length ? ` · 교인 외 ${st.donors.length}명` : ''} ${st.q ? `| <b>검색결과 ${list.length}명</b>` : ''}</div>
        <table class="fin-list"><thead><tr><th>No.</th><th>ID</th><th>이 름</th><th>신앙세대주</th><th>관계</th><th>상태</th></tr></thead><tbody>
        ${list.length ? list.map((p, i) => `<tr class="${p.active ? '' : 'gone'}"><td>${i + 1}</td><td>${esc(p.shownId)}</td><td>${esc(p.name)}</td><td>${esc(p.headName)}</td><td>${esc(p.relation)}</td><td>${p.active ? '' : '지난 교인'}</td></tr>`).join('')
          : `<tr><td colspan="6" class="fin-empty">${st.q ? '찾는 분이 없습니다.' : '이름이나 ID를 넣고 검색을 눌러 주세요.'}</td></tr>`}
        </tbody></table>`;
    };
    const run = () => { st.q = $('[data-q]', m).value.trim(); draw(); };
    $('[data-search]', m).addEventListener('click', run);
    $('[data-q]', m).addEventListener('keydown', e => { if (e.key === 'Enter') run(); });
    $('[data-gone]', m).addEventListener('change', e => { st.showGone = e.target.checked; draw(); });
    $('[data-reload]', m).addEventListener('click', async () => { busy(true); try { await loadDir(true); await loadDonors(true); draw(); toast('명단을 새로 읽었습니다'); } catch (e) { toast(e.message); } finally { busy(false); } });
    draw();
    $('[data-q]', m).focus();
  }

  /* ---------- 재정 권한 관리 (담임목사만) ---------- */
  /* ---------- 사용자 권한 관리 (담임목사만): 교인 이름에 권한을 주고, 구글 또는 아이디·비밀번호로 들어오게 ---------- */
  const GJ_ROLE = { '': '없음', staff: '교역자 (보기·수정)', viewer: '보기만' };
  const FIN_ROLE = { '': '없음', clerk: '회계 (입력·조회)', manager: '재정부장 (설정까지)' };
  async function viewRoles(m) {
    const FB = O.fb;
    const appUrl = location.origin + location.pathname;
    const f = { id: '', name: '', memberId: '', login: 'id', email: '', loginId: '', pw: '', gyojeok: '', finance: 'clerk', active: true };
    let rows = [], legacy = [], made = null;
    const newPw = () => { const a = 'abcdefghjkmnpqrstuvwxyz', d = '23456789'; let s = ''; for (let i = 0; i < 3; i++) s += a[Math.floor(Math.random() * a.length)]; for (let i = 0; i < 4; i++) s += d[Math.floor(Math.random() * d.length)]; return s; };
    const radios = (name, obj, val) => Object.entries(obj).map(([k, l]) => `<label class="fin-chk"><input type="radio" name="${name}" value="${k}" ${val === k ? 'checked' : ''}> ${esc(l)}</label>`).join(' ');
    try { await loadDir(); } catch (e) { /* 이름 찾기만 못 함 */ }

    function draw() {
      const editing = !!f.id;
      m.innerHTML = `${title('사용자 권한 관리')}
        <div class="fin-note">※ 교인 이름을 골라 권한을 줍니다. <b>교역자</b>는 교적과 재정을 함께, <b>재정부</b>는 재정만 씁니다. 여기 없는 사람은 로그인해도 아무것도 볼 수 없습니다.<br>
          구글 계정이 있는 분은 <b>구글</b>로, 없거나 어려운 분은 <b>아이디·비밀번호</b>로 들어오게 하세요. 한 번 로그인하면 그 기기에서는 다음부터 바로 들어가집니다.</div>
        ${made ? `<div class="fin-panel" style="text-align:left;border:2px solid #1b7a3a"><b class="fin-ok">아이디를 만들었습니다.</b> ${esc(made.name)}님께 아래 내용을 알려 드리세요. (이 화면을 벗어나면 비밀번호는 다시 볼 수 없습니다)
            <pre data-slip style="background:#f7f7f7;padding:8px;margin:6px 0;white-space:pre-wrap">${esc(made.slip)}</pre>
            <div class="fin-actions" style="justify-content:flex-start"><button class="fb fb-blue" data-copy>알림 글 복사</button> <button class="fb fb-gray" data-closeslip>닫기</button></div></div>` : ''}
        <table class="fin-form">
          <tr><th>교인 이름</th><td colspan="3"><input class="fi" data-who value="${esc(f.name)}" placeholder="이름을 넣으면 교인 명단에서 찾습니다" style="width:220px" ${editing ? 'readonly' : ''}>
            ${f.memberId ? `<span class="fin-muted">교인 연결됨</span>` : ''}<div data-wholist></div></td></tr>
          <tr><th>로그인 방법</th><td colspan="3">${editing ? `<b>${f.login === 'id' ? '아이디·비밀번호' : '구글'}</b> · ${esc(f.login === 'id' ? '아이디 ' + f.loginId : f.email)}`
            : radios('flogin', { id: '아이디·비밀번호', google: '구글 계정' }, f.login)}</td></tr>
          ${editing ? '' : f.login === 'google'
            ? `<tr><th>구글 이메일</th><td colspan="3"><input class="fi" data-email value="${esc(f.email)}" placeholder="example@gmail.com" style="width:260px" autocapitalize="none" spellcheck="false"></td></tr>`
            : `<tr><th>아이디</th><td><input class="fi" data-lid value="${esc(f.loginId)}" placeholder="예: 김재원" style="width:160px" autocapitalize="none" spellcheck="false"></td>
               <th>처음 비밀번호</th><td><input class="fi" data-pw value="${esc(f.pw)}" style="width:120px" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false"> <button class="fb fb-gray fb-sm" data-genpw>새로 만들기</button></td></tr>
               <tr><td colspan="4" class="fin-muted" style="text-align:left">아이디는 한글 이름도 됩니다. 같은 이름이 있으면 ‘김재원2’처럼 정하세요. 비밀번호는 6자 이상이며, 그분이 로그인한 뒤 ‘비밀번호 바꾸기’에서 바꿀 수 있습니다.</td></tr>`}
          <tr><th>교적 권한</th><td colspan="3">${radios('fgj', GJ_ROLE, f.gyojeok)}</td></tr>
          <tr><th>재정 권한</th><td colspan="3">${radios('ffin', FIN_ROLE, f.finance)}</td></tr>
          <tr><th>사용</th><td colspan="3"><label class="fin-chk"><input type="checkbox" data-active ${f.active ? 'checked' : ''}> 사용 (끄면 바로 못 들어옵니다. 입력한 기록은 남습니다)</label></td></tr>
        </table>
        <div class="fin-actions"><button class="fb fb-blue fb-big" data-save>${editing ? '고친 대로 저장' : f.login === 'id' ? '아이디 만들고 저장' : '저장'}</button>${editing ? ' <button class="fb fb-gray fb-big" data-new>새로 등록</button> <button class="fb fb-gray fb-big" data-del style="color:#b3261e">목록에서 지우기</button>' : ''}</div>
        ${editing && f.login === 'id' ? `<div class="fin-note">비밀번호를 잊으셨으면: 담임목사도 남의 비밀번호는 바꿀 수 없습니다. 이 아이디의 <b>사용</b>을 끄고, <b>새로 등록</b>에서 새 아이디(예: ${esc(f.loginId)}2)를 만들어 드리세요. 입력해 둔 재정 기록은 그대로 남습니다.<br>
          <b>같은 아이디로 다시 만들려면</b> ① 여기서 [목록에서 지우기] ② 파이어베이스 콘솔 → Authentication → 사용자에서 아래 주소를 찾아 ⋮ → <b>계정 삭제</b> ③ [새로 등록]에서 같은 아이디로 만들기.<br>
          파이어베이스에 적힌 주소: <code style="user-select:all;word-break:break-all">${esc(f.id)}</code></div>` : ''}
        <div data-list>${listHtml()}</div>${footer()}`;
      bind();
    }
    function listHtml() {
      const body = rows.length ? rows.sort((a, b) => (b.active !== false) - (a.active !== false) || String(a.name).localeCompare(String(b.name), 'ko')).map(r => `<tr class="${r.active === false ? 'gone' : ''}">
          <td>${esc(r.name || '')}</td><td>${r.login === 'id' ? '아이디' : '구글'}</td><td class="left">${esc(r.login === 'id' ? r.loginId : r.id)}</td>
          <td>${esc((GJ_ROLE[r.gyojeok || ''] || '없음').split(' ')[0])}</td><td>${esc((FIN_ROLE[r.finance || ''] || '없음').split(' ')[0])}</td>
          <td>${r.active === false ? '중지' : '사용'}</td><td><button class="fb fb-gray fb-sm" data-edit="${esc(r.id)}">수정</button></td></tr>`).join('')
        : '<tr><td colspan="7" class="fin-empty">아직 등록한 사용자가 없습니다.</td></tr>';
      return `<table class="fin-list"><thead><tr><th>이름</th><th>로그인</th><th>구글 이메일 / 아이디</th><th>교적</th><th>재정</th><th>사용</th><th>수정</th></tr></thead><tbody>${body}</tbody></table>
        ${legacy.length ? `<h3 class="fin-sub">예전 방식으로 등록한 재정 권한 ${legacy.length}명</h3>
          <div class="fin-note">예전 ‘재정 권한 관리’에 넣은 분들입니다. 지금도 그대로 들어올 수 있습니다. [새 방식으로 옮기기]를 누르면 위 목록으로 옮겨집니다.</div>
          <table class="fin-list"><tbody>${legacy.map(r => `<tr class="${r.active === false ? 'gone' : ''}"><td>${esc(r.name || '')}</td><td class="left">${esc(r.id)}</td><td>${esc(roleName(r.role))}</td><td>${r.active === false ? '중지' : '사용'}</td></tr>`).join('')}</tbody></table>
          <div class="fin-actions"><button class="fb fb-blue" data-movelegacy>새 방식으로 옮기기</button></div>` : ''}`;
    }
    function readForm() {
      const v = s => $(s, m) ? $(s, m).value.trim() : '';
      if (!f.id) {
        f.name = v('[data-who]') || f.name;
        if ($('[data-email]', m)) f.email = v('[data-email]').toLowerCase();
        if ($('[data-lid]', m)) f.loginId = v('[data-lid]');
        if ($('[data-pw]', m)) f.pw = v('[data-pw]');
      }
      f.gyojeok = ($('input[name=fgj]:checked', m) || {}).value || '';
      f.finance = ($('input[name=ffin]:checked', m) || {}).value || '';
      f.active = $('[data-active]', m).checked;
    }
    function bind() {
      const who = $('[data-who]', m);
      if (!f.id) who.addEventListener('input', () => {
        f.memberId = '';
        const list = findPeople(who.value).filter(p => p.kind === 'm').slice(0, 8);
        $('[data-wholist]', m).innerHTML = list.map((p, i) => `<button class="fb fb-gray fb-sm" data-pick="${i}" style="margin:4px 4px 0 0">${esc(p.name)}${p.shownId ? ' (' + esc(p.shownId) + ')' : ''}${p.headName && p.headName !== p.name ? ' · 세대주 ' + esc(p.headName) : ''}</button>`).join('');
        $$('[data-pick]', m).forEach(b => b.addEventListener('click', () => {
          const p = list[Number(b.dataset.pick)]; readForm();
          f.name = p.name; f.memberId = p.id; if (!f.loginId) f.loginId = p.name; draw();
        }));
      });
      $$('input[name=flogin]', m).forEach(r => r.addEventListener('change', () => { readForm(); f.login = r.value; if (f.login === 'id' && !f.pw) f.pw = newPw(); draw(); }));
      $('[data-genpw]', m)?.addEventListener('click', () => { $('[data-pw]', m).value = newPw(); });
      $('[data-new]', m)?.addEventListener('click', () => { Object.assign(f, { id: '', name: '', memberId: '', login: 'id', email: '', loginId: '', pw: newPw(), gyojeok: '', finance: 'clerk', active: true }); draw(); });
      $('[data-copy]', m)?.addEventListener('click', async () => { try { await navigator.clipboard.writeText(made.slip); toast('복사했습니다'); } catch (e) { toast('복사하지 못했습니다. 글을 직접 골라 복사해 주세요'); } });
      $('[data-closeslip]', m)?.addEventListener('click', () => { made = null; draw(); });
      $$('[data-edit]', m).forEach(b => b.addEventListener('click', () => {
        const r = rows.find(x => x.id === b.dataset.edit);
        Object.assign(f, { id: r.id, name: r.name || '', memberId: r.memberId || '', login: r.login === 'id' ? 'id' : 'google', email: r.login === 'id' ? '' : r.id, loginId: r.loginId || '', pw: '', gyojeok: r.gyojeok || '', finance: r.finance || '', active: r.active !== false, uid: r.uid || '' });
        made = null; draw(); window.scrollTo(0, 0);
      }));
      $('[data-movelegacy]', m)?.addEventListener('click', async () => {
        if (!confirm(`예전 재정 권한 ${legacy.length}명을 새 방식으로 옮깁니다. 계속할까요?`)) return;
        const { F, db } = await fs();
        busy(true);
        try {
          for (const r of legacy) {
            const have = rows.find(x => x.id === r.id);
            await FB.saveAppUser(r.id, { name: r.name || (have && have.name) || r.id, gyojeok: have ? have.gyojeok : '', finance: r.role === 'manager' ? 'manager' : 'clerk', active: r.active !== false, memberId: have ? have.memberId : '' });
            await F.deleteDoc(F.doc(db, 'financeRoles', r.id));
          }
          toast('옮겼습니다'); await load();
        } catch (e) { toast(denied(e) ? '옮기지 못했습니다 (보안 규칙의 appUsers 묶음을 먼저 게시해 주세요)' : e.message); }
        finally { busy(false); }
      });
      $('[data-save]', m).addEventListener('click', save);
      $('[data-del]', m)?.addEventListener('click', async () => {
        const id = f.id, nm = f.name, isId = f.login === 'id';
        if (!confirm(`${nm} 님을 사용자 목록에서 지울까요?\n지우면 바로 들어올 수 없습니다. 입력해 둔 재정 기록은 그대로 남습니다.`)) return;
        busy(true);
        try {
          await FB.removeAppUser(id);
          toast('지웠습니다');
          if (isId) alert(`같은 아이디로 다시 만들려면, 파이어베이스 콘솔 → Authentication → 사용자에서 이 주소의 계정도 삭제해 주세요.\n\n${id}\n\n(삭제하지 않으면 '이미 만든 아이디'라고 나옵니다)`);
          Object.assign(f, { id: '', name: '', memberId: '', login: 'id', email: '', loginId: '', pw: newPw(), gyojeok: '', finance: 'clerk', active: true });
          await load(true);
        } catch (e) { toast(denied(e) ? '지울 수 없습니다. 담임목사 계정으로 해 주세요' : e.message); }
        finally { busy(false); }
      });
    }
    async function save() {
      readForm();
      if (!f.name) return toast('교인 이름을 넣어 주세요');
      if (f.active && !f.gyojeok && !f.finance) return toast('교적 권한이나 재정 권한 중 하나는 골라 주세요');
      busy(true);
      try {
        if (f.id) {
          const r = rows.find(x => x.id === f.id) || {};
          await FB.saveAppUser(f.id, { ...r, name: f.name, gyojeok: f.gyojeok, finance: f.finance, active: f.active });
          toast('저장했습니다');
        } else if (f.login === 'google') {
          if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email)) { toast('구글 이메일을 정확히 넣어 주세요'); return; }
          if (FB.isIdEmail(f.email)) { toast('이 주소는 쓸 수 없습니다'); return; }
          if (rows.some(x => x.id === f.email)) { toast('이미 등록된 이메일입니다. 목록에서 [수정]을 눌러 주세요'); return; }
          await FB.saveAppUser(f.email, { name: f.name, memberId: f.memberId, gyojeok: f.gyojeok, finance: f.finance, active: f.active });
          toast('저장했습니다. 그분이 그 구글 계정으로 로그인하면 됩니다');
        } else {
          if (!f.loginId) { toast('아이디를 정해 주세요'); return; }
          if (f.pw.length < 6) { toast('처음 비밀번호는 6자 이상으로 정해 주세요'); return; }
          if (rows.some(x => x.id === FB.idEmail(f.loginId))) { toast('이미 있는 아이디입니다. 다른 아이디를 정해 주세요 (예: ' + f.loginId + '2)'); return; }
          // 계정을 만들고 곧바로 권한을 저장. 권한 저장이 실패하면 만든 계정을 되돌려 같은 아이디로 다시 만들 수 있게
          const u = await FB.createIdUser(f.loginId, f.pw, 1, u => FB.saveAppUser(u.email, { name: f.name, memberId: f.memberId, loginId: u.loginId, uid: u.uid, gyojeok: f.gyojeok, finance: f.finance, active: f.active }));
          const what = [f.gyojeok ? '교적' : '', f.finance ? '재정' : ''].filter(Boolean).join('·');
          made = { name: f.name, slip: `[${O.churchName} 교적·재정 관리]\n주소: ${appUrl}\n아이디: ${u.loginId}\n처음 비밀번호: ${f.pw}\n쓸 수 있는 것: ${what}\n\n주소를 열고 ‘아이디로 로그인’에 넣으세요. 들어간 뒤 ‘비밀번호 바꾸기’에서 비밀번호를 꼭 바꿔 주세요.` };
        }
        Object.assign(f, { id: '', name: '', memberId: '', email: '', loginId: '', pw: f.login === 'id' ? newPw() : '', gyojeok: '', finance: 'clerk', active: true });
        await load(true);
      } catch (e) { toast(denied(e) ? '저장할 수 없습니다. 보안 규칙의 appUsers 묶음을 먼저 게시해 주세요' : e.message); }
      finally { busy(false); }
    }
    async function load(keep) {
      try { rows = await FB.listAppUsers(); }
      catch (e) { rows = []; if (!keep) toast(denied(e) ? '사용자 목록을 읽을 수 없습니다. 보안 규칙의 appUsers 묶음을 먼저 게시해 주세요' : e.message); }
      try { const { F, db } = await fs(); legacy = (await F.getDocs(F.collection(db, 'financeRoles'))).docs.map(d => ({ ...d.data(), id: d.id })); }
      catch (e) { legacy = []; }
      draw();
    }
    if (!f.pw) f.pw = newPw();
    m.innerHTML = `${title('사용자 권한 관리')}<div class="fin-panel">불러오는 중…</div>`;
    load();
  }

  /* ---------- 비밀번호 바꾸기 (아이디로 들어온 분) ---------- */
  function viewPassword(m) {
    m.innerHTML = `${title('비밀번호 바꾸기')}
      <table class="fin-form">
        <tr><th>지금 비밀번호</th><td><span class="pw-box"><input class="fi" type="password" data-old autocomplete="current-password"><button type="button" class="pw-eye" data-eye aria-label="비밀번호 보기" aria-pressed="false"></button></span></td></tr>
        <tr><th>새 비밀번호 (6자 이상)</th><td><span class="pw-box"><input class="fi" type="password" data-n1 autocomplete="new-password"><button type="button" class="pw-eye" data-eye aria-label="비밀번호 보기" aria-pressed="false"></button></span></td></tr>
        <tr><th>새 비밀번호 한 번 더</th><td><span class="pw-box"><input class="fi" type="password" data-n2 autocomplete="new-password"><button type="button" class="pw-eye" data-eye aria-label="비밀번호 보기" aria-pressed="false"></button></span></td></tr>
      </table>
      <div class="fin-actions"><button class="fb fb-blue fb-big" data-save>바꾸기</button></div>${footer()}`;
    $('[data-save]', m).addEventListener('click', async () => {
      const o = $('[data-old]', m).value, a = $('[data-n1]', m).value, b = $('[data-n2]', m).value;
      if (a !== b) return toast('새 비밀번호가 서로 다릅니다');
      if (a.length < 6) return toast('새 비밀번호는 6자 이상으로 정해 주세요');
      busy(true);
      try { await O.fb.changeIdPassword(o, a); toast('비밀번호를 바꿨습니다'); $$('input', m).forEach(i => { i.value = ''; }); pwNoteOff(); }
      catch (e) { toast(e.message); }
      finally { busy(false); }
    });
  }

  /* ---------- 화면 테마 (이 기기에만) ---------- */
  const FIN_THEMES = [
    ['classic', '기본 (예전 프로그램)', '#337ab7'], ['navy', '남색', '#1f3a68'], ['forest', '숲 (초록)', '#2e7d4f'],
    ['wine', '와인 (자주)', '#8e2a4a'], ['sunset', '노을 (갈색)', '#b5651d'], ['slate', '차분한 회색', '#4a5868']
  ];
  const finTheme = () => { const t = ls.get('gj_fin_theme', 'classic'); return FIN_THEMES.some(x => x[0] === t) ? t : 'classic'; };
  function applyTheme() { const f = $('.fin'); if (f) f.dataset.ftheme = finTheme(); }
  function viewTheme(m) {
    const cur = finTheme();
    m.innerHTML = `${title('화면 테마')}
      <div class="fin-note">※ 메뉴·단추·표 머리의 색만 바뀝니다. 결산서와 인쇄물의 색은 그대로입니다. 테마는 <b>이 기기에만</b> 적용됩니다.</div>
      <div class="fin-themes">${FIN_THEMES.map(([k, l, c]) => `<button class="fin-theme ${cur === k ? 'on' : ''}" data-ft="${k}">
        <span class="fin-theme-sw" style="background:${c}"></span><b>${esc(l)}</b>${cur === k ? '<span class="fin-ok">✔ 지금 쓰는 테마</span>' : ''}</button>`).join('')}</div>${footer()}`;
    $$('[data-ft]', m).forEach(b => b.addEventListener('click', () => { ls.set('gj_fin_theme', b.dataset.ft); applyTheme(); viewTheme(m); toast('테마를 바꿨습니다'); }));
  }

  /* ---------- 사용 설명서 ---------- */
  function viewGuide(m) {
    const T = [
      ['g-start', '1. 처음 들어가기'], ['g-look', '2. 화면 둘러보기'], ['g-income', '3. 헌금(수입) 입력하기'], ['g-fix', '4. 잘못 넣은 것 고치기·지우기'],
      ['g-search', '5. 수입 찾아보기'], ['g-out', '6. 지출 입력하기'], ['g-report', '7. 결산서·분개장·현금출납장'], ['g-family', '8. 가족단위검색·기부금 영수증'], ['g-req', '8-1. 기부금증명서 신청함'],
      ['g-match', '8-2. 전체 합계와 개인 헌금 맞춰 보기'],
      ['g-noid', '9. 교인이 아닌 분의 헌금 (무아이디 0번)'], ['g-year', '10. 1년에 한 번 하는 설정 (재정부장)'], ['g-newyear', '11. 새해 시작할 때 (새 회계년도 시작할 때)'], ['g-users', '12. 사용자 권한 관리 (담임목사)'],
      ['g-phone', '13. 휴대폰·테마·로그아웃'], ['g-faq', '14. 자주 묻는 질문']
    ];
    const badge = t => `<span class="fin-gbadge">${t}</span>`;
    m.innerHTML = `${title('사용 설명서')}
      <div class="fin-actions" style="justify-content:flex-start"><a class="fb fb-red" href="guide/" target="_blank" rel="noopener" style="text-decoration:none">📷 그림으로 보는 설명서</a> <button class="fb fb-blue" data-gprint>설명서 인쇄</button></div>
      <div class="fin-guide">
        <div class="fin-gbox"><b>이 프로그램은 지금까지 쓰던 재정 프로그램(디모데)과 같은 모양으로 만들었습니다.</b><br>
          메뉴 이름과 입력 순서가 거의 같으니, 하던 대로 하시면 됩니다. 다른 점만 잘 읽어 주세요.
          <ul><li><b>로그인</b>: 담임목사님께 받은 <b>아이디·비밀번호</b>로 들어옵니다. 구글 계정이 있으신 분은 계정 주소를 알려 주시면 <b>구글 로그인</b> 권한을 드립니다.</li>
          <li><b>이름으로 입력</b>합니다. 교인 번호(ID)를 외울 필요가 없습니다.</li>
          <li>저장하면 <b>바로 서버에 올라가서</b>, 다른 분의 컴퓨터·휴대폰에서도 같은 내용이 보입니다.</li></ul></div>
        <div class="fin-gtoc"><b>차례</b>${T.map(([id, t]) => `<a href="#" data-gto="${id}">${esc(t)}</a>`).join('')}</div>

        <h3 id="g-start">1. 처음 들어가기</h3>
        <ol><li>담임목사님께 받은 <b>앱 주소</b>를 엽니다. (크롬·삼성 인터넷 권장. 카카오톡 안에서 열리면 오른쪽 위 ⋮ → <b>다른 브라우저로 열기</b>)</li>
          <li><b>아이디</b>와 <b>비밀번호</b>를 넣고 [아이디로 로그인]을 누릅니다.<br>구글 계정이 있으신 분은 계정 주소를 담임목사님께 알려 주시면 로그인 권한을 드립니다. 권한을 받은 뒤에는 아래 [Google 계정으로 로그인]을 누르면 됩니다.</li>
          <li>처음 들어오면 왼쪽 메뉴 아래 <b>비밀번호 바꾸기</b>에서 나만 아는 비밀번호로 바꿉니다. (6자 이상)</li>
          <li><b>한 번 로그인하면 그 기기에서는 다음부터 바로 들어가집니다.</b> 교회 사무실처럼 여럿이 쓰는 컴퓨터에서는 다 쓰고 꼭 <b>로그아웃</b>을 누르세요.</li></ol>
        <p class="fin-gtip">권한에 따라 보이는 메뉴가 다릅니다. <b>회계</b>는 입력·조회, <b>재정부장</b>은 설정까지, <b>담임목사</b>는 사용자 관리까지 보입니다.</p>

        <h3 id="g-look">2. 화면 둘러보기</h3>
        <ul><li><b>왼쪽 위 ‘재정종류’</b>: 일반회계·건축회계·선교회계·장학회계·특별회계 중 지금 다룰 회계를 고릅니다. <b>입력하기 전에 꼭 확인하세요.</b></li>
          <li><b># 주요 메뉴</b>: 수입기록, 수입검색, 지출기록, 결산(기간단위검색), 분개장, 현금출납장, 가족단위검색(기부금 영수증), 기부금증명서 신청함, 결재란</li>
          <li><b># 1년에 1회 설정</b>: 결산월, 수입·지출 항목, 예산 ${badge('재정부장')}</li>
          <li><b># 관리</b>: 교인 찾기, 사용 설명서, 화면 테마, 휴대폰 홈 화면에 추가 등</li>
          <li><b>휴대폰</b>에서는 메뉴가 접혀 있습니다. 맨 위 <b>☰ 단추</b>(지금 화면 이름이 적힘)를 누르면 메뉴가 펼쳐지고, 메뉴를 고르면 다시 접힙니다. 자세한 내용은 <a href="#" data-gto="g-phone">12. 휴대폰</a>을 보세요.</li></ul>

        <h3 id="g-income">3. 헌금(수입) 입력하기 — <small>5.수입(헌금)기록</small></h3>
        <ol><li><b>날짜</b>: 노란 칸에 <b>20261206</b>처럼 8자리로 넣습니다. 오늘 날짜가 미리 들어 있습니다.<br>
            날짜를 넣으면 <b>몇째 주</b>가 자동으로 들어갑니다. (그 주의 주일이 그 달 몇째 주일인지로 셈) 필요하면 직접 바꿀 수 있습니다.</li>
          <li><b>수입항목</b>: 목록에서 고르거나, 노란 칸에 항목명(예: 십일조)이나 코드를 치면 자동으로 골라집니다.</li>
          <li><b>입금구분</b>: 오프라인(헌금함·현금) / 온라인(계좌) 중 고릅니다.</li>
          <li><b>이름</b>: 이름 칸에 이름을 치고 <b>Enter</b>(또는 [검색])를 누르면 아래에 사람 목록이 뜹니다. 맞는 분을 누릅니다.<br>
            같은 이름이 여럿이면 <b>ID 번호와 세대주 이름</b>을 보고 고르세요. ID를 아시면 ‘ID’를 고르고 번호로 찾아도 됩니다.</li>
          <li><b>금액</b>: 숫자를 넣습니다. 빨리 넣는 방법이 예전과 같습니다.<br>
            <span class="fin-gkey">5 R</span> → 500 · <span class="fin-gkey">5 T</span> → 5,000 · <span class="fin-gkey">5 Y</span> → 50,000<br>
            금액 옆 ₩1,000 / ₩10,000 단위를 고르면 ‘5’만 쳐도 5,000 / 50,000이 됩니다.</li>
          <li><b>배우자 ‘함께’</b>를 체크하면 부부 이름으로 함께 적힙니다. 비고는 필요할 때만 씁니다.</li>
          <li><b>💾 저장</b>을 누르거나 금액 칸에서 <b>Enter</b>를 누르면 저장됩니다. 아래 목록에 바로 나타납니다.</li></ol>
        <p class="fin-gtip"><b>빨리 넣는 요령</b><br>
          · <b>비고·금액·이름 입력값 유지</b>를 체크하면 저장한 뒤에도 그 칸이 지워지지 않습니다. (같은 금액을 여러 분 넣을 때)<br>
          · <b>이름 선택 후 바로 저장</b>을 체크하면 이름을 고르는 순간 저장됩니다. (금액을 유지해 둘 때 편함)<br>
          · <b>다중 입력하기</b>: 날짜·항목이 같은 헌금을 여러 줄로 한꺼번에 넣고 [모두 저장]합니다.<br>
          · <b>엑셀일괄입력</b>: 온라인 헌금처럼 엑셀로 받은 목록을 한꺼번에 넣습니다. [보기 파일 내려받기]로 모양을 확인하세요.<br>
          · <b>헌금항목별합계</b>: [저장] 옆 버튼. <b>6.수입검색</b>에도 같은 버튼이 있고(검색 조건에 맞는 것만 합계), <b>7.지출기록 및 검색</b>에는 <b>[지출항목별합계]</b>가 있습니다(목록 거르기에 맞는 것만 합계). 위 [기간검색]으로 검색한 기간의 수입을 항목마다 건수·금액으로 묶어 보여 주고 [인쇄]·[엑셀]이 됩니다. ‘상위항목별 합계’는 맨 아래 항목마다(위 항목 이름을 붙여), ‘항목별 합계’는 위 항목 소계까지 단계별로 보여 줍니다. 창 안의 <b>입금구분(전체·오프라인·온라인)</b>을 누르면 다시 검색하지 않아도 바로 바뀝니다. 수입검색에서는 위쪽 입금구분·수입항목을 바꾸기만 해도 목록이 바로 바뀝니다.</p>
        <p class="fin-gtip"><b>휴대폰에서 넣을 때</b><br>
          · 입력칸이 <b>‘이름표 | 칸’</b> 두 줄 모양으로 정리되어 나옵니다. 위에서 아래로 차례대로 채우면 됩니다.<br>
          · 키보드 단축키(R·T·Y) 안내처럼 PC에서만 쓰는 설명은 휴대폰에서 감춰집니다. 단축키 자체는 그대로 됩니다.<br>
          · 입력 칸 아래에 <b>최종입력</b>(마지막으로 넣은 내용)과 <b>건수·합계</b>가 한 줄로 보입니다. 저장이 잘 됐는지 여기서 확인하세요.</p>

        <h3 id="g-fix">4. 잘못 넣은 것 고치기·지우기</h3>
        <ol><li>수입기록 화면 위쪽 <b>기간검색</b>에 날짜를 넣고 [검색]을 누르면 그 기간의 입력 목록이 나옵니다.</li>
          <li>고칠 줄의 <b>✔(수정)</b>을 누르면 위 입력칸으로 올라옵니다. 고친 뒤 <b>💾 수정 저장</b>을 누릅니다. 그만두려면 [수정 취소].</li>
          <li>지울 줄의 <b>✖(삭제)</b>를 누르고 확인합니다.</li></ol>
        <p class="fin-gtip">고치거나 지운 기록은 <b>누가 언제 했는지</b> 따로 남습니다. 지운 줄도 완전히 사라지지 않고 ‘지움’ 표시만 되므로 안심하셔도 됩니다.</p>

        <h3 id="g-search">5. 수입 찾아보기 — <small>6.수입검색</small></h3>
        <ul><li>기간·수입항목·입금구분·이름(ID)으로 찾습니다. 비워 두면 전체입니다.</li>
          <li><b>보기</b>에서 항목별·사람별·주별·달별·입금구분별 합계로 묶어 볼 수 있습니다.</li>
          <li><b>정렬</b>: 목록 보기일 때 1·2·3번 기준을 고릅니다(날짜·코드·이름·금액·항목·입력순, ▲/▼). 고르는 즉시 표 순서가 바뀌고, 다음에도 기억합니다. 주보에 옮길 때는 <b>1 항목 ▲ · 2 이름 ▲</b>처럼 두면 항목별로 ㄱㄴㄷ 순서가 됩니다. 인쇄·엑셀도 이 순서로 나옵니다.</li>
          <li>[엑셀실행]·[CSV]로 내려받고, [인쇄]로 뽑습니다.</li>
          <li><b>휴대폰</b>에서는 찾는 조건이 ‘이름표 | 칸’ 모양으로 정리되고, 결과 표는 <b>날짜·항목·이름·금액</b> 같은 기본 칸만 보입니다. 나머지 칸은 표 위 <b>☐ 자세히 보기</b>를 체크하면 나옵니다.</li></ul>

        <h3 id="g-out">6. 지출 입력하기 — <small>7.지출기록 및 검색</small></h3>
        <ol><li>날짜를 넣습니다. 지출은 <b>‘주’를 직접 고릅니다.</b></li>
          <li>지출항목, 지급구분(계좌이체·현금·카드·자동이체), 지급처, 금액, 비고를 넣고 <b>💾 저장</b>.</li>
          <li><b>증빙서류</b>: [📎 영수증 사진·파일 추가]로 영수증 사진이나 파일을 <b>한 건에 4개까지</b> 붙입니다. 휴대폰에서는 바로 사진을 찍어 붙일 수 있습니다.
            사진은 자동으로 줄여 저장하고, pdf·한글·엑셀 같은 파일은 512KB 이하만 됩니다. 붙인 기록은 목록에 <b>📎</b>가 보이고, 누르면 볼 수 있습니다.
            이미 저장한 기록에 붙이려면 ✔(수정)을 눌러 추가한 뒤 [수정 저장]합니다.</li>
          <li>고치기·지우기와 엑셀일괄입력은 수입과 같습니다.</li></ol>
        <p class="fin-gtip">아래 목록의 <b>조회 조건</b>(기간·항목·지급구분)도 휴대폰에서는 ‘이름표 | 칸’ 모양으로 정리됩니다. 목록은 날짜·항목·지급처·금액만 보이고, 지급구분·비고 등은 <b>☐ 자세히 보기</b>로 봅니다.</p>

        <h3 id="g-report">7. 결산서·분개장·현금출납장</h3>
        <ul><li><b>기간단위검색(결산)</b>: 회계년도와 기간을 고르고 [검색]. 예전 결산서와 같은 모양·같은 계산(이전결산누계·기간결산·결산누계·예산 대비 %·차액·전기이월·차기이월)으로 나옵니다.
            <b>[기간선택]</b>을 누르면 기간선택 창이 열립니다. 왼쪽 연도 목록에서 해를 고르고 <b>1/4분기·상반기·전체·1월~12월</b>을 누르거나, <b>오늘·이번주·당월</b>을 누릅니다. 양옆 <b>&lt; &gt;</b>는 하루·한 주·한 달씩 앞뒤로 옮깁니다. 이번주는 일요일 시작/월요일 시작을 고를 수 있습니다. 누르면 바로 검색되고, <b>☐ 계속검색</b>에 체크하면 창이 열린 채로 남아 이것저것 바꿔 볼 수 있습니다.</li>
          <li><b>결산 [인쇄]</b>: 누르면 인쇄할 모양을 고르는 창이 나옵니다. 정식 인쇄(이전결산누계 포함/빼고, 수입만, 지출만), 상황 보고서(맨 위 항목만 / 두 단계까지, 수입·지출을 한 장에), 상세 인쇄(결산서 + 기록 한 줄씩), 헌금항목별 교인목록(배우자·비고 포함 고르기), 수입내역서, 지출내역서, 월간보고서 중에서 고르고 <b>[실행]</b>을 누릅니다. <b>☐ 결재라인 숨기기</b>에 체크하면 결재란 없이 인쇄합니다. 마지막에 고른 것을 기억합니다.</li>
          <li><b>전재정보고용 출력(제직회)</b>: 제직회 재정보고 양식을 <b>모든 회계</b> 한꺼번에 만듭니다. <b>1-2월 … 11-12월</b>을 누르면 바로 나옵니다. 분기·반기·한 달·전체는 <b>[기간선택]</b>에서 고릅니다. 일반회계 수입(작년 같은 기간과 비교)·상황보고서, 일반회계 지출 내역, 다른 회계 상황보고서, 회계별 요약 순서이고 넣을 것을 고를 수 있습니다. 작년 기간은 저절로 맞춰지며 고칠 수 있습니다. 작년 칸은 <b>작년 기록이 앱에 있어야</b> 채워집니다.</li>
          <li><b>주간 재정장부(전체 인쇄)</b>: 한 주(주일~토요일)의 <b>모든 회계</b>(일반·건축·장학·선교 …)를 한 번에 인쇄합니다. 회계별 요약(지난주까지 잔액·이번 주 수입·지출·잔액) 다음에, 회계마다 수입은 항목별로 ‘헌금자 (배우자) 금액’을 세 칸씩 나란히 적고 항목 합계 옆에 <b>온라인·오프라인 합계</b>를 따로 적습니다(온라인 입금은 이름 옆 <b>✔</b>). 지출은 날짜·분류항목·금액·적요, 항목 합계, 소계·누계가 나옵니다. 회계마다 새 쪽으로 넘기지 않고 이어서 인쇄해 종이를 아낍니다. 그 주 입력을 모두 마친 뒤 주일 날짜를 넣고 [만들기] → [인쇄]. 아무 날짜를 넣어도 그 주 주일로 맞춰지고, ◀ 지난 주 / 다음 주 ▶로 옮길 수 있습니다. 결재란·배우자는 넣을지 고를 수 있습니다.</li>
          <li><b>분개장검색</b>: 날짜 순서로 수입·지출을 한 줄씩 봅니다.</li>
          <li><b>현금출납장</b>: 날짜별 들어온 돈, 나간 돈, 남은 돈(잔액)을 봅니다.</li>
          <li><b>결산 내역 보기</b>: 기간단위검색(결산)에서 이전결산누계·기간결산·결산누계 금액을 누르면 그 금액을 이루는 기록이 날짜 순으로 나옵니다. 빠진 달, 두 번 들어간 기록을 바로 찾을 수 있고, 같은 날·같은 금액·같은 내용이 두 번 있으면 빨갛게 표시합니다.</li>
          <li><b>월간주별집계표</b>: 달을 고르면 항목마다 1주~5주 합계를 봅니다. 수입 / 지출 / 수입+지출(차액 포함)을 고를 수 있습니다. 주는 입력할 때 적힌 주를 쓰고, 비어 있으면 날짜로 셉니다.</li>
          <li><b>년간월별집계표</b>: 회계연도를 고르면 항목마다 12달 합계를 봅니다. 수입 / 지출을 고를 수 있고, 인쇄는 가로 방향으로 나옵니다.</li>
          <li>모두 [인쇄]와 [엑셀 저장]이 됩니다. 결산서에는 <b>결재란</b>이 함께 나옵니다. (결재란설정에서 칸 이름을 정함)</li></ul>
        <p class="fin-gtip"><b>휴대폰에서 볼 때</b><br>
          · <b>결산</b>: 한 화면에 들어오도록 꼭 필요한 칸만 보입니다. <b>1년 전체</b>를 보면 ‘예산 · 결산누계 · 달성률’, <b>기간</b>을 골라 보면 ‘기간결산 · 결산누계 · 달성률’이 나옵니다. 항목 코드와 결재란은 화면에서만 감추고, <b>인쇄하면 원래 결산서 모양 그대로</b> 나옵니다.<br>
          · <b>분개장·현금출납장</b>: 위쪽에 <b>수입·지출·잔액</b>이 작은 카드로 먼저 보입니다. 표에서는 수입·지출 두 칸 대신 <b>금액</b> 한 칸으로 줄여, 들어온 돈은 <span class="amt-in">+파란색</span>, 나간 돈은 <span class="amt-out">−빨간색</span>으로 보입니다.<br>
          · 날짜는 ‘12.6’처럼 짧게, 항목은 맨 위 분류 이름을 빼고 짧게 보입니다. 원래 모양이 필요하면 <b>☐ 자세히 보기</b>를 체크하세요.</p>

        <h3 id="g-family">8. 가족단위검색·기부금 영수증</h3>
        <ol><li>회계년도(또는 기간)를 고르고 <b>헌금인</b>에 이름을 넣어 찾습니다.</li>
          <li>개인 / 배우자 포함 / 가족 포함 합계가 함께 나옵니다. 신앙세대주가 다르게 묶였으면 [세대주맞추기]를 씁니다.</li>
          <li><b>⚙ 증명서·인쇄 설정</b>에서 범위(개인 / 배우자포함 / 가족포함)와 <b>재정선택구분</b>을 고릅니다. ‘모든재정’은 건축회계·선교회계·특별회계까지 합칩니다. 교회에서 정한 기준대로 해마다 똑같이 고르세요.</li>
          <li>[기부금납입증명서 인쇄]를 누르면 <b>입력 창</b>이 뜹니다. <b>이 단계에서는 아직 발급되지 않습니다.</b>
            <ul><li><b>주소</b>: 교적의 세대 주소가 자동으로 들어갑니다. 이사하셨으면 그 자리에서 고치면 됩니다.</li>
              <li><b>주민등록번호</b>: 받으러 오신 분께 듣거나 전화로 여쭤 그 자리에서 넣습니다. <b>서버 어디에도 저장되지 않고</b> 창을 닫으면 지워집니다.</li>
              <li><b>단체명·고유번호·소재지·대표자</b>: [결재란설정]의 ‘기부금 영수증 단체 정보’에서 자동으로 들어갑니다.</li></ul></li>
          <li><b>[미리보기 (발급 안 함)]</b>: 실제 영수증과 똑같은 모양으로 보여 주되 ‘미리보기’ 표시가 찍힙니다. <b>발급번호도 발급 대장도 남지 않으니</b> 마음 놓고 확인하세요. 미리보기 뒤에도 입력 창이 그대로 있어 바로 발급할 수 있습니다.</li>
          <li><b>영수증 모양</b>: 교회에서 쓰던 기부금 영수증 서식(소득세법 시행규칙 별지 제45호의2)과 같은 칸·같은 자리로 인쇄됩니다. 로고와 주소가 미리 인쇄된 <b>교회 양식지</b>에 넣고 인쇄하면 로고(위)와 주소(아래) 사이에 맞게 찍힙니다. 인쇄 창에서 <b>A4 · 배율 100%(기본값) · 머리글/바닥글 끄기</b>로 하세요. 칸이 조금 어긋나면 입력 창의 <b>인쇄 위치</b>(아래로·오른쪽으로 mm)를 고쳐 [미리보기]로 맞춰 보세요. 고친 값은 그 기기에 기억됩니다. 유형·코드(교회헌금·41)와 적요(십일조와 기타헌금)도 입력 창에서 바꿀 수 있습니다.</li>
          <li><b>[발급하고 인쇄]</b>: 이때 <b>일련번호(예: 2026-001)가 정해지고</b> 발급 대장에 남은 뒤 영수증이 인쇄됩니다. 발급 대장의 번호는 지울 수 없고, 잘못 발급한 것은 ${badge('재정부장')}이 <b>폐기</b>만 할 수 있습니다(번호는 그대로 차지).</li>
          <li>[인쇄](검은 단추)는 영수증이 아니라 <b>헌금 내역표</b>입니다. 금액을 맞춰 보거나 영수증 뒤에 붙여 드릴 때 씁니다. 발급번호는 생기지 않습니다.</li></ol>
        <p class="fin-gtip"><b>처음 한 번 해 둘 일</b> ${badge('재정부장')}<br>
          · [결재란설정] 맨 아래 <b>‘기부금 영수증 단체 정보’</b>에 단체명·고유번호·소재지·대표자·<b>근거법령</b>을 지금 쓰시는 영수증과 똑같이 넣고 [단체 정보 저장]을 누릅니다.<br>
          · 소재지는 교적 설정의 ‘교회 주소’로 처음 한 번 자동으로 채워집니다. 근거법령은 자동으로 들어가지 않으니 꼭 넣어 주세요.<br>
          · <b>시험 기간에는 [미리보기]까지만</b> 써 보세요. [발급하고 인쇄]로 만든 번호는 정식 운용 뒤에도 남습니다.</p>
        <p class="fin-gtip"><b>휴대폰에서 볼 때</b><br>
          · 비고·재정선택구분·인쇄조건 같은 설정은 <b>⚙ 증명서·인쇄 설정</b> 줄 안에 접혀 있습니다. 오른쪽에 지금 설정(예: 가족포함 · 모든재정 · 일반)이 요약되어 보이고, 누르면 펼쳐집니다.<br>
          · [검색] 단추가 맨 위 한 줄에 크게, 나머지 단추는 두 개씩 나란히 놓입니다.<br>
          · 개인 / 배우자 포함 / 가족 포함 합계는 세 칸 카드로 한눈에 보입니다. 아래 표는 기본 칸만 보입니다.</p>

        <h3 id="g-req">8-1. 기부금증명서 신청함 — <small>기부금증명서 신청함</small></h3>
        <p>성도님이 교인앱의 <b>「기부금 영수증 신청」</b>(12월~2월에만 보임)으로 신청하면 여기에 모입니다. 메뉴 옆 <b>빨간 숫자</b>가 아직 처리하지 않은 새 신청 수입니다.</p>
        <ol><li>신청함을 열면 신청일·이름·연락처·연도·범위(본인 / 가족 합산)·받는 방법·남긴 말이 보입니다. 연락처를 누르면 휴대폰에서 바로 전화가 걸립니다.</li>
          <li><b>[발급하러 가기]</b>를 누르면 가족단위검색이 <b>이름·연도(1월 1일~12월 31일)·가족포함 여부가 채워진 채</b> 열리고, 맨 위에 주황색 <b>‘신청 처리 중’</b> 띠가 보입니다.</li>
          <li>헌금 내역을 확인하고 [기부금납입증명서 인쇄] → 주민등록번호 넣기 → (필요하면 [미리보기]) → <b>[발급하고 인쇄]</b>.</li>
          <li>발급하면 그 신청이 저절로 <b>발급완료 + 발급번호</b>로 바뀌고 메뉴 옆 숫자가 하나 줄어듭니다. 발급하지 않으려면 띠의 [신청 연결 풀기]를 누릅니다.</li></ol>
        <ul><li><b>[+ 직접 접수 (전화·대면)]</b>: 전화나 대면으로 받은 신청도 같은 목록에 적어 둘 수 있습니다. 휴대폰 번호는 없어도 됩니다. 적지 않고 가족단위검색에서 바로 발급해도 됩니다.</li>
          <li><b>[보류]</b>: 확인할 것이 있을 때. 보류한 신청은 빨간 숫자에서 빠집니다. [보류 풀기]로 되돌립니다.</li>
          <li><b>[발급완료 표시]</b>: 신청함을 거치지 않고 따로 발급했을 때 손으로 완료 처리합니다(발급번호는 적어도 되고 비워도 됩니다).</li>
          <li><b>[지우기]</b>: 잘못 들어온 신청을 지웁니다. 이미 발급한 영수증 기록은 그대로 남습니다.</li>
          <li>신청서에는 <b>주민등록번호·주소를 받지 않습니다.</b> 발급완료 뒤 1년이 지난 신청은 신청함을 열 때 저절로 지워집니다.</li></ul>

        <h3 id="g-match">8-2. 전체 합계와 개인 헌금 맞춰 보기 — <small>전체·개인 대조</small></h3>
        <ol><li>왼쪽 위 <b>재정종류</b>를 고르고 [# 관리 → 전체·개인 대조]를 엽니다. 회계마다 따로 봅니다.</li>
          <li><b>기간</b>을 넣습니다. 디모데와 비교할 때는 디모데에서 파일을 받은 기간과 <b>끝나는 날까지 똑같이</b> 넣습니다.</li>
          <li>디모데와 함께 쓰는 동안에는 그 회계의 <b>결산서와 상세 결산</b> 엑셀을 함께 고릅니다. 우리 앱만 쓸 때는 비워 둡니다.</li>
          <li><b>[대조하기]</b>를 누릅니다. ✔는 맞음, ✘는 다름, ☞는 확인해 볼 것입니다. 보기만 하고 아무것도 바꾸지 않습니다.</li></ol>
        <p class="fin-gtip"><b>파일이 없을 때 알 수 있는 것</b><br>
          · 결산서 합계와 기록 합계가 같은지, 이름만 적혀 <b>영수증에서 빠질 수 있는 헌금</b>이 있는지 나옵니다.<br>
          · <b>잘못 입력한 금액이나 이름은 잡지 못합니다.</b> 그래서 매주 수입 합계를 실제로 센 헌금·온라인 입금액과 맞추고, 입력하지 않은 다른 분이 봉투와 이름을 맞춰 보시길 권합니다. 매달 결산서의 차기이월도 통장 잔액과 맞춰 보세요.</p>
        <p class="fin-gtip"><b>주의</b><br>
          · 디모데의 2027년 파일은 <b>여기에만</b> 넣습니다. [옛 자료 가져오기]에 넣으면 직접 넣은 기록과 겹쳐 두 배가 됩니다.<br>
          · ☞ 이름이 같은 교인에게 헌금을 연결할 때, 디모데와 함께 쓰는 동안에는 <b>디모데에서도 똑같이</b> 고칩니다.</p>

        <h3 id="g-noid">9. 교인이 아닌 분의 헌금 (무아이디 0번)</h3>
        <ul><li>이름을 찾았는데 목록에 없으면, 목록 아래 <b>[무아이디(0번)로 이름만 적기]</b>를 누릅니다. 이름만 적힌 채로 저장됩니다.</li>
          <li>나중에 그분이 교인으로 등록되면, 교적에서 ID가 자동으로 붙습니다. 그 뒤 가족단위검색에서 <b>‘보류(무ID)’</b> 또는 <b>[무ID검색]</b>으로 그 이름의 기록을 찾아 새 ID로 고쳐 주면 됩니다.</li></ul>

        <h3 id="g-year">10. 1년에 한 번 하는 설정 ${badge('재정부장')}</h3>
        <ul><li><b>1.결산월설정</b>: 회계년도가 끝나는 달 (보통 12월). 회계를 새로 만들거나 이름을 바꾸는 것도 여기서 합니다.</li>
          <li><b>2.수입항목설정 / 3.지출항목설정</b>: 항목을 더하고, 이름을 바꾸고, ▲▼로 순서를 옮깁니다. 이미 쓴 항목은 지우지 말고 이름만 바꾸세요.</li>
          <li><b>4.예산</b>: 항목마다 예산을 넣습니다. 전기이월(지난해에서 넘어온 돈)도 여기서 넣습니다. [지난해 결산으로 계산]을 누르면 지난해 차기이월 금액이 전기이월 칸에 들어갑니다.<br>
            · 예산은 <b>맨 아래 항목</b>에 넣습니다. 위 항목(소계)은 아래 항목의 합이 <b>자동으로 더해집니다.</b> (예: 감사헌금 안의 여러 감사 항목에 넣으면 ‘감사헌금’ 합계가 저절로 나옴)<br>
            · <b>휴대폰</b>에서는 위쪽 <b>[수입 예산] [지출 예산]</b> 탭으로 나눠 봅니다. 탭마다 합계가 보이고, 그 아래에 전기이월과 ‘수입·지출 예산이 맞는지’가 한 줄로 나옵니다. <b>저장</b> 단추는 화면 맨 아래에 늘 붙어 있어 스크롤을 내리다가도 바로 누를 수 있습니다.</li>
          <li>새 해가 되면 지난해 항목표가 그대로 복사되어 시작됩니다. 새해에 할 일은 바로 아래 <b>11번</b>을 보세요.</li></ul>

        <h3 id="g-newyear">11. 새해 시작할 때 <small>(새 회계년도 시작할 때)</small> ${badge('재정부장')}</h3>
        <p>그해 <b>마지막 주일 다음 날(월요일)</b>부터 재정부장·담임목사 화면에 <b>[새 회계연도 준비]</b> 창이 뜹니다. [실행]을 누르면 <b>모든 회계</b>의 지난해 항목표와 차기이월이 새해로 넘어갑니다. 창을 닫아도 마칠 때까지 왼쪽 위에 빨간 <b>[새해 준비하기]</b> 단추가 남아 있습니다.<br><b>다시 써야 하는 것은 하나도 없습니다.</b></p>
        <table class="fin-list fin-gtable fin-gsteps"><thead><tr><th>순서</th><th>할 일</th><th>어디서</th></tr></thead><tbody>
          <tr><td>1</td><td class="left"><b>지난해 마무리</b>: 12월 마지막 주일 헌금·12월 지출 중 아직 안 넣은 것만 마저 넣고, 통장 잔액과 결산서 차기이월이 맞는지 회계마다 확인 (이미 넣은 것은 그대로 둠)</td><td class="left">기간단위검색(결산)</td></tr>
          <tr><td>2</td><td class="left"><b>지난해 결산서 뽑기</b>: 회계년도를 지난해로 두고 [검색] → [인쇄]·[엑셀 저장] (공동의회·감사 자료)</td><td class="left">기간단위검색(결산)</td></tr>
          <tr><td>3</td><td class="left"><b>새 회계연도 준비</b>: ‘지난해 입력을 모두 마쳤고’에 체크 → [다음: 금액 확인하기] → 회계마다 금액이 결산서 차기이월과 같은지 보고 <b>[실행]</b></td><td class="left">저절로 뜨는 창 (왼쪽 빨간 단추)</td></tr>
          <tr><td>4</td><td class="left"><b>새해 항목 훑어보기</b>: 새로 생긴 항목만 더하고, 없앨 항목은 그대로 두면 됩니다 (손댈 것이 없으면 건너뜀)</td><td class="left">2.수입항목설정 · 3.지출항목설정</td></tr>
          <tr><td>5</td><td class="left"><b>새해 예산 입력</b>: 재정종류를 바꿔 가며 회계마다</td><td class="left">4.예산</td></tr>
          <tr><td>6</td><td class="left">지난해 기부금 영수증 발급 (연말정산 때 요청이 몰림)</td><td class="left">가족단위검색(기부금증명서)</td></tr>
          <tr><td>7</td><td class="left">재정부 사람이 바뀌었으면 권한 정리</td><td class="left">사용자 권한 관리</td></tr>
        </tbody></table>
        <p class="fin-gtip"><b>꼭 기억하세요</b><br>
          · <b>전기이월은 [실행]을 누른 그 순간의 금액으로 저장됩니다.</b> 그 뒤에 지난해 기록을 고치거나 더 넣었다면, 4.예산에서 회계연도를 새해로 고르고 <b>[새 회계연도 준비]</b>를 눌러 한 번 더 실행해 주세요. 그러지 않으면 새해 결산서의 전기이월이 틀어집니다.<br>
          · 그래서 3번은 <b>1번 마무리가 끝난 뒤</b>에 하세요. 창이 떠 있어도 남은 헌금·지출은 평소처럼 넣으면 됩니다.<br>
          · 마지막 주일에 입력이 다 끝났으면 월요일을 기다리지 않고 <b>4.예산</b>에서 회계연도를 새해로 고른 뒤 <b>[새 회계연도 준비]</b>를 눌러 바로 할 수 있습니다.<br>
          · 지난해 기록과 새해에 이미 넣은 예산·기록은 지워지지 않습니다. 새해에 이미 예산이나 기록이 있는 회계, 한 번 실행한 회계는 항목표도 그대로 둡니다.<br>
          · 새해에 바꿀 항목이 있으면 [실행]한 뒤 4번에서 고치세요. 새해 항목표를 <b>먼저 고쳐 두었다면</b> 창에서 ‘항목표를 똑같이 적용합니다’의 <b>체크를 지우고</b> 실행하세요.<br>
          · 빨간 글씨 ‘지금 ○○’은 새해 전기이월에 이미 다른 금액이 들어 있다는 뜻입니다. 체크하고 실행한 회계만 바뀝니다.</p>

        <h3 id="g-users">12. 사용자 권한 관리 ${badge('담임목사')}</h3>
        <p>설정 → <b>사용자 관리</b> (또는 재정 왼쪽 메뉴 → <b>사용자 권한 관리</b>)에서 합니다.</p>
        <ol><li><b>교인 이름</b>에 이름을 치면 아래에 교인 단추가 뜹니다. 그 단추를 눌러 교인을 고릅니다. (‘교인 연결됨’이 보이면 됨)</li>
          <li><b>로그인 방법</b>을 고릅니다.<br>
            · <b>아이디·비밀번호</b>: 아이디는 이름으로 자동으로 채워집니다. (같은 이름이 있으면 ‘김재원2’처럼) 처음 비밀번호도 자동으로 만들어지며, [새로 만들기]로 바꿀 수 있습니다.<br>
            · <b>구글 계정</b>: 그분의 구글 이메일(gmail)을 넣습니다.</li>
          <li><b>권한</b>을 고릅니다.
            <table class="fin-list fin-gtable"><thead><tr><th>맡은 일</th><th>교적 권한</th><th>재정 권한</th></tr></thead><tbody>
              <tr><td>재정부 회계</td><td>없음</td><td>회계</td></tr><tr><td>재정부장</td><td>없음</td><td>재정부장</td></tr>
              <tr><td>교역자</td><td>교역자</td><td>회계 또는 재정부장 (재정을 안 보면 없음)</td></tr></tbody></table></li>
          <li><b>[아이디 만들고 저장]</b>을 누릅니다. 그 순간 아이디가 만들어지고, 화면 위에 초록 테두리로 <b>알림 글</b>(주소·아이디·처음 비밀번호)이 나옵니다.</li>
          <li><b>[알림 글 복사]</b>를 눌러 카카오톡으로 그분께 보냅니다. <b>이 화면을 벗어나면 비밀번호는 다시 볼 수 없으니</b> 꼭 먼저 보내세요.</li></ol>
        <ul><li>권한을 바꾸려면 아래 목록에서 [수정] → 고친 뒤 [고친 대로 저장].</li>
          <li>그만두신 분은 [수정] → <b>사용</b> 체크를 끄고 저장. 바로 못 들어오며, 입력한 기록은 그대로 남습니다.</li>
          <li><b>비밀번호를 잊으셨을 때</b>: 담임목사도 남의 비밀번호를 바꿀 수 없습니다. 옛 아이디의 사용을 끄고, 새 아이디(예: 김재원2)를 만들어 드리세요.</li></ul>

        <h3 id="g-phone">13. 휴대폰·테마·로그아웃</h3>
        <ul><li><b>휴대폰 홈 화면에 추가</b> 메뉴의 안내대로 하면 앱처럼 아이콘이 생깁니다.</li>
          <li><b>화면 테마</b>에서 메뉴·단추 색을 6가지 중에 고릅니다. (이 기기에만 적용)</li>
          <li><b>새탭에서 열기</b>로 화면을 두 개 띄워 하나는 입력, 하나는 검색에 쓸 수 있습니다.</li>
          <li>왼쪽 위 <b>로그아웃</b>. 공용 컴퓨터에서는 꼭 누르세요.</li></ul>
        <h4>휴대폰에서 볼 때 달라지는 점</h4>
        <p>휴대폰은 화면이 좁아서, <b>PC와 똑같이 보이기보다 한눈에 들어오도록</b> 정리해서 보여 줍니다. 자료는 똑같습니다.</p>
        <table class="fin-list fin-gtable"><thead><tr><th>무엇이</th><th>휴대폰에서는</th></tr></thead><tbody>
          <tr><td>메뉴</td><td>맨 위 <b>☰ 단추</b> 안에 접혀 있음. 단추에 지금 화면 이름이 적혀 있음</td></tr>
          <tr><td>입력칸</td><td>‘이름표 | 칸’ 모양으로 위에서 아래로 정리. 단추들은 양쪽 끝이 맞게 정렬</td></tr>
          <tr><td>목록 표</td><td>날짜·항목·이름·금액 같은 <b>기본 칸만</b> 보임. No.·코드·ID·비고처럼 몰라도 되는 칸은 감춤</td></tr>
          <tr><td>☐ 자세히 보기</td><td>표 위에 있는 체크. 켜면 감춘 칸까지 모두 보임. <b>한 번 켜면 다른 표에도 그대로</b> 적용되고, 다음에 열어도 기억함</td></tr>
          <tr><td>날짜·항목 이름</td><td>‘2026-12-06’ → ‘12.6’, ‘감사헌금 &gt; 추수감사’ → ‘추수감사’처럼 짧게</td></tr>
          <tr><td>합계·요약</td><td>작은 카드 모양으로 표 위에 먼저 보임</td></tr>
          <tr><td>인쇄·엑셀</td><td>휴대폰에서 눌러도 <b>모든 칸이 다 들어간 원래 모양</b>으로 나옴</td></tr>
        </tbody></table>
        <p class="fin-gtip">‘새탭에서 열기’처럼 PC에서만 쓸모 있는 단추는 휴대폰에서 보이지 않습니다.</p>

        <h3 id="g-faq">14. 자주 묻는 질문</h3>
        <dl class="fin-gfaq">
          <dt>Q. 아이디나 비밀번호가 맞지 않는다고 나와요.</dt><dd>아이디는 띄어쓰기 없이 받은 그대로(한글이면 한글로) 넣습니다. 여러 번 틀리면 몇 분간 막히니 잠시 뒤 다시 하세요. 그래도 안 되면 담임목사님께 새 아이디를 받으세요.</dd>
          <dt>Q. ‘허락되어 있지 않습니다’라고 나와요.</dt><dd>권한이 아직 없거나 사용이 중지된 계정입니다. 담임목사님께 말씀해 주세요.</dd>
          <dt>Q. 디모데처럼 [기간결산]을 따로 눌러야 숫자가 맞나요?</dt><dd>아닙니다. 새 프로그램에는 결산 계산 단추가 따로 없습니다. <b>기간단위검색(결산)</b>에서 기간을 고르고 <b>[검색]</b>을 누르는 순간, 서버에 있는 기록으로 바로 계산합니다. 방금 넣은 헌금·지출도 바로 들어갑니다. 결산서가 필요하면 [검색] 뒤 <b>[인쇄]</b>만 누르면 결재란까지 붙어 나옵니다.</dd>
          <dt>Q. 사람을 찾았는데 안 나와요.</dt><dd>성이나 이름 일부만 쳐 보세요. 그래도 없으면 교인 등록이 안 된 분이니 ‘무아이디(0번)로 이름만 적기’를 씁니다.</dd>
          <dt>Q. 다른 회계에 잘못 넣었어요.</dt><dd>그 회계를 ‘재정종류’에서 고른 뒤 그 줄을 ✖로 지우고, 맞는 회계로 바꿔 다시 넣습니다.</dd>
          <dt>Q. 인터넷이 잠깐 끊겼는데 저장됐나요?</dt><dd>목록에 보이면 저장된 것입니다. 연결이 돌아오면 서버에 자동으로 올라갑니다. 걱정되면 화면을 새로고침해서 목록을 확인하세요.</dd>
          <dt>Q. 시험 운용 중에 넣은 자료를 옛 프로그램의 최종 자료로 통째로 바꾸고 싶어요. ${badge('담임목사')}</dt><dd><b>시험 운용 기간에만</b> 되는 일입니다. 재정종류를 고르고 <b>옛 자료 가져오기</b> 맨 위 빨간 상자에서 연도를 골라 <b>[이 해 기록 비우기]</b> → ‘비우기’라고 적고 확인 → 그 해 파일들을 다시 넣습니다. 회계마다 한 번씩 하고, 오후 5시 이후에 하면 좋습니다.
            모두 맞춘 뒤 <b>[정식 운용 시작]</b>을 누르면 이 기능은 영구히 사라집니다. 그 뒤로는 새 프로그램에만 입력하므로 다시 넣을 일이 없습니다.</dd>
          <dt>Q. 휴대폰에서 코드·비고·입금구분이 안 보여요.</dt><dd>한눈에 보이도록 기본 칸만 보여 주기 때문입니다. 표 위 <b>☐ 자세히 보기</b>를 체크하면 모두 나옵니다. 인쇄와 엑셀에는 처음부터 모든 칸이 들어 있습니다.</dd>
          <dt>Q. 휴대폰에서 메뉴가 안 보여요.</dt><dd>맨 위 <b>☰ 단추</b>(지금 화면 이름이 적힌 단추)를 누르면 펼쳐집니다.</dd>
          <dt>Q. 예산에서 ‘감사헌금’ 같은 위 항목에는 왜 금액을 못 넣나요?</dt><dd>위 항목은 아래 항목들의 합계 칸이라 자동으로 더해집니다. 그 안의 맨 아래 항목에 나눠 넣으세요.</dd>
          <dt>Q. 기부금 영수증의 주소가 비어 있어요.</dt><dd>교적에서 그 세대에 주소가 없거나, 재정용 교인 명단이 오래된 경우입니다. 교적의 세대 정보에 주소를 넣으면 명단도 함께 고쳐집니다. 그래도 비어 있으면 담임목사님께 교적 설정의 [재정용 명단 일괄 생성]을 부탁하세요. 급하면 입력 창에서 직접 넣어도 됩니다.</dd>
          <dt>Q. 영수증 모양만 미리 보고 싶어요.</dt><dd>[기부금납입증명서 인쇄] → <b>[미리보기 (발급 안 함)]</b>. 발급번호가 생기지 않습니다.</dd>
          <dt>Q. 신청함 숫자가 안 줄어요.</dt><dd>신청함의 [발급하러 가기]로 들어가 발급해야 저절로 줄어듭니다. 따로 발급했다면 그 신청의 [발급완료 표시]를 누르세요. [미리보기]만 하면 줄지 않는 것이 맞습니다.</dd>
          <dt>Q. 화면이 이상하거나 새 기능이 안 보여요.</dt><dd>새로고침(PC는 Ctrl+Shift+R)을 해 보세요.</dd>
        </dl>
      </div>${footer()}`;
    $$('[data-gto]', m).forEach(a => a.addEventListener('click', e => { e.preventDefault(); const t = document.getElementById(a.dataset.gto); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }));
    $('[data-gprint]', m).addEventListener('click', () => window.print());
  }

  /* ---------- 보안 점검: 교적 원본이 정말 막혀 있는지 직접 읽어 봄 ---------- */
  async function viewSecurity(m) {
    const fin = !O.onBack;      // 재정만 쓰는 계정
    m.innerHTML = `${title('보안 점검')}
      <div class="fin-note">※ 이 계정으로 교적 원본을 <b>실제로 읽어 봅니다</b>. 재정부 계정이라면 모두 <b>막힘</b>이어야 정상입니다.
        ${fin ? '' : '<br>지금은 교역자 계정이라 교적이 열려 있는 것이 정상입니다. 재정부 시험 계정으로 로그인해서 점검해 주세요.'}</div>
      <div class="fin-actions"><button class="fb fb-red fb-big" data-run>점검 시작</button></div>
      <div data-out></div>${footer()}`;
    $('[data-run]', m).addEventListener('click', async () => {
      const { F, db } = await fs();
      const tests = [
        ['교인 명단 (members)', () => F.getDocs(F.collection(db, 'members')), true],
        ['교인 한 분 (members/…)', () => F.getDoc(F.doc(db, 'members', 'zz-test')), true],
        ['세대·주소 (households)', () => F.getDocs(F.collection(db, 'members', '_gyojeok', 'households')), true],
        ['심방 (visits)', () => F.getDocs(F.collection(db, 'members', '_gyojeok', 'visits')), true],
        ['메모 (notes)', () => F.getDocs(F.collection(db, 'members', '_gyojeok', 'notes')), true],
        ['교적 설정·관리자 (config)', () => F.getDoc(F.doc(db, 'members', '_gyojeok', 'config', 'owner')), true],
        ['교인 앱 사본 목록 (memberCards)', () => F.getDocs(F.collection(db, 'memberCards'))],
        ['다른 앱 자료 (users)', () => F.getDocs(F.collection(db, 'users'))]
      ];
      const out = $('[data-out]', m);
      out.innerHTML = '<div class="fin-panel">점검 중…</div>';
      const rows = [];
      let open = 0, gyoOpen = 0;
      for (const [name, fn, gyo] of tests) {
        let ok;
        try { await fn(); ok = false; } catch (e) { ok = denied(e); }
        if (!ok) { if (!fin && gyo) gyoOpen++; else open++; }
        // 교역자 계정은 교적(members 아래)이 열려 있어야 정상 → 초록 '읽힘 (정상)'
        const res = ok ? ['fin-ok', '막힘 ✔'] : !fin && gyo ? ['fin-ok', '읽힘 ✔ (정상)'] : ['fin-bad', '읽힘 ✘'];
        rows.push(`<tr><td>${esc(name)}</td><td class="${res[0]}">${res[1]}</td></tr>`);
      }
      let dirOk = false;
      try { await F.getDocs(F.collection(db, 'financeDirectory')); dirOk = true; } catch (e) { dirOk = false; }
      rows.push(`<tr><td>재정용 교인 명단 (financeDirectory)</td><td class="${dirOk ? 'fin-ok' : 'fin-bad'}">${dirOk ? '읽힘 ✔ (정상)' : '막힘 ✘'}</td></tr>`);
      out.innerHTML = `<div class="fin-panel ${open ? 'fin-err' : ''}"><b>${fin ? (open === 0 ? '교적 원본은 모두 막혀 있습니다.' : `주의: 교적 원본 ${open}곳이 이 계정에 열려 있습니다. 규칙을 확인해 주세요.`) : open ? `주의: 교역자 계정에도 열리면 안 되는 곳 ${open}곳이 열려 있습니다. 규칙을 확인해 주세요.` : `교역자 계정이라 교적 ${gyoOpen}곳이 열려 있습니다 (정상). 나머지는 막혀 있습니다.`}</b></div>
        <table class="fin-list fin-sec"><thead><tr><th>읽어 본 곳</th><th>결과</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
    });
  }


  /* ====================== 전체·개인 대조 ======================
   * 읽기만 함(아무것도 저장하지 않음). 한 회계·한 회계연도 안의 기간을 봄
   *  ① 새 앱 안에서: 결산서 합계 = 기록 합계인지, 개인 내역에 안 잡히는 헌금(이름만 적힌 것, 교적에 없는 분)이 있는지
   *  ② 디모데 파일을 넣으면: 결산서는 항목마다, 수입 목록은 날짜·사람·항목·금액을 한 줄씩 맞춰 봄 */
  async function readOldFiles(files) {
    const out = [], seen = new Set();
    for (const f of files) {
      const buf = new Uint8Array(await f.arrayBuffer());
      let text = new TextDecoder('utf-8').decode(buf);
      if ((text.match(/\ufffd/g) || []).length > 2) { try { text = new TextDecoder('euc-kr').decode(buf); } catch (x) { /* 그대로 */ } }
      if (seen.has(text)) continue;                                                 // 같은 파일을 두 번 고른 경우
      seen.add(text); out.push(parseOld(text, f.name));
    }
    return out;
  }
  async function viewMatch(m) {
    const [fa, fb] = fyRange(fyOf(today()));
    const s = st.match = st.match || { from: fa, to: fb };
    m.innerHTML = `${title('전체·개인 대조')}
      <div class="fin-note">※ <b>${esc(bookName(st.book))}</b>의 결산 합계와 개인 헌금 내역이 맞는지 봅니다. 보기만 하고 <b>아무것도 바꾸지 않습니다.</b> (왼쪽 위 재정종류를 먼저 맞춰 주세요)<br>
        디모데 엑셀을 넣으면 두 프로그램을 비교합니다. <b>결산서</b>를 넣으면 항목마다, <b>5.수입(헌금)기록 목록</b>이나 <b>상세 결산</b>을 넣으면 헌금을 한 분, 한 줄씩 비교합니다. 디모데에서 <b>같은 기간</b>으로 받은 파일이어야 합니다.</div>
      <table class="fin-form"><tr><th>기간</th><td><input class="fi fi-date" data-from value="${compact(s.from)}"> ~ <input class="fi fi-date" data-to value="${compact(s.to)}"></td></tr>
        <tr><th>디모데 파일</th><td><input type="file" accept=".xls,.html,.htm" multiple data-files> <span class="fin-muted">없으면 새 앱 안에서만 봅니다</span></td></tr></table>
      <div class="fin-actions"><button class="fb fb-red fb-big" data-go2>대조하기</button></div><div data-out></div>${footer()}`;
    const out = $('[data-out]', m);
    $('[data-go2]', m).addEventListener('click', async () => {
      const a = parseDay($('[data-from]', m).value), b = parseDay($('[data-to]', m).value);
      if (!a || !b || a > b) return toast('기간을 확인해 주세요 (예: 20270101 ~ 20270131)');
      if (fyOf(a) !== fyOf(b)) return toast('한 회계연도 안의 기간으로 넣어 주세요');
      s.from = a; s.to = b;
      busy(true); out.innerHTML = '';
      try {
        await loadPeople();
        const parsed = await readOldFiles(Array.from($('[data-files]', m).files || []));
        delete st.years[st.book + '/' + fyOf(a)];                                     // 다른 분이 항목을 고쳤을 수 있으니 새로 읽음
        const R = await buildReport(st.book, fyOf(a), a, b);
        out.innerHTML = matchInside(R) + await matchFiles(R, parsed);
      } catch (e) { out.innerHTML = `<div class="fin-panel fin-err">${esc(e.message)}</div>`; } finally { busy(false); }
    });
  }
  const mSum = l => l.reduce((t, e) => t + (Number(e.amount) || 0), 0);
  const mTable = (head, rows) => `<div class="fin-aggwrap"><table class="fin-list fin-entries" data-nobar="1"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.slice(0, 300).join('')}</tbody></table></div>${rows.length > 300 ? `<p class="fin-muted">모두 ${won(rows.length)}줄 가운데 300줄만 보입니다.</p>` : ''}`;
  const mNote = html => `<div class="fin-panel" style="text-align:left"><b>☞ 확인해 볼 것</b> ${html}</div>`;
  const mBox = (ok, html) => `<div class="fin-panel ${ok ? '' : 'fin-err'}" style="text-align:left">${ok ? '<b class="fin-ok">✔</b>' : '<b class="fin-bad">✘</b>'} ${html}</div>`;
  function matchInside(R) {
    const cur = R.list.filter(e => e.date >= R.from && e.date <= R.to), kind = k => cur.filter(e => (e.kind || 'in') === k), ins = kind('in');
    let h = '<h3 class="fin-sub">1. 새 앱 안에서</h3>';
    [['in', '수입', R.inc], ['out', '지출', R.exp]].forEach(([k, n, side]) => {
      const all = mSum(kind(k)), rep = side.sub.C, codes = new Set(side.items.map(i => i.code)), lost = kind(k).filter(e => !codes.has(e.code));
      h += mBox(all === rep, `${n}: 결산서 합계 <b>${won(rep)}</b>원 · 기록을 모두 더한 금액 <b>${won(all)}</b>원${all === rep ? '' : ` · 차이 <b>${won(all - rep)}</b>원. ${lost.length ? '아래 기록의 항목이 항목표에 없어서 결산에서 빠졌습니다. 항목을 다시 만들거나 기록의 항목을 고쳐 주세요.' : '항목표의 단계가 건너뛴 곳이 있는지 봐 주세요.'}`}`);
      if (lost.length) h += mTable(['날짜', '코드', '항목', k === 'in' ? '이름' : '지급처', '금액'], lost.map(e => `<tr><td>${compact(e.date)}</td><td>${esc(e.code)}</td><td class="left">${esc(e.itemName || '')}</td><td>${esc(k === 'in' ? whoOf(e).name : e.payee || '')}</td><td class="num">${won(e.amount)}</td></tr>`));
    });
    const linked = ins.filter(e => e.memberId && memberById(e.memberId)), gone = ins.filter(e => e.memberId && !memberById(e.memberId));
    const donor = ins.filter(e => !e.memberId && e.donorId), text = ins.filter(e => !e.memberId && !e.donorId);
    const names = new Map(); (st.dir || []).forEach(p => names.set(norm(p.name), (names.get(norm(p.name)) || 0) + 1));
    h += `<h3 class="fin-sub">개인 내역에 잡힌 헌금</h3>${mTable(['헌금', '건수', '금액', '개인 영수증'], [
      ['교인에게 연결됨', linked, '나옴'], ['교인 외 (등록)', donor, '나옴'], ['이름만 적힘 (무ID)', text, '<b>무ID</b>로 나옴'], ['교적에서 지워진 분', gone, '<b>안 나옴</b>']
    ].map(([n, l, r]) => `<tr><td class="left">${n}</td><td>${won(l.length)}</td><td class="num">${won(mSum(l))}</td><td>${l.length ? r : ''}</td></tr>`).concat(`<tr class="total"><td class="left">합 계</td><td>${won(ins.length)}</td><td class="num">${won(mSum(ins))}</td><td></td></tr>`))}`;
    const same = [...text.filter(e => names.has(norm(e.nameText))).reduce((g, e) => { const k = norm(e.nameText), x = g.get(k) || { name: e.nameText, n: 0, sum: 0, who: names.get(k) }; x.n++; x.sum += Number(e.amount) || 0; return g.set(k, x); }, new Map()).values()].sort((x, y) => y.sum - x.sum);
    h += same.length ? mNote(`계산 오류가 아닙니다. 교인 번호 없이 이름만 적힌 헌금 가운데 <b>교인과 이름이 같은 분이 ${same.length}명</b> 있습니다. 그분의 헌금이면 영수증에서 빠지니 [가족단위검색]의 [무ID검색]으로 연결할 수 있습니다. 이름만 같은 다른 분일 수도 있으니 먼저 확인하고, 디모데와 함께 쓰는 동안에는 디모데에서도 똑같이 고쳐 주세요.`) : mBox(true, '이름만 적힌 기록 가운데 교인과 이름이 같은 분은 없습니다.');
    if (same.length) h += mTable(['이름', '건수', '금액', '같은 이름의 교인'], same.map(x => `<tr><td>${esc(x.name)}</td><td>${x.n}</td><td class="num">${won(x.sum)}</td><td>${x.who}명</td></tr>`));
    if (gone.length) h += mBox(false, '교적에서 지워진 분의 헌금') + mTable(['날짜', '항목', '금액'], gone.map(e => `<tr><td>${compact(e.date)}</td><td class="left">${esc(e.itemName || e.code)}</td><td class="num">${won(e.amount)}</td></tr>`));
    return h;
  }
  // 다른 회계의 파일인지: 파일의 항목 절반 이상이 이 회계에 없으면, 가장 많이 맞는 회계를 찾음
  async function wrongBook(f, fy) {
    const rate = yr => {
      const codes = new Set(((yr && yr.items) || []).map(i => i.code)), paths = new Set([...fullPaths(yr, 'in').keys()]);
      itemsOf(yr, 'in').forEach(i => paths.add(norm(itemPath(yr, i.code))));
      const hit = f.items.length ? f.items.map(i => codes.has(i.code)) : f.incList.length ? f.incList.map(r => codes.has(r.code)) : f.inc.map(r => paths.has(norm(r.path)));
      return hit.length ? hit.filter(Boolean).length / hit.length : 1;
    };
    if (rate(st.years[st.book + '/' + fy]) >= 0.5) return null;
    let best = { r: 0.5, name: '' };
    for (const b of st.books) if (b.id !== st.book) { const r = rate(await loadYear(b.id, fy).catch(() => null)); if (r > best.r) best = { r, name: bookName(b.id) }; }
    return best;
  }
  async function matchFiles(R, parsed) {
    if (!parsed.length) return '';
    const yr = st.years[st.book + '/' + R.fy];
    let h = '<h3 class="fin-sub">2. 디모데와 비교</h3>';
    const fit = [];
    for (const f of parsed) {
      const w = await wrongBook(f, R.fy);
      if (!w) { fit.push(f); continue; }
      h += mNote(`<b>${esc(f.name)}</b>은(는) ${w.name ? `<b>${esc(w.name)}</b> 파일로 보입니다` : '이 회계의 파일이 아닌 것 같습니다'}. 지금 재정종류가 <b>${esc(bookName(st.book))}</b>여서 비교하지 않았습니다. 왼쪽 위 재정종류를 ${w.name ? esc(w.name) + '로 ' : '파일과 똑같이 '}바꾸고 다시 [대조하기]를 눌러 주세요.`);
    }
    parsed = fit;
    parsed.forEach(f => { if (!f.items.length && !f.incList.length && !f.inc.length) h += mBox(false, `<b>${esc(f.name)}</b>: 비교할 내용을 찾지 못했습니다. 결산서, 상세 결산, 5.수입(헌금)기록 목록 파일인지, 엑셀에서 다시 저장한 파일은 아닌지 봐 주세요.`); });
    // 결산서: 항목마다 결산누계
    parsed.filter(f => f.items.length).forEach(f => {
      if (f.fy && f.fy !== R.fy) { h += mBox(false, `<b>${esc(f.name)}</b>: ${f.fy}년 결산서입니다. 기간을 ${f.fy}년으로 맞춰 주세요.`); return; }
      if (f.to && f.to !== R.to) { h += mBox(false, `<b>${esc(f.name)}</b>: 디모데 결산서는 ${compact(f.to)}까지인데 여기 기간은 ${compact(R.to)}까지입니다. 끝나는 날을 똑같이 맞춰 주세요.`); return; }
      const bad = [];
      let n = 0;
      [['in', '수입', R.inc], ['out', '지출', R.exp]].forEach(([k, kn, side]) => {
        const mine = new Map(side.rows.filter(r => !r.special).map(r => [r.code, r])), old = new Map(f.items.filter(i => i.kind === k).map(i => [i.code, i]));
        new Set([...old.keys(), ...mine.keys()]).forEach(c => { n++; const o = old.get(c), r = mine.get(c), ov = o ? o.total : 0, rv = r ? r.T : 0; if (ov !== rv) bad.push([kn, c, (o || r).name, ov, rv]); });
      });
      if (f.carryIn !== undefined) { n++; const v = Number(yr.carryIn) || 0; if (v !== f.carryIn) bad.push(['', '', '전기이월', f.carryIn, v]); }
      h += mBox(!bad.length, `<b>결산서</b> (${esc(f.name)}): 항목 ${n}개의 결산누계를 비교했습니다. ${bad.length ? `<b>${bad.length}개가 다릅니다.</b>` : '<b>모두 1원까지 같습니다.</b>'}`);
      if (bad.length) h += mTable(['구분', '코드', '항목', '디모데', '새 앱', '차이(새 앱−디모데)'], bad.map(x => `<tr><td>${x[0]}</td><td>${esc(x[1])}</td><td class="left">${esc(x[2])}</td><td class="num">${won(x[3])}</td><td class="num">${won(x[4])}</td><td class="num fin-bad">${won(x[4] - x[3])}</td></tr>`));
    });
    // 수입 목록: 한 줄씩
    const lists = parsed.flatMap(f => f.incList), src = lists.length ? lists : parsed.flatMap(f => f.inc);
    if (src.length) {
      const byId = new Map((st.dir || []).filter(p => digits(p.legacyId)).map(p => [digits(p.legacyId), p]));
      const full = fullPaths(yr, 'in'), short = new Map();
      R.inc.items.forEach(i => { const k = norm(itemPath(yr, i.code)); short.set(k, (short.get(k) || []).concat(i.code)); });
      const codesOf = r => r.code ? [r.code] : full.get(norm(r.path)) || short.get(norm(r.path)) || [];
      const label = new Map();
      const whoKey = (id, name) => { const i = digits(id), p = i && i !== '0' && byId.get(i), k = p ? 'i' + i : 't' + norm(name); if (!label.has(k)) label.set(k, { name: p ? p.name : name, id: p ? i : '0' }); return k; };
      const inR = r => r.date >= R.from && r.date <= R.to;
      const old = src.filter(inR).map(r => ({ date: r.date, amount: r.amount, codes: codesOf(r), item: r.path || itemPath(yr, r.code), k: whoKey(r.id, r.name) }));
      const mine = R.list.filter(e => (e.kind || 'in') === 'in' && inR(e)).map(e => { const w = whoOf(e); return { date: e.date, amount: Number(e.amount) || 0, code: e.code, item: itemPath(yr, e.code) || e.itemName || e.code, k: whoKey(e.memberId ? w.id : '0', w.name) }; });
      const pool = new Map(), key = r => r.k + '|' + r.date + '|' + r.amount;
      mine.forEach(r => pool.set(key(r), (pool.get(key(r)) || []).concat(r)));
      const left = [];
      old.slice().sort((x, y) => (x.codes.length || 99) - (y.codes.length || 99)).forEach(r => {   // 항목이 하나로 정해지는 줄부터 짝을 지음
        const l = pool.get(key(r)) || [], i = l.findIndex(x => r.codes.includes(x.code));
        if (i >= 0) l.splice(i, 1); else left.push({ ...r, only: '디모데' });
      });
      pool.forEach(l => l.forEach(r => left.push({ ...r, only: '새 앱' })));
      const tot = l => l.reduce((g, r) => g.set(r.k, (g.get(r.k) || 0) + r.amount), new Map()), to = tot(old), tm = tot(mine);
      const who = new Set([...to.keys(), ...tm.keys()]), badWho = [...who].filter(k => (to.get(k) || 0) !== (tm.get(k) || 0)), skip = src.length - old.length;
      const good = !left.length;
      h += mBox(good && old.length > 0, `<b>개인 헌금</b>: 디모데 ${won(old.length)}건 <b>${won(mSum(old))}</b>원 · 새 앱 ${won(mine.length)}건 <b>${won(mSum(mine))}</b>원 · ${won(who.size)}명${skip ? ` (파일에서 기간 밖 ${won(skip)}건은 뺐습니다)` : ''}<br>
        ${!old.length ? '이 기간의 디모데 기록이 파일에 없습니다.' : good ? '<b>날짜·이름·항목·금액이 한 줄도 빠짐없이 같습니다.</b>' : `합계가 다른 분 <b>${badWho.length}명</b> · 짝이 맞지 않는 줄 <b>${left.length}개</b>`}`);
      if (badWho.length) h += `<h3 class="fin-sub">합계가 다른 분</h3>${mTable(['ID', '이름', '디모데', '새 앱', '차이(새 앱−디모데)'], badWho.sort((x, y) => label.get(x).name.localeCompare(label.get(y).name, 'ko')).map(k => `<tr><td>${esc(label.get(k).id)}</td><td>${esc(label.get(k).name)}</td><td class="num">${won(to.get(k) || 0)}</td><td class="num">${won(tm.get(k) || 0)}</td><td class="num fin-bad">${won((tm.get(k) || 0) - (to.get(k) || 0))}</td></tr>`))}`;
      if (left.length) h += `<h3 class="fin-sub">짝이 맞지 않는 줄</h3><p class="fin-muted">같은 헌금이 두 줄로 나오면 날짜·이름·항목·금액 가운데 하나가 다른 것입니다.</p>${mTable(['어디에만 있나', '날짜', '이름', '항목', '금액'], left.sort((x, y) => x.date.localeCompare(y.date) || x.amount - y.amount || label.get(x.k).name.localeCompare(label.get(y.k).name, 'ko')).map(r => `<tr><td><b>${r.only}</b></td><td>${compact(r.date)}</td><td>${esc(label.get(r.k).name)}</td><td class="left">${esc(r.item)}</td><td class="num">${won(r.amount)}</td></tr>`))}`;
    }
    return h;
  }

  /* ====================== 합계 대조 점검 ======================
   * 읽는 방식을 바꾼 뒤에도 재정 숫자가 1원까지 같은지 확인하는 도구 (재정부장·담임목사)
   * - 최근 4개 회계연도: 수입 합계 · 지출 합계 · 헌금 종류(항목)별 합계 · 헌금인별 연간 합계 · 가족(세대)별 연간 합계 · 문서 수(count)
   * - 교인 명단은 두 방법으로 읽어 비교: ① 예전 방식(서버에서 전체) ② 새 방식(캐시 + 바뀐 것만)
   * - [기준값 저장]은 이 기기에만 저장(서버에 올리지 않음). [대조]는 지금 값을 기준값과 1원 단위로 비교 */
  const VKEY = 'gj_fin_verify_base';
  async function verifyCompute(onStep) {
    const { F, db } = await fs();
    const fy0 = fyOf(today()), fys = [fy0 - 3, fy0 - 2, fy0 - 1, fy0];
    onStep('교인 명단을 두 방법으로 읽는 중…');
    const oldSnap = await F.getDocs(F.collection(db, 'financeDirectory'));
    const dirOld = new Map(oldSnap.docs.map(d => [d.id, d.data()]));
    const dirNewList = O.fb.syncDir ? await O.fb.syncDir(false) : oldSnap.docs.map(d => ({ ...d.data(), id: d.id }));   // 예전 fb.js 에서는 같은 값
    const dirNew = new Map(dirNewList.map(d => [d.id, d]));
    const F7 = ['name', 'householdId', 'headName', 'relation', 'legacyId', 'active'];
    const dirDiff = [];
    new Set([...dirOld.keys(), ...dirNew.keys()]).forEach(id => {
      const a = dirOld.get(id), b = dirNew.get(id);
      if (!a || !b) { dirDiff.push({ id, why: !a ? '새 방식에만 있음' : '새 방식에 없음' }); return; }
      const f = F7.find(k => String(a[k] ?? '') !== String(b[k] ?? ''));
      if (f) dirDiff.push({ id, why: f + ' 다름' });
    });
    const years = {};
    for (const fy of fys) {
      onStep(`${fy} 회계연도 기록을 읽는 중…`);
      const [a, b] = fyRange(fy);
      const y = { inSum: 0, outSum: 0, byBook: {}, byCode: {}, byPerson: {}, famOld: {}, famNew: {}, read: 0, deleted: 0, count: null, countOut: null };
      for (const bk of st.books) {
        const snap = await F.getDocs(F.query(F.collection(db, 'finance', bk.id, 'entries'), F.where('date', '>=', a), F.where('date', '<=', b)));
        y.read += snap.size;
        snap.docs.forEach(d => {
          const e = d.data();
          if (e.deleted) { y.deleted++; return; }
          const amt = Number(e.amount) || 0, kind = e.kind || 'in';
          const bb = y.byBook[bk.id] = y.byBook[bk.id] || { in: 0, out: 0 };
          bb[kind] += amt;
          if (kind === 'out') { y.outSum += amt; return; }
          y.inSum += amt;
          const ck = bk.id + '|' + e.code; y.byCode[ck] = (y.byCode[ck] || 0) + amt;
          const pk = e.memberId ? 'm:' + e.memberId : e.donorId ? 'd:' + e.donorId : 't:' + norm(e.nameText);
          y.byPerson[pk] = (y.byPerson[pk] || 0) + amt;
          if (e.memberId) {                        // 가족포함 합계: 교인 명단의 세대로 묶음 (명단 읽는 방식에 따라 달라질 수 있는 유일한 값)
            const ho = (dirOld.get(e.memberId) || {}).householdId || 'm:' + e.memberId, hn = (dirNew.get(e.memberId) || {}).householdId || 'm:' + e.memberId;
            y.famOld[ho] = (y.famOld[ho] || 0) + amt; y.famNew[hn] = (y.famNew[hn] || 0) + amt;
          }
        });
        if (F.getCountFromServer) {
          try {
            const c1 = await F.getCountFromServer(F.query(F.collection(db, 'finance', bk.id, 'entries'), F.where('fy', '==', fy)));
            const c2 = await F.getCountFromServer(F.query(F.collection(db, 'finance', bk.id, 'entries'), F.where('fy', '==', fy), F.where('kind', '==', 'out')));
            y.count = (y.count || 0) + c1.data().count; y.countOut = (y.countOut || 0) + c2.data().count;
          } catch (e) { y.countErr = e.message; }
        }
      }
      years[fy] = y;
    }
    return { at: new Date().toLocaleString('ko-KR'), fys, years, dirN: dirOld.size, dirDiff };
  }
  function verifyCompare(base, cur) {
    const out = [];
    const cmpMap = (a, b) => { let bad = 0; const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]); const list = []; keys.forEach(k => { if ((a || {})[k] !== (b || {})[k]) { bad++; if (list.length < 20) list.push([k, (a || {})[k] || 0, (b || {})[k] || 0]); } }); return { n: keys.size, bad, list }; };
    cur.fys.forEach(fy => {
      const a = base && base.years[fy], b = cur.years[fy];
      const row = (label, va, vb, isAmt = true) => out.push({ fy, label, va, vb, ok: !a || va === vb, isAmt });
      row('수입 합계', a ? a.inSum : '-', b.inSum);
      row('지출 합계', a ? a.outSum : '-', b.outSum);
      const c = cmpMap(a && a.byCode, b.byCode), p = cmpMap(a && a.byPerson, b.byPerson), fo = cmpMap(a && a.famOld, b.famNew), fn = cmpMap(b.famOld, b.famNew);
      out.push({ fy, label: '헌금 종류(항목)별 합계', va: a ? Object.keys(a.byCode).length + '종류' : '-', vb: `${c.n}종류 중 다름 ${a ? c.bad : '-'}`, ok: !a || !c.bad, list: c.list });
      out.push({ fy, label: '헌금인별 연간 합계 (기부금영수증 개인)', va: a ? Object.keys(a.byPerson).length + '명' : '-', vb: `${p.n}명 중 다름 ${a ? p.bad : '-'}`, ok: !a || !p.bad, list: p.list });
      out.push({ fy, label: '가족(세대)별 연간 합계 (가족포함)', va: a ? Object.keys(a.famOld).length + '세대' : '-', vb: `${fo.n}세대 중 다름 ${a ? fo.bad : '-'}`, ok: !a || !fo.bad, list: fo.list });
      out.push({ fy, label: '가족별 합계: 예전 명단 vs 새 명단 (지금)', va: Object.keys(b.famOld).length + '세대', vb: `다름 ${fn.bad}`, ok: !fn.bad, list: fn.list });
      row('문서 수 count() 전체 (지운 표시 포함)', a ? a.count : '-', b.count, false);
      row('문서 수 count() 지출', a ? a.countOut : '-', b.countOut, false);
    });
    return out;
  }
  async function viewVerify(m) {
    if (!canManage()) { m.innerHTML = `${title('합계 대조 점검')}<div class="fin-panel fin-err">재정부장·담임목사만 쓸 수 있습니다.</div>`; return; }
    let base = null; try { base = JSON.parse(localStorage.getItem(VKEY)); } catch (e) { base = null; }
    const me = O.fb.meter ? O.fb.meter() : null;
    m.innerHTML = `${title('합계 대조 점검')}
      <div class="fin-note">최근 4개 회계연도의 <b>수입·지출 합계, 헌금 종류별 합계, 헌금인별·가족별 연간 합계, 문서 수</b>를 계산해 1원 단위로 비교합니다.<br>
        ① 바꾸기 전 주소에서 <b>[기준값 저장]</b> → ② 바꾼 뒤 주소에서 <b>[대조하기]</b>. 기준값은 이 기기에만 저장됩니다.<br>
        4년치 기록을 모두 읽으므로 한 번 누를 때 기록 건수만큼 읽기가 생깁니다. 필요할 때만 눌러 주세요.</div>
      <div class="fin-panel">기준값: ${base ? `<b>${esc(base.at)}</b> 저장됨 (${base.fys.join('·')})` : '없음'}${me ? ` · 이번에 연 뒤 서버 읽기 ${won(me.server)}건 / 캐시 ${won(me.cache)}건` : ''}</div>
      <div class="fin-actions"><button class="fb fb-blue fb-big" data-base>기준값 저장</button> <button class="fb fb-red fb-big" data-cmp ${base ? '' : 'disabled'}>대조하기</button></div>
      <div data-out></div>${footer()}`;
    const out = $('[data-out]', m);
    const run = async saveBase => {
      busy(true);
      try {
        await loadBooks();
        const cur = await verifyCompute(t => { out.innerHTML = `<div class="fin-panel">${esc(t)}</div>`; });
        if (saveBase) { try { localStorage.setItem(VKEY, JSON.stringify(cur)); } catch (e) { toast('이 기기에 저장하지 못했습니다'); } base = cur; }
        const rows = verifyCompare(saveBase ? null : base, cur);
        const bad = rows.filter(r => !r.ok).length + cur.dirDiff.length;
        const fmt = (v, amt) => typeof v === 'number' ? (amt ? won(v) + '원' : won(v) + '건') : esc(v ?? '-');
        out.innerHTML = `<div class="fin-panel ${bad ? 'fin-err' : ''}"><b>${saveBase ? '기준값을 저장했습니다.' : bad ? `다른 곳 ${bad}곳 — 반영하지 말고 확인이 필요합니다.` : '모두 1원까지 일치합니다.'}</b>
          · 교인 명단 ${won(cur.dirN)}명, 예전 방식과 새 방식 차이 ${cur.dirDiff.length}건</div>
          <table class="fin-list fin-entries" data-nobar="1"><thead><tr><th>회계연도</th><th>항목</th><th>${saveBase ? '-' : '기준값'}</th><th>지금</th><th>결과</th></tr></thead><tbody>
          ${rows.map(r => `<tr><td>${r.fy}</td><td class="left">${esc(r.label)}${r.list && r.list.length && !r.ok ? `<div class="fin-hint">${r.list.map(x => esc(x[0]) + ': ' + won(x[1]) + ' → ' + won(x[2])).join('<br>')}</div>` : ''}</td>
            <td class="num">${fmt(r.va, r.isAmt)}</td><td class="num">${fmt(r.vb, r.isAmt)}</td><td class="${r.ok ? 'fin-ok' : 'fin-bad'}">${saveBase ? '저장' : r.ok ? '일치 ✔' : '다름 ✘'}</td></tr>`).join('')}
          </tbody></table>
          ${cur.dirDiff.length ? `<div class="fin-panel fin-err">교인 명단 차이: ${cur.dirDiff.slice(0, 20).map(d => esc(d.id + ' ' + d.why)).join(', ')}</div>` : ''}
          ${cur.fys.map(fy => { const y = cur.years[fy]; return `<div class="fin-hint">${fy}: 읽은 기록 ${won(y.read)}건 (지운 표시 ${won(y.deleted)}건)${y.count != null ? ` · count() 전체 ${won(y.count)}건 · 지출 ${won(y.countOut)}건 · 수입 ${won(y.count - y.countOut)}건` : ''}${y.countErr ? ' · count 오류: ' + esc(y.countErr) : ''}</div>`; }).join('')}`;
        $('[data-cmp]', m).disabled = !base;
      } catch (e) { out.innerHTML = `<div class="fin-panel fin-err">${esc(e.message)}</div>`; }
      finally { busy(false); }
    };
    $('[data-base]', m).addEventListener('click', () => { if (!base || confirm('저장된 기준값을 지금 값으로 바꿀까요?')) run(true); });
    $('[data-cmp]', m).addEventListener('click', () => run(false));
  }

  function viewInstall(m) {
    m.innerHTML = `${title('휴대폰 홈 화면에 추가')}<div class="fin-panel fin-install">${O.ui.installCard()}</div>${footer()}`;
    O.ui.bindInstallCard(m, render);
  }

  window.GyojeokFinance = {
    start(opts) { O = opts; FS = null; st.years = {}; st.dir = null; st.donors = null; st.rec = null; st.srch = null; st.rep = null; st.fam = null; st.exp = null; st.cashS = null; st.jrnS = null; if (opts.view) { st.view = opts.view; ls.set('gj_fin_view', opts.view); } shell(); },
    refresh() { if (O && $('#finMain') && st.view === 'install') render(); },
    _t: { weekOf, fyOf, parseDay }      // 시험용
  };
})();
