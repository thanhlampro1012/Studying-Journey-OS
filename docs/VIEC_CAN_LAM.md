# Việc bạn cần tự làm — từng bước

> Viết cho: chủ dự án StudyOS. Cập nhật: 04/12/2026 (phiên bản 0.7.0). App chạy trên GitHub Pages, **không cần terminal** để dùng hằng ngày.
>
> Địa chỉ app: **https://thanhlampro1012.github.io/Studying-Journey-OS/**
>
> Phần code của Chặng 0–3, Chặng 5 và Offline Sync (Chặng 4) đã xong và có test. Những việc dưới đây **chỉ bạn làm được**, vì cần tài khoản, khóa bí mật hoặc thao tác trên máy/trình duyệt của bạn.
> Mình (Claude) không được giữ khóa hay mật khẩu của bạn. **Đừng dán khóa vào khung chat.**

Thứ tự khuyên làm:

| # | Việc | Bắt buộc? | Thời gian |
| :-: | :--- | :--- | :--- |
| 1 | [Tự kiểm tra bản Demo](#1-tự-kiểm-tra-bản-demo-15-phút) | Nên làm | 15 phút |
| 2 | [Tạo project Supabase + chạy SQL](#2-tạo-project-supabase--chạy-sql-20-phút) | Cần cho Cloud Mode | 20 phút |
| 3 | [Bật đăng nhập Google](#3-bật-đăng-nhập-google-25-phút) | Cần cho Cloud Mode | 25 phút |
| 4 | [Tạo `.env.local` và thử Cloud Mode](#4-tạo-envlocal-và-thử-cloud-mode-10-phút) | Cần cho Cloud Mode | 10 phút |
| 5 | [Deploy Edge Function `codeforces-sync`](#5-deploy-edge-function-codeforces-sync-15-phút) | Cần cho đồng bộ Codeforces ở Cloud Mode | 15 phút |
| 6 | [Bản online trên GitHub Pages](#6-bản-online-trên-github-pages-đã-tự-động) | Đã tự động, chỉ cần đọc | 5 phút |
| 7 | [Bật Sentry (tùy chọn)](#7-bật-sentry-tùy-chọn-15-phút) | Tùy chọn | 15 phút |
| 8 | [Cài app lên Taskbar](#8-cài-app-lên-taskbar-windows-5-phút) | Nên làm (làm đầu tiên cũng được) | 5 phút |
| 9 | [Chuẩn bị cho CV / phỏng vấn](#9-chuẩn-bị-cho-cv--phỏng-vấn) | Nên làm | tùy bạn |

---

## 1. Tự kiểm tra bản Demo (15 phút)

Máy tự kiểm tra 15 luồng E2E mỗi lần push, nhưng mắt người vẫn bắt được những thứ máy không thấy (chữ khó đọc, nút lệch, cảm giác chậm).

1. Mở **https://thanhlampro1012.github.io/Studying-Journey-OS/** bằng Edge (hoặc app đã ghim ở bước 8). Không cần chạy terminal.
2. Bấm **"Trải nghiệm Demo"**. Dữ liệu mẫu phải hiện trong khoảng 1 giây.
3. Làm theo thẻ **Tour 30 giây** ở góc phải dưới (4 bước). Cuối tour phải hiện "Xong cả 4 điểm nhấn trong ... giây".
4. Đi qua từng mục trong checklist, đánh dấu chỗ nào thấy lạ:
   - [ ] **Môn học**: bấm "+ 1 chương" → thanh tiến độ tăng; bấm bút chì → sửa được.
   - [ ] **Focus Dock** (thanh dưới cùng): bấm Bắt đầu, bật tai nghe, rồi chuyển qua 3–4 trang → nhạc và đồng hồ **không** bị ngắt.
   - [ ] **Split Reader**: bấm "Thêm PDF" chọn một file PDF bất kỳ trên máy → đọc được; bôi đen một đoạn rồi `Alt + N` → tạo thẻ ôn.
   - [ ] **Ôn thẻ**: `Space` lật thẻ, phím `1`–`4` chấm điểm.
   - [ ] **Thi thử**: làm một đề, nộp bài → câu sai tự vào Kho lỗi sai.
   - [ ] **Thống kê**: có radar "Bản đồ điểm yếu", bấm "Ảnh tổng kết tuần" → tải được PNG.
   - [ ] **Báo cáo học kỳ** (nút trên trang Thống kê) → "Xuất PDF" → chọn máy in **"Lưu dưới dạng PDF"**, bật **"Đồ họa nền"** → file PDF nền trắng, dễ đọc.
   - [ ] **Bảng nháp**: `Alt + D` → vẽ thử, `Ctrl + Z` hoàn tác, `Esc` đóng; mở lại vẫn còn hình.
   - [ ] **`Ctrl + K`**: gõ "mmt" → ra "Mạng máy tính".
   - [ ] **Giao diện**: đổi Sáng ↔ Tối ở góc trái dưới, xem mọi trang đều dễ đọc.
   - [ ] **Sao lưu** (thanh trên cùng): tải file `.json` về, cất vào chỗ an toàn.
5. Thấy lỗi thì ghi lại: trang nào, bấm gì, thấy gì (chụp màn hình càng tốt), rồi gửi mình sửa.

---

## 2. Tạo project Supabase + chạy SQL (20 phút)

**Tại sao:** Guest Mode lưu dữ liệu trong trình duyệt của một máy. Cloud Mode lưu lên PostgreSQL để dùng nhiều máy. Mỗi bảng đều bật **Row Level Security**, nên người này không bao giờ đọc được dữ liệu của người khác, kể cả khi ai đó lấy được anon key (anon key vốn công khai).

1. Vào <https://supabase.com> → **Start your project** → đăng nhập bằng GitHub.
2. **New project**:
   - *Name*: `studyos`.
   - *Database Password*: bấm **Generate**, rồi **lưu vào trình quản lý mật khẩu** (không lưu vào file trong dự án, không gửi cho ai).
   - *Region*: **Southeast Asia (Singapore)** cho nhanh nhất từ Việt Nam.
   - Gói **Free**.
3. Chờ khoảng 2 phút cho project khởi tạo xong.
4. Menu trái → **SQL Editor** → **New query**. Chạy **lần lượt** 4 file, mỗi file một lần:
   1. Mở `database/001_initial_schema.sql` trong VS Code → `Ctrl + A`, `Ctrl + C` → dán vào SQL Editor → **Run**. Phải thấy "Success. No rows returned".
   2. Làm tương tự với `database/002_auto_create_profile.sql`.
   3. Rồi `database/003_algo_wrong_attempts.sql`.
   4. Rồi `database/004_fulltext_search.sql` (tìm kiếm toàn văn tiếng Việt cho `Ctrl+K`). **Bạn đã chạy 001–003 rồi thì chỉ cần chạy thêm file này**, chạy lại nhiều lần cũng không sao.

   Nếu báo lỗi: chụp màn hình lỗi gửi mình. **Không** sửa SQL theo kiểu "tắt RLS cho chạy được".
5. **Kiểm tra RLS** (quan trọng). Chạy câu này trong SQL Editor:
   ```sql
   select tablename, rowsecurity
   from pg_tables
   where schemaname = 'public'
   order by tablename;
   ```
   Kết quả phải có **13 bảng**, cột `rowsecurity` đều là **true**. Có bảng nào `false` thì dừng lại và báo mình.

---

## 3. Bật đăng nhập Google (25 phút)

**Tại sao:** Supabase Auth lo phần đăng nhập. Google chỉ xác nhận "người này là ai" rồi trả về Supabase. App không bao giờ thấy mật khẩu Google của bạn.

### 3.1. Lấy địa chỉ callback của Supabase

Supabase → **Authentication** → **Sign In / Providers** → **Google** → copy dòng **Callback URL**, dạng:
```
https://<mã-project>.supabase.co/auth/v1/callback
```

### 3.2. Tạo OAuth Client trên Google Cloud

1. Vào <https://console.cloud.google.com> → tạo project mới tên `StudyOS`.
2. **APIs & Services** → **OAuth consent screen** (hoặc **Google Auth Platform**):
   - *User type*: **External**.
   - Điền tên app `StudyOS`, email hỗ trợ, email liên hệ.
   - *Scopes*: để mặc định (`email`, `profile`, `openid`). Quyền Google Drive để Chặng 4.
   - *Test users*: thêm email Google của bạn (khi app còn ở chế độ Testing thì chỉ email trong danh sách này đăng nhập được).
3. **Credentials** → **Create credentials** → **OAuth client ID**:
   - *Application type*: **Web application**.
   - *Authorized JavaScript origins*: `https://thanhlampro1012.github.io` (chỉ phần tên miền, **không** có đường dẫn `/Studying-Journey-OS`) và `http://localhost:5173` (chỉ khi bạn dev trên máy).
   - *Authorized redirect URIs*: dán **Callback URL** của Supabase ở 3.1.
   - **Create** → copy **Client ID** và **Client Secret**.

### 3.3. Dán vào Supabase

1. Supabase → **Authentication** → **Sign In / Providers** → **Google** → bật **Enable**.
2. Dán **Client ID** và **Client Secret** → **Save**.
   - Client Secret chỉ nằm trên Supabase (phía server). **Không** đưa vào `.env.local` hay code.
3. **Authentication** → **URL Configuration**:
   - *Site URL*: `https://thanhlampro1012.github.io/Studying-Journey-OS/`
   - *Redirect URLs*: thêm `https://thanhlampro1012.github.io/Studying-Journey-OS/` (có dấu `/` ở cuối) và `http://localhost:5173` nếu dev trên máy.

---

## 4. Tạo `.env.local` và thử Cloud Mode (10 phút)

1. Supabase → **Project Settings** → **API** (hoặc **Data API**): copy **Project URL** và khóa **anon / public**.
   - **Không** copy khóa `service_role`. Khóa đó có toàn quyền, bỏ qua RLS, và không bao giờ được nằm ở Frontend.
2. Bản trên GitHub Pages được build bởi GitHub, nên 2 giá trị này đặt ở **GitHub** (không đặt trong file trên máy):
   - Mở <https://github.com/thanhlampro1012/Studying-Journey-OS> → **Settings** → **Secrets and variables** → **Actions** → tab **Variables** → **New repository variable**.
   - Tạo biến `VITE_SUPABASE_URL` = `https://<mã-project>.supabase.co`.
   - Tạo biến `VITE_SUPABASE_ANON_KEY` = anon key vừa copy.
   - Đây là khóa **công khai** (RLS bảo vệ dữ liệu), nên dùng Variables là đúng. **Không** dùng `service_role`.
   - Workflow đã đọc sẵn 2 biến này ở bước build của job *deploy* (từ 04/12/2026). Đổi giá trị biến thì vào tab **Actions** → chọn lượt chạy mới nhất → **Re-run all jobs** để build lại.
   - Nếu chỉ dev trên máy: tạo `.env.local` với đúng 2 dòng `VITE_SUPABASE_URL=...` và `VITE_SUPABASE_ANON_KEY=...` (file đã nằm trong `.gitignore`).
3. Mở lại **https://thanhlampro1012.github.io/Studying-Journey-OS/** → màn hình chào có nút **"Đăng nhập Google (Cloud Mode)"** bấm được → đăng nhập.
4. Kiểm tra: thêm một môn học → vào Supabase → **Table Editor** → bảng `subjects` → thấy dòng mới.
5. Kiểm tra RLS bằng tay: đăng nhập tài khoản Google thứ hai (nhớ thêm vào Test users) → **không** thấy môn học của tài khoản thứ nhất.
6. **Thử Offline Sync** (tính năng mới của Chặng 4, chưa từng chạy với server thật nên rất cần bạn thử):
   1. Ở Cloud Mode, mở Split Reader, mở một ghi chú, thấy ô trạng thái ở thanh bên ghi **"Đã đồng bộ"**.
   2. Nhấn `F12` → tab **Network** → ô **No throttling** đổi thành **Offline**.
   3. Sửa ghi chú, chấm vài thẻ ở trang Ôn thẻ. Ô trạng thái phải đổi thành **"Ngoại tuyến · N thay đổi chờ gửi"**, và chỗ vừa sửa vẫn hiện đúng.
   4. Đổi lại **No throttling** → trong vài giây ô trạng thái về **"Đã đồng bộ"**. Vào Supabase → Table Editor → `notes` → thấy nội dung mới.
   5. **Thử xung đột:** mở app ở 2 tab. Tab A chuyển Offline và sửa ghi chú X. Tab B (còn mạng) sửa ghi chú X rồi lưu. Cho tab A online lại → phải hiện thông báo và có thêm ghi chú **"X (Conflict Copy)"**, chứa bản của tab A.
   6. Có gì lạ (kẹt ở "Đang gửi", thông báo lỗi đỏ, mất dữ liệu) thì chụp màn hình gửi mình.
7. **Thử tìm kiếm toàn văn** (cần đã chạy `004`): ở Cloud Mode nhấn `Ctrl+K`, gõ **không dấu** một từ nằm *trong thân* một ghi chú (không phải tiêu đề), ví dụ `dinh tuyen`. Phải ra ghi chú đó kèm một dòng trích có dấu. Gõ dở (`dinh tuy`) hoặc sai nhẹ tiêu đề (`mo hinh osj`) vẫn ra. Chưa chạy `004` thì `Ctrl+K` vẫn tìm được, nhưng trên dữ liệu đã tải về máy.

---

## 5. Deploy Edge Function `codeforces-sync` (15 phút)

**Tại sao:** Codeforces chặn nếu gọi API quá dày. Function này cache kết quả 30 phút phía server, dùng chung cho mọi thiết bị. Function chạy bằng JWT của người đăng nhập nên RLS vẫn áp dụng, không cần `service_role`.

1. Cài Supabase CLI qua npx (không cần cài toàn cục), đăng nhập:
   ```bash
   npx supabase login
   ```
   Trình duyệt mở ra → xác nhận.
2. Liên kết với project (mã project là phần `<mã-project>` trong URL):
   ```bash
   npx supabase link --project-ref <mã-project>
   ```
   Nếu được hỏi mật khẩu database: dùng mật khẩu đã lưu ở bước 2.
3. Deploy:
   ```bash
   npx supabase functions deploy codeforces-sync
   ```
   Function chỉ dùng `SUPABASE_URL` và `SUPABASE_ANON_KEY`, là 2 biến Supabase tự cấp. **Không cần** đặt secret nào.
4. Thử: trong app (Cloud Mode) → **Thuật toán** → ô "Đồng bộ Codeforces" → nhập handle của bạn → **Đồng bộ**. Bài đã AC hiện ra.

---

## 6. Bản online trên GitHub Pages (đã tự động)

Đã làm xong: mỗi lần push vào `main` và CI xanh, GitHub tự đăng bản mới tại **https://thanhlampro1012.github.io/Studying-Journey-OS/** (bạn không cần làm gì).

- **Cài thành app + ghim Taskbar** (làm 1 lần): mở link trên bằng Edge → biểu tượng *Cài đặt ứng dụng* → sau đó chuột phải biểu tượng trên Taskbar → *Ghim vào thanh tác vụ*. Không cần terminal.
- Dữ liệu Demo nằm trong trình duyệt, gắn với địa chỉ này. Dùng nút **Sao lưu** trước khi xóa dữ liệu duyệt web hoặc đổi máy.
- Xem trạng thái đăng bản ở tab **Actions** của repo (job *deploy*).
- Khi bật Cloud Mode: thêm `https://thanhlampro1012.github.io/Studying-Journey-OS` vào *Authorized JavaScript origins* (Google) và `https://thanhlampro1012.github.io/Studying-Journey-OS/` vào *Redirect URLs* (Supabase). Biến `VITE_*` đặt ở **Settings → Secrets and variables → Actions → Variables** (đã nối sẵn vào bước build).

## 6b. (Tùy chọn, có thể bỏ qua) Thêm một bản thứ hai trên Vercel (20 phút)

**Tại sao:** nhà tuyển dụng chỉ cần bấm link, không phải `npm install`. Dự án đã có sẵn `vercel.json`: mọi đường dẫn (ví dụ `/review`) đều trả về app thay vì báo 404, và `sw.js` không bị cache để người dùng luôn nhận bản mới.

1. Vào <https://vercel.com> → đăng nhập bằng GitHub.
2. **Add New** → **Project** → chọn repo **Studying-Journey-OS** → **Import**.
3. *Framework Preset*: **Vite**. Build Command và Output Directory để Vercel đọc từ `vercel.json`.
4. **Environment Variables** (bỏ qua nếu chỉ muốn đăng bản Demo):
   - `VITE_SUPABASE_URL` = như trong `.env.local`.
   - `VITE_SUPABASE_ANON_KEY` = như trong `.env.local`.
   - `VITE_SENTRY_DSN` = (nếu làm bước 7).
   - Biến `VITE_*` được gắn vào lúc **build**: đổi biến xong phải **Redeploy** mới có hiệu lực.
5. **Deploy** → nhận địa chỉ dạng `https://studying-journey-os.vercel.app`.
6. Nếu dùng Cloud Mode, cập nhật địa chỉ mới ở 2 nơi:
   - Google Cloud → OAuth client → thêm vào *Authorized JavaScript origins*.
   - Supabase → **Authentication** → **URL Configuration** → *Site URL* = địa chỉ Vercel; thêm nó vào *Redirect URLs*.
7. Mở link trên điện thoại hoặc máy khác → bấm "Trải nghiệm Demo" → chạy được.
8. Thêm link vào đầu `README.md` (dòng "Xem thử...") và vào CV.

Từ giờ mỗi lần push lên `main`, Vercel tự build lại. CI trên GitHub vẫn kiểm tra lint → typecheck → test → build → E2E.

---

## 7. Bật Sentry (tùy chọn) (15 phút)

**Tại sao:** khi app đã lên mạng, người khác gặp lỗi mà bạn không biết. Sentry gom lỗi (kèm vị trí trong code) về một chỗ.

- **Mặc định tắt.** Không có DSN thì thư viện Sentry không nằm trong bản build và không gửi gì.
- **DSN là khóa công khai.** Nó chỉ cho phép *gửi* lỗi vào project, không đọc được gì, nên được phép nằm ở Frontend.
- **Quyền riêng tư.** Trước khi gửi, app đã xóa email, IP và query string trên URL, đồng thời cắt ngắn log. Nội dung ghi chú của bạn không bị gửi đi.

1. Vào <https://sentry.io> → đăng ký gói **Developer (Free)**.
2. **Create Project** → platform **React** → đặt tên `studyos` → **Create**.
3. Copy **DSN**, dạng `https://<khóa>@o<số>.ingest.<vùng>.sentry.io/<số>`.
4. Thêm biến `VITE_SENTRY_DSN` = DSN vừa copy vào GitHub: **Settings** → **Secrets and variables** → **Actions** → **Variables**. Workflow đã đọc sẵn biến này; chạy lại job *deploy* (**Actions** → **Re-run all jobs**) là có hiệu lực.
5. Thử: mở **https://thanhlampro1012.github.io/Studying-Journey-OS/** (sau khi job *deploy* chạy lại) → mở DevTools (`F12`) → tab **Console** → gõ:
   ```js
   setTimeout(() => { throw new Error('Thử Sentry') })
   ```
   Khoảng 1 phút sau, vào Sentry → **Issues** → thấy lỗi "Thử Sentry", trường `release` là `studyos@0.7.0`.
6. Khuyên bật thêm trong Sentry → **Project Settings**:
   - **Security & Privacy** → bật **Data Scrubber** và **Use Default Scrubbers** (lớp chặn thứ hai).
   - **Inbound Filters** → bật lọc lỗi từ extension trình duyệt và localhost (đỡ nhiễu).
   - **Allowed Domains**: chỉ để `thanhlampro1012.github.io`.

---

## 8. Cài app lên Taskbar Windows (5 phút)

1. Mở **https://thanhlampro1012.github.io/Studying-Journey-OS/** trong **Microsoft Edge**.
2. Thanh địa chỉ → biểu tượng **"Cài đặt ứng dụng"** (hình màn hình có dấu +), hoặc menu `...` → **Ứng dụng** → **Cài đặt StudyOS**.
3. Sau khi cài: chuột phải biểu tượng StudyOS trên Taskbar → **Ghim vào thanh tác vụ**.
4. App mở thành cửa sổ riêng, chạy cả khi mất mạng. Có bản mới thì app tự tải ngầm và dùng bản mới từ lần mở sau (không cần cài lại).

Chi tiết (sao lưu, gỡ cài đặt): `PROGRESS.md` mục 7.

---

## 9. Chuẩn bị cho CV / phỏng vấn

1. Đọc `docs/NHAT_KY_PHAT_TRIEN.md`. Mỗi quyết định kỹ thuật đều có phần **"Tại sao"**, đó chính là câu trả lời phỏng vấn.
2. Tự trả lời thành tiếng (không nhìn tài liệu) các câu hay bị hỏi:
   - Repository Pattern giúp gì khi có 2 chế độ Guest/Cloud?
   - RLS là gì? Vì sao anon key công khai mà dữ liệu vẫn an toàn?
   - SM-2 hoạt động thế nào? EF sàn 1.3 để làm gì?
   - Vì sao đọc PDF và tính bố cục đồ thị phải chạy trong Web Worker?
   - Vì sao Focus Dock không bị ngắt khi chuyển trang?
   - Error Boundary bắt được lỗi gì và **không** bắt được lỗi gì? (Gợi ý: lỗi trong event handler và trong `setTimeout` thì không bắt được.)
   - Vì sao chọn Oxlint thay ESLint ở dự án này?
   - Làm thế nào để Demo Mode không tải Supabase/Sentry? (dynamic `import()` + điều kiện tính được lúc build)
3. Chạy lại số liệu hiệu năng trên máy bạn: `npm run bench` và `npm run bench:demo`. Nhớ vài con số chính (ví dụ "vào Demo dưới 200 ms, JS lần đầu khoảng 205 kB gzip").
4. Quay một video ngắn (1–2 phút) đi hết Tour 30 giây, gắn link vào README.

---

## Việc còn lại của lộ trình (mình sẽ làm khi bạn sẵn sàng)

- **Chặng 4 (đã xong Offline Sync + tìm kiếm toàn văn tiếng Việt)**: còn đồng bộ Google Drive (Refresh Token chỉ nằm phía server, mã hóa AES-256-GCM) và Realtime Pomodoro.
- Các phần Chặng 4 còn lại cần bước 2–5 ở trên chạy được trước, vì phải thử trên Supabase thật.
