# Fluent with Annie – Website + CRM đăng ký học thử

Website Business English Coaching 1-1 của Coach Annie, kèm hệ thống nhận đăng ký học thử, CRM trên Google Sheets, trang quản trị `/admin` và tracking quảng cáo. Toàn bộ chạy **miễn phí**.

- Website: https://businessenglishwithannie-rgb.github.io/fluent-with-annie/
- Trang quản trị: https://businessenglishwithannie-rgb.github.io/fluent-with-annie/admin/

## Cách hệ thống chạy

```
Quảng cáo Facebook / TikTok / Google
        │  (UTM, fbclid, gclid, ttclid)
        ▼
Website (GitHub Pages, miễn phí)
        │  Form đăng ký học thử
        ▼
Google Apps Script (miễn phí, chạy trên tài khoản Google của Annie)
        ├─ Lưu vào Google Sheet "Leads" (đây là CRM), tạo Lead ID, chống trùng SĐT, chống spam
        ├─ Gmail: báo Annie có lead mới + gửi email xác nhận cho học viên
        ├─ Meta Conversions API: sự kiện Lead (nếu đã cấu hình)
        ▼
Trang /admin: Annie gọi tư vấn, cập nhật trạng thái, chốt giờ
        │  Bấm "Kiểm tra lịch và xác nhận"
        ▼
Google Calendar + Google Meet: kiểm tra lịch trống → tạo lịch học thử → email cho học viên
        ▼
Học thử 1-1 → tư vấn lộ trình → đóng học phí (cập nhật trạng thái PAID)
```

Trạng thái khách hàng: `NEW → CONTACTED → TRIAL_BOOKED → TRIAL_COMPLETED → PAID`, thêm `FOLLOW_UP` (chăm sóc lại) và `NOT_INTERESTED` (không quan tâm).

## Tình trạng các tính năng

| Tính năng | Tình trạng | Cần làm |
| --- | --- | --- |
| Website, mobile, SEO, ảnh thật của Annie | Đã chạy | |
| Form đăng ký → Google Sheet, email | Đã kết nối | Đặt mật khẩu admin (mục 1, bước 7) |
| Trang /admin | Xem thử được với dữ liệu mẫu | Cần backend + mật khẩu admin |
| Lịch học thử Google Calendar + Meet | **Chưa kết nối** | Có sẵn trong backend, bật Calendar API (mục 1, bước 4) |
| Nút Zalo nổi | Ẩn cho đến khi có số | Điền số Zalo trong /admin > Cài đặt |
| Meta Pixel, GA4, GTM, TikTok Pixel | **Chưa kết nối** | Điền ID (mục 5) |
| Meta Conversions API | **Chưa kết nối** | Điền Pixel ID + token trong /admin > Cài đặt |
| Kết quả học viên (video) | Đang hiện khung chờ | Tải video thật lên (mục 4) |

---

## 1. Cài backend (khoảng 10 phút, làm một lần)

1. Mở https://sheets.new bằng tài khoản **businessenglishwithannie@gmail.com**. Đặt tên file: `Fluent with Annie | CRM học thử`.
2. Menu **Tiện ích mở rộng > Apps Script** (Extensions > Apps Script).
3. Xóa hết nội dung file `Code.gs` có sẵn, dán toàn bộ nội dung file [`backend/Code.gs`](backend/Code.gs) vào. Bấm biểu tượng lưu.
4. Bật Google Meet tự động: bấm **Cài đặt dự án** (bánh răng bên trái) > tick **Hiển thị tệp kê khai "appsscript.json"**. Quay lại **Trình chỉnh sửa**, mở `appsscript.json`, dán nội dung file [`backend/appsscript.json`](backend/appsscript.json). Lưu.
5. Quay lại Google Sheet, tải lại trang (F5). Trên thanh menu sẽ có **Fluent with Annie**.
6. **Fluent with Annie > 1. Cài đặt lần đầu**. Google hỏi quyền: chọn tài khoản của Annie > *Nâng cao* > *Đi tới dự án (không an toàn)* > *Cho phép*. (Cảnh báo này xuất hiện vì đây là script do mình tự viết, không phải ứng dụng công khai.)
7. **Fluent with Annie > 2. Đặt / đổi mật khẩu admin**. Đặt mật khẩu ít nhất 8 ký tự, dùng để đăng nhập trang /admin.
8. **Fluent with Annie > 3. Gửi email thử cho Annie** để kiểm tra Gmail.
9. Trong Apps Script: **Triển khai > Tùy chọn triển khai mới** (Deploy > New deployment) > biểu tượng bánh răng > **Ứng dụng web** (Web app):
   - Mô tả: `Fluent with Annie API`
   - Thực thi với tư cách: **Tôi** (Me)
   - Người có quyền truy cập: **Bất kỳ ai** (Anyone)
   - Bấm **Triển khai**, cho phép quyền nếu được hỏi, rồi **sao chép URL ứng dụng web** (dạng `https://script.google.com/macros/s/.../exec`).

> Sau này nếu sửa `Code.gs`: **Triển khai > Quản lý triển khai** > bút chì > Phiên bản: **Phiên bản mới** > Triển khai. Làm vậy URL không đổi.

## 2. Nối website với backend

Trên GitHub, mở file [`config/site.json`](config/site.json) > bút chì (Edit) > dán URL ở bước 9 vào `apiUrl`:

```json
"apiUrl": "https://script.google.com/macros/s/XXXXXXXX/exec",
```

Bấm **Commit changes**. Khoảng 1–2 phút sau website tự cập nhật (xem tab **Actions**).

Kiểm tra: mở website, gửi thử một đăng ký bằng số của Annie. Dòng mới phải xuất hiện trong tab **Leads** và Annie nhận email. Đăng nhập `/admin`, vào **Cài đặt** điền số Zalo, link trang quản trị, rồi lưu.

## 3. Thêm ảnh thật của Annie

Website đang để khung chờ ảnh, không dùng ảnh AI hay ảnh người khác. Trên GitHub vào thư mục `public/images` > **Add file > Upload files**, tải lên đúng tên:

| Tên file | Dùng ở đâu | Gợi ý |
| --- | --- | --- |
| `annie-hero.webp` (hoặc .jpg) | Đầu trang | Chân dung dọc 4:5, rõ mặt, nền sạch, tối thiểu 800×1000 px |
| `annie-teaching.webp` (hoặc .jpg) | Phần "Coach Annie" | Ảnh đang dạy, đang họp online, dọc 4:5 |

Nên nén ảnh dưới 300 KB (ví dụ bằng https://squoosh.app, chọn WebP) để trang tải nhanh.

## 4. Thêm video kết quả học viên

Phần **"Kết quả của học viên"** đang hiện 4 khung "Video học viên – sắp cập nhật". Khi có video thật, khung chờ tự biến mất. Chỉ đăng video, lời nhận xét đã được học viên đồng ý.

**Cách 1 – Tải video lên thẳng (nhanh nhất, video dưới 25 MB):**
Trên GitHub vào thư mục `public/videos` > **Add file > Upload files**, kéo video vào, đặt tên `hoc-vien-1.mp4`, `hoc-vien-2.mp4`… > **Commit changes**. Khoảng 2 phút sau video hiện trên web. Nên quay dọc 9:16, nén nhỏ bằng CapCut (xuất 720p).

**Cách 2 – Dùng link (video dài, dung lượng lớn):** đăng video lên TikTok, YouTube (Shorts) hoặc Facebook rồi dán link vào file [`data/testimonials.json`](data/testimonials.json).

**Thêm tên, nghề, kết quả cho từng video:** sửa file [`data/testimonials.json`](data/testimonials.json):

```json
[
  {
    "video": "hoc-vien-1.mp4",
    "name": "Chị Lan",
    "role": "Kế toán trưởng",
    "result": "Tự tin họp với sếp nước ngoài",
    "quote": "Lời học viên nói, giữ nguyên văn."
  },
  { "video": "https://www.tiktok.com/@fluentwithannie/video/1234567890", "name": "Anh Minh", "role": "Kỹ sư IT" },
  { "video": "https://www.youtube.com/shorts/MA-VIDEO", "name": "Chị Hà" },
  { "image": "feedback-ha.webp", "name": "Chị Hà", "quote": "Ảnh chụp tin nhắn feedback" },
  { "quote": "Lời đánh giá dạng chữ.", "name": "Anh Tuấn", "result": "Qua phỏng vấn công ty Nhật" }
]
```

- `video`: tên file trong `public/videos` hoặc link TikTok/YouTube/Facebook.
- `poster` (không bắt buộc): ảnh bìa cho video, đặt trong `public/images`.
- `image`: ảnh chụp feedback, đặt trong `public/images`.
- Video có trong `public/videos` mà không khai báo vẫn tự hiện, chỉ không có tên.
- Thứ tự trên web theo thứ tự trong file.

## 5. Tracking quảng cáo

Điền ID vào `tracking` trong [`config/site.json`](config/site.json). Ô nào để trống thì công cụ đó không chạy.

| Ô | Lấy ở đâu |
| --- | --- |
| `metaPixelId` | Meta Events Manager > Data sources > Pixel ID |
| `ga4Id` | Google Analytics > Admin > Data streams > Measurement ID (G-XXXX) |
| `gtmId` | Google Tag Manager > Container ID (GTM-XXXX). Dùng GTM thì có thể bỏ trống `ga4Id` |
| `tiktokPixelId` | TikTok Ads Manager > Assets > Events > Web events |

Sự kiện website tự gửi:

| Sự kiện | Khi nào | Meta | GA4 | TikTok |
| --- | --- | --- | --- | --- |
| PageView | Mở trang | PageView | page_view | page |
| ViewContent | Xem tới phần Lộ trình hoặc Học phí | ViewContent | view_item | ViewContent |
| FormStart | Bấm vào ô đầu tiên của form | FormStart (custom) | form_start | – |
| Contact | Bấm Messenger, Zalo, email | Contact | contact | Contact |
| Lead | **Chỉ khi** đăng ký mới được lưu thành công | Lead | generate_lead | SubmitForm |
| Schedule | **Chỉ khi** Annie xác nhận lịch trong /admin | Gửi qua Conversions API | – | – |

Mọi sự kiện cũng được đẩy vào `dataLayer` cho GTM. Sự kiện Lead trên trình duyệt và Conversions API dùng chung `event_id` để Meta không đếm trùng.

**Meta Conversions API:** Events Manager > Pixel > Settings > Conversions API > Generate access token. Dán Pixel ID và token vào **/admin > Cài đặt**. Token chỉ lưu trên Apps Script, không nằm trong code website. Số điện thoại và email được mã hóa SHA-256 trước khi gửi.

**UTM gợi ý cho quảng cáo:**

```
?utm_source=facebook&utm_medium=cpc&utm_campaign=hoc-thu-thang-12&utm_content=video-hop-9-gio
?utm_source=tiktok&utm_medium=cpc&utm_campaign=hoc-thu-thang-12
?utm_source=google&utm_medium=cpc&utm_campaign=business-english
```

## 6. Dùng trang quản trị hằng ngày

1. Có lead mới: Annie nhận email, mở `/admin`.
2. Gọi hoặc nhắn Zalo cho khách (nút có sẵn), chuyển trạng thái **Đã liên hệ**, ghi chú.
3. Khi đã thống nhất giờ với khách: chọn ngày giờ > **Kiểm tra lịch và xác nhận**. Hệ thống kiểm tra Google Calendar của Annie; trùng lịch thì báo, trống thì tạo lịch + link Google Meet và gửi email cho học viên.
4. Sau buổi thử: **Đã học thử**. Khách đóng phí: **Đã đóng học phí**.
5. **Xuất Excel (CSV)** theo bộ lọc đang chọn ở tab Khách hàng.

Annie cũng có thể sửa trực tiếp trên Google Sheet (cột Trạng thái có danh sách chọn sẵn). Đừng đổi tên các cột có sẵn; muốn thêm cột thì thêm ở cuối.

## 7. Bảo mật và giới hạn miễn phí

- Không có mật khẩu, token hay API key nào trong code website. Mật khẩu admin lưu dạng mã hóa trong Apps Script.
- Chống spam: ô bẫy ẩn, chặn điền form dưới 2,5 giây, mỗi số điện thoại chỉ gửi 1 lần/phút, tối đa 30 đăng ký/phút toàn hệ thống, chống chèn công thức vào Sheet. Sai mật khẩu admin 8 lần thì khóa 15 phút.
- Kho GitHub này để **public** (bắt buộc với GitHub Pages miễn phí), nên ai cũng xem được code nhưng **không** xem được dữ liệu khách: dữ liệu nằm trong Google Sheet riêng của Annie.
- Gmail cá nhân gửi khoảng 100 email/ngày qua Apps Script (mỗi đăng ký dùng 2 email). Quá giới hạn thì đăng ký vẫn lưu, chỉ không gửi email.
- Google Sheet chạy tốt tới vài chục nghìn khách. Khi lớn hơn, có thể chuyển sang Supabase mà không đổi giao diện.

## 8. Tên miền riêng (không bắt buộc)

Mua tên miền (ví dụ `fluentwithannie.com`), trỏ DNS theo hướng dẫn GitHub Pages, rồi vào **Settings > Secrets and variables > Actions > Variables** tạo biến `CUSTOM_DOMAIN` = tên miền. Nhớ đổi `siteUrl` trong `config/site.json`.

## Dành cho lập trình viên

Next.js 16 (xuất trang tĩnh), React 19, TypeScript, Tailwind CSS 4, font Be Vietnam Pro tự host.

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # xuất ra thư mục out/
```

Nội dung chữ nằm ở `lib/content.ts`. Mỗi lần đẩy lên nhánh `main`, GitHub Actions tự build và đăng lên GitHub Pages.
