# SALARY — Web tính lương

Web tính lương theo tháng, làm theo 2 sheet **Tính lương 11** (rule chấm công) và **SALARY** (bảng lương):

1. **Bước 1 – Duyệt chấm công**: import report chấm công thô → web tự trừ nghỉ không báo, đi muộn, thiếu clock in/out theo rule cố định → tick duyệt từng người, nhập thưởng / KPI / ứng ở cột Điều chỉnh → Duyệt chấm công.
2. **Bước 2 – TA POD**: tự điền lương thực nhận cho các class TA POD (để trống = lương cơ bản). Chọn class ở nút "Chọn class".
3. **Bước 3 – Bảng lương final**: toàn bộ nhân sự, kèm STK / ngân hàng → tick Đã trả, ghi Trans ID → Chốt thanh toán (tháng được lưu vĩnh viễn, không sửa, không xóa).

Lịch chấm công, BHXH, Nhân sự, Lịch sử tháng, Rule và Giao diện & lưu trữ nằm trong nút **⚙** góc trên bên phải.

Chỉ nhân sự bật "Có chấm công" mới bị trừ theo report; những người khác nhận đủ lương.

Tab **BHXH** liệt kê mọi người được đóng BHXH và mức lương đóng (tháng 11/2026: 12 người, tổng 107.170.000), gồm cả người **chỉ đóng BHXH** không nhận lương qua bảng này (tick ô "Chỉ đóng BHXH" trong hồ sơ nhân sự). Danh sách BHXH được chốt cùng lúc duyệt chấm công và có trong file Excel (sheet BHXH).

---

## Cấu trúc thư mục

```
tinh-luong/
├── index.html            Trang chính
├── css/style.css         Giao diện + 6 màu chủ đề (hồng, xanh dương, xanh lá, tím, cam, xám)
├── js/engine.js          RULE tính trừ lương (Lương/28, Lương/28/8/60 × phút, 50.000…)
├── js/store.js           Lưu dữ liệu: trình duyệt / Google Sheet
├── js/app.js             Giao diện & luồng 2 bước
├── apps-script/Code.gs   Backend Google Sheet (không đưa lên web, dán vào Apps Script)
└── .gitignore            Chặn file .json (dữ liệu lương) bị đẩy lên GitHub
```

> ⚠️ **Không bao giờ đưa file dữ liệu (.json sao lưu, file report) lên GitHub.** Repo GitHub Pages miễn phí là public, ai cũng xem được. Dữ liệu lương chỉ nằm trong Google Sheet của bạn hoặc trong trình duyệt.

---

## PHẦN A — Đưa web lên GitHub Pages

### Bước A1. Tạo repository
1. Đăng nhập https://github.com → bấm **New** (hoặc dấu **+** góc trên → *New repository*).
2. **Repository name**: `tinh-luong` (tên gì cũng được).
3. Chọn **Public** (GitHub Pages miễn phí cần public; dữ liệu không nằm trong repo nên vẫn an toàn).
4. Bấm **Create repository**.

### Bước A2. Tải code lên
**Cách 1 – Kéo thả (không cần cài gì):**
1. Giải nén file `tinh-luong.zip`.
2. Trong repo vừa tạo, bấm **uploading an existing file**.
3. Kéo **toàn bộ nội dung bên trong** thư mục `tinh-luong` (gồm `index.html`, thư mục `css`, `js`, `apps-script`, `README.md`, `.gitignore`) vào trang.
   - `index.html` phải nằm ngay gốc repo, không nằm trong thư mục con.
   - Nếu `.gitignore` bị ẩn khi kéo thả thì bỏ qua cũng được.
4. Bấm **Commit changes**.

**Cách 2 – Dùng git:**
```bash
cd tinh-luong
git init
git add .
git commit -m "Web tính lương"
git branch -M main
git remote add origin https://github.com/<tên-github>/tinh-luong.git
git push -u origin main
```

### Bước A3. Bật GitHub Pages
1. Trong repo → **Settings** → menu trái **Pages**.
2. **Source**: *Deploy from a branch*.
3. **Branch**: `main`, thư mục `/ (root)` → **Save**.
4. Đợi 1–2 phút, tải lại trang: GitHub hiện link dạng `https://<tên-github>.github.io/tinh-luong/`. Mở thử.

### Bước A4. Đổi sang tên miền riêng (ví dụ `salary.congty.com`)

**4.1 – Thêm bản ghi DNS** ở nơi bạn mua / quản lý tên miền (Cloudflare, Mắt Bão, PA Vietnam, Tenten, GoDaddy…). Vào mục **Quản lý DNS** của tên miền, thêm:

| Loại | Tên (Host / Name) | Giá trị (Target / Value) | TTL |
|---|---|---|---|
| `CNAME` | `salary` | `mikibukiiu-debug.github.io` | Auto |

- Chữ `salary` là phần đứng trước tên miền, đổi tùy ý (`luong`, `payroll`…).
- **Cloudflare**: bấm biểu tượng đám mây cho thành **xám (DNS only)**, đợi GitHub cấp HTTPS xong mới bật lại cam (nếu muốn).
- Muốn dùng tên miền gốc không có tiền tố (`congty.com`): thay bằng 4 bản ghi `A`, Tên `@`, giá trị lần lượt `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`.

**4.2 – Khai báo trên GitHub**
1. Mở `https://github.com/mikibukiiu-debug/tinh-luong/settings/pages`.
2. Ô **Custom domain**: nhập `salary.congty.com` → **Save**. GitHub tự tạo file `CNAME` trong repo — sau đó nhớ bấm **Fetch origin / Pull** trên GitHub Desktop trước khi commit lần tới.
3. Chờ dòng kiểm tra DNS báo xanh (vài phút đến vài giờ) → tick **Enforce HTTPS**.
4. Mở `https://salary.congty.com`. Link cũ `mikibukiiu-debug.github.io/tinh-luong` tự chuyển sang tên miền mới.

**4.3 – Lưu ý khi đổi tên miền**
- Dữ liệu lưu trong trình duyệt gắn theo địa chỉ web. Đổi tên miền thì trình duyệt coi như web mới, **dữ liệu cũ không tự sang**. Trước khi đổi: **⚙ → Giao diện & lưu trữ → Tải file sao lưu**, đổi xong thì **Khôi phục từ file**. Nếu đã nối Google Sheet thì chỉ cần nhập lại URL + KEY.
- Mật khẩu vào web và "Ghi nhớ trên máy này" cũng phải nhập lại một lần trên tên miền mới.
- Đổi sang tên miền khác lần nữa: sửa bản ghi DNS, rồi sửa ô Custom domain.

---

## PHẦN B — Lưu dữ liệu vào Google Sheet (để cả team dùng chung)

Mặc định web lưu dữ liệu **trong trình duyệt đang mở** (máy khác sẽ không thấy). Để nhiều người, nhiều máy cùng dùng một dữ liệu, nối web với một Google Sheet:

### Bước B1. Tạo Sheet + Apps Script
1. Tạo Google Sheet mới, đặt tên ví dụ **Tính lương - Data**.
2. Menu **Tiện ích mở rộng → Apps Script**.
3. Xóa code mẫu, dán toàn bộ nội dung file `apps-script/Code.gs`.
4. Sửa dòng `const KEY = 'DOI-MAT-KHAU-NAY';` thành mật khẩu riêng, dài và khó đoán (ví dụ `TL-2026-x8Kq3vPz`).
5. Bấm 💾 **Lưu**.

### Bước B2. Triển khai thành ứng dụng web
1. Bấm **Triển khai → Tùy chọn triển khai mới**.
2. Bánh răng ⚙ cạnh "Chọn loại" → **Ứng dụng web**.
3. **Thực thi với tư cách**: *Tôi*.  **Người có quyền truy cập**: *Bất kỳ ai*.
   (Không có KEY thì không ai đọc/ghi được dữ liệu, nên để "Bất kỳ ai" là bình thường.)
4. Bấm **Triển khai** → **Cấp quyền truy cập** → chọn tài khoản Google → *Nâng cao → Đi tới … (không an toàn)* → **Cho phép**.
5. Copy **URL ứng dụng web** (dạng `https://script.google.com/macros/s/AKfy…/exec`).

### Bước B3. Gắn Google Sheet vào web (cả team chỉ cần nhập mật khẩu)
1. Mở file `js/config.js` (trên GitHub: vào file → bấm ✏️ **Edit**), dán URL Apps Script vào giữa hai dấu nháy:
   ```js
   window.SALARY_CONFIG = {
     gasUrl: 'https://script.google.com/macros/s/AKfy.../exec'
   };
   ```
   **Không** dán KEY vào file này.
2. **Commit changes** (hoặc commit + push bằng GitHub Desktop). Cloudflare / GitHub Pages tự cập nhật sau 1–2 phút.
3. Mở web: màn hình **SALARY – Nhập mật khẩu** hiện ra. **Mật khẩu chính là `SALARY_WEB_KEY`** trong Apps Script.
4. Lần đầu, trên máy đang có dữ liệu: web báo *"Google Sheet đang trống"* → bấm **Đẩy lên**.
5. Máy khác: mở link → nhập mật khẩu → thấy ngay dữ liệu chung. Tick **Ghi nhớ trên máy này** để lần sau khỏi nhập. Rời máy: **⚙ → Đăng xuất**.

### Bước B3 (cách cũ). Kết nối thủ công trên từng máy
1. Mở web → bấm **⚙ → Giao diện & lưu trữ**.
2. Phần **Lưu trữ dữ liệu**: dán URL vào ô *URL Apps Script*, nhập KEY vào ô *Mật khẩu*.
3. Nếu trình duyệt đang có dữ liệu muốn mang lên Sheet, tick **Đẩy dữ liệu đang có… lên Google Sheet**.
4. Bấm **Kết nối Google Sheet**.
5. Mỗi người dùng khác làm lại bước 1–4 trên máy của họ (không tick ô đẩy dữ liệu).

Dữ liệu nằm ở tab **DB** của Sheet — không sửa tay tab này. Web tự đồng bộ mỗi 20 giây.

> **Sửa code Apps Script sau này**: phải vào **Triển khai → Quản lý triển khai → ✏️ → Phiên bản: Phiên bản mới → Triển khai** thì thay đổi mới có hiệu lực (URL giữ nguyên).

---

## PHẦN C — Nhập dữ liệu ban đầu

**Cách nhanh (có sẵn 33 nhân sự gồm 1 người chỉ đóng BHXH + tháng 11/2026):**
1. Mở web → **⚙ → Giao diện & lưu trữ → Khôi phục từ file** → chọn `tinh-luong-du-lieu-thang-11.json` (file gửi riêng, **không** đưa lên GitHub).
2. Nếu đã nối Google Sheet ở Phần B thì dữ liệu được ghi thẳng lên Sheet.

**Hoặc tự nhập:** tab **Nhân sự → + Thêm nhân sự**. Với người chấm công: tick *Có chấm công* và nhập đúng **tên account trong report** (ví dụ `mikibukiiu`, `Chan`, `BÙI DUY BẢO`).

---

## PHẦN D — Dùng hằng tháng

1. Chọn tháng ở góc trên (‹ ›).
2. **Import chấm công**: chọn file report (.xlsx/.csv), kéo thả file vào trang, hoặc dán dữ liệu. Tháng được nhận tự động theo cột ngày.
3. Nếu web báo **account chưa gắn nhân sự**: bấm vào tên → *Gắn* vào người có sẵn / *Thêm người mới* / *Bỏ qua*.
4. **Bước 1**: bấm từng dòng để xem chi tiết; nhập thưởng/KPI/ứng ở cột **Điều chỉnh** (`+500000`, `-200000`) kèm lý do. Muốn bỏ trừ 1 ngày: mở dòng → *Xem từng ngày* → bấm vào ngày đó. → **Duyệt chấm công**.
5. **Bước 2**: chuyển khoản, tick **Đã trả**, ghi **Trans ID** → **Chốt thanh toán**.
6. **Tải Excel** để lưu file 5 sheet: Bảng lương, BHXH, Duyệt chấm công, Trạng thái chấm công, Chi tiết trừ lương.
7. Định kỳ **⚙ → Tải file sao lưu** để cất một bản dự phòng.

## PHẦN E — Đặt mật khẩu vào web
1. **⚙ → Giao diện & lưu trữ → Mật khẩu vào web**: nhập mật khẩu (ít nhất 6 ký tự) hai lần → **Đặt mật khẩu**.
2. Từ đó, ai mở web cũng gặp màn hình **SALARY – Nhập mật khẩu**. Tick **Ghi nhớ trên máy này** để không phải nhập lại trên máy quen.
3. Rời máy: **⚙ → Khóa màn hình**. Đổi mật khẩu: đặt lại mật khẩu mới. Bỏ: **Gỡ mật khẩu**.
4. Mật khẩu được lưu dạng mã băm (không lưu chữ gốc), cùng chỗ với dữ liệu: nối Google Sheet thì cả team dùng chung một mật khẩu.

> Mật khẩu này là **khóa màn hình**. Lớp bảo vệ dữ liệu thật là **KEY của Apps Script** (Phần B): không có KEY thì không đọc được dữ liệu trên Google Sheet dù mở được web. Đừng dùng chung KEY và mật khẩu vào web.
> Quên mật khẩu: nếu dùng Google Sheet, mở tab **DB** của Sheet, tìm dòng `meta/settings`, xóa dòng đó (mất luôn cài đặt chung như danh sách class TA POD, account bỏ qua) rồi đặt mật khẩu mới.

## Đổi giao diện
**⚙ Cài đặt → Màu chủ đề** (Hồng, Xanh dương, Xanh lá, Tím, Cam, Xám) và **Sáng / Tối / Theo máy**. Mỗi người chọn riêng trên máy mình.
Muốn thêm màu: mở `css/style.css`, thêm 1 dòng `[data-accent=ten]{--acc:#màu;--acc-ink:#màu-đậm}` (và bản `[data-mode=dark]`), rồi thêm vào danh sách `THEMES` trong `js/app.js`.

## Rule tính (js/engine.js — giữ nguyên theo sheet Rule)
| Trường hợp | Cách tính |
|---|---|
| Nghỉ có báo ("all day long") | Không trừ |
| Nghỉ không báo (2 lần "No record") | Lương / 28 |
| Đi muộn > 10 phút ("Late in X min") | Lương / 28 / 8 / 60 × X |
| Thiếu clock in hoặc clock out | 50.000 / lần |
| Muộn + thiếu clock out | Cộng cả hai |
| Regular / Out-of-office / Break | Không trừ |

Đã kiểm tra với tháng 11/2026: khớp 100% sheet "Output lương" (tổng trừ 10.005.062).
