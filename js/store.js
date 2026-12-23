/* =========================================================================
   LƯU TRỮ DỮ LIỆU
   Dữ liệu là các "document" JSON theo đường dẫn:
     staff/<id>        – một nhân sự
     months/<YYYY-MM>  – một tháng lương (report, điều chỉnh, duyệt, thanh toán)
     meta/settings     – cài đặt chung
   Có 3 chế độ:
     local  – lưu trong trình duyệt này (mặc định khi mở file / GitHub Pages)
     gas    – lưu vào Google Sheet qua Apps Script (cả team dùng chung)
     claude – khi chạy bên trong Claude (artifact)
   ========================================================================= */
(function () {
  const CONN_KEY = 'payroll-conn-v1';
  const LOCAL_KEY = 'payroll-db-v1';
  const clone = o => (o == null ? o : JSON.parse(JSON.stringify(o)));
  function merge(a, b) {
    for (const k in b) {
      const v = b[k];
      if (v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object' && !Array.isArray(a[k])) merge(a[k], v);
      else a[k] = clone(v);
    }
    return a;
  }

  let data = {};            // path -> document
  const pendingPatch = {}, waiters = {}, timers = {};   // gom nhiều lần sửa nhỏ thành 1 lần ghi
  const dirty = () => Object.keys(pendingPatch).length > 0;
  let listeners = [];
  let backend = null;
  const emit = () => listeners.forEach(f => f(data));

  function getConn() {
    try { return JSON.parse(sessionStorage.getItem(CONN_KEY) || localStorage.getItem(CONN_KEY) || 'null'); } catch (e) { return null; }
  }
  /* remember = false: chỉ nhớ tới khi đóng tab */
  function setConn(c, remember = true) {
    try {
      localStorage.removeItem(CONN_KEY); sessionStorage.removeItem(CONN_KEY);
      if (c) (remember ? localStorage : sessionStorage).setItem(CONN_KEY, JSON.stringify(c));
    } catch (e) {}
  }
  /* URL Apps Script gắn sẵn trong js/config.js (nếu có) */
  const sheetUrl = () => ((window.SALARY_CONFIG && window.SALARY_CONFIG.gasUrl) || '').trim();
  function localDocs() { try { return JSON.parse(localStorage.getItem(LOCAL_KEY) || '{}'); } catch (e) { return {}; } }

  /* ---------- 1. Trình duyệt (localStorage) ---------- */
  const local = {
    name: 'local', label: 'Trình duyệt này',
    async start() {
      try { data = JSON.parse(localStorage.getItem(LOCAL_KEY) || '{}'); } catch (e) { data = {}; }
      emit();
    },
    persist() { try { localStorage.setItem(LOCAL_KEY, JSON.stringify(data)); } catch (e) { throw new Error('Trình duyệt hết dung lượng lưu trữ'); } },
    async set(p, d) { data[p] = clone(d); this.persist(); emit(); },
    async update(p, d) { if (!data[p]) throw new Error('Không tìm thấy ' + p); merge(data[p], d); this.persist(); emit(); },
    async remove(p) { delete data[p]; this.persist(); emit(); }
  };

  /* ---------- 2. Google Sheet qua Apps Script ---------- */
  function makeGas(url, key) {
    let pending = 0, timer = null;
    async function call(body) {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ key, ...body }) });
      const j = await r.json();
      if (j.error) throw new Error(j.error);
      return j;
    }
    async function pull() {
      if (pending || dirty()) return;
      const r = await fetch(url + (url.includes('?') ? '&' : '?') + 'key=' + encodeURIComponent(key) + '&t=' + Date.now());
      const j = await r.json();
      if (j.error) throw new Error(j.error);
      if (pending || dirty()) return;
      data = j.docs || {};
      emit();
    }
    async function write(fn) {
      pending++;
      try { return await fn(); } finally { pending--; }
    }
    return {
      name: 'gas', label: 'Google Sheet',
      async start() { await pull(); timer = setInterval(() => pull().catch(() => {}), 20000); },
      stop() { clearInterval(timer); },
      pull,
      async set(p, d) { data[p] = clone(d); emit(); await write(() => call({ op: 'set', path: p, data: d })); },
      async update(p, d) { if (!data[p]) throw new Error('Không tìm thấy ' + p); merge(data[p], d); emit(); await write(() => call({ op: 'update', path: p, data: d })); },
      async remove(p) { delete data[p]; emit(); await write(() => call({ op: 'delete', path: p })); },
      async bulk(docs) { await write(() => call({ op: 'bulk', docs })); await pull(); }
    };
  }

  /* ---------- 3. Bên trong Claude ---------- */
  const claudeBackend = {
    name: 'claude', label: 'Claude',
    db: null,
    async start() {
      const db = await window.claude.use('db');
      if (!db) throw new Error('Cần đăng nhập Claude để đọc dữ liệu');
      this.db = db;
      const put = (prefix, snap) => {
        for (const k of Object.keys(data)) if (k.startsWith(prefix + '/')) delete data[k];
        snap.docs.forEach(d => { data[prefix + '/' + d.id] = d.data(); });
        emit();
      };
      await new Promise(res => {
        let n = 0; const done = () => { if (++n === 2) res(); };
        db.collection('staff').onSnapshot(s => { put('staff', s); if (!s.metadata.fromCache || s.size) done(); }, done);
        db.collection('months').onSnapshot(s => { put('months', s); if (!s.metadata.fromCache || s.size) done(); }, done);
        db.doc('meta/settings').onSnapshot(s => { if (s.exists) data['meta/settings'] = s.data(); else delete data['meta/settings']; emit(); }, () => {});
        setTimeout(res, 10000);
      });
    },
    async set(p, d) { await this.db.doc(p).set(clone(d)); },
    async update(p, d) { await this.db.doc(p).update(clone(d)); },
    async remove(p) { await this.db.doc(p).delete(); }
  };

  /* ---------- Hàng đợi: mỗi document ghi lần lượt ---------- */
  const chains = {};
  const queue = (p, fn) => (chains[p] = (chains[p] || Promise.resolve()).then(fn, fn));

  window.Store = {
    get mode() { return backend ? backend.name : null; },
    get label() { return backend ? backend.label : ''; },
    get data() { return data; },
    conn: getConn,
    sheetUrl,
    onChange(f) { listeners.push(f); },
    /* Web có gắn sẵn Google Sheet nhưng máy này chưa đăng nhập */
    needsLogin() { const u = sheetUrl(), c = getConn(); return !!u && !(c && c.mode === 'gas' && c.url === u && c.key); },
    /* Đăng nhập bằng mật khẩu = KEY Apps Script. Trả về số mục trên Sheet trước khi đăng nhập. */
    async login(pass, remember, pushLocalIfEmpty) {
      const u = sheetUrl(), n = await this.testGas(u, pass);
      setConn({ mode: 'gas', url: u, key: pass }, remember);
      backend = makeGas(u, pass);
      const ld = localDocs();
      if (n === 0 && pushLocalIfEmpty && Object.keys(ld).length && await pushLocalIfEmpty(Object.keys(ld).length)) await backend.bulk(ld);
      await backend.start();
      return n;
    },
    logout() { setConn(null); },
    async start() {
      const c = getConn(), u = sheetUrl();
      if (u && c && c.mode === 'gas' && c.url === u && c.key) backend = makeGas(u, c.key);
      else if (c && c.mode === 'gas' && c.url && !u) backend = makeGas(c.url, c.key || '');
      else if (c && c.mode === 'local') backend = local;
      else if (window.claude && window.claude.use) backend = claudeBackend;
      else backend = local;
      await backend.start();
    },
    set: (p, d) => queue(p, () => backend.set(p, d)),
    /* Cập nhật hiện ngay trên màn hình; các lần sửa liên tiếp cùng một document được gom lại, ghi 1 lần sau 0,4 giây */
    update(p, d) {
      if (!data[p]) return queue(p, () => backend.update(p, d));
      merge(data[p], d); emit();
      pendingPatch[p] = merge(pendingPatch[p] || {}, clone(d));
      return new Promise((res, rej) => {
        (waiters[p] = waiters[p] || []).push({ res, rej });
        clearTimeout(timers[p]);
        timers[p] = setTimeout(() => {
          const patch = pendingPatch[p], ws = waiters[p] || [];
          delete waiters[p];
          queue(p, async () => {
            delete pendingPatch[p];
            try { await backend.update(p, patch); ws.forEach(w => w.res()); }
            catch (e) { ws.forEach(w => w.rej(e)); if (backend.pull) backend.pull().catch(() => {}); }
          });
        }, 400);
      });
    },
    remove: (p) => queue(p, () => backend.remove(p)),
    async refresh() { if (backend.pull) await backend.pull(); },
    /* Thử kết nối Google Sheet, trả về số document đang có ở Sheet */
    async testGas(url, key) {
      const g = makeGas(url, key);
      const r = await fetch(url + (url.includes('?') ? '&' : '?') + 'key=' + encodeURIComponent(key) + '&t=' + Date.now());
      const j = await r.json();
      if (j.error) throw new Error(j.error === 'unauthorized' ? 'Sai mật khẩu' : j.error);
      return Object.keys(j.docs || {}).length;
    },
    /* Chuyển sang chế độ mới; nếu pushCurrent = true thì đẩy dữ liệu hiện có lên Sheet */
    async switchTo(c, pushCurrent) {
      const current = clone(data);
      if (backend && backend.stop) backend.stop();
      setConn(c);
      if (c && c.mode === 'gas') {
        backend = makeGas(c.url, c.key);
        if (pushCurrent && Object.keys(current).length) await backend.bulk(current);
      } else if (c && c.mode === 'local') {
        backend = local;
        if (pushCurrent) { data = current; local.persist(); }
      } else backend = (window.claude && window.claude.use) ? claudeBackend : local;
      await backend.start();
    },
    /* Ghi nhiều document một lúc (khôi phục sao lưu) */
    async bulk(docs) {
      if (backend.bulk) return backend.bulk(docs);
      for (const [p, d] of Object.entries(docs)) await this.set(p, d);
    }
  };
})();
