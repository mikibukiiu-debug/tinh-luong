/**
 * BACKEND LƯU DỮ LIỆU WEB TÍNH LƯƠNG VÀO GOOGLE SHEET
 * ---------------------------------------------------
 * 1. Mở Google Sheet dùng làm nơi lưu (ví dụ sheet SALARY).
 * 2. Tiện ích mở rộng → Apps Script → bấm + cạnh "Tệp" → Tập lệnh → đặt tên WebSalary → dán toàn bộ file này.
 *    (Tên biến đều bắt đầu bằng SALARY_WEB / salaryWeb nên không trùng code cũ trong project.)
 * 3. Đổi SALARY_WEB_KEY bên dưới thành mật khẩu riêng của bạn (dài, khó đoán).
 * 4. Triển khai → Tùy chọn triển khai mới → Loại: Ứng dụng web
 *      Thực thi với tư cách: Tôi
 *      Người có quyền truy cập: Bất kỳ ai
 * 5. Copy URL dạng https://script.google.com/macros/s/.../exec dán vào web (Cài đặt → Lưu trữ).
 *
 * Dữ liệu nằm ở tab "DB": cột A = đường dẫn, cột B = thời gian cập nhật,
 * cột C trở đi = nội dung JSON (cắt nhỏ vì mỗi ô tối đa 50.000 ký tự).
 * Không sửa tay tab DB.
 */
const SALARY_WEB_KEY = 'DOI-MAT-KHAU-NAY';
const SALARY_WEB_SHEET = 'DB';
const SALARY_WEB_CHUNK = 45000;

function salaryWebSheet_() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(SALARY_WEB_SHEET);
  if (!sh) { sh = ss.insertSheet(SALARY_WEB_SHEET); sh.getRange(1, 1, 1, 3).setValues([['path', 'updatedAt', 'json']]); sh.setFrozenRows(1); }
  return sh;
}
function salaryWebOut_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function salaryWebReadAll_() {
  const sh = salaryWebSheet_();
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

function salaryWebWriteDoc_(sh, rows, path, doc) {
  const json = JSON.stringify(doc);
  const parts = [];
  for (let i = 0; i < json.length; i += SALARY_WEB_CHUNK) parts.push(json.slice(i, i + SALARY_WEB_CHUNK));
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

function salaryWebMerge_(a, b) {
  Object.keys(b).forEach(k => {
    const v = b[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object' && !Array.isArray(a[k])) salaryWebMerge_(a[k], v);
    else a[k] = v;
  });
  return a;
}

function doGet(e) {
  if ((e.parameter.key || '') !== SALARY_WEB_KEY) return salaryWebOut_({ error: 'unauthorized' });
  return salaryWebOut_({ docs: salaryWebReadAll_().docs });
}

function doPost(e) {
  let body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return salaryWebOut_({ error: 'bad json' }); }
  if (body.key !== SALARY_WEB_KEY) return salaryWebOut_({ error: 'unauthorized' });
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = salaryWebSheet_();
    const { docs, rows } = salaryWebReadAll_();
    const p = body.path;
    if (body.op === 'set') salaryWebWriteDoc_(sh, rows, p, body.data);
    else if (body.op === 'update') {
      if (!docs[p]) return salaryWebOut_({ error: 'not found: ' + p });
      salaryWebWriteDoc_(sh, rows, p, salaryWebMerge_(docs[p], body.data));
    } else if (body.op === 'delete') {
      if (rows[p]) sh.deleteRow(rows[p]);
    } else if (body.op === 'bulk') {
      Object.keys(body.docs || {}).forEach(k => salaryWebWriteDoc_(sh, rows, k, body.docs[k]));
    } else return salaryWebOut_({ error: 'unknown op' });
    return salaryWebOut_({ ok: true });
  } finally {
    lock.releaseLock();
  }
}
