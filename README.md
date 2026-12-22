# Web tính lương

Web tính lương theo tháng, làm theo 2 sheet **Tính lương 11** (rule chấm công) và **SALARY** (bảng lương):

1. **Bước 1 – Duyệt chấm công**: import report chấm công thô → web tự trừ nghỉ không báo, đi muộn, thiếu clock in/out theo rule cố định → nhập thưởng / KPI / ứng ở cột Điều chỉnh → Duyệt.
2. **Bước 2 – Bảng lương & thanh toán**: Thực nhận lấy từ bước 1, kèm STK / ngân hàng → tick Đã trả, ghi Trans ID → Chốt thanh toán (tháng được lưu vĩnh viễn, không sửa, không xóa).

Chỉ nhân sự bật "Có chấm công" mới bị trừ theo report; những người khác nhận đủ lương.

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

### Bước A4. Gắn tên miền riêng (ví dụ `luong.congty.com`)
**Ở nơi quản lý tên miền** (Cloudflare, Mắt Bão, PA Vietnam, GoDaddy…), thêm 1 bản ghi DNS:

| Loại | Tên (Host) | Giá trị (Target) |
|---|---|---|
| `CNAME` | `luong` | `<tên-github>.github.io` |

- Nếu dùng **Cloudflare**: để đám mây **xám (DNS only)** lúc đầu để GitHub cấp SSL; sau khi có HTTPS có thể bật lại cam.
- Nếu muốn dùng tên miền gốc (`congty.com`, không có `luong.`) thì thay bằng 4 bản ghi `A` trỏ tới `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`.

**Trên GitHub:**
1. **Settings → Pages → Custom domain**: nhập `luong.congty.com` → **Save**. (GitHub tự tạo file `CNAME` trong repo.)
2. Đợi DNS cập nhật (vài phút đến vài giờ). Khi dòng kiểm tra báo xanh, tick **Enforce HTTPS**.
3. Mở `https://luong.congty.com` — xong.

> Muốn đổi sang tên miền khác: sửa bản ghi DNS mới, rồi sửa lại ô *Custom domain*.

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

### Bước B3. Kết nối trên web
1. Mở web → bấm **⚙ Cài đặt**.
2. Phần **Lưu trữ dữ liệu**: dán URL vào ô *URL Apps Script*, nhập KEY vào ô *Mật khẩu*.
3. Nếu trình duyệt đang có dữ liệu muốn mang lên Sheet, tick **Đẩy dữ liệu đang có… lên Google Sheet**.
4. Bấm **Kết nối Google Sheet**.
5. Mỗi người dùng khác làm lại bước 1–4 trên máy của họ (không tick ô đẩy dữ liệu).

Dữ liệu nằm ở tab **DB** của Sheet — không sửa tay tab này. Web tự đồng bộ mỗi 20 giây.

> **Sửa code Apps Script sau này**: phải vào **Triển khai → Quản lý triển khai → ✏️ → Phiên bản: Phiên bản mới → Triển khai** thì thay đổi mới có hiệu lực (URL giữ nguyên).

---

## PHẦN C — Nhập dữ liệu ban đầu

**Cách nhanh (có sẵn 32 nhân sự + tháng 11/2026):**
1. Mở web → **⚙ Cài đặt → Khôi phục từ file** → chọn `tinh-luong-du-lieu-thang-11.json` (file gửi riêng, **không** đưa lên GitHub).
2. Nếu đã nối Google Sheet ở Phần B thì dữ liệu được ghi thẳng lên Sheet.

**Hoặc tự nhập:** tab **Nhân sự → + Thêm nhân sự**. Với người chấm công: tick *Có chấm công* và nhập đúng **tên account trong report** (ví dụ `mikibukiiu`, `Chan`, `BÙI DUY BẢO`).

---

## PHẦN D — Dùng hằng tháng

1. Chọn tháng ở góc trên (‹ ›).
2. **Import chấm công**: chọn file report (.xlsx/.csv), kéo thả file vào trang, hoặc dán dữ liệu. Tháng được nhận tự động theo cột ngày.
3. Nếu web báo **account chưa gắn nhân sự**: bấm vào tên → *Gắn* vào người có sẵn / *Thêm người mới* / *Bỏ qua*.
4. **Bước 1**: bấm từng dòng để xem chi tiết; nhập thưởng/KPI/ứng ở cột **Điều chỉnh** (`+500000`, `-200000`) kèm lý do. Muốn bỏ trừ 1 ngày: mở dòng → *Xem từng ngày* → bấm vào ngày đó. → **Duyệt chấm công**.
5. **Bước 2**: chuyển khoản, tick **Đã trả**, ghi **Trans ID** → **Chốt thanh toán**.
6. **Tải Excel** để lưu file 4 sheet: Bảng lương, Duyệt chấm công, Trạng thái chấm công, Chi tiết trừ lương.
7. Định kỳ **⚙ → Tải file sao lưu** để cất một bản dự phòng.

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
