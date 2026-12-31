/* Tính năng thêm: ôn từ vựng Unit 12. KHÔNG sửa app.js, config.js hay Apps Script.
 * Chỉ đọc phiên đăng nhập sẵn có; không tạo, sửa, xoá tài khoản giáo viên hay học sinh.
 * Gỡ tính năng: xoá dòng <script src="vocab.js"></script> trong index.html.
 */
(function () {
'use strict';
var BASE = (document.currentScript && document.currentScript.src || '').replace(/[^/]*$/, '');
var D = null, AU = null, CARD = {}, Q = {}, TOTAL = 0;
var API = (window.HW_CONFIG && window.HW_CONFIG.API_URL) || '';
var DEMO = !API;
var HW = 'vocab-al-u12', DRAFT_ATT = 'draft-' + HW;
var DUE = Date.parse('2027-01-05T23:59:59+07:00'), DUE_TEXT = '23:59 thứ Ba, 05/01/2027';
var host = document.getElementById('app'), root = null, app = null, nav = null, clip = new Audio();
var PARTS = [
  { k: 'A', vi: 'Nhận diện từ', hint: 'Đọc định nghĩa, chọn từ đúng.' },
  { k: 'B', vi: 'Từ tương đồng', hint: 'Chọn từ hoặc cách nói gần nghĩa nhất.' },
  { k: 'C', vi: 'Chính tả', hint: 'Xem nghĩa, gõ lại từ cho đúng chính tả.' },
  { k: 'D', vi: 'Nghe ra từ', hint: 'Bấm nghe rồi gõ lại từ hoặc cụm từ.' },
  { k: 'E', vi: 'Chọn theo ngữ cảnh', hint: 'Chọn từ hợp với câu.' },
  { k: 'F', vi: 'Điền theo ngữ cảnh', hint: 'Lấy từ trong khung, điền vào chỗ trống.' }
];
var FACE = [['vi', 'Nghĩa tiếng Việt', 1], ['ipa', 'Phiên âm IPA', 1], ['syn', 'Từ đồng nghĩa', 1], ['ex', 'Câu ví dụ', 1], ['listen', 'Nút nghe', 1], ['exvi', 'Dịch câu ví dụ', 0], ['en', 'Định nghĩa tiếng Anh', 0], ['note', 'Ghi chú cách dùng', 0], ['pos', 'Từ loại', 0]];

/** Load a companion script once. */
var loading = {};
function need(file) {
  if (!loading[file]) loading[file] = new Promise(function (res, rej) {
    var s = document.createElement('script'); s.src = BASE + file;
    s.onload = res; s.onerror = function () { delete loading[file]; s.remove(); rej(); };
    document.body.appendChild(s);
  });
  return loading[file];
}
/** Load the word list and prepare the question index. */
function needData() {
  return need('vocab-data.js').then(function () {
    if (D) return;
    D = window.HW_VOCAB_DATA;
    D.cards.forEach(function (c) { CARD[c.id] = c; });
    PARTS.forEach(function (p) { TOTAL += D.sec[p.k].length; D.sec[p.k].forEach(function (q) { q.part = p.k; Q[q.id] = q; }); });
  });
}

/* ---------- storage + utilities ---------- */
/** Read JSON from localStorage, falling back to a default. */
function get(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
/** Write JSON to localStorage (null removes the key). */
function put(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
/** Escape text for HTML. */
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
/** Shuffled copy of an array. */
function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
/** Normalise a typed answer before comparing. */
function norm(s) { return String(s || '').toLowerCase().replace(/[’‘]/g, "'").replace(/[-–]/g, ' ').replace(/[.,!?;:"]/g, '').replace(/\s+/g, ' ').trim(); }
/** True when a typed answer matches any accepted spelling. */
function matches(v, list) { var n = norm(v); return !!n && list.some(function (x) { return norm(x) === n; }); }
/** Short random id. */
function uid() { return 'v' + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 6); }
/** Score on a 10-point scale with a Vietnamese decimal comma. */
function ten(score, max) { return (Math.round(score / max * 100) / 10).toFixed(1).replace('.', ','); }
/** Format a timestamp in Vietnam time. */
function when(t) { try { return new Date(t).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }); } catch (e) { return String(t); } }
/** Show a short message at the bottom of the screen. */
function toast(msg) { var old = document.querySelector('.toast'); if (old) old.remove(); var d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = msg; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 2600); }
/** Query one element. */
function $(s) { return app.querySelector(s); }
/** Is the vocabulary screen still on the page? */
function alive() { return !!(root && host.contains(root)); }
/** Run a function on every match. */
function each(s, fn) { Array.prototype.forEach.call(app.querySelectorAll(s), fn); }

/* ---------- settings ---------- */
var SET = get('hwv12_set', {});
SET.accent = SET.accent || 'uk'; SET.slow = !!SET.slow; SET.lang = SET.lang || 'both'; SET.front = SET.front || 'en';
if (!SET.face) { SET.face = {}; FACE.forEach(function (f) { SET.face[f[0]] = f[2]; }); }
/** Persist settings. */
function saveSet() { put('hwv12_set', SET); }
/** Settings tab (theme and font stay in the site's own "Aa" menu). */
function renderSet() {
  function seg(name, label, val, items) { return '<div class="small"><b>' + label + '</b></div><div class="seg" role="group" aria-label="' + label + '">' + items.map(function (x) { return '<button type="button" data-set="' + name + '" data-val="' + x[0] + '" class="' + (val === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>'; }
  app.innerHTML = '<div class="narrow"><div class="card">' + seg('accent', 'Giọng đọc', SET.accent, [['uk', 'Anh–Anh'], ['us', 'Anh–Mỹ']]) +
    seg('slow', 'Tốc độ nghe', SET.slow ? '1' : '0', [['0', 'Thường'], ['1', 'Chậm']]) +
    seg('lang', 'Giải thích', SET.lang, [['both', 'Cả hai'], ['vi', 'Việt'], ['en', 'English']]) +
    seg('front', 'Mặt trước flashcard', SET.front, [['en', 'Tiếng Anh'], ['vi', 'Tiếng Việt']]) +
    '<div class="small"><b>Hiện trên thẻ</b></div><div class="faces">' + FACE.map(function (f) { return '<label class="chip"><input type="checkbox" data-face="' + f[0] + '"' + (SET.face[f[0]] ? ' checked' : '') + '> ' + f[1] + '</label>'; }).join('') + '</div></div></div>';
  each('[data-set]', function (b) { b.onclick = function () { var k = b.getAttribute('data-set'), v = b.getAttribute('data-val'); SET[k] = k === 'slow' ? v === '1' : v; saveSet(); renderSet(); }; });
  each('[data-face]', function (c) { c.onchange = function () { SET.face[c.getAttribute('data-face')] = c.checked ? 1 : 0; saveSet(); }; });
}

/* ---------- audio ---------- */
/** Play a stored clip in the chosen accent (the clips are loaded on first use). */
function play(key) {
  need('vocab-audio.js').then(function () {
    AU = window.HW_VOCAB_AUDIO;
    var b = AU[SET.accent] && AU[SET.accent][key]; if (!b) return;
    clip.src = 'data:audio/mpeg;base64,' + b;
    clip.defaultPlaybackRate = clip.playbackRate = SET.slow ? 0.8 : 1;
    var p = clip.play(); if (p && p.catch) p.catch(function () { toast('Máy chưa phát được. Bấm nghe lại nhé.'); });
  }, function () { toast('Không tải được giọng đọc. Kiểm tra mạng nhé.'); });
}
/** Markup for a listen button. */
function btnPlay(key, label) { return '<button class="play vplay" type="button" data-vplay="' + key + '">▶ ' + (label || 'Nghe') + '</button>'; }
document.addEventListener('click', function (e) { var b = alive() && e.target.closest && e.target.closest('[data-vplay]'); if (b && root.contains(b)) play(b.getAttribute('data-vplay')); });

/* ---------- backend ---------- */
var S = { user: null, token: null, history: [], view: 'home' };
/** Demo mode: the same in-browser store the main site uses (only exercise rows are written). */
function demoStore(db) {
  var save = function () { put('hw2_demo', db); }, clone = function (x) { return JSON.parse(JSON.stringify(x)); };
  return {
    get: function (k) { return db.props[k] == null ? null : clone(db.props[k]); }, set: function (k, v) { db.props[k] = v; save(); },
    cacheGet: function (k) { var c = db.cache[k]; return c && c.exp > Date.now() ? clone(c.v) : null; },
    cachePut: function (k, v, ttl) { db.cache[k] = { v: v, exp: Date.now() + (ttl || 21600) * 1000 }; save(); },
    uuid: function () { return Math.random().toString(16).slice(2) + Date.now().toString(16); }, lock: function (fn) { return fn(); },
    rows: function (n) { return clone(db.t[n] || []); }, append: function (n, o) { db.t[n] = (db.t[n] || []).concat(o); save(); },
    update: function (n, m, p) { (db.t[n] || []).forEach(function (o) { if (m(o)) Object.assign(o, p(o)); }); save(); },
    remove: function (n, m) { db.t[n] = (db.t[n] || []).filter(function (o) { return !m(o); }); save(); }
  };
}
/** Call the backend; resolves to its JSON reply. */
function api(action, body, opts) {
  var payload = Object.assign({ action: action, token: S.token }, body || {});
  if (DEMO) {
    var db = get('hw2_demo', null);
    return Promise.resolve(db && window.HW_CORE ? window.HW_CORE.handle(JSON.parse(JSON.stringify(payload)), demoStore(db), Date.now()) : { ok: false, error: 'unauthorized' });
  }
  return fetch(API, Object.assign({ method: 'POST', body: JSON.stringify(payload) }, opts || {}))
    .then(function (r) { return r.text(); })
    .then(function (t) { try { return JSON.parse(t); } catch (e) { return { ok: false, error: 'bad_reply' }; } })
    .catch(function () { return { ok: false, error: 'offline' }; });
}
/** localStorage key that belongs to the signed-in student. */
function key(name) { return 'hwv12_' + name + '_' + (S.user ? S.user.email : 'thu'); }
/** Session expired: hand over to the site's own sign-out. */
function logout(msg) { if (msg) toast(msg); var b = document.querySelector('#nav [data-v="logout"]'); if (b) b.click(); }

/* ---------- draft (work in progress) ---------- */
var draft = null, syncTimer = null, lastSync = 0, activeAt = 0;
/** Create a new attempt with shuffled options. */
function newDraft() {
  var o = {}; Object.keys(Q).forEach(function (id) { if (Q[id].opts) o[id] = shuffle([0, 1, 2, 3]).join(''); });
  return { attempt: uid(), order: o, ans: {}, part: 'A', i: 0, secs: 0, updated: Date.now() };
}
/** Number of answered questions. */
function answered(d) { return d ? Object.keys(d.ans).length : 0; }
/** Save the draft on this device and schedule a copy to the server. */
function saveDraft(now) {
  if (!draft) return;
  var t = Date.now(); if (activeAt) { draft.secs += Math.min(120, Math.round((t - activeAt) / 1000)); } activeAt = t;
  draft.updated = t; put(key('draft'), draft);
  if (!S.token || !answered(draft)) return;
  clearTimeout(syncTimer);
  if (now || t - lastSync > 45000) syncDraft(); else syncTimer = setTimeout(syncDraft, 45000 - (t - lastSync));
}
/** Store the draft in the Annotations sheet so another device can resume it. */
function syncDraft(opts) {
  clearTimeout(syncTimer);
  if (!S.token) return Promise.resolve({ ok: false });
  lastSync = Date.now();
  var items = [];
  if (draft && answered(draft)) { var s = JSON.stringify(draft); for (var i = 0; i * 1800 < s.length; i++) items.push({ kind: 'draft', target: String(i), data: '~' + s.substr(i * 1800, 1800) }); }
  return api('annot', { attempt: DRAFT_ATT, hw: HW, items: items }, opts);
}
/** Rebuild a draft from Annotations rows. */
function draftFromRows(rows) {
  var p = (rows || []).filter(function (r) { return r.hw === HW && String(r.attempt) === DRAFT_ATT && r.kind === 'draft'; })
    .sort(function (a, b) { return Number(a.target) - Number(b.target); });
  if (!p.length) return null;
  try { return JSON.parse(p.map(function (r) { return String(r.data).replace(/^'?~/, ''); }).join('')); } catch (e) { return null; }
}
/** Load history and the newest draft (device or server). */
function loadData() {
  S.history = get(key('hist'), []);
  var local = get(key('draft'), null);
  draft = local;
  if (!S.token) return Promise.resolve();
  return api('myData').then(function (r) {
    if (!r.ok) { if (r.error === 'unauthorized') logout('Phiên đăng nhập đã hết. Em đăng nhập lại nhé.'); return; }
    var known = {}; S.history.forEach(function (h) { known[h.attempt] = h; h.sent = h.sent || false; });
    (r.responses || []).filter(function (x) { return x.hw === HW && String(x.track) === 'TONG'; }).forEach(function (x) {
      var a = String(x.attempt);
      if (known[a]) known[a].sent = true;
      else { var h = { attempt: a, at: Date.parse(x.timestamp), ten: Number(x.score).toFixed(1).replace('.', ','), correct: null, sent: true }; S.history.push(h); known[a] = h; }
    });
    S.history.sort(function (a, b) { return b.at - a.at; }); put(key('hist'), S.history);
    var remote = draftFromRows(r.annotations);
    if (remote && !known[remote.attempt] && (!answered(draft) || (remote.updated || 0) > (draft.updated || 0))) { draft = remote; put(key('draft'), draft); }
    if (draft && known[draft.attempt]) { draft = null; put(key('draft'), null); }
  });
}

/* ---------- submit ---------- */
/** Keep typed text from being read as a spreadsheet formula. */
function clean(s) { return String(s || '').replace(/^[\s=+\-@]+/, '').slice(0, 80); }
/** Build the rows that go into the Responses and Dictation sheets. */
function payloadFor(d) {
  var answers = [], dict = [], all = 0, bits = [];
  PARTS.forEach(function (p) {
    var sel = [], keys = [], sc = 0;
    D.sec[p.k].forEach(function (q, n) {
      var a = d.ans[q.id], right = q.opts ? q.opts[0] : q.ans;
      var given = a ? clean(q.opts ? q.opts[a.v] : a.v) : '(bỏ trống)';
      sel.push((n + 1) + '. ' + given); keys.push((n + 1) + '. ' + right);
      if (a && a.ok) sc++;
      if (p.k === 'C' || p.k === 'D' || p.k === 'F') dict.push({ track: p.k, item: q.id, blank: 0, expected: right, answer: a ? clean(a.v) : '', correct: !!(a && a.ok), feats: [] });
    });
    all += sc; bits.push(p.k + ' ' + sc + '/' + D.sec[p.k].length);
    answers.push({ track: p.k, group: p.vi, selected: sel, key: keys, sep: ' | ', score: sc, max: D.sec[p.k].length });
  });
  var mark = Math.round(all / TOTAL * 100) / 10;
  answers.push({ track: 'TONG', group: 'Tổng điểm (thang 10)', selected: [bits.join(' · ') + ' · đúng ' + all + '/' + TOTAL + (Date.now() > DUE ? ' · NỘP MUỘN' : '')], key: [''], score: mark, max: 10, qtime: d.secs });
  return { attempt: d.attempt, hw: HW, answers: answers, dictation: dict, listens: {} };
}
/** Send every submission that has not reached the sheet yet. */
function flush() {
  var q = get(key('pending'), []);
  if (!q.length || !S.token) return Promise.resolve();
  var p = q[0];
  return api('submit', p).then(function (r) {
    if (!r.ok) return;
    put(key('pending'), get(key('pending'), []).filter(function (x) { return x.attempt !== p.attempt; }));
    S.history.forEach(function (h) { if (h.attempt === p.attempt) h.sent = true; }); put(key('hist'), S.history);
    return flush();
  });
}
/** Finish the current attempt and show the result. */
function submit() {
  var d = draft, pay = payloadFor(d), tot = pay.answers[pay.answers.length - 1];
  var correct = Object.keys(d.ans).filter(function (id) { return d.ans[id].ok; }).length;
  var rec = { attempt: d.attempt, at: Date.now(), ten: ten(correct, TOTAL), correct: correct, ans: d.ans, order: d.order, sent: false, late: Date.now() > DUE, total: tot.score };
  S.history.unshift(rec); S.history = S.history.slice(0, 30); put(key('hist'), S.history);
  var q = get(key('pending'), []); q.push(pay); put(key('pending'), q);
  draft = null; put(key('draft'), null); clearTimeout(syncTimer); activeAt = 0;
  renderResult(rec);
  syncDraft(); send(rec);
}

/** Push waiting submissions, then refresh the screen with the outcome. */
function send(rec) {
  if (rec) rec.failed = false;
  return flush().then(function () {
    if (rec && !rec.sent) rec.failed = true;
    if (S.view === 'result' && S.rec) renderResult(S.rec, true, S.onlyWrong); else if (S.view === 'home') renderHome();
  });
}

/* ---------- tabs ---------- */
var VIEWS = [['home', 'Tổng quan'], ['cards', 'Flashcard'], ['quiz', 'Bài tập'], ['hist', 'Lịch sử'], ['set', 'Cài đặt']];
/** Push waiting submissions, then refresh the screen with the outcome. */
function send(rec) {
  if (rec) rec.failed = false;
  return flush().then(function () {
    if (rec && !rec.sent) rec.failed = true;
    if (!alive()) return;
    if (S.view === 'result' && S.rec) renderResult(S.rec, true, S.onlyWrong); else if (S.view === 'home') renderHome();
  });
}
/** Draw the tab bar of this exercise. */
function renderNav() {
  nav.innerHTML = VIEWS.map(function (v) { return '<button type="button" data-vx="' + v[0] + '" class="' + (S.view === v[0] || (v[0] === 'hist' && S.view === 'result') ? 'on' : '') + '">' + v[1] + '</button>'; }).join('');
  Array.prototype.forEach.call(nav.children, function (b) { b.onclick = function () { go(b.getAttribute('data-vx')); }; });
}
/** Switch screen. */
function go(v) {
  if (S.view === 'quiz' && v !== 'quiz') { saveDraft(true); activeAt = 0; }
  S.view = v; renderNav(); window.scrollTo(0, 0);
  if (v === 'home') renderHome(); else if (v === 'cards') renderCards(); else if (v === 'quiz') openQuiz(); else if (v === 'hist') renderHist(); else renderSet();
}

/* ---------- home ---------- */
/** In-page confirmation (the site cannot rely on the browser's confirm box). */
function confirmBox(title, body, ok, run) {
  var m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = '<div class="card" role="dialog" aria-modal="true"><h2>' + title + '</h2><p>' + body + '</p><div class="row" style="justify-content:flex-end"><button class="btn" data-a="0">Huỷ</button><button class="btn pri" data-a="1">' + ok + '</button></div></div>';
  document.body.appendChild(m);
  Array.prototype.forEach.call(m.querySelectorAll('button'), function (b) { b.onclick = function () { m.remove(); if (b.getAttribute('data-a') === '1') run(); }; });
}
/** Home screen: deadline, resume, the two activities. */
function renderHome() {
  var left = DUE - Date.now(), d = Math.floor(left / 864e5), h = Math.floor(left % 864e5 / 36e5);
  var n = answered(draft), pend = get(key('pending'), []).length;
  var best = S.history.reduce(function (m, x) { var v = parseFloat(String(x.ten).replace(',', '.')); return v > m ? v : m; }, -1);
  app.innerHTML = '<div class="narrow">' +
    (DEMO ? '<div class="note"><b>Chế độ demo</b> – điểm chỉ lưu trên máy này.</div>' : '') +
    (pend ? '<div class="note">Còn ' + pend + ' lượt nộp chưa lên được Google Sheet. <button class="btn sm" id="resend">Gửi lại</button></div>' : '') +
    '<div class="card"><h1>Unit 12 · Ôn từ vựng</h1><p class="mute">Advanced Listening. Chào ' + esc(S.user.name) + '!</p>' +
    '<div class="row"><span class="pill warn">Hạn: ' + DUE_TEXT + '</span><span class="pill' + (left < 0 ? ' bad' : '') + '">' + (left < 0 ? 'Đã quá hạn, vẫn nộp được' : 'Còn ' + d + ' ngày ' + h + ' giờ') + '</span>' + (best >= 0 ? '<span class="pill ok">Điểm cao nhất: ' + best.toFixed(1).replace('.', ',') + '/10</span>' : '') + '</div></div>' +
    '<div class="card"><h2>1. Flashcard</h2><p class="mute">54 từ và cụm từ. Lật thẻ làm quen, rồi chọn đáp án, rồi tự gõ. Không tính điểm, học bao nhiêu lần cũng được.</p><button class="btn soft" id="toCards">Học flashcard</button></div>' +
    '<div class="card"><h2>2. Bài tập (tính điểm)</h2><p class="mute">' + TOTAL + ' câu, 6 phần, khoảng 20 phút. Làm xong câu nào có giải thích câu đó. Bài đang làm dở được lưu lại.</p>' +
    '<ul class="rules">' + PARTS.map(function (p) { return '<li><b>' + p.k + '. ' + p.vi + '</b> (' + D.sec[p.k].length + ' câu)</li>'; }).join('') + '</ul>' +
    '<div class="row" style="margin-top:14px"><button class="btn pri" id="toQuiz">' + (n ? 'Làm tiếp (' + n + '/' + TOTAL + ')' : S.history.length ? 'Làm lại từ đầu' : 'Bắt đầu làm bài') + '</button>' +
    (n ? '<button class="btn" id="fresh">Bỏ bài dở, làm lại</button>' : '') + '</div></div></div>';
  $('#toCards').onclick = function () { go('cards'); };
  $('#toQuiz').onclick = function () { go('quiz'); };
  var f = $('#fresh'); if (f) f.onclick = function () { confirmBox('Làm lại từ đầu?', 'Bài đang làm dở sẽ bị xoá.', 'Làm lại', function () { draft = null; put(key('draft'), null); syncDraft(); go('quiz'); }); };
  var r = $('#resend'); if (r) r.onclick = function () { r.disabled = true; flush().then(function () { if (get(key('pending'), []).length) toast('Vẫn chưa gửi được. Kiểm tra mạng nhé.'); renderHome(); }); };
}

/* ---------- flashcards ---------- */
var F = { group: 'all', stage: 'flip', list: null, i: 0, flipped: false, res: [], done: false };
/** Cards of the chosen topic. */
function pool() { return D.cards.filter(function (c) { return F.group === 'all' || c.g === F.group; }); }
/** Start a new run of the current flashcard stage. */
function resetRun(cards) { F.list = shuffle(cards || pool()); F.i = 0; F.flipped = false; F.res = []; F.done = false; F.q = null; }
/** Optional card fields in the order shown on the back. */
function extras(c, listen) {
  var f = SET.face, h = '';
  if (f.pos) h += '<div class="tiny mute">' + esc(c.pos) + '</div>';
  if (f.en) h += '<div class="fline">' + esc(c.en) + '</div>';
  if (f.syn) h += '<div class="fline"><span class="pill">≈ ' + esc(c.syn) + '</span></div>';
  if (f.ex) h += '<div class="fline"><i>' + esc(c.ex) + '</i>' + (listen && f.listen ? ' ' + btnPlay('x_' + c.id, 'Câu') : '') + (f.exvi ? '<div class="small mute">' + esc(c.exVi) + '</div>' : '') + '</div>';
  if (f.note) h += '<div class="small mute">' + esc(c.note) + '</div>';
  return h;
}
/** Flashcard screen. */
function renderCards() {
  if (!F.list) resetRun();
  var head = '<div class="narrow"><div class="card fbar"><div class="chips">' +
    [['all', 'Tất cả']].concat(D.groups.map(function (g) { return [g.id, g.vi]; })).map(function (g) { return '<button type="button" class="chip' + (F.group === g[0] ? ' on' : '') + '" data-g="' + g[0] + '">' + g[1] + '</button>'; }).join('') +
    '</div></div><div class="steps">' + [['flip', '1. Lật thẻ'], ['mc', '2. Trắc nghiệm'], ['type', '3. Gõ từ']].map(function (s) { return '<button type="button" class="step' + (F.stage === s[0] ? ' on' : '') + '" data-s="' + s[0] + '">' + s[1] + '</button>'; }).join('') + '</div><div id="fbody"></div></div>';
  app.innerHTML = head;
  each('[data-g]', function (b) { b.onclick = function () { F.group = b.getAttribute('data-g'); resetRun(); renderCards(); }; });
  each('[data-s]', function (b) { b.onclick = function () { F.stage = b.getAttribute('data-s'); resetRun(); renderCards(); }; });
  var onChip = $('.chip.on'); if (onChip) onChip.parentNode.scrollLeft = onChip.offsetLeft - onChip.parentNode.offsetLeft - 12;
  if (F.done) return fcDone();
  if (F.stage === 'flip') fcFlip(); else if (F.stage === 'mc') fcMC(); else fcType();
}
/** Stage 1: flip cards. */
function fcFlip() {
  var c = F.list[F.i], f = SET.face, enFront = SET.front === 'en';
  var ipa = f.ipa ? '<div class="ipa">' + esc(c[SET.accent]) + '</div>' : '';
  var word = '<div class="w">' + esc(c.w) + '</div>' + ipa + (f.listen ? '<div>' + btnPlay('w_' + c.id) + '</div>' : '');
  var front = enFront ? word : '<div class="w">' + esc(c.vi) + '</div><div class="small mute">Nói từ tiếng Anh rồi lật thẻ</div>';
  var back = (enFront ? (f.vi ? '<div class="vi">' + esc(c.vi) + '</div>' : '<div class="vi">' + esc(c.w) + '</div>') : word) + extras(c, true);
  $('#fbody').innerHTML = '<div class="small mute row"><span>Thẻ ' + (F.i + 1) + '/' + F.list.length + '</span><span class="sp"></span><span>Bấm vào thẻ để lật</span></div>' +
    '<div class="fc-wrap"><div class="fc' + (F.flipped ? ' flip' : '') + '" id="fc" tabindex="0" role="button" aria-label="Lật thẻ"><div class="front"><div class="inner">' + front + '</div></div><div class="back"><div class="inner">' + back + '</div></div></div></div>' +
    '<div class="row fc-nav"><button class="btn" id="prev"' + (F.i ? '' : ' disabled') + '>← Trước</button><button class="btn danger" id="again">Chưa nhớ</button><button class="btn pri" id="knew">Nhớ rồi →</button></div>';
  var fc = $('#fc');
  /** Turn the card over. */
  function flip() { F.flipped = !F.flipped; fc.classList.toggle('flip', F.flipped); }
  fc.onclick = function (e) { if (!e.target.closest('[data-vplay]')) flip(); };
  fc.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } };
  $('#prev').onclick = function () { F.i--; F.flipped = false; renderCards(); };
  /** Record the self-rating and move on. */
  function mark(ok) { F.res[F.i] = { id: c.id, ok: ok }; F.flipped = false; if (F.i + 1 < F.list.length) F.i++; else F.done = true; renderCards(); }
  $('#again').onclick = function () { mark(false); };
  $('#knew').onclick = function () { mark(true); };
}
/** Stage 2: multiple choice in both directions. */
function fcMC() {
  var c = F.list[F.i];
  if (!F.q) {
    var toEn = F.i % 2 === 0;
    var others = shuffle(D.cards.filter(function (x) { return x.id !== c.id && x.g === c.g; })).slice(0, 3);
    F.q = { toEn: toEn, opts: shuffle([c].concat(others)), picked: null };
  }
  var q = F.q;
  $('#fbody').innerHTML = '<div class="card"><div class="small mute">Câu ' + (F.i + 1) + '/' + F.list.length + (q.toEn ? ' · Chọn từ tiếng Anh' : ' · Chọn nghĩa tiếng Việt') + '</div>' +
    '<div class="prompt">' + esc(q.toEn ? c.vi : c.w) + '</div>' + (q.toEn ? (SET.face.en ? '<div class="mute">' + esc(c.en) + '</div>' : '') : (SET.face.listen ? btnPlay('w_' + c.id) : '')) +
    q.opts.map(function (o, k) { var cls = q.picked == null ? '' : o.id === c.id ? ' r-ok' : k === q.picked ? ' r-bad' : ''; return '<button type="button" class="opt wide' + cls + '" data-k="' + k + '"' + (q.picked == null ? '' : ' disabled') + '><b>' + 'ABCD'[k] + '</b><span>' + esc(q.toEn ? o.w : o.vi) + '</span></button>'; }).join('') +
    '<div id="fb"></div></div>';
  if (q.picked == null) each('[data-k]', function (b) { b.onclick = function () { q.picked = +b.getAttribute('data-k'); var ok = q.opts[q.picked].id === c.id; F.res[F.i] = { id: c.id, ok: ok }; renderCards(); play('w_' + c.id); }; });
  else fcFeedback(c, q.opts[q.picked].id === c.id);
}
/** Stage 3: type the word. */
function fcType() {
  var c = F.list[F.i];
  if (!F.q) F.q = { value: '', done: false, ok: false };
  var q = F.q;
  $('#fbody').innerHTML = '<div class="card"><div class="small mute">Câu ' + (F.i + 1) + '/' + F.list.length + ' · Gõ từ hoặc cụm từ tiếng Anh</div>' +
    '<div class="prompt">' + esc(c.vi) + '</div><div class="mute">' + esc(c.en) + '</div><div class="hintline">' + esc(skeleton(c.w)) + '</div>' +
    '<form id="tf" class="typerow"><input class="inp" id="ti" aria-label="Câu trả lời" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" value="' + esc(q.value) + '"' + (q.done ? ' disabled' : '') + '>' + (q.done ? '' : '<button class="btn pri">Kiểm tra</button>') + '</form><div id="fb"></div></div>';
  if (!q.done) {
    $('#ti').focus({ preventScroll: true });
    $('#tf').onsubmit = function (e) { e.preventDefault(); var v = $('#ti').value; if (!norm(v)) return; q.value = v; q.done = true; q.ok = matches(v, [c.w].concat(c.alt)); F.res[F.i] = { id: c.id, ok: q.ok }; renderCards(); play('w_' + c.id); };
  } else fcFeedback(c, q.ok);
}
/** First letter of each word followed by blanks. */
function skeleton(w) { return w.split(' ').map(function (p) { return p.charAt(0) + p.slice(1).replace(/[A-Za-z]/g, ' _'); }).join('   '); }
/** Explanation block and the Next button for flashcard questions. */
function fcFeedback(c, ok) {
  $('#fb').innerHTML = '<div class="' + (ok ? 'info good' : 'err') + '" style="margin-top:12px"><b>' + (ok ? 'Đúng!' : 'Chưa đúng.') + '</b> <b>' + esc(c.w) + '</b> ' + esc(c[SET.accent]) + ' ' + btnPlay('w_' + c.id) +
    (SET.lang !== 'en' ? '<div>' + esc(c.vi) + ' · ≈ ' + esc(c.syn) + '</div>' : '') + (SET.lang !== 'vi' ? '<div>' + esc(c.en) + '</div>' : '') +
    '<div><i>' + esc(c.ex) + '</i></div><div class="small">' + esc(c.note) + '</div></div><button class="btn pri" id="nx">' + (F.i + 1 < F.list.length ? 'Câu tiếp →' : 'Xem kết quả') + '</button>';
  var nx = $('#nx'); nx.focus({ preventScroll: true });
  nx.onclick = function () { F.q = null; if (F.i + 1 < F.list.length) F.i++; else F.done = true; renderCards(); };
}
/** Result of a flashcard run; also saved to the Practice sheet. */
function fcDone() {
  var res = F.res.filter(Boolean), good = res.filter(function (r) { return r.ok; }).length;
  var miss = res.filter(function (r) { return !r.ok; }).map(function (r) { return CARD[r.id]; });
  if (!F.saved || F.saved !== F.res) {
    F.saved = F.res;
    if (S.token && res.length) api('practice', { hw: HW, mode: 'flash-' + F.stage, items: res.map(function (r) { return { vocab: CARD[r.id].w, result: r.ok ? 'nho' : 'chua-nho' }; }) });
  }
  $('#fbody').innerHTML = '<div class="card"><h2>' + (F.stage === 'flip' ? 'Đã xem hết thẻ' : 'Xong lượt này') + '</h2><p><b>' + good + '/' + res.length + '</b> ' + (F.stage === 'flip' ? 'thẻ em đã nhớ.' : 'câu đúng.') + '</p>' +
    (miss.length ? '<div class="tw"><table><thead><tr><th>Cần ôn</th><th>Nghĩa</th><th></th></tr></thead><tbody>' + miss.map(function (c) { return '<tr><td><b>' + esc(c.w) + '</b></td><td>' + esc(c.vi) + '</td><td>' + btnPlay('w_' + c.id) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '') +
    '<div class="row" style="margin-top:14px">' + (miss.length ? '<button class="btn soft" id="rm">Ôn lại ' + miss.length + ' từ chưa nhớ</button>' : '') + '<button class="btn" id="ra">Làm lại</button>' +
    (F.stage !== 'type' ? '<button class="btn pri" id="ns">Sang bước ' + (F.stage === 'flip' ? '2 →' : '3 →') + '</button>' : '<button class="btn pri" id="tq">Làm bài tập →</button>') + '</div></div>';
  var rm = $('#rm'); if (rm) rm.onclick = function () { resetRun(miss); renderCards(); };
  $('#ra').onclick = function () { resetRun(); renderCards(); };
  var ns = $('#ns'); if (ns) ns.onclick = function () { F.stage = F.stage === 'flip' ? 'mc' : 'type'; resetRun(); renderCards(); };
  var tq = $('#tq'); if (tq) tq.onclick = function () { go('quiz'); };
}

/* ---------- graded exercises ---------- */
/** Open the exercises, resuming the draft when there is one. */
function openQuiz() { if (!draft) draft = newDraft(); activeAt = Date.now(); renderQuestion(); }
/** Text of a question's prompt. */
function promptHtml(q, done) {
  var p = q.part;
  if (p === 'A') return '<div class="small mute">Which word or phrase means…</div><div class="prompt">' + esc(q.q) + '</div>';
  if (p === 'B') return '<div class="small mute">Closest in meaning to…</div><div class="prompt">' + esc(q.q) + '</div>';
  if (p === 'C') { var c = CARD[q.card]; return '<div class="prompt">' + esc(c.vi) + '</div><div class="mute">' + esc(c.en) + '</div><div class="hintline">' + esc(skeleton(q.ans)) + '</div>'; }
  if (p === 'D') return '<div class="listen"><button type="button" class="btn pri big" data-vplay="w_' + q.card + '">▶ Nghe</button></div><div class="small mute" style="text-align:center">Gõ lại từ hoặc cụm từ em nghe được.</div>';
  return (p === 'F' ? '<div class="mbox"><div class="mbox-h">Khung từ</div>' + D.bank.map(function (w) { return '<button type="button" class="bankw" data-w="' + esc(w) + '"' + (done ? ' disabled' : '') + '>' + esc(w) + '</button>'; }).join('') + '</div>' : '') +
    '<div class="prompt sent">' + esc(q.q).replace('____', '<span class="gap">______</span>') + '</div>';
}
/** Explanation shown after answering (and in the final review). */
function explain(q, a) {
  var right = q.opts ? q.opts[0] : q.ans, ok = a && a.ok;
  var audio = q.part === 'E' || q.part === 'F' ? btnPlay('q_' + q.id, 'Cả câu') : q.card ? btnPlay('w_' + q.card, q.part === 'B' ? 'Nghe “' + esc(q.q) + '”' : 'Nghe') : '';
  return '<div class="' + (ok ? 'info good' : 'err') + ' exp"><div><b>' + (ok ? 'Đúng!' : a ? 'Chưa đúng.' : 'Bỏ trống.') + '</b> Đáp án: <b>' + esc(right) + '</b> ' + audio + '</div>' +
    (SET.lang !== 'en' ? '<div class="xl">' + esc(q.xvi) + '</div>' : '') + (SET.lang !== 'vi' ? '<div class="xl" lang="en">' + esc(q.xen) + '</div>' : '') + '</div>';
}
/** One question per screen. */
function renderQuestion() {
  if (!draft) return;
  var list = D.sec[draft.part], q = list[draft.i], a = draft.ans[q.id], p = PARTS.filter(function (x) { return x.k === draft.part; })[0];
  var n = answered(draft);
  var steps = PARTS.map(function (x) { var done = D.sec[x.k].filter(function (y) { return draft.ans[y.id]; }).length, m = D.sec[x.k].length; return '<button type="button" class="step' + (x.k === draft.part ? ' on' : done === m ? ' done' : '') + '" data-part="' + x.k + '" title="' + x.vi + '">' + x.k + ' <span class="sc">' + done + '/' + m + '</span></button>'; }).join('');
  var body;
  if (q.opts) {
    var order = draft.order[q.id].split('').map(Number);
    body = order.map(function (v, k) { var cls = !a ? '' : v === 0 ? ' r-ok' : v === a.v ? ' r-bad' : ''; return '<button type="button" class="opt wide' + cls + '" data-v="' + v + '"' + (a ? ' disabled' : '') + '><b>' + 'ABCD'[k] + '</b><span>' + esc(q.opts[v]) + '</span></button>'; }).join('');
  } else {
    body = '<form id="qf" class="typerow"><input class="inp' + (a ? (a.ok ? ' okk' : ' nok') : '') + '" id="qi" aria-label="Câu trả lời" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="Gõ câu trả lời…" value="' + esc(a ? a.v : '') + '"' + (a ? ' disabled' : '') + '>' + (a ? '' : '<button class="btn pri">Kiểm tra</button>') + '</form>';
  }
  app.innerHTML = '<div class="narrow"><div class="steps qsteps">' + steps + '</div><div class="prog"><i style="width:' + (n / TOTAL * 100) + '%"></i></div>' +
    '<div class="card"><div class="row"><h2 style="margin:0">' + p.k + '. ' + p.vi + '</h2><span class="sp"></span><span class="pill">Câu ' + (draft.i + 1) + '/' + list.length + '</span></div><p class="mute small">' + p.hint + '</p>' +
    promptHtml(q, !!a) + body + (a ? explain(q, a) : '') + '</div>' +
    '<div class="row qnav"><button class="btn" id="bk">← Trước</button><button class="btn" id="sv">Lưu</button><span class="sp"></span><button class="btn ' + (a ? 'pri' : '') + '" id="nx">' + (isLast() ? 'Nộp bài' : 'Câu tiếp →') + '</button></div>' +
    '<div style="text-align:center;margin-top:12px"><button class="btn sm soft" id="sb">Nộp bài (' + n + '/' + TOTAL + ' câu đã làm)</button></div></div>';
  each('[data-part]', function (b) { b.onclick = function () { draft.part = b.getAttribute('data-part'); var l = D.sec[draft.part]; var k = 0; while (k < l.length - 1 && draft.ans[l[k].id]) k++; draft.i = k; saveDraft(); renderQuestion(); }; });
  each('[data-v]', function (b) { b.onclick = function () { var v = +b.getAttribute('data-v'); draft.ans[q.id] = { v: v, ok: v === 0 }; saveDraft(); renderQuestion(); focusExp(); }; });
  each('[data-w]', function (b) { b.onclick = function () { var i = $('#qi'); if (i && !i.disabled) i.value = b.getAttribute('data-w'); }; });
  var qf = $('#qf'); if (qf) qf.onsubmit = function (e) { e.preventDefault(); if (draft.ans[q.id]) return; var v = $('#qi').value; if (!norm(v)) return toast('Em gõ câu trả lời đã nhé.'); draft.ans[q.id] = { v: v.trim().slice(0, 60), ok: matches(v, q.acc) }; saveDraft(); renderQuestion(); focusExp(); };
  $('#bk').disabled = draft.part === 'A' && draft.i === 0;
  $('#bk').onclick = function () { move(-1); };
  $('#nx').onclick = function () { if (isLast()) askSubmit(); else move(1); };
  $('#sv').onclick = function () { saveDraft(); if (S.token) syncDraft().then(function (r) { toast(r.ok ? 'Đã lưu bài đang làm.' : 'Đã lưu trên máy này (chưa gửi được lên mạng).'); }); else toast('Đã lưu trên máy này.'); };
  $('#sb').onclick = askSubmit;
}
/** Is the current question the very last one? */
function isLast() { return draft.part === 'F' && draft.i === D.sec.F.length - 1; }
/** Scroll the explanation into view on small screens. */
function focusExp() { var e = $('.exp'); if (e && e.scrollIntoView) e.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); var nx = $('#nx'); if (nx) nx.focus({ preventScroll: true }); }
/** Step to the next or previous question, crossing parts. */
function move(d) {
  var k = PARTS.map(function (p) { return p.k; }), pi = k.indexOf(draft.part);
  draft.i += d;
  if (draft.i >= D.sec[draft.part].length) { draft.part = k[pi + 1]; draft.i = 0; }
  else if (draft.i < 0) { draft.part = k[pi - 1]; draft.i = D.sec[draft.part].length - 1; }
  saveDraft(); renderQuestion(); window.scrollTo(0, 0);
}
/** Confirm before submitting, listing unanswered questions. */
function askSubmit() {
  var left = TOTAL - answered(draft);
  var miss = PARTS.map(function (p) { var m = D.sec[p.k].filter(function (q) { return !draft.ans[q.id]; }).length; return m ? 'phần ' + p.k + ': ' + m + ' câu' : ''; }).filter(Boolean).join(', ');
  var box = document.createElement('div'); box.className = 'modal';
  box.innerHTML = '<div class="card" role="dialog" aria-modal="true"><h2>Nộp bài?</h2><p>' + (left ? 'Còn <b>' + left + ' câu</b> chưa làm (' + miss + '). Câu bỏ trống tính sai.' : 'Em đã làm đủ ' + TOTAL + ' câu.') + '</p><div class="row"><button class="btn" id="no">Làm tiếp</button><span class="sp"></span><button class="btn pri" id="yes">Nộp bài</button></div></div>';
  document.body.appendChild(box);
  box.querySelector('#no').onclick = function () { box.remove(); };
  box.querySelector('#yes').onclick = function () { box.remove(); submit(); window.scrollTo(0, 0); };
}

/* ---------- result + history ---------- */
/** Result of one attempt with every explanation. */
function renderResult(rec, keep, onlyWrong) {
  var y = window.scrollY; S.view = 'result'; S.rec = rec; S.onlyWrong = !!onlyWrong; renderNav();
  var status = DEMO ? '<span class="pill warn">Chế độ demo: chỉ lưu trên máy này</span>' : rec.sent ? '<span class="pill ok">Đã gửi lên Google Sheet ✓</span>' : rec.failed ? '<span class="pill bad">Chưa gửi được lên Google Sheet</span> <button class="btn sm pri" id="snd">Gửi lại</button><div class="small mute">Điểm đã lưu trên máy. Kiểm tra mạng rồi bấm Gửi lại.</div>' : '<span class="pill warn">Đang gửi lên Google Sheet…</span>';
  var h = '<div class="narrow"><div class="card" style="text-align:center"><h1>' + rec.ten + '<span class="mute" style="font-size:.6em">/10</span></h1><p>' + (rec.correct != null ? 'Đúng ' + rec.correct + '/' + TOTAL + ' câu · ' : '') + when(rec.at) + (rec.late ? ' · nộp muộn' : '') + '</p>' + status + '</div>';
  if (rec.ans) {
    h += '<div class="kpis">' + PARTS.map(function (p) { var s = D.sec[p.k].filter(function (q) { return rec.ans[q.id] && rec.ans[q.id].ok; }).length; return '<div class="kpi"><div class="n">' + s + '/' + D.sec[p.k].length + '</div><div class="t">' + p.k + '. ' + p.vi + '</div></div>'; }).join('') + '</div>' +
      '<div class="tabs"><button type="button" id="all" class="' + (onlyWrong ? '' : 'on') + '">Tất cả câu</button><button type="button" id="wr" class="' + (onlyWrong ? 'on' : '') + '">Chỉ câu sai</button></div>';
    PARTS.forEach(function (p) {
      var rows = D.sec[p.k].map(function (q, n) { return { q: q, n: n, a: rec.ans[q.id] }; }).filter(function (x) { return !onlyWrong || !(x.a && x.a.ok); });
      if (!rows.length) return;
      h += '<div class="card"><h2>' + p.k + '. ' + p.vi + '</h2>' + rows.map(function (x) {
        var q = x.q, text = q.part === 'C' ? CARD[q.card].vi : q.part === 'D' ? 'Câu nghe' : q.q;
        var given = x.a ? (q.opts ? q.opts[x.a.v] : x.a.v) : '—';
        return '<div class="q"><div class="qh">' + (x.n + 1) + '. ' + esc(text) + '</div><div class="small mute">Em trả lời: ' + esc(given) + '</div>' + explain(q, x.a) + '</div>';
      }).join('') + '</div>';
    });
  } else h += '<div class="note">Lượt này làm trên máy khác nên ở đây chỉ có điểm.</div>';
  h += '<div class="row"><button class="btn pri" id="redo">Làm lại</button><button class="btn" id="hm">Về trang chính</button></div></div>';
  app.innerHTML = h;
  window.scrollTo(0, keep ? y : 0);
  var a = $('#all'); if (a) { a.onclick = function () { renderResult(rec, true, false); }; $('#wr').onclick = function () { renderResult(rec, true, true); }; }
  var snd = $('#snd'); if (snd) snd.onclick = function () { rec.failed = false; renderResult(rec, true, onlyWrong); send(rec); };
  $('#redo').onclick = function () { draft = null; put(key('draft'), null); go('quiz'); };
  $('#hm').onclick = function () { go('home'); };
}
/** List of every submitted attempt. */
function renderHist() {
  app.innerHTML = '<div class="narrow"><div class="card"><h2>Lịch sử làm bài</h2>' + (S.history.length ? '<div class="tw"><table><thead><tr><th>Lượt</th><th>Lúc</th><th class="num">Điểm</th><th>Sheet</th><th></th></tr></thead><tbody>' +
    S.history.map(function (h, i) { return '<tr><td>' + (S.history.length - i) + '</td><td>' + when(h.at) + '</td><td class="num"><b>' + h.ten + '</b></td><td>' + (h.sent ? '✓' : 'chờ gửi') + '</td><td><button class="btn sm" data-i="' + i + '">Xem</button></td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="mute">Em chưa nộp lượt nào.</p>') + '</div></div>';
  each('[data-i]', function (b) { b.onclick = function () { renderResult(S.history[+b.getAttribute('data-i')]); }; });
}

/* ---------- open / leave ---------- */
/** The student session the main site saved at sign-in (read only). */
function session() { var s = get('hw_sess', null); return s && s.token && s.user && s.user.role === 'student' ? s : null; }
/** Point the module at the signed-in student. */
function useSession(s) {
  if (!S.user || S.user.email !== s.user.email) { S.history = get('hwv12_hist_' + s.user.email, []); draft = null; F.list = null; F.group = 'all'; F.stage = 'flip'; }
  S.user = s.user; S.token = s.token;
}
var S = { user: null, token: null, history: [], view: '' };
/** Show the exercise inside the site's main area. */
function open() {
  var s = session(); if (!s) return;
  useSession(s);
  host.innerHTML = '<div id="vx"><div class="narrow"><button type="button" class="btn sm" id="vxBack">← Danh sách bài</button><div class="tabs" id="vxNav" role="tablist" style="margin-top:12px"></div></div><div id="vxBody"><div class="narrow card" style="text-align:center"><span class="spin"></span> Đang tải bài…</div></div></div>';
  root = host.querySelector('#vx'); app = root.querySelector('#vxBody'); nav = root.querySelector('#vxNav');
  var mine = root;
  root.querySelector('#vxBack').onclick = function () { var b = document.querySelector('#nav [data-v="list"]'); if (b) b.click(); };
  var brand = document.getElementById('brandTxt'); if (brand) brand.textContent = 'Unit 12 · Từ vựng';
  window.scrollTo(0, 0);
  need('vocab-audio.js').catch(function () {});
  needData().then(loadData).then(function () {
    if (mine !== root || !alive()) return;
    go('home'); flush().then(function () { if (alive() && S.view === 'home') renderHome(); });
  }, function () { if (mine === root && alive()) app.innerHTML = '<div class="narrow"><div class="err">Không tải được bài. Kiểm tra mạng rồi thử lại.</div></div>'; });
}
/** Keep work when the student moves to another part of the site. */
function leave() {
  if (S.view === 'quiz' && draft) { saveDraft(); syncDraft(); }
  activeAt = 0; clip.pause(); S.view = ''; root = null;
  var m = document.querySelector('.modal'); if (m) m.remove();
}

/* ---------- card on the homework list ---------- */
var fetched = {};
/** Status line for the homework-list card. */
function cardStatus(email) {
  var h = get('hwv12_hist_' + email, []), d = get('hwv12_draft_' + email, null);
  var n = d && d.ans ? Object.keys(d.ans).length : 0;
  if (h.length) return '<span class="pill ok">Đã nộp · cao nhất ' + Math.max.apply(null, h.map(function (x) { return parseFloat(String(x.ten).replace(',', '.')); })).toFixed(1).replace('.', ',') + '/10</span><span class="tiny mute">' + h.length + ' lần làm</span>';
  if (n) return '<span class="pill warn">Đang làm dở · ' + n + ' câu</span>';
  return Date.now() > DUE ? '<span class="pill bad">Quá hạn – vẫn nộp được</span>' : '<span class="pill warn">Chưa làm</span>';
}
/** Add the vocabulary card next to the assigned homework. */
function addCard() {
  var s = session(), box = host.querySelector('.narrow'); if (!s || !box || host.querySelector('#vxCard')) return;
  var grid = box.querySelector('.grid');
  if (!grid) { var empty = box.querySelector(':scope > .card'); if (empty) empty.hidden = true; grid = document.createElement('div'); grid.className = 'grid'; box.appendChild(grid); }
  var c = document.createElement('div'); c.className = 'card track'; c.id = 'vxCard'; c.setAttribute('role', 'button'); c.tabIndex = 0;
  c.innerHTML = '<div class="row"><span class="pill">Từ vựng</span><span class="sp"></span><span class="tiny mute">Hạn 23:59 05/01</span></div><h2 style="margin:10px 0">Advanced Listening Unit 12 · Ôn từ vựng</h2><div class="row" data-st>' + cardStatus(s.user.email) + '</div>';
  c.onclick = open; c.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } };
  grid.appendChild(c);
  if (!fetched[s.user.email]) {               // once per visit: pick up attempts made on another device
    fetched[s.user.email] = true; useSession(s);
    needData().then(loadData).then(function () { flush(); var st = host.querySelector('#vxCard [data-st]'); if (st) st.innerHTML = cardStatus(s.user.email); }, function () { fetched[s.user.email] = false; });
  }
}

/* ---------- teacher: score table (read only) ---------- */
/** Overlay with the vocabulary scores of every student. Nothing here changes any data. */
function teacherScores() {
  var a = null; try { a = JSON.parse(sessionStorage.getItem('hw_admin') || 'null'); } catch (e) { a = null; }
  if (!a || !a.token) return toast('Đăng nhập quản trị lại nhé.');
  var m = document.createElement('div'); m.className = 'modal'; m.id = 'vxAdm';
  m.innerHTML = '<div class="card" role="dialog" aria-modal="true" aria-label="Điểm từ vựng Unit 12"><div class="row"><h2 class="sp" style="margin:0">Điểm từ vựng Unit 12</h2><button type="button" class="btn sm" data-x>Đóng</button></div><div data-b><p class="mute"><span class="spin"></span> Đang tải…</p></div></div>';
  document.body.appendChild(m);
  m.querySelector('[data-x]').onclick = function () { m.remove(); };
  var body = m.querySelector('[data-b]');
  api('adminData', { token: a.token }).then(function (T) {
    if (!T.ok) { body.innerHTML = '<div class="err">Không tải được dữ liệu. Bấm ↻ Làm mới hoặc đăng nhập lại.</div>'; return; }
    var low = function (s) { return String(s || '').trim().toLowerCase(); };
    var classes = []; T.students.forEach(function (s) { String(s['class'] || '').split(/[,;]/).forEach(function (c) { c = c.trim(); if (c && classes.indexOf(c) < 0) classes.push(c); }); });
    var draw = function (cls) {
      var list = T.students.filter(function (s) { return !cls || String(s['class'] || '').split(/[,;]/).map(function (x) { return x.trim(); }).indexOf(cls) >= 0; });
      var rows = list.map(function (s) {
        var mine = function (x) { return low(x.email) === low(s.email) && x.hw === HW; };
        var R = T.responses.filter(function (x) { return mine(x) && x.track === 'TONG'; }).sort(function (x, y) { return String(y.timestamp).localeCompare(String(x.timestamp)); });
        var runs = {}; (T.practice || []).filter(mine).forEach(function (x) { runs[x.timestamp + x.mode] = 1; });
        return { s: s, R: R, runs: Object.keys(runs).length };
      }).sort(function (x, y) { return (y.R.length ? 1 : 0) - (x.R.length ? 1 : 0); });
      var fmt = function (v) { return Number(v).toFixed(1).replace('.', ','); };
      body.querySelector('[data-t]').innerHTML = '<p class="small"><b>' + rows.filter(function (r) { return r.R.length; }).length + '/' + rows.length + '</b> học sinh đã nộp.</p><div class="tw"><table><tr><th>Học sinh</th><th>Lớp</th><th class="num">Cao nhất</th><th class="num">Gần nhất</th><th class="num">Số lượt</th><th>Nộp lúc</th><th>Từng phần (lượt gần nhất)</th><th class="num">Flashcard</th></tr>' + rows.map(function (r) {
        var last = r.R[0], info = last ? String(last.selected) : '';
        return '<tr><td>' + esc(r.s.name) + '</td><td class="tiny">' + esc(r.s['class'] || '') + '</td><td class="num"><b>' + (last ? fmt(Math.max.apply(null, r.R.map(function (x) { return Number(x.score); }))) : '—') + '</b></td><td class="num">' + (last ? fmt(last.score) : '—') + '</td><td class="num">' + (r.R.length || '—') + '</td><td class="tiny">' + (last ? when(last.timestamp) + (info.indexOf('NỘP MUỘN') >= 0 ? ' <span class="pill bad">muộn</span>' : '') : '—') + '</td><td class="tiny">' + esc(info.split(' · đúng')[0] || '—') + '</td><td class="num">' + (r.runs || '—') + '</td></tr>';
      }).join('') + '</table></div>';
    };
    body.innerHTML = '<div class="row" style="margin:10px 0"><label for="vxCls"><b>Lớp:</b></label><select id="vxCls" class="inp" style="width:auto"><option value="">Tất cả</option>' + classes.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('') + '</select></div><div data-t></div>';
    body.querySelector('select').onchange = function () { draw(this.value); };
    draw('');
  });
}
/** Add the teacher's button to the dashboard header. */
function addAdminButton() {
  var r = host.querySelector('#refresh'); if (!r || host.querySelector('#vxScores')) return;
  var b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm soft'; b.id = 'vxScores'; b.textContent = 'Điểm từ vựng U12';
  b.onclick = teacherScores; r.parentNode.insertBefore(b, r);
}

/* ---------- watch the site's screens ---------- */
/** React whenever the main area is redrawn. */
function watch() {
  if (root && !host.contains(root)) leave();
  if (root) return;
  var h = host.querySelector('.narrow > h1'), t = host.querySelector('h1');
  if (h && h.textContent === 'Bài tập của em') addCard();
  else if (t && t.textContent === 'Bảng quản trị') addAdminButton();
}
new MutationObserver(watch).observe(host, { childList: true, subtree: true });

/* ---------- keyboard + leaving the page ---------- */
document.addEventListener('keydown', function (e) {
  if (!alive() || !/^[1-4]$/.test(e.key) || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || (S.view !== 'quiz' && S.view !== 'cards')) return;
  var o = app.querySelectorAll('.opt.wide:not([disabled])'); if (o[+e.key - 1]) o[+e.key - 1].click();
});
document.addEventListener('visibilitychange', function () { if (!alive() || S.view !== 'quiz' || !draft) return; if (document.visibilityState === 'hidden') { saveDraft(); syncDraft({ keepalive: true }); activeAt = 0; } else activeAt = Date.now(); });
window.addEventListener('online', function () { if (S.token && session()) send(alive() && S.view === 'result' ? S.rec : null); });
/* ---------- styles (only inside this module) ---------- */
(function () {
  var st = document.createElement('style'); st.id = 'vx-css'; st.textContent = "\n#vx .faces{display:flex;flex-wrap:wrap}#vx .faces .chip{font-size:13px;padding:5px 10px;margin:3px}\n#vx .fbar{padding:12px}#vx .chips{display:flex;flex-wrap:wrap}#vx .chips .chip{font-size:14px;padding:6px 12px;margin:3px}#vx .chip.on{background:var(--pri);border-color:var(--pri);color:var(--pri-ink)}\n#vx button.step{font:inherit;font-weight:600;font-size:14px;cursor:pointer;min-height:44px}\n#vx .qsteps{gap:4px}#vx .qsteps .step{padding:6px 2px;font-size:13px}\n#vx .prog{height:8px;border-radius:99px;background:color-mix(in srgb,var(--line2) 35%,transparent);margin-bottom:14px;overflow:hidden}#vx .prog i{display:block;height:100%;background:var(--pri);transition:width .3s}\n#vx .prompt{font-family:var(--f-head);font-weight:700;font-size:22px;line-height:1.35;margin:8px 0 10px;text-wrap:balance}#vx .prompt.sent{font-family:var(--f-body);font-weight:600;font-size:19px;line-height:1.7}\n#vx .gap{color:var(--pri);white-space:nowrap}\n#vx button.opt.wide{width:100%;text-align:left;font:inherit;color:var(--ink);min-height:48px}#vx button.opt.wide:disabled{opacity:1;cursor:default}\n#vx .typerow{display:flex;gap:8px;margin:12px 0 4px;flex-wrap:wrap}#vx .typerow .inp{flex:1 1 180px;width:auto;font-size:18px;min-height:48px;background:var(--card-solid)}\n#vx .inp.okk{border:2px solid var(--ok);background:var(--ok2)}#vx .inp.nok{border:2px solid var(--bad);background:var(--bad2)}\n#vx .hintline{font-family:ui-monospace,Menlo,monospace;font-size:17px;color:var(--mute);margin:8px 0;white-space:pre-wrap;overflow-wrap:anywhere}\n#vx .listen{text-align:center;margin:14px 0 6px}#vx .btn.big{font-size:20px;padding:16px 40px;border-radius:99px}\n#vx .bankw{border:1px solid var(--line2);background:var(--card-solid);border-radius:99px;padding:6px 12px;margin:3px;font:inherit;font-weight:600;color:var(--ink);min-height:36px}\n#vx .exp{margin-top:12px;color:var(--ink)}#vx .exp .xl{margin-top:6px;font-size:15px}\n#vx .info.good{background:var(--ok2)}\n#vx .qnav{margin-top:4px}#vx .qnav .btn{padding:10px 14px}\n#vx .fc{display:grid;height:auto;min-height:300px}#vx .fc>div{position:relative;inset:auto;grid-area:1/1;padding:20px 18px}\n#vx .fc .inner{width:100%;display:flex;flex-direction:column;gap:8px;align-items:center}\n#vx .fc .vi{font-size:26px;font-weight:700;font-family:var(--f-head)}#vx .ipa{color:var(--mute);font-size:17px}#vx .fline{font-size:16px}\n#vx .fc-nav{justify-content:center;margin:14px 0}\n#vx td{vertical-align:middle}#vx td:nth-child(2){white-space:nowrap}\n#vxAdm .card{max-width:1000px;width:100%;max-height:90vh;overflow:auto}\n@media(max-width:640px){#vx .card{padding:16px}#vx .fc .w{font-size:28px}#vx .fc{min-height:260px}#vx .chips{flex-wrap:nowrap;overflow-x:auto;padding-bottom:4px}#vx .chips .chip{white-space:nowrap;flex:none}}\n";
  document.head.appendChild(st);
})();
watch();
})();
