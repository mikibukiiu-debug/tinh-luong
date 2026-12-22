/**
 * BACKEND LƯU DỮ LIỆU WEB TÍNH LƯƠNG VÀO GOOGLE SHEET
 * ---------------------------------------------------
 * 1. Tạo 1 Google Sheet mới (ví dụ "Tính lương - Data").
 * 2. Tiện ích mở rộng → Apps Script → dán toàn bộ file này vào Code.gs.
 * 3. Đổi KEY bên dưới thành mật khẩu riêng của bạn (dài, khó đoán).
 * 4. Triển khai → Tùy chọn triển khai mới → Loại: Ứng dụng web
 *      Thực thi với tư cách: Tôi
 *      Người có quyền truy cập: Bất kỳ ai
 * 5. Copy URL dạng https://script.google.com/macros/s/.../exec dán vào web (Cài đặt → Lưu trữ).
 *
 * Dữ liệu nằm ở tab "DB": cột A = đường dẫn, cột B = thời gian cập nhật,
 * cột C trở đi = nội dung JSON (cắt nhỏ vì mỗi ô tối đa 50.000 ký tự).
 * Không sửa tay tab DB.
 */
const KEY = 'DOI-MAT-KHAU-NAY';
const SHEET = 'DB';
const CHUNK = 45000;

function sheet_() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(SHEET);
  if (!sh) { sh = ss.insertSheet(SHEET); sh.getRange(1, 1, 1, 3).setValues([['path', 'updatedAt', 'json']]); sh.setFrozenRows(1); }
  return sh;
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function readAll_() {
  const sh = sheet_();
  const last = sh.getLastRow();
  const docs = {}, rows = {};
  if (last < 2) return { docs, rows };
  const vals = sh.getRange(2, 1, last - 1, sh.getLastColumn()).getValues();
  vals.forEach((r, i) => {
    if (!r[0]) return;
    const json = r.slice(2).join('');
    try { docs[r[0]] = JSON.parse(json); rows[r[0]] = i + 2; } catch (e) {}
  });
  return { docs, rows };
}

function writeDoc_(sh, rows, path, doc) {
  const json = JSON.stringify(doc);
  const parts = [];
  for (let i = 0; i < json.length; i += CHUNK) parts.push(json.slice(i, i + CHUNK));
  const row = rows[path] || sh.getLastRow() + 1;
  const width = Math.max(sh.getLastColumn(), parts.length + 2);
  const line = new Array(width).fill('');
  line[0] = path; line[1] = new Date();
  parts.forEach((p, i) => (line[i + 2] = p));
  if (sh.getMaxColumns() < width) sh.insertColumnsAfter(sh.getMaxColumns(), width - sh.getMaxColumns());
  sh.getRange(row, 1, 1, width).setNumberFormat('@').setValues([line]);
  sh.getRange(row, 2).setNumberFormat('yyyy-mm-dd hh:mm');
  rows[path] = row;
}

function merge_(a, b) {
  Object.keys(b).forEach(k => {
    const v = b[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object' && !Array.isArray(a[k])) merge_(a[k], v);
    else a[k] = v;
  });
  return a;
}

function doGet(e) {
  if ((e.parameter.key || '') !== KEY) return out_({ error: 'unauthorized' });
  return out_({ docs: readAll_().docs });
}

function doPost(e) {
  let body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return out_({ error: 'bad json' }); }
  if (body.key !== KEY) return out_({ error: 'unauthorized' });
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = sheet_();
    const { docs, rows } = readAll_();
    const p = body.path;
    if (body.op === 'set') writeDoc_(sh, rows, p, body.data);
    else if (body.op === 'update') {
      if (!docs[p]) return out_({ error: 'not found: ' + p });
      writeDoc_(sh, rows, p, merge_(docs[p], body.data));
    } else if (body.op === 'delete') {
      if (rows[p]) sh.deleteRow(rows[p]);
    } else if (body.op === 'bulk') {
      Object.keys(body.docs || {}).forEach(k => writeDoc_(sh, rows, k, body.docs[k]));
    } else return out_({ error: 'unknown op' });
    return out_({ ok: true });
  } finally {
    lock.releaseLock();
  }
}
