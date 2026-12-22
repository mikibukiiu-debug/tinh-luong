/* =========================================================================
   WEB TÍNH LƯƠNG — giao diện & luồng 2 bước
   Bước 1: Duyệt chấm công  →  Bước 2: Bảng lương & thanh toán
   ========================================================================= */
(function () {
const { personCalc } = window.Engine;
const Store = window.Store;

/* ---------- Tiện ích ---------- */
const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => (n == null || n === '') ? '' : Math.round(+n).toLocaleString('en-US');
const dash = n => n ? fmt(n) : '—';
const sgn = n => n ? (n > 0 ? '+' : '−') + fmt(Math.abs(n)) : '';
const pnum = s => { const n = parseInt(String(s ?? '').replace(/[^\d\-]/g, ''), 10); return isNaN(n) ? 0 : n; };
const norm = s => String(s ?? '').normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const wd = d => { const [y, m, dd] = d.split('-').map(Number); return WD[new Date(y, m - 1, dd).getDay()]; };
const ddmm = d => d.slice(8, 10) + '/' + d.slice(5, 7);
const mLabel = m => m ? 'Tháng ' + (+m.slice(5, 7)) + '/' + m.slice(0, 4) : '';
const mShort = m => m ? m.slice(5, 7) + '/' + m.slice(0, 4) : '';
const pad = n => String(n).padStart(2, '0');
const nowStr = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const shiftMonth = (m, k) => { const [y, mo] = m.split('-').map(Number); const d = new Date(y, mo - 1 + k, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
const TYPE = { absent: 'Nghỉ không báo', late: 'Đi muộn', miss: 'Thiếu clock in/out' };
const sumOf = ls => k => ls.reduce((s, l) => s + (typeof k === 'function' ? k(l) : l[k]), 0);
function toast(t) { const e = document.createElement('div'); e.className = 'toast'; e.textContent = t; document.body.appendChild(e); setTimeout(() => e.remove(), 3200); }
const fail = e => { console.error(e); toast('Không lưu được: ' + (e && (e.message || e.code) || 'lỗi')); };

/* ---------- Trạng thái ---------- */
const S = { staff: new Map(), months: new Map(), settings: { ignore: [] }, cur: null, view: 'buoc-1', ready: false,
  f1: 'att', f2: 'all', c2: '', q1: '', q2: '', open: new Set(), detId: null };
const curM = () => S.months.get(S.cur);
const status = m => (m && m.status) || 'draft';
const locked = m => status(m) !== 'draft';
const mpath = () => 'months/' + S.cur;
const logAdd = (m, a) => [...((m && m.log) || []), { at: nowStr(), a }].slice(-50);

Store.onChange(data => {
  const staff = new Map(), months = new Map();
  for (const [p, d] of Object.entries(data)) {
    const [c, id] = p.split('/');
    if (c === 'staff') staff.set(id, { id, ...d });
    else if (c === 'months') months.set(id, { ...d, month: id });
  }
  S.staff = staff; S.months = months;
  S.settings = { ignore: [], ...(data['meta/settings'] || {}) };
  if (S.ready) render();
});

/* ---------- Tính toán ---------- */
function staffList() { return [...S.staff.values()].sort((a, b) => (a.order ?? 999) - (b.order ?? 999) || String(a.name).localeCompare(b.name, 'vi')); }
function findRow(m, name, account) {
  if (!m || !m.report) return null;
  const k1 = norm(account), k2 = norm(name);
  return m.report.rows.find(r => k1 && norm(r.name) === k1) || m.report.rows.find(r => norm(r.name) === k2) || null;
}
function monthLines(m, month) {
  if (m && m.snapshot) return m.snapshot.lines.map(l => { const x = (m.lines || {})[l.id] || {}; return { bhxh: 0, ...l, paid: !!x.paid, transId: x.transId || '', note: x.note || '' }; });
  const out = [];
  for (const st of staffList()) {
    const ln = ((m && m.lines) || {})[st.id] || {};
    if (ln.exclude) continue;
    if (!st.active && !ln.include) continue;
    if (st.start && st.start > month) continue;
    const salary = +st.salary || 0; let calc = null, row = null, noData = false;
    if (st.attendance) { row = findRow(m, st.name, st.account); if (row) calc = personCalc(salary, row.days, m.report.dates, ln.waived); else noData = true; }
    const z = { n: 0, amt: 0 }, total = calc ? calc.total : 0, actual = salary - total, adjust = +ln.adjust || 0;
    out.push({ id: st.id, name: st.name, cls: st.cls || '', position: st.position || '', salary, bhxh: +st.bhxh || 0, attendance: !!st.attendance, account: st.account || '', group: row ? row.group : '',
      recvName: st.recvName || '', bankNo: st.bankNo || '', bank: st.bank || '', payMethod: st.payMethod || '',
      absent: calc ? calc.absent : z, late: calc ? calc.late : z, miss: calc ? calc.miss : z, total, actual, adjust, reason: ln.reason || '', approved: actual + adjust,
      dayText: calc ? calc.dayText : '', waived: ln.waived || [], noData, paid: !!ln.paid, transId: ln.transId || '', note: ln.note || '' });
  }
  return out;
}
function unmatched(m) {
  if (!m || !m.report) return [];
  const ign = new Set((S.settings.ignore || []).map(norm)), keys = new Set();
  for (const st of S.staff.values()) { if (st.account) keys.add(norm(st.account)); keys.add(norm(st.name)); }
  return m.report.rows.filter(r => !keys.has(norm(r.name)) && !ign.has(norm(r.name)));
}

/* ---------- Hộp thoại ---------- */
function dialog(html, btns) {
  return new Promise(res => {
    const d = $('dlg');
    d.innerHTML = html + '<div class="acts">' + btns.map((b, i) => `<button class="btn ${b.c || ''}" data-i="${i}">${esc(b.t)}</button>`).join('') + '</div>';
    $('ov-dlg').hidden = false;
    const done = v => { $('ov-dlg').hidden = true; res(v); };
    d.querySelectorAll('.acts button').forEach(b => b.onclick = () => { const bt = btns[+b.dataset.i]; done(bt.get ? bt.get(d) : bt.v); });
    d.querySelector('.acts button:last-child').focus();
  });
}
const info = (t, msg) => dialog(`<h2>${t}</h2><p>${esc(msg)}</p>`, [{ t: 'Đóng' }]);

/* ---------- Import report ---------- */
function parseReport(aoa) {
  let hi = -1, di = [];
  for (let r = 0; r < Math.min(aoa.length, 8); r++) {
    const idx = []; (aoa[r] || []).forEach((c, i) => { if (/^\d{4}-\d{2}-\d{2}/.test(String(c).trim())) idx.push(i); });
    if (idx.length >= 5) { hi = r; di = idx; break; }
  }
  if (hi < 0) throw new Error('Không tìm thấy các cột ngày (dạng 2026-11-01 Sunday) trong 8 dòng đầu.');
  let gi = -1; for (let r = 0; r <= hi; r++) { const i = (aoa[r] || []).findIndex(c => String(c).trim() === 'Group'); if (i >= 0) { gi = i; break; } }
  const dates = di.map(i => String(aoa[hi][i]).trim().slice(0, 10));
  const rows = [];
  for (let r = hi + 1; r < aoa.length; r++) {
    const row = aoa[r] || [], name = String(row[0] ?? '').trim();
    if (!name) continue;
    rows.push({ name, group: gi >= 0 ? String(row[gi] ?? '').trim() : '', days: di.map(i => String(row[i] ?? '').trim()) });
  }
  if (!rows.length) throw new Error('Không có dòng nhân sự nào bên dưới tiêu đề.');
  return { month: dates[0].slice(0, 7), dates, rows };
}
const readAoa = wb => XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: '' });
async function doImport(rep, fileName) {
  const m = S.months.get(rep.month);
  if (m && locked(m)) return info('Không import được', `${mLabel(rep.month)} đã ${status(m) === 'paid' ? 'chốt thanh toán' : 'duyệt chấm công'}.${status(m) === 'approved' ? ' Hủy duyệt ở bước 1 nếu muốn import lại.' : ''}`);
  if (m && m.report && !(await dialog(`<h2>Thay report ${mLabel(rep.month)}?</h2><p>Report cũ sẽ được thay. Điều chỉnh và ghi chú đã nhập vẫn giữ nguyên.</p>`, [{ t: 'Hủy', c: 'ghost' }, { t: 'Thay report', c: 'pri', v: true }]))) return;
  const report = { dates: rep.dates, rows: rep.rows }, a = 'Import ' + fileName + ' (' + rep.rows.length + ' dòng)';
  const p = 'months/' + rep.month;
  await (m ? Store.update(p, { report, reportFile: fileName, importedAt: nowStr(), log: logAdd(m, a) })
           : Store.set(p, { month: rep.month, status: 'draft', report, reportFile: fileName, importedAt: nowStr(), lines: {}, log: logAdd(null, a) })).catch(fail);
  S.cur = rep.month; location.hash = 'buoc-1'; render();
  toast('Đã import ' + rep.rows.length + ' dòng · ' + mLabel(rep.month));
}
$('btn-import').onclick = () => dialog(`<h2>Import report chấm công</h2><p>File .xlsx hoặc .csv xuất từ máy chấm công, giữ nguyên 2 dòng tiêu đề. Tháng được lấy theo các cột ngày trong file. Bạn cũng có thể kéo thả file vào trang.</p>`,
  [{ t: 'Hủy', c: 'ghost' }, { t: 'Dán dữ liệu', v: 'paste' }, { t: 'Chọn file', c: 'pri', v: 'file' }])
  .then(v => { if (v === 'file') $('file-in').click(); if (v === 'paste') { $('ov-paste').hidden = false; $('paste-in').focus(); } });
$('file-in').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { if (!window.XLSX) throw new Error('Thư viện đọc Excel chưa tải xong, thử lại sau vài giây.');
    await doImport(parseReport(readAoa(XLSX.read(await f.arrayBuffer(), { type: 'array', raw: false }))), f.name);
  } catch (err) { info('Lỗi đọc file', err.message); }
};
$('paste-cancel').onclick = () => $('ov-paste').hidden = true;
$('paste-ok').onclick = async () => {
  const t = $('paste-in').value; if (!t.trim()) return;
  try { const rep = parseReport(readAoa(XLSX.read(t, { type: 'string', raw: true }))); $('ov-paste').hidden = true; $('paste-in').value = ''; await doImport(rep, 'Dán tay ' + nowStr()); }
  catch (err) { info('Lỗi dữ liệu dán', err.message); }
};

/* ---------- Thao tác tháng ---------- */
async function ensureMonth() { if (!curM()) await Store.set(mpath(), { month: S.cur, status: 'draft', report: null, lines: {}, log: logAdd(null, 'Tạo tháng') }); }
async function saveLine(id, patch) { try { await ensureMonth(); await Store.update(mpath(), { lines: { [id]: patch } }); } catch (e) { fail(e); } }

async function approve() {
  const m = curM(), lines = monthLines(m, S.cur);
  const nod = lines.filter(l => l.noData), unm = unmatched(m), chk = lines.filter(l => /Cần kiểm tra/.test(l.dayText));
  const warn = [nod.length && `${nod.length} người chấm công không có trong report`, unm.length && `${unm.length} account chưa gắn nhân sự`, chk.length && `${chk.length} người có ngày cần kiểm tra`].filter(Boolean);
  const v = await dialog(`<h2>Duyệt chấm công ${mShort(S.cur)}</h2><p>Thực nhận <b>${fmt(sumOf(lines)('approved'))}</b> cho ${lines.length} người. Sau khi duyệt, số liệu chuyển sang bước 2 để thanh toán; vẫn hủy duyệt được cho đến khi chốt thanh toán.</p>
    ${warn.length ? `<div class="note warn">${esc(warn.join(' · '))}</div>` : ''}<div class="fld"><label for="d-appr">Người duyệt</label><input id="d-appr" value="${esc(S.settings.lastApprover || '')}"></div>`,
    [{ t: 'Hủy', c: 'ghost' }, { t: 'Duyệt chấm công', c: 'pri', get: d => ({ name: d.querySelector('#d-appr').value.trim() }) }]);
  if (!v) return;
  const snap = lines.map(({ paid, transId, note, ...l }) => l);
  await Store.update(mpath(), { status: 'approved', snapshot: { lines: snap, approver: v.name, approvedAt: nowStr() }, log: logAdd(m, 'Duyệt chấm công' + (v.name ? ' · ' + v.name : '')) }).catch(fail);
  if (v.name && v.name !== S.settings.lastApprover) Store.set('meta/settings', { ...S.settings, lastApprover: v.name }).catch(() => {});
  location.hash = 'buoc-2';
}
async function unapprove() {
  if (!(await dialog(`<h2>Hủy duyệt ${mShort(S.cur)}?</h2><p>Quay về bước 1 và tính lại theo danh sách nhân sự hiện tại. Tick đã trả vẫn được giữ.</p>`, [{ t: 'Không', c: 'ghost' }, { t: 'Hủy duyệt', c: 'danger', v: true }]))) return;
  await Store.update(mpath(), { status: 'draft', snapshot: null, log: logAdd(curM(), 'Hủy duyệt') }).catch(fail);
  location.hash = 'buoc-1';
}
async function markPaid() {
  const un = monthLines(curM(), S.cur).filter(l => !l.paid);
  if (!(await dialog(`<h2>Chốt thanh toán ${mShort(S.cur)}?</h2><p>Tháng sẽ được lưu vĩnh viễn và khóa chỉnh sửa.</p>${un.length ? `<div class="note warn">${un.length} người chưa tick đã trả: ${esc(un.map(l => l.name).join(', '))}. Sau khi chốt vẫn tick đã trả được cho những người này.</div>` : '<div class="note ok">Tất cả đã được tick đã trả.</div>'}`,
    [{ t: 'Hủy', c: 'ghost' }, { t: 'Chốt thanh toán', c: 'pri', v: true }]))) return;
  await Store.update(mpath(), { status: 'paid', paidAt: nowStr(), log: logAdd(curM(), 'Chốt thanh toán') }).catch(fail);
}

/* ---------- Xuất file ---------- */
function download(filename, blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }
async function saveFile(filename, blob) {
  if (window.claude && window.claude.use) { try { const dl = await window.claude.use('downloads'); if (dl) return await dl.save({ filename, data: blob }); } catch (e) { return toast('Không tải được: ' + (e.message || e.code || 'đã hủy')); } }
  download(filename, blob);
}
function exportXlsx() {
  const m = curM(), lines = monthLines(m, S.cur); if (!window.XLSX) return toast('Thư viện Excel chưa tải xong');
  const sum = sumOf(lines), wb = XLSX.utils.book_new(), add = (rows, n) => XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), n);
  add([['Tên nhân sự', 'Class', 'Lương thanh toán', 'BHXH', 'Thực nhận', 'Lương trên ngày', 'Tên người nhận', 'STK', 'Ngân hàng', 'Thanh toán', 'Trans ID', 'Phương thức TT', 'Note', 'Vị trí'],
    ...lines.map(l => [l.name, l.cls, l.salary, l.bhxh || '', l.approved, Math.round(l.salary / 28), l.recvName, l.bankNo, l.bank, l.paid ? 'PAID' : 'UNPAID', l.transId, l.payMethod, l.note, l.position]),
    ['TỔNG CỘNG', '', sum('salary'), sum('bhxh'), sum('approved')]], 'Bảng lương');
  const al = lines.filter(l => l.attendance || l.adjust);
  add([['Tên nhân sự', 'Lương', 'Nghỉ không báo', 'Đi muộn', 'Thiếu clock in/out', 'Tổng trừ', 'SL nghỉ KB', 'SL muộn', 'SL thiếu clock', 'Thu nhập thực tế', 'Điều chỉnh', 'Lý do', 'Thu nhập duyệt', 'Ngày cụ thể'],
    ...al.map(l => [l.name, l.salary, l.absent.amt, l.late.amt, l.miss.amt, l.total, l.absent.n, l.late.n, l.miss.n, l.actual, l.adjust, l.reason, l.approved, l.dayText])], 'Duyệt chấm công');
  if (m && m.report) {
    const D = m.report.dates, det = [['Ngày', 'Thứ', 'Nhân sự', 'Khoản trừ', 'Diễn giải', 'Số tiền']], att = [['Tên nhân sự', 'Group', ...D.map(d => ddmm(d) + ' ' + wd(d)), 'Tổng trừ']];
    for (const l of lines) {
      if (!l.attendance) continue; const row = findRow(m, l.name, l.account); if (!row) continue;
      const c = personCalc(l.salary, row.days, D, l.waived);
      c.detail.forEach(x => det.push([ddmm(x.date), wd(x.date), l.name, TYPE[x.type], x.desc, x.amt]));
      att.push([l.name, row.group, ...c.days.map(d => d.label + (d.total && !d.waived ? ' -' + fmt(d.total) : '') + (d.waived ? ' (bỏ trừ)' : '')), c.total]);
    }
    add(att, 'Trạng thái chấm công'); add(det, 'Chi tiết trừ lương');
  }
  saveFile('Luong_' + S.cur + '.xlsx', new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
}
const copyText = t => navigator.clipboard.writeText(t).then(() => toast('Đã copy — dán vào Google Sheet được'), () => toast('Trình duyệt chặn copy'));
function copyFull() {
  copyText([['Tên nhân sự', 'Class', 'Lương thanh toán', 'BHXH', 'Thực nhận', 'Lương trên ngày', 'Tên người nhận', 'STK', 'Ngân hàng', 'Thanh toán', 'Trans ID', 'Phương thức TT', 'Note', 'Vị trí'].join('\t'),
    ...monthLines(curM(), S.cur).map(l => [l.name, l.cls, l.salary, l.bhxh || '', l.approved, Math.round(l.salary / 28), l.recvName, "'" + l.bankNo, l.bank, l.paid ? 'PAID' : 'UNPAID', l.transId, l.payMethod, l.note, l.position].join('\t'))].join('\n'));
}
function copyAtt() {
  copyText([['Tên nhân sự', 'Lương', 'Nghỉ không báo', 'Đi muộn', 'Thiếu clock', 'Tổng trừ', 'Thu nhập thực tế', 'Điều chỉnh', 'Lý do', 'Thu nhập duyệt', 'Ngày cụ thể'].join('\t'),
    ...monthLines(curM(), S.cur).filter(l => l.attendance || l.adjust).map(l => [l.name, l.salary, l.absent.amt, l.late.amt, l.miss.amt, l.total, l.actual, l.adjust, l.reason, l.approved, l.dayText.replace(/\n/g, ' | ')].join('\t'))].join('\n'));
}
function backup() {
  const docs = {}; for (const [p, d] of Object.entries(Store.data)) docs[p] = d;
  saveFile('Tinh_luong_backup_' + nowStr().slice(0, 10) + '.json', new Blob([JSON.stringify({ app: 'tinh-luong', version: 1, exportedAt: nowStr(), docs })], { type: 'application/json' }));
}
$('restore-in').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const j = JSON.parse(await f.text());
    let docs = j.docs;
    if (!docs && j.staff) { docs = {}; for (const [k, v] of Object.entries(j.staff)) docs['staff/' + k] = v; for (const [k, v] of Object.entries(j.months || {})) docs['months/' + k] = v; if (j.settings) docs['meta/settings'] = j.settings; }
    if (!docs) throw new Error('File không đúng định dạng sao lưu.');
    for (const p of Object.keys(docs)) if (p.startsWith('months/') && status(S.months.get(p.slice(7))) === 'paid') delete docs[p];
    const ns = Object.keys(docs).filter(p => p.startsWith('staff/')).length, nm = Object.keys(docs).filter(p => p.startsWith('months/')).length;
    if (!(await dialog(`<h2>Khôi phục dữ liệu?</h2><p>${ns} nhân sự và ${nm} tháng trong file sẽ ghi đè dữ liệu cùng mã. Tháng đã chốt thanh toán ở đây được giữ nguyên.</p>`, [{ t: 'Hủy', c: 'ghost' }, { t: 'Khôi phục', c: 'pri', v: true }]))) return;
    await Store.bulk(docs); toast('Đã khôi phục'); $('ov-set').hidden = true;
  } catch (err) { info('Lỗi khôi phục', err.message); }
};

/* ---------- Giao diện: phần chung ---------- */
function renderTop(lines) {
  const m = curM(), st = status(m);
  $('m-label').textContent = mLabel(S.cur); $('m-pick').value = S.cur;
  const s1 = $('st1'), s2 = $('st2'), att = lines.filter(l => l.attendance).length;
  s1.classList.toggle('done', st !== 'draft'); s2.classList.toggle('done', st === 'paid');
  s1.querySelector('.n').textContent = st !== 'draft' ? '✓' : '1';
  s2.querySelector('.n').textContent = st === 'paid' ? '✓' : '2';
  $('st1-t').textContent = !m ? 'Chưa có dữ liệu' : st === 'draft' ? (m.report ? `Chờ duyệt · ${att} người chấm công` : 'Chưa import report') : 'Đã duyệt' + (m.snapshot && m.snapshot.approver ? ' · ' + m.snapshot.approver : '');
  $('st2-t').textContent = st === 'draft' ? 'Mở sau khi duyệt chấm công' : st === 'paid' ? 'Đã chốt · ' + (m.paidAt || '').slice(0, 10) : `Đã trả ${lines.filter(l => l.paid).length}/${lines.length}`;
  s1.classList.toggle('on', S.view === 'buoc-1'); s2.classList.toggle('on', S.view === 'buoc-2');
  for (const a of document.querySelectorAll('#tabs a')) a.classList.toggle('on', a.getAttribute('href') === '#' + S.view);
}
function cards(list) { return `<div class="cards">${list.map(([k, v, s, hl]) => `<div class="card${hl ? ' hl' : ''}"><span>${k}</span><b>${v}</b>${s ? `<small>${s}</small>` : ''}</div>`).join('')}</div>`; }
const emptyMonth = () => `<div class="empty"><h2>${mLabel(S.cur)} chưa có dữ liệu</h2><p>Import report chấm công để bắt đầu tính lương tháng này.</p><div class="bar" style="justify-content:center"><button class="btn pri" id="e-imp">Import chấm công</button><button class="btn ghost" id="e-new">Tạo tháng không cần report</button></div></div>`;
function warnBlock(m, lines) {
  if (locked(m)) return '';
  let h = ''; const unm = unmatched(m), nod = lines.filter(l => l.noData);
  if (!m.report) h += `<div class="note warn">Chưa import report chấm công — người chấm công chưa bị tính khoản trừ.</div>`;
  if (unm.length) h += `<div class="note warn"><span>Report có account chưa gắn nhân sự:</span> ${unm.map(r => `<button class="btn ghost" style="min-height:30px;padding:2px 10px" data-map="${esc(r.name)}">${esc(r.name)} ›</button>`).join('')}</div>`;
  if (nod.length && m.report) h += `<div class="note warn">Có chấm công nhưng không thấy trong report: ${esc(nod.map(l => l.name).join(', '))}. Kiểm tra tên account ở tab Nhân sự.</div>`;
  return h;
}
const chev = '<td class="chev" aria-hidden="true">›</td>';

/* ---------- Bước 1: Duyệt chấm công ---------- */
function vStep1(lines) {
  const m = curM(), st = status(m), lk = locked(m), v = $('v-buoc-1');
  if (!m) { v.innerHTML = emptyMonth(); return; }
  const all = sumOf(lines);
  let h = cards([
    ['Người chấm công', lines.filter(l => l.attendance).length, `trên ${lines.length} nhân sự`],
    ['Trừ chấm công', all('total') ? '−' + fmt(all('total')) : '0', `${all(l => l.absent.n)} nghỉ KB · ${all(l => l.late.n)} muộn · ${all(l => l.miss.n)} thiếu clock`],
    ['Điều chỉnh', sgn(all('adjust')) || '0', `${lines.filter(l => l.adjust).length} người có thưởng / trừ`],
    ['Thu nhập duyệt', fmt(all('approved')), 'tổng cả bảng lương', 1]]);
  h += warnBlock(m, lines);
  if (st !== 'draft') h += `<div class="note ok"><span>Đã duyệt chấm công${m.snapshot && m.snapshot.approver ? ' bởi ' + esc(m.snapshot.approver) : ''} lúc ${esc(m.snapshot ? m.snapshot.approvedAt : '')}.</span><span class="sp"></span><a class="btn" href="#buoc-2">Sang bước 2 →</a></div>`;
  h += `<div class="bar"><input class="search" id="q1" placeholder="Tìm tên…" value="${esc(S.q1)}"><select id="f1"><option value="att">Người chấm công</option><option value="ded">Có trừ hoặc điều chỉnh</option><option value="all">Tất cả nhân sự</option></select><span class="sp"></span>
    <button class="btn ghost" id="b-copy1">Copy</button>${st === 'draft' ? '<button class="btn pri" id="b-appr">Duyệt chấm công</button>' : ''}${st === 'approved' ? '<button class="btn ghost danger" id="b-unappr">Hủy duyệt</button>' : ''}</div>`;
  let ls = lines; const q = norm(S.q1); if (q) ls = ls.filter(l => norm(l.name).includes(q));
  if (S.f1 === 'att') ls = ls.filter(l => l.attendance || l.adjust); if (S.f1 === 'ded') ls = ls.filter(l => l.total || l.adjust);
  const sum = sumOf(ls);
  h += `<div class="panel" data-live><table><thead><tr><th>Nhân sự</th><th class="num hide-s">Lương</th><th class="num">Trừ chấm công</th><th class="num">Điều chỉnh</th><th class="hide-s">Lý do</th><th class="num">Thu nhập duyệt</th><th></th></tr></thead><tbody>` +
    ls.map(l => {
      const o = S.open.has('1' + l.id);
      const badges = [l.absent.n && `<span class="badge b-red">${l.absent.n} nghỉ</span>`, l.late.n && `<span class="badge b-amb">${l.late.n} muộn</span>`, l.miss.n && `<span class="badge b-amb">${l.miss.n} thiếu</span>`].filter(Boolean).join(' ');
      return `<tr class="row${o ? ' open' : ''}" data-id="${esc(l.id)}" data-k="1">
        <td><span class="who">${esc(l.name)}</span>${l.attendance ? '' : '<span class="chip">không chấm công</span>'}${l.noData && m.report ? '<span class="chip neg">không có data</span>' : ''}<div class="sub">${badges || esc(l.cls)}</div></td>
        <td class="num mute hide-s">${fmt(l.salary)}</td>
        <td class="num ${l.total ? 'neg' : 'mute'}">${l.total ? '−' + fmt(l.total) : '—'}</td>
        <td class="num">${lk ? (l.adjust ? `<span class="${l.adjust < 0 ? 'neg' : 'pos'}">${sgn(l.adjust)}</span>` : '<span class="mute">—</span>') : `<input class="cell-in r" data-f="adjust" value="${l.adjust ? (l.adjust < 0 ? '-' : '+') + fmt(Math.abs(l.adjust)) : ''}" inputmode="numeric" placeholder="+ / −" aria-label="Điều chỉnh ${esc(l.name)}">`}</td>
        <td class="hide-s">${lk ? `<span class="mute">${esc(l.reason) || '—'}</span>` : `<input class="cell-in" data-f="reason" value="${esc(l.reason)}" placeholder="Thưởng, KPI, ứng…" aria-label="Lý do ${esc(l.name)}">`}</td>
        <td class="num"><b>${fmt(l.approved)}</b></td>${chev}</tr>` +
        (o ? `<tr class="xp"><td colspan="7"><div class="kv">
          <div><span>Lương</span><b>${fmt(l.salary)}</b></div>
          <div><span>Nghỉ không báo</span><b class="${l.absent.n ? 'neg' : ''}">${l.absent.n ? l.absent.n + ' ngày · −' + fmt(l.absent.amt) : '—'}</b></div>
          <div><span>Đi muộn</span><b class="${l.late.n ? 'neg' : ''}">${l.late.n ? l.late.n + ' lần · −' + fmt(l.late.amt) : '—'}</b></div>
          <div><span>Thiếu clock in/out</span><b class="${l.miss.n ? 'neg' : ''}">${l.miss.n ? l.miss.n + ' lần · −' + fmt(l.miss.amt) : '—'}</b></div>
          <div><span>Thu nhập thực tế</span><b>${fmt(l.actual)}</b></div>
          ${l.group ? `<div><span>Ca làm</span><b>${esc(l.group)}</b></div>` : ''}
          ${l.reason ? `<div class="wide"><span>Lý do điều chỉnh</span><b>${esc(l.reason)}</b></div>` : ''}
          ${l.dayText ? `<div class="wide"><span>Ngày cụ thể</span><div class="days">${esc(l.dayText)}</div></div>` : ''}
          <div class="wide bar" style="margin:4px 0 0">${l.attendance && m.report ? `<button class="btn" data-det="${esc(l.id)}">Xem từng ngày${lk ? '' : ' / bỏ trừ ngày'}</button>` : ''}${lk ? '' : `<button class="btn ghost danger" data-excl="${esc(l.id)}">Loại khỏi tháng này</button>`}</div>
        </div></td></tr>` : '');
    }).join('') +
    `<tr class="tot"><td>Tổng · ${ls.length} người</td><td class="num hide-s">${fmt(sum('salary'))}</td><td class="num neg">${sum('total') ? '−' + fmt(sum('total')) : '—'}</td><td class="num">${sgn(sum('adjust')) || '—'}</td><td class="hide-s"></td><td class="num">${fmt(sum('approved'))}</td><td></td></tr></tbody></table></div>
    <p class="hint">Bấm vào một dòng để xem chi tiết. Mọi khoản cộng / trừ (thưởng, KPI, ứng, giảm trừ) nhập ở cột <b>Điều chỉnh</b>, ví dụ <b>+500000</b> hoặc <b>-200000</b>.${S.f1 === 'att' ? ' Chọn "Tất cả nhân sự" để điều chỉnh cho người không chấm công.' : ''}</p>`;
  if (m.log && m.log.length) h += `<details style="margin-top:16px"><summary class="sub" style="cursor:pointer">Nhật ký tháng (${m.log.length})</summary><ul class="sub">${m.log.slice().reverse().map(x => `<li>${esc(x.at)} · ${esc(x.a)}</li>`).join('')}</ul></details>`;
  v.innerHTML = h; $('f1').value = S.f1;
}

/* ---------- Bước 2: Bảng lương & thanh toán ---------- */
function vStep2(lines) {
  const m = curM(), st = status(m), v = $('v-buoc-2');
  if (!m) { v.innerHTML = emptyMonth(); return; }
  const pay = st !== 'draft', all = sumOf(lines), paidN = lines.filter(l => l.paid).length, rem = lines.filter(l => !l.paid).reduce((s, l) => s + l.approved, 0);
  let h = cards([
    ['Nhân sự', lines.length, `${new Set(lines.map(l => l.cls)).size} class`],
    ['Tổng lương', fmt(all('salary')), `BHXH ${fmt(all('bhxh'))}`],
    ['Thực nhận', fmt(all('approved')), all('approved') !== all('salary') ? `chênh ${sgn(all('approved') - all('salary'))} so với lương` : 'bằng tổng lương', 1],
    ['Đã trả', `${paidN}/${lines.length}`, `còn phải trả ${fmt(rem)}`]]);
  if (!pay) h += `<div class="note warn"><span>Chấm công chưa duyệt — số Thực nhận đang tạm tính, chưa tick thanh toán được.</span><span class="sp"></span><a class="btn" href="#buoc-1">← Về bước 1</a></div>`;
  if (st === 'paid') h += `<div class="note ok">Đã chốt thanh toán lúc ${esc(m.paidAt || '')}. Tháng này được lưu vĩnh viễn.</div>`;
  h += `<div class="bar"><input class="search" id="q2" placeholder="Tìm tên / người nhận…" value="${esc(S.q2)}"><select id="f2"><option value="all">Tất cả</option><option value="unpaid">Chưa trả</option><option value="paid">Đã trả</option></select><select id="c2"><option value="">Mọi class</option>${[...new Set(lines.map(l => l.cls).filter(Boolean))].map(c => `<option>${esc(c)}</option>`).join('')}</select><span class="sp"></span>
    <button class="btn ghost" id="b-copy">Copy</button><button class="btn ghost" id="b-xlsx">Tải Excel</button>${st === 'approved' ? '<button class="btn pri" id="b-paid">Chốt thanh toán</button>' : ''}</div>`;
  let ls = lines; const q = norm(S.q2); if (q) ls = ls.filter(l => norm(l.name).includes(q) || norm(l.recvName).includes(q));
  if (S.f2 === 'unpaid') ls = ls.filter(l => !l.paid); if (S.f2 === 'paid') ls = ls.filter(l => l.paid); if (S.c2) ls = ls.filter(l => l.cls === S.c2);
  const sum = sumOf(ls);
  h += `<div class="panel" data-live><table><thead><tr><th>Nhân sự</th><th class="num">Thực nhận</th><th class="hide-s">Ngân hàng · STK</th><th>Thanh toán</th><th class="hide-s">Trans ID</th><th></th></tr></thead><tbody>` +
    ls.map(l => {
      const o = S.open.has('2' + l.id), lp = !pay || (st === 'paid' && l.paid), d = l.approved - l.salary;
      return `<tr class="row${o ? ' open' : ''}" data-id="${esc(l.id)}" data-k="2">
        <td><span class="who">${esc(l.name)}</span><div class="sub">${esc(l.cls)}${l.position ? ' · ' + esc(l.position) : ''}</div></td>
        <td class="num"><b>${fmt(l.approved)}</b>${d ? `<div class="sub ${d < 0 ? 'neg' : 'pos'}">${sgn(d)}</div>` : ''}</td>
        <td class="hide-s">${esc(l.bank) || '<span class="mute">—</span>'}<div class="sub">${esc(l.bankNo)}</div></td>
        <td><label class="pay${l.paid ? ' on' : ''}"><input type="checkbox" data-f="paid" ${l.paid ? 'checked' : ''} ${lp ? 'disabled' : ''} aria-label="Đã trả ${esc(l.name)}">${l.paid ? 'Đã trả' : 'Chưa trả'}</label></td>
        <td class="hide-s">${lp ? `<span class="mute">${esc(l.transId) || '—'}</span>` : `<input class="cell-in" data-f="transId" value="${esc(l.transId)}" placeholder="—" aria-label="Trans ID ${esc(l.name)}">`}</td>${chev}</tr>` +
        (o ? `<tr class="xp"><td colspan="6"><div class="kv">
          <div><span>Lương thanh toán</span><b>${fmt(l.salary)}</b></div><div><span>BHXH</span><b>${dash(l.bhxh)}</b></div><div><span>Lương trên ngày</span><b>${fmt(l.salary / 28)}</b></div>
          ${d ? `<div><span>Chênh so với lương</span><b class="${d < 0 ? 'neg' : 'pos'}">${sgn(d)}</b></div>` : ''}
          <div><span>Tên người nhận</span><b>${esc(l.recvName) || '—'}</b></div><div><span>Số tài khoản</span><b>${esc(l.bankNo) || '—'}</b></div><div><span>Ngân hàng</span><b>${esc(l.bank) || '—'}</b></div>
          <div><span>Phương thức TT</span><b>${esc(l.payMethod) || '—'}</b></div>
          ${l.reason ? `<div class="wide"><span>Lý do điều chỉnh (bước 1)</span><b>${esc(l.reason)}</b></div>` : ''}
          <div class="wide fld"><label for="nt-${esc(l.id)}">Note</label>${st === 'paid' && l.paid ? `<b>${esc(l.note) || '—'}</b>` : `<input id="nt-${esc(l.id)}" style="width:100%" data-f="note" data-id2="${esc(l.id)}" value="${esc(l.note)}" placeholder="Ghi chú thanh toán">`}</div>
          ${lp ? '' : `<div class="wide fld hide-l"><label for="ti-${esc(l.id)}">Trans ID</label><input id="ti-${esc(l.id)}" style="width:100%" data-f="transId" data-id2="${esc(l.id)}" value="${esc(l.transId)}"></div>`}
        </div></td></tr>` : '');
    }).join('') +
    `<tr class="tot"><td>Tổng · ${ls.length} người</td><td class="num">${fmt(sum('approved'))}</td><td class="hide-s"></td><td>${ls.filter(l => l.paid).length}/${ls.length}</td><td class="hide-s"></td><td></td></tr></tbody></table></div>
    <p class="hint">Bấm vào một dòng để xem lương gốc, BHXH, người nhận, phương thức thanh toán và ghi note.</p>`;
  v.innerHTML = h; $('f2').value = S.f2; $('c2').value = S.c2;
}

/* ---------- Lịch chấm công ---------- */
function vCal() {
  const m = curM(), v = $('v-lich');
  if (!m || !m.report) { v.innerHTML = `<div class="empty"><h2>Chưa có report chấm công ${mShort(S.cur)}</h2><p>Import report để xem lịch.</p><button class="btn pri" id="e-imp">Import chấm công</button></div>`; return; }
  const D = m.report.dates, lines = monthLines(m, S.cur).filter(l => l.attendance && !l.noData);
  const short = d => d.kind === 'off' ? '' : d.cls === 'ok' ? '✓' : d.label.replace('Nghỉ không báo', 'Nghỉ').replace('Nghỉ có báo', 'Có báo').replace('Cần kiểm tra', '?').replace('Đúng giờ + ', '').replace('Thiếu clock ', 'Thiếu ').replace(' + ', '\n');
  let h = `<div class="legend">${[['ok', '✓ Đúng giờ'], ['late', 'Muộn'], ['miss', 'Thiếu clock'], ['absent', 'Nghỉ không báo'], ['leave', 'Nghỉ có báo'], ['check', 'Cần kiểm tra']].map(([k, t]) => `<span class="k-${k}">${t}</span>`).join('')}</div>
    <div class="panel"><table class="cal"><thead><tr><th>Nhân sự</th>${D.map(d => `<th class="${wd(d) === 'CN' ? 'wkend' : ''}">${d.slice(8, 10)}<br><span class="sub">${wd(d)}</span></th>`).join('')}<th>Trừ</th></tr></thead><tbody>`;
  for (const l of lines) {
    const row = findRow(m, l.name, l.account), c = personCalc(l.salary, row.days, D, l.waived);
    h += `<tr><td><a href="#" data-det="${esc(l.id)}">${esc(l.name)}</a><div class="sub">${esc(row.group)}</div></td>${c.days.map(d => `<td class="c k-${d.cls}"${d.waived ? ' style="text-decoration:line-through;opacity:.5"' : ''} title="${esc(d.label)}${d.total ? ' · −' + fmt(d.total) : ''}">${esc(short(d))}</td>`).join('')}<td class="num neg">${c.total ? fmt(c.total) : '<span class="mute">—</span>'}</td></tr>`;
  }
  v.innerHTML = h + '</tbody></table></div><p class="hint">Rê chuột vào ô để xem số tiền trừ; bấm tên để xem chi tiết từng ngày.</p>';
}

/* ---------- Nhân sự ---------- */
function vStaff() {
  const L = staffList(), q = norm(S.qs || '');
  const ls = q ? L.filter(s => norm(s.name).includes(q) || norm(s.cls).includes(q)) : L;
  $('v-nhan-su').innerHTML = cards([['Đang làm', L.filter(s => s.active).length, ''], ['Có chấm công', L.filter(s => s.attendance && s.active).length, ''], ['Tổng lương', fmt(L.filter(s => s.active).reduce((a, s) => a + (+s.salary || 0), 0)), 'người đang làm'], ['Class', new Set(L.map(s => s.cls).filter(Boolean)).size, '']]) +
    `<div class="bar"><input class="search" id="qs" placeholder="Tìm tên / class…" value="${esc(S.qs || '')}"><span class="sp"></span><button class="btn pri" id="b-add">+ Thêm nhân sự</button></div>
    <div class="panel"><table><thead><tr><th>Nhân sự</th><th class="num">Lương</th><th>Chấm công</th><th class="hide-s">Thanh toán</th><th></th></tr></thead><tbody>${ls.map(s => `<tr${s.active ? '' : ' style="opacity:.5"'}>
      <td><span class="who">${esc(s.name)}</span><div class="sub">${esc([s.cls, s.position].filter(Boolean).join(' · '))}${s.active ? '' : ' · nghỉ việc'}${s.start ? ' · từ ' + mShort(s.start) : ''}</div></td>
      <td class="num">${fmt(s.salary)}</td>
      <td>${s.attendance ? `<span class="badge b-acc">Có</span> <span class="sub">${esc(s.account || s.name)}</span>` : '<span class="mute">—</span>'}</td>
      <td class="hide-s sub">${esc([s.bank, s.payMethod].filter(Boolean).join(' · ')) || '—'}</td>
      <td style="text-align:right"><button class="btn ghost" data-edit="${esc(s.id)}">Sửa</button></td></tr>`).join('')}</tbody></table></div>
    <p class="hint">Thay đổi nhân sự áp dụng cho tháng chưa duyệt. Tháng đã duyệt / đã chốt giữ nguyên số liệu lúc duyệt.</p>`;
}

/* ---------- Lịch sử ---------- */
function vHist() {
  const ms = [...S.months.values()].sort((a, b) => b.month.localeCompare(a.month));
  const lbl = { draft: ['Chờ duyệt', 'b-amb'], approved: ['Chờ thanh toán', 'b-acc'], paid: ['Đã thanh toán', 'b-grn'] };
  $('v-lich-su').innerHTML = ms.length ? `<div class="panel"><table><thead><tr><th>Tháng</th><th>Trạng thái</th><th class="num hide-s">Nhân sự</th><th class="num hide-s">Trừ chấm công</th><th class="num">Thực nhận</th><th></th></tr></thead><tbody>` +
    ms.map(m => { const ls = monthLines(m, m.month), s = sumOf(ls), [t, c] = lbl[status(m)];
      return `<tr><td><b>${mShort(m.month)}</b><div class="sub">${m.paidAt ? 'chốt ' + esc(m.paidAt) : m.snapshot ? 'duyệt ' + esc(m.snapshot.approvedAt) : esc(m.reportFile || '')}</div></td><td><span class="badge ${c}">${t}</span></td><td class="num hide-s">${ls.length}</td><td class="num neg hide-s">${s('total') ? '−' + fmt(s('total')) : '—'}</td><td class="num"><b>${fmt(s('approved'))}</b></td><td style="text-align:right"><button class="btn ghost" data-open="${esc(m.month)}">Mở</button></td></tr>`; }).join('') + '</tbody></table></div>'
    : `<div class="empty"><h2>Chưa có tháng nào</h2><p>Import report chấm công để tạo tháng đầu tiên.</p></div>`;
}

/* ---------- Vẽ lại ---------- */
const VIEWS = { 'buoc-1': 'v-buoc-1', 'buoc-2': 'v-buoc-2', lich: 'v-lich', 'nhan-su': 'v-nhan-su', 'lich-su': 'v-lich-su', rule: 'v-rule' };
function render() {
  const ae = document.activeElement;
  if (!S.force && ae && (ae.tagName === 'TEXTAREA' || (ae.tagName === 'INPUT' && !/checkbox|radio/.test(ae.type))) && ae.closest('[data-live]')) { S.pend = true; return; }
  S.force = false; S.pend = false;
  for (const k in VIEWS) $(VIEWS[k]).hidden = k !== S.view;
  if (!S.ready) return;
  $('load').hidden = true;
  const lines = monthLines(curM(), S.cur);
  renderTop(lines);
  ({ 'buoc-1': () => vStep1(lines), 'buoc-2': () => vStep2(lines), lich: vCal, 'nhan-su': vStaff, 'lich-su': vHist }[S.view] || (() => {}))();
  $('cls-list').innerHTML = [...new Set(staffList().map(s => s.cls).filter(Boolean))].map(c => `<option>${esc(c)}</option>`).join('');
  if (!$('ov-det').hidden && S.detId) openDetail(S.detId);
}
const rerender = () => { S.force = true; render(); };
document.addEventListener('focusout', () => setTimeout(() => { if (S.pend) render(); }, 0));

/* ---------- Chi tiết từng ngày ---------- */
function openDetail(id) {
  S.detId = id; const m = curM(), lk = locked(m), l = monthLines(m, S.cur).find(x => x.id === id); if (!l) return;
  let h = `<div class="bar" style="align-items:flex-start"><div><h2 style="margin:0">${esc(l.name)}</h2><div class="sub">Lương ${fmt(l.salary)}${l.account ? ' · account ' + esc(l.account) : ''}</div></div><span class="sp"></span><button class="btn ghost" id="d-close">Đóng</button></div>`;
  const row = m && m.report ? findRow(m, l.name, l.account) : null;
  if (row) {
    const c = personCalc(l.salary, row.days, m.report.dates, l.waived);
    h += `<p class="sub">${esc(row.group)}${lk ? '' : ' · Bấm vào ngày có khoản trừ để bỏ trừ hoặc trừ lại ngày đó.'}</p>
      <div class="dayg">${c.days.map((d, i) => `<button class="day k-${d.cls}${d.waived ? ' wv' : ''}" data-wv="${i}" ${lk || !d.items.length ? 'disabled' : ''}><b>${ddmm(m.report.dates[i])} · ${wd(m.report.dates[i])}</b>\n${esc(d.label || '—')}${d.total ? '\n−' + fmt(d.total) : ''}</button>`).join('')}</div>
      <h3 style="font-size:15px;margin:20px 0 8px">Chi tiết trừ lương · ${fmt(c.total)}</h3>
      ${c.detail.length ? `<div class="panel"><table><tbody>${c.detail.map(x => `<tr><td>${ddmm(x.date)} ${wd(x.date)}</td><td>${TYPE[x.type]}</td><td class="mute">${esc(x.desc)}</td><td class="num neg">−${fmt(x.amt)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="mute">Không có khoản trừ.</p>'}`;
  } else h += `<p class="mute">Không có dữ liệu chấm công.</p>`;
  $('det').innerHTML = h; $('ov-det').hidden = false;
}

/* ---------- Form nhân sự ---------- */
let editId = null;
function openStaff(id, pre) {
  editId = id; const s = id ? S.staff.get(id) : { active: true, ...pre };
  $('f-title').textContent = id ? 'Sửa nhân sự' : 'Thêm nhân sự';
  const set = (k, v) => $(k).value = v ?? '';
  set('f-name', s.name); set('f-salary', s.salary ? fmt(s.salary) : ''); set('f-cls', s.cls); set('f-pos', s.position); set('f-bhxh', s.bhxh ? fmt(s.bhxh) : '');
  set('f-start', s.start || (id ? '' : S.cur)); $('f-att').checked = !!s.attendance; set('f-acc', s.account); $('f-active').checked = s.active !== false;
  set('f-recv', s.recvName); set('f-bankno', s.bankNo); set('f-bank', s.bank); set('f-method', s.payMethod);
  $('ov-staff').hidden = false; $('f-name').focus();
}
$('f-cancel').onclick = () => $('ov-staff').hidden = true;
$('f-staff').onsubmit = async e => {
  e.preventDefault();
  const old = editId ? S.staff.get(editId) : null, g = k => $(k).value.trim();
  const d = { ...(old || {}), name: g('f-name'), salary: pnum(g('f-salary')), cls: g('f-cls'), position: g('f-pos'), bhxh: pnum(g('f-bhxh')), start: g('f-start'), attendance: $('f-att').checked, account: g('f-acc'),
    active: $('f-active').checked, recvName: g('f-recv'), bankNo: g('f-bankno'), bank: g('f-bank'), payMethod: g('f-method') };
  delete d.id; if (!d.name) return;
  if (!old) d.order = Math.max(0, ...[...S.staff.values()].map(s => s.order || 0)) + 1;
  const id = editId || ('s' + Date.now().toString(36));
  $('ov-staff').hidden = true;
  await Store.set('staff/' + id, d).then(() => toast('Đã lưu ' + d.name), fail);
};

/* ---------- Cài đặt: màu & lưu trữ ---------- */
const THEMES = [['hong', 'Hồng', '#d46a8c'], ['xanh', 'Xanh dương', '#4a7fd4'], ['la', 'Xanh lá', '#3f9a76'], ['tim', 'Tím', '#8a6bd6'], ['cam', 'Cam', '#dd7f52'], ['xam', 'Xám', '#5b6b84']];
function theme() { try { return JSON.parse(localStorage.getItem('payroll-theme') || '{}'); } catch (e) { return {}; } }
function applyTheme(t) {
  try { localStorage.setItem('payroll-theme', JSON.stringify(t)); } catch (e) {}
  const r = document.documentElement, m = t.mode || 'auto';
  r.dataset.accent = t.accent || 'hong';
  r.dataset.mode = m === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : m;
  $('swatches').innerHTML = THEMES.map(([k, n, c]) => `<button class="sw${(t.accent || 'hong') === k ? ' on' : ''}" data-accent="${k}"><i style="background:${c}"></i>${n}</button>`).join('');
  for (const b of $('modes').children) b.classList.toggle('on', b.dataset.mode === m);
}
function openSettings() {
  applyTheme(theme());
  const c = Store.conn() || {};
  $('gas-url').value = c.url || ''; $('gas-key').value = c.key || ''; $('gas-push').checked = false;
  $('conn-now').textContent = 'Đang lưu ở: ' + Store.label + (Store.mode === 'local' ? ' (chỉ máy & trình duyệt này thấy dữ liệu)' : Store.mode === 'gas' ? ' (cả team dùng chung)' : '');
  $('ov-set').hidden = false;
}
$('btn-settings').onclick = openSettings;
$('set-close').onclick = () => $('ov-set').hidden = true;
$('swatches').onclick = e => { const b = e.target.closest('[data-accent]'); if (b) applyTheme({ ...theme(), accent: b.dataset.accent }); };
$('modes').onclick = e => { const b = e.target.closest('[data-mode]'); if (b) applyTheme({ ...theme(), mode: b.dataset.mode }); };
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if ((theme().mode || 'auto') === 'auto') applyTheme(theme()); });
$('gas-connect').onclick = async () => {
  const url = $('gas-url').value.trim(), key = $('gas-key').value;
  if (!/^https:\/\/script\.google(usercontent)?\.com\//.test(url)) return toast('URL phải bắt đầu bằng https://script.google.com/');
  const b = $('gas-connect'); b.disabled = true; b.textContent = 'Đang kết nối…';
  try {
    const n = await Store.testGas(url, key);
    await Store.switchTo({ mode: 'gas', url, key }, $('gas-push').checked);
    toast(`Đã kết nối Google Sheet (${n} mục có sẵn)`); $('ov-set').hidden = true; rerender();
  } catch (err) { info('Không kết nối được', err.message + '. Kiểm tra lại URL, KEY và quyền truy cập "Bất kỳ ai" khi triển khai Apps Script.'); }
  finally { b.disabled = false; b.textContent = 'Kết nối Google Sheet'; }
};
$('gas-off').onclick = async () => {
  if (!(await dialog('<h2>Chuyển về lưu trên trình duyệt này?</h2><p>Dữ liệu đang thấy sẽ được chép vào trình duyệt này. Dữ liệu trên Google Sheet không bị xóa.</p>', [{ t: 'Hủy', c: 'ghost' }, { t: 'Chuyển', c: 'pri', v: true }]))) return;
  await Store.switchTo({ mode: 'local' }, true); $('ov-set').hidden = true; rerender(); toast('Đang lưu trên trình duyệt này');
};
$('b-backup').onclick = backup;
$('b-restore').onclick = () => $('restore-in').click();

/* ---------- Sự kiện ---------- */
document.addEventListener('click', async e => {
  const t = e.target.closest('button,a,input,label,select,textarea');
  if (!t) { const tr = e.target.closest('tr.row'); if (tr) { const k = tr.dataset.k + tr.dataset.id; S.open.has(k) ? S.open.delete(k) : S.open.add(k); rerender(); } return; }
  if (t.dataset.det) { e.preventDefault(); return openDetail(t.dataset.det); }
  if (t.dataset.edit) return openStaff(t.dataset.edit);
  if (t.dataset.open) { S.cur = t.dataset.open; S.open.clear(); location.hash = 'buoc-1'; return rerender(); }
  if (t.dataset.excl) {
    if (await dialog(`<h2>Loại khỏi bảng lương ${mShort(S.cur)}?</h2><p>Chỉ áp dụng cho tháng này, người này không bị xóa khỏi danh sách nhân sự.</p>`, [{ t: 'Hủy', c: 'ghost' }, { t: 'Loại', c: 'danger', v: true }])) saveLine(t.dataset.excl, { exclude: true, include: false });
    return;
  }
  if (t.dataset.map) {
    const name = t.dataset.map;
    const v = await dialog(`<h2>Account "${esc(name)}"</h2><p>Gắn account này vào một nhân sự có sẵn (bật chấm công cho người đó), thêm nhân sự mới, hoặc bỏ qua account này.</p><div class="fld"><label for="d-st">Nhân sự</label><select id="d-st">${staffList().map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}</select></div>`,
      [{ t: 'Bỏ qua', c: 'ghost', v: { ign: 1 } }, { t: 'Thêm người mới', v: { add: 1 } }, { t: 'Gắn', c: 'pri', get: d => ({ id: d.querySelector('#d-st').value }) }]);
    if (!v) return;
    if (v.ign) return Store.set('meta/settings', { ...S.settings, ignore: [...(S.settings.ignore || []), name] }).catch(fail);
    if (v.add) return openStaff(null, { name, account: name, attendance: true });
    return Store.update('staff/' + v.id, { account: name, attendance: true }).catch(fail);
  }
  if (t.dataset.wv != null && !locked(curM())) {
    const id = S.detId, i = +t.dataset.wv, cur = new Set(((curM() && curM().lines || {})[id] || {}).waived || []);
    cur.has(i) ? cur.delete(i) : cur.add(i); return saveLine(id, { waived: [...cur] });
  }
  const act = { 'b-add': () => openStaff(null), 'e-imp': () => $('btn-import').click(), 'e-new': () => ensureMonth().then(rerender, fail), 'b-appr': approve, 'b-unappr': unapprove, 'b-paid': markPaid,
    'b-xlsx': exportXlsx, 'b-copy': copyFull, 'b-copy1': copyAtt, 'd-close': () => { S.detId = null; $('ov-det').hidden = true; },
    'm-prev': () => { S.cur = shiftMonth(S.cur, -1); S.open.clear(); rerender(); }, 'm-next': () => { S.cur = shiftMonth(S.cur, 1); S.open.clear(); rerender(); } }[t.id];
  if (act) act();
});
document.addEventListener('change', e => {
  const t = e.target;
  if (['f1', 'f2', 'c2'].includes(t.id)) { S[t.id] = t.value; return rerender(); }
  if (t.id === 'm-pick') { if (t.value) { S.cur = t.value; S.open.clear(); rerender(); } return; }
  const f = t.dataset.f; if (!f) return;
  const id = t.dataset.id2 || (t.closest('tr.row') && t.closest('tr.row').dataset.id); if (!id) return;
  if (f === 'adjust') { const n = pnum(t.value); return saveLine(id, { adjust: n }); }
  if (f === 'paid') return saveLine(id, { paid: t.checked });
  return saveLine(id, { [f]: t.value.trim() });
});
document.addEventListener('input', e => {
  const id = e.target.id;
  if (id === 'q1' || id === 'q2' || id === 'qs') {
    S[id] = e.target.value; clearTimeout(S.qt);
    S.qt = setTimeout(() => { const pos = e.target.selectionStart; rerender(); const q = $(id); if (q) { q.focus(); q.setSelectionRange(pos, pos); } }, 250);
  }
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  for (const o of ['ov-dlg', 'ov-det', 'ov-staff', 'ov-paste', 'ov-set']) if (!$(o).hidden) { $(o).hidden = true; if (o === 'ov-det') S.detId = null; break; }
});
for (const o of ['ov-det', 'ov-set', 'ov-staff', 'ov-paste']) $(o).addEventListener('click', e => { if (e.target.id === o) { $(o).hidden = true; if (o === 'ov-det') S.detId = null; } });
addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('drop'); });
addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('drop'); });
addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('drop'); const f = e.dataTransfer.files[0]; if (f) { const dt = new DataTransfer(); dt.items.add(f); $('file-in').files = dt.files; $('file-in').dispatchEvent(new Event('change')); } });

function route() {
  const h = location.hash.slice(1);
  S.view = VIEWS[h] ? h : 'buoc-1';
  rerender();
}
addEventListener('hashchange', route);

/* ---------- Khởi động ---------- */
applyTheme(theme());
S.cur = shiftMonth(new Date().getFullYear() + '-' + pad(new Date().getMonth() + 1), -1);
route();
Store.start().then(() => {
  S.ready = true;
  const latest = [...S.months.keys()].sort().pop();
  if (latest && !S.months.has(S.cur)) S.cur = latest;
  rerender();
}).catch(err => {
  $('load').className = 'note err';
  $('load').textContent = 'Không tải được dữ liệu: ' + err.message + '. Mở Cài đặt (⚙) để kiểm tra kết nối.';
});
})();
