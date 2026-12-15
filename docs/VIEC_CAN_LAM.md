# Việc bạn cần tự làm — từng bước

> Viết cho: chủ dự án StudyOS. Cập nhật: 15/12/2026 (phiên bản 0.17.0 + Drive duyệt thư mục + Tạo đề bằng AI). App chạy trên GitHub Pages, **không cần terminal** để dùng hằng ngày.
>
> Địa chỉ app: **https://thanhlampro1012.github.io/Studying-Journey-OS/**
>
> Phần code của **mọi chặng (0–5)** đã xong và có test, gồm cả Chặng 4: Offline Sync, tìm kiếm toàn văn, Realtime Pomodoro, Google Drive. Những việc dưới đây **chỉ bạn làm được**, vì cần tài khoản, khóa bí mật hoặc thao tác trên máy/trình duyệt của bạn.
> Mình (Claude) không được giữ khóa hay mật khẩu của bạn. **Đừng dán khóa vào khung chat.**

## Triển khai tính năng học tập 0.17.0

Migration 007 đã chạy trên Supabase production. Edge Function `google-drive` có đủ `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `TOKEN_ENCRYPTION_KEY` và `ALLOWED_REDIRECT_URIS`. GitHub Pages đã phát hành bản 0.17.0 với `VITE_GOOGLE_CLIENT_ID`.

Đăng nhập Cloud Mode, mở **Split Reader → Google Drive → Kết nối Google Drive**, chọn tài khoản rồi cho phép StudyOS đọc học liệu. Khi quay lại StudyOS, ứng dụng tự quét toàn bộ tài liệu hỗ trợ và lưu mốc đồng bộ.

## P0 đã phát hành trên GitHub Pages (15/12/2026)

Đã kiểm tra Sổ cá nhân offline trên bản `628b6ce`. Chủ dự án đã đăng nhập Google trên trình duyệt thường và xác nhận Cloud Mode hiện **“Đã đồng bộ”**. Còn bước đối chiếu bài thi trên thiết bị thứ hai.

1. **Đã chạy [009_create_study_exam.sql](../database/009_create_study_exam.sql) trên production ngày 15/12.** RPC `create_study_exam` dùng lại `update_study_exam` của `007`. Đã kiểm tra quyền gọi của `authenticated` và `anon`. Khi dựng môi trường khác, chạy `009` sau `007` để tạo đề và câu hỏi trong cùng transaction.
2. **Đối chiếu trên hai thiết bị.** Mở cùng tài khoản trên thiết bị thứ hai và tìm đề đã nộp offline. So sánh thứ tự câu, điểm và đáp án với thiết bị đầu tiên. Với đề hai câu làm đúng một câu, điểm phải là 50%. Kiểm tra Lịch sử có đúng một lượt nộp cho lần thử này và Kho lỗi sai có đúng một lỗi từ lượt đó. Trong **Báo cáo → Toàn bộ**, đối chiếu số lượt thi và số lỗi giữa hai máy. Nếu chưa có lượt thử, tạo đề hai câu với tên dễ tìm, ngắt mạng sau khi mở đề, làm sai một câu rồi nộp. Kết nối lại và chờ “Đã đồng bộ” trước khi đối chiếu.
3. **Các dịch vụ còn thiếu.** Ngày 15/12, RPC `focus_minutes_by_day`, bảng `ai_usage` và hai Edge Function `codeforces-sync`, `exam-generator` đều trả 404. Xem bước 13 cho `006`, bước 5 cho Codeforces và bước 16 cho `008` cùng cấu hình AI.

## Quan sát sinh viên làm đề và quay lại ôn

Dùng bản có nút **Ôn N lỗi sai** trên thẻ môn. Mỗi sinh viên dùng Sổ cá nhân trên cùng thiết bị và trình duyệt trong hai lần học.

1. **Lần đầu**, nhờ sinh viên thêm một môn đang học, tự soạn đề ngắn và nộp bài. Để họ tự tìm cách làm. Nếu cần gợi ý, ghi lại bước bị vướng và lời gợi ý. Nếu đúng hết, ghi “không có lỗi” và bỏ qua phần ôn.
2. **Lần học tiếp theo**, ghi nhận sinh viên có tự quay lại ôn trước khi được nhắc hay không. Nếu cần, nhờ họ tìm câu sai của môn đó, giải thích cách làm đúng và đánh dấu đã khắc phục. Ghi cách họ tìm lại câu sai và điểm nào còn khó hiểu.

| Mã / ngành | Thiết bị | Ngày làm đề | Tự nộp được? | Bước cần giúp / gợi ý | Ngày quay lại | Tự ôn / được nhắc / chưa ôn | Cách tìm câu sai và kết quả |
| --- | --- | --- | --- | --- | --- | --- | --- |
| … | … | … | … | … | … | … | … |

Khi tổng hợp, tính tỷ lệ tự quay lại ôn trên số sinh viên có câu sai và đã có cơ hội học lần hai. Ghi riêng các trường hợp chưa quan sát được lần hai.

## Trạng thái các phần khác (kiểm tra ngày 09/12/2026)

Mình kiểm tra bằng cách hỏi thẳng Supabase của bạn qua anon key (khóa công khai, chỉ đọc được những gì RLS cho phép) và xem **tên** các biến trên GitHub. Mình không xem giá trị khóa nào. Những gì **không dò được từ xa** (bạn đã bấm thử trên app chưa, đã ghim Taskbar chưa) được ghi là "chưa rõ": bạn tự đánh dấu.

| # | Việc | Tình trạng | Bắt buộc? | Thời gian |
| :-: | :--- | :--- | :--- | :--- |
| 1 | [Tự kiểm tra bản Demo](#1-tự-kiểm-tra-bản-demo-15-phút) | ❔ Chưa rõ | Nên làm | 15 phút |
| 2 | [Tạo project Supabase + chạy SQL](#2-tạo-project-supabase--chạy-sql-20-phút) | 🟡 Gần xong: `001`–`004` và `007` ✅ đã có trên server · `005` ❔ không dò được, chạy lại cho chắc · `006` xem bước 13 · `008` xem bước 16 | Cần cho Cloud Mode | 2 phút |
| 3 | [Bật đăng nhập Google](#3-bật-đăng-nhập-google-25-phút) | ✅ Xong (Supabase đã bật Google) | Cần cho Cloud Mode | — |
| 4 | [Tạo `.env.local` và thử Cloud Mode](#4-tạo-envlocal-và-thử-cloud-mode-10-phút) | 🟡 Đã đăng nhập Google và thấy “Đã đồng bộ” · còn **thử** 4.4–4.7 | Cần cho Cloud Mode | 15 phút |
| 5 | [Deploy Edge Function `codeforces-sync`](#5-deploy-edge-function-codeforces-sync-15-phút) | ❌ Chưa (09/12 server vẫn báo "function not found"; trong lúc chờ, app tự gọi thẳng Codeforces) | Cần cho đồng bộ Codeforces ở Cloud Mode | 15 phút |
| 6 | [Bản online trên GitHub Pages](#6-bản-online-trên-github-pages-đã-tự-động) | ✅ Tự động (mỗi lần push lên `main`; bản mới nhất đã lên) | Chỉ cần đọc | — |
| 7 | [Bật Sentry (tùy chọn)](#7-bật-sentry-tùy-chọn-15-phút) | ⬜ Chưa (chưa có biến `VITE_SENTRY_DSN`) | Tùy chọn | 15 phút |
| 8 | [Cài app lên Taskbar](#8-cài-app-lên-taskbar-windows-5-phút) | ❔ Chưa rõ | Nên làm | 5 phút |
| 9 | [Chuẩn bị cho CV / phỏng vấn](#9-chuẩn-bị-cho-cv--phỏng-vấn) | ⬜ Việc dài hạn | Nên làm | tùy bạn |
| 10 | [Thử Realtime Pomodoro trên 2 thiết bị](#10-thử-realtime-pomodoro-trên-2-thiết-bị-10-phút) | ⬜ Chưa (sau khi chạy lại `005`) | Cần cho Realtime | 10 phút |
| 11 | [Kết nối Google Drive](#11-kết-nối-google-drive-30-phút) | ✅ Function `google-drive` đang chạy, có `VITE_GOOGLE_CLIENT_ID`. Mỗi tài khoản Google cấp quyền đọc Drive ở lần kết nối đầu. | Cần cho Drive | — |
| 12 | [Trang Tiếng Anh + Phòng luyện IELTS](#12-trang-tiếng-anh-thử--đưa-phòng-luyện-ielts-vào-studyos-1530-phút) | ⬜ Mới (0.10.0) | Thử: nên làm · nhúng IELTS: tùy chọn | 5–30 phút |
| 13 | [Chạy SQL `006` (Thống kê nhanh hơn)](#13-chạy-sql-006-thống-kê-nhanh-hơn-2-phút) | ❌ Chưa (09/12 server vẫn báo `PGRST202` cho `rpc/focus_minutes_by_day`) | Nên làm (không chạy app vẫn đúng, chỉ chậm hơn) | 2 phút |
| 14 | [Nút "Duyệt Drive" (Google Picker)](#14-nút-duyệt-drive-google-picker-10-phút) | ⬜ Chưa (chưa có biến `VITE_GOOGLE_API_KEY`; cần bước 11 trước) | Tùy chọn | 10 phút |
| 15 | [Thử môn học offline + nhập bài CP](#15-thử-môn-học-offline--nhập-bài-cp-10-phút) | ⬜ Mới (0.12.0) | Nên làm | 10 phút |
| 16 | [Tạo đề bằng AI (Claude API)](#16-tạo-đề-bằng-ai-claude-api-tùy-chọn-15-phút) | ⬜ Chưa (09/12: bảng `ai_usage` 404, function `exam-generator` "not found"). Cần chạy `008`, đặt secret `ANTHROPIC_API_KEY`, deploy `exam-generator`. Cách chép–dán claude.ai dùng được ngay | Tùy chọn | 15 phút |

### Làm tiếp theo thứ tự này

0. **Thêm 4 môn của bạn** (1 phút, nếu chưa làm): chạy script SQL Claude đưa ngày 06/12 (Mạng máy tính, Vi tích phân 2, Competitive Programming, Hệ thống máy tính, đã gắn sẵn folder Drive). Script KHÔNG nằm trong repo vì có email của bạn; mất file thì nhờ Claude tạo lại, hoặc tự thêm từng môn trên app.
1. **Chạy lại `005` + chạy `006`** (3 phút): Supabase → **SQL Editor** → dán `database/005_realtime_focus.sql` → **Run**, rồi `database/006_analytics_rpc.sql` → **Run**. Cả hai chạy lại nhiều lần không sao. Tiện tay chạy câu kiểm RLS ở bước 2.5.
2. **Thử Cloud Mode** (15 phút): bước 4.3 → 4.7 (đăng nhập, thêm môn, Offline Sync, tìm kiếm toàn văn). Tìm kiếm toàn văn dùng được ngay vì `004` đã có trên server.
3. **Thử Realtime** (10 phút): bước 10.
4. **Deploy `codeforces-sync`** (15 phút, cần PowerShell): bước 5. Sau lần `npx supabase login` + `link` này, bước 11 đỡ được nửa việc.
5. **Google Drive** (30 phút): bước 11.
6. **Trang Tiếng Anh** (5 phút): bước 12.1.
7. **Thử 2 tính năng mới 08/12** (10 phút):
   - **Duyệt Drive như trên Drive**: Reader → **Google Drive** → tab **Duyệt thư mục** → bấm vào folder, quay lại bằng đường dẫn phía trên, mở một PDF. Mới chỉ test với Drive giả lập, gặp lỗi thì chụp màn hình gửi mình.
   - **Tạo đề bằng AI**: **Thi thử** → **Tạo đề bằng AI** → thử cách chép–dán claude.ai. Muốn app tự gọi Claude thì làm bước 16.
8. Khi rảnh: bước 1 (checklist Demo), 8 (Taskbar), 7 (Sentry), 9 (CV).

---

## 1. Tự kiểm tra bản Demo (15 phút)

Máy tự kiểm tra 17 luồng E2E mỗi lần push, nhưng mắt người vẫn bắt được những thứ máy không thấy (chữ khó đọc, nút lệch, cảm giác chậm).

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
   - [ ] **Điện thoại** (mới): mở link trên điện thoại → có thanh trên cùng với nút **Menu** (3 gạch) và **Tìm kiếm**. Bấm Menu → chọn trang → menu tự đóng. Thẻ Tour thu gọn thành nút nhỏ ở góc phải, không che nội dung.
   - [ ] **Bàn phím** (mới): tải lại trang, nhấn `Tab` một lần → hiện nút **"Bỏ qua tới nội dung chính"** ở góc trái trên.
5. Thấy lỗi thì ghi lại: trang nào, bấm gì, thấy gì (chụp màn hình càng tốt), rồi gửi mình sửa.

---

## 2. Tạo project Supabase + chạy SQL (20 phút)

> **Tình trạng 05/12:** project đã có; `001`–`004` đã chạy (server có cột `wrong_attempts` và `search_tsv`). Chỉ còn: chạy lại `005` (mục 4.5 bên dưới) và câu kiểm RLS (mục 5).

**Tại sao:** Guest Mode lưu dữ liệu trong trình duyệt của một máy. Cloud Mode lưu lên PostgreSQL để dùng nhiều máy. Mỗi bảng đều bật **Row Level Security**, nên người này không bao giờ đọc được dữ liệu của người khác, kể cả khi ai đó lấy được anon key (anon key vốn công khai).

1. Vào <https://supabase.com> → **Start your project** → đăng nhập bằng GitHub.
2. **New project**:
   - *Name*: `studyos`.
   - *Database Password*: bấm **Generate**, rồi **lưu vào trình quản lý mật khẩu** (không lưu vào file trong dự án, không gửi cho ai).
   - *Region*: **Southeast Asia (Singapore)** cho nhanh nhất từ Việt Nam.
   - Gói **Free**.
3. Chờ khoảng 2 phút cho project khởi tạo xong.
4. Menu trái → **SQL Editor** → **New query**. Chạy **lần lượt** 5 file, mỗi file một lần:
   1. Mở `database/001_initial_schema.sql` trong VS Code → `Ctrl + A`, `Ctrl + C` → dán vào SQL Editor → **Run**. Phải thấy "Success. No rows returned".
   2. Làm tương tự với `database/002_auto_create_profile.sql`.
   3. Rồi `database/003_algo_wrong_attempts.sql`.
   4. Rồi `database/004_fulltext_search.sql` (tìm kiếm toàn văn tiếng Việt cho `Ctrl+K`).
   5. Rồi `database/005_realtime_focus.sql` (quyền cho kênh Realtime của đồng hồ Pomodoro: chỉ chính bạn nghe/gửi được trên kênh của mình).

   **Bạn đã chạy 001–003 rồi thì chỉ cần chạy thêm 004 và 005.** Hai file này chạy lại nhiều lần cũng không sao.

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

> **Tình trạng 05/12: ✅ xong.** Supabase báo nhà cung cấp `google` đang bật. Giữ lại phần dưới để tra khi cần (ví dụ thêm địa chỉ Vercel).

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
   - *Scopes*: để mặc định (`email`, `profile`, `openid`). Quyền Google Drive thêm ở bước 11.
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

> **Tình trạng 05/12:** mục 1–2 ✅ (GitHub đã có `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY`; bạn dùng bản GitHub Pages nên **không cần** `.env.local`). Còn **thử** mục 3–7.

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

> **Tình trạng 05/12: ❌ chưa.** Gọi thử function trên server nhận về "Requested function was not found". Chưa deploy thì ô "Đồng bộ Codeforces" ở Cloud Mode sẽ báo lỗi; Demo Mode không bị ảnh hưởng.

**Tại sao:** Codeforces chặn nếu gọi API quá dày. Function này cache kết quả 30 phút phía server, dùng chung cho mọi thiết bị. Function chạy bằng JWT của người đăng nhập nên RLS vẫn áp dụng, không cần `service_role`.

1. Cài Supabase CLI qua npx (không cần cài toàn cục), đăng nhập:
   ```powershell
   npx supabase login
   ```
   Trình duyệt mở ra → xác nhận.
2. Liên kết với project (mã project là phần `<mã-project>` trong URL):
   ```powershell
   npx supabase link --project-ref <mã-project>
   ```
   Nếu được hỏi mật khẩu database: dùng mật khẩu đã lưu ở bước 2.
3. Deploy:
   ```powershell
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
   Khoảng 1 phút sau, vào Sentry → **Issues** → thấy lỗi "Thử Sentry", trường `release` là `studyos@` + số phiên bản hiện tại (ví dụ `studyos@0.10.0`).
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
   - Hai thiết bị cùng bấm Pomodoro một lúc thì bên nào thắng? (Gợi ý: số `rev` kiểu đồng hồ Lamport, hòa thì so `deviceId`.)
   - Vì sao Refresh Token của Google Drive không bao giờ về tới trình duyệt? AES-256-GCM khác gì "mã hóa thường"? (Gợi ý: GCM vừa giấu nội dung vừa phát hiện bị sửa.)
   - Delta Sync là gì? Vì sao lấy `startPageToken` TRƯỚC khi liệt kê toàn bộ tệp?
   - App có dùng được bằng bàn phím và trên điện thoại không? Bạn kiểm tra bằng cách nào? (Gợi ý: skip link, vùng bấm 44px, tương phản 4.5:1, test E2E màn hình 375px.)
   - Error Boundary bắt được lỗi gì và **không** bắt được lỗi gì? (Gợi ý: lỗi trong event handler và trong `setTimeout` thì không bắt được.)
   - Vì sao chọn Oxlint thay ESLint ở dự án này?
   - Làm thế nào để Demo Mode không tải Supabase/Sentry? (dynamic `import()` + điều kiện tính được lúc build)
3. Chạy lại số liệu hiệu năng trên máy bạn: `npm run bench` và `npm run bench:demo`. Nhớ vài con số chính (ví dụ "vào Demo dưới 200 ms, JS lần đầu khoảng 205 kB gzip").
4. Quay một video ngắn (1–2 phút) đi hết Tour 30 giây, gắn link vào README.

---

## 10. Thử Realtime Pomodoro trên 2 thiết bị (10 phút)

**Tại sao:** bạn bấm Bắt đầu trên máy tính, rồi cầm điện thoại đi thư viện → điện thoại hiện đúng đồng hồ đang chạy. Hai máy nói chuyện qua kênh **Supabase Realtime** riêng của bạn (`focus:<id của bạn>`). File `005` đặt RLS cho kênh này, nên người khác không nghe lén hay "bấm hộ" được.

Cần: đã làm bước 2 (có chạy `005`), 3, 4.

1. (Nên làm) Supabase → **Realtime** → **Settings** → tắt **"Allow public access"**. Từ giờ mọi kênh Realtime đều phải qua RLS. App chỉ dùng kênh private nên không bị ảnh hưởng.
2. Đăng nhập **cùng một tài khoản Google** trên 2 nơi: máy tính + điện thoại (hoặc 2 trình duyệt khác nhau trên cùng máy, ví dụ Edge + Chrome).
3. Máy A: bấm **Bắt đầu** ở Focus Dock. Trong 1–2 giây, máy B phải hiện đồng hồ đang chạy, cùng số giây (lệch tối đa 1 giây), kèm biểu tượng **màn hình + điện thoại** cạnh đồng hồ ("phiên đang chạy trên thiết bị khác").
4. Máy B: bấm **Tạm dừng** → máy A cũng dừng. Bấm tiếp tục ở máy nào cũng được.
5. Để hết giờ (chọn thời lượng ngắn cho nhanh): chỉ **một** máy hỏi Micro-Log (máy bấm Bắt đầu). Supabase → **Table Editor** → `focus_sessions` → chỉ có **1** dòng mới, không bị nhân đôi.
6. Mở máy B **sau khi** máy A đã chạy → máy B vẫn nhận đúng đồng hồ (máy mới mở sẽ hỏi "đang chạy gì không?").
7. Máy B không nhận gì → kiểm tra đã chạy `005` chưa, và 2 máy có đúng cùng tài khoản không. Vẫn lỗi thì `F12` → **Console** → chụp màn hình gửi mình.

---

## 11. Kết nối Google Drive (30 phút)

> Cập nhật 07/12/2026. Function và Client ID đã có. Xem mục “Triển khai tính năng học tập 0.17.0” ở đầu tài liệu để biết phần còn lại.

**Tại sao:** đọc PDF bài giảng trong Drive ngay trong Split Reader, không phải tải tay. Luồng an toàn:
- Google trả **Refresh Token** (chìa khóa dùng lâu dài) cho **Edge Function**, không cho trình duyệt.
- Function mã hóa nó bằng **AES-256-GCM** rồi cất trong bảng `user_oauth_tokens`. Token **không bao giờ** quay về app.
- App chỉ nhận **Access Token** sống khoảng 1 giờ, giữ trong RAM (tải lại trang là mất, function cấp lại).
- Lần đồng bộ sau chỉ hỏi Google "có gì thay đổi từ lần trước?" (**Delta Sync**), không tải lại cả danh sách.

Cần: đã làm bước 2–5 (đã `npx supabase login` và `link`).

### 11.1. Google Cloud (cùng project `StudyOS` ở bước 3)

1. **APIs & Services** → **Library** → tìm **Google Drive API** → **Enable**.
2. **OAuth consent screen** (Google Auth Platform) → **Data Access** (hoặc *Scopes*) → **Add or remove scopes** → tick `.../auth/drive.readonly` → **Update** → **Save**.
   - Đây là quyền "nhạy cảm", nhưng khi app ở chế độ **Testing** và email của bạn nằm trong **Test users** thì vẫn dùng được, không cần Google duyệt.
3. **Credentials** → mở OAuth client đã tạo ở bước 3.2 → *Authorized redirect URIs* → **thêm** (giữ nguyên dòng Supabase cũ):
   - `https://thanhlampro1012.github.io/Studying-Journey-OS/drive-callback`
   - `http://localhost:5173/drive-callback` (chỉ khi dev trên máy)
   - **Save**.

### 11.2. Tạo khóa mã hóa

Mở PowerShell, chạy (Node đã có sẵn trên máy):
```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```
Ra một chuỗi 64 ký tự. Đây là **khóa bí mật**: không lưu vào file trong dự án, không dán vào chat. Lỡ mất khóa thì chỉ cần tạo khóa mới và kết nối Drive lại.

### 11.3. Đặt secret cho Edge Function

Supabase → **Edge Functions** → **Secrets** (hoặc *Project Settings → Edge Functions*) → **Add new secret**, tạo 4 secret:

| Tên | Giá trị |
| :-- | :-- |
| `GOOGLE_CLIENT_ID` | Client ID ở bước 3.2 |
| `GOOGLE_CLIENT_SECRET` | Client Secret ở bước 3.2 |
| `TOKEN_ENCRYPTION_KEY` | chuỗi 64 ký tự ở 11.2 |
| `ALLOWED_REDIRECT_URIS` | `https://thanhlampro1012.github.io/Studying-Journey-OS/drive-callback,http://localhost:5173/drive-callback` |

- Đặt qua giao diện web để secret **không** nằm trong lịch sử lệnh PowerShell.
- **Không** tạo secret `SUPABASE_SERVICE_ROLE_KEY`: Supabase tự cấp cho function, và khóa này không bao giờ được nằm trong app hay GitHub.

### 11.4. Deploy function

```powershell
npx supabase functions deploy google-drive
```

### 11.5. Báo cho bản web biết Client ID

GitHub repo → **Settings** → **Secrets and variables** → **Actions** → **Variables** → tạo `VITE_GOOGLE_CLIENT_ID` = Client ID (giá trị công khai, giống anon key). Rồi **Actions** → lượt chạy mới nhất → **Re-run all jobs**.

### 11.6. Thử

1. Mở app (Cloud Mode) → **Split Reader** → nút **"Google Drive"** trên thanh tài liệu.
2. **Kết nối Google Drive** → Google hỏi quyền "Xem tệp trong Google Drive" → **Cho phép** → quay về app, hộp thoại hiện danh sách PDF.
3. Bấm một PDF → tải về máy và mở trong Reader. Lần sau mở lại không phải tải nữa.
4. Thêm một PDF mới vào Drive → trong app bấm **Đồng bộ** → tệp mới xuất hiện (Delta Sync).
5. Kiểm tra an toàn: Supabase → **Table Editor** → `user_oauth_tokens` → cột token là chuỗi khó đọc dạng `xxx:yyy:zzz` (đã mã hóa). `F12` → **Application** → Local Storage / Session Storage: **không** có refresh token nào.
6. **Ngắt kết nối** trong hộp thoại → dòng trong `user_oauth_tokens` biến mất và Google thu hồi quyền (xem ở <https://myaccount.google.com/permissions>).
7. Lỗi `redirect_uri_mismatch` → địa chỉ ở 11.1 và 11.3 phải giống hệt nhau (kể cả `/drive-callback`, không có `/` thừa ở cuối). Lỗi khác → chụp màn hình gửi mình.

### 11.7. Gắn folder Drive vào môn (mới, 0.11.0)

> Function `google-drive` phải là bản từ 0.11.0 trở đi. Nếu bạn deploy trước đó thì chạy lại `npx supabase functions deploy google-drive`.

1. Trang **Môn học** → bút chì trên thẻ môn → ô **"Folder Google Drive"** → dán link folder (mở folder trên Drive, copy thanh địa chỉ) → **Lưu thay đổi**. Thẻ môn hiện thêm biểu tượng folder, bấm vào là mở đúng folder.
2. Mở **Split Reader** → **Google Drive**. App tự quét lại toàn bộ một lần (vì folder vừa đổi), rồi báo "… N file gắn được môn theo folder".
3. Ô **Môn** trong hộp thoại → chọn "Competitive Programming" → chỉ còn PDF trong `CP14` (kể cả folder con `Thang12/Buoi1/...`).
4. Bấm một PDF để mở: tài liệu trên máy cũng được gắn đúng môn.
5. Di chuyển cả một folder trên Drive → bấm **"Quét lại toàn bộ"** (Delta Sync không thấy folder bị chuyển).

---

## 12. Trang Tiếng Anh: thử + đưa Phòng luyện IELTS vào StudyOS (15–30 phút)

**Đã có sẵn, không cần làm gì:** trang **Tiếng Anh** (thanh bên, hoặc `Ctrl + K` → "tieng anh").
- **Từ vựng:** nhúng nguyên app LinhLamEnglish đang chạy trên GitHub Pages. Đăng nhập, đồng bộ Firebase, lịch ôn vẫn như cũ.
- **Tổng quan:** số từ đến hạn, chuỗi ngày, lượt ôn 14 ngày. Số này cũng hiện thành badge cạnh chữ "Tiếng Anh" ở thanh bên.
  - StudyOS **chỉ đọc** dữ liệu của LinhLam, không bao giờ sửa.
  - Đọc được là vì hai app cùng tên miền `thanhlampro1012.github.io`, nên số liệu chỉ có ở bản trên GitHub Pages. Chạy `localhost` thì tab Từ vựng vẫn dùng được, chỉ không có số.
- **Hỏi Claude** (bong bóng góc phải):
  1. Soạn câu hỏi, kèm ngữ cảnh và đoạn bạn đang bôi đen.
  2. Chép vào clipboard, rồi mở **claude.ai** ở tab mới. Ở đó bạn dùng tài khoản Google đã đăng nhập sẵn, không tốn thêm phí.
  3. Nếu ô chat trống thì nhấn `Ctrl + V`.

### 12.1. Thử (5 phút)

1. Mở app trên GitHub Pages → **Tiếng Anh** → tab **Từ vựng** → học vài từ.
2. Quay lại **Tổng quan**: số "Lượt ôn hôm nay" phải tăng. Không tăng thì nhấn `F5`.
3. Bôi đen một từ trong app Từ vựng → bấm **Hỏi Claude** → hộp phải hiện "Kèm đoạn đang bôi đen" → chọn một câu gợi ý → **Chép & mở Claude** → claude.ai mở với câu hỏi điền sẵn.
4. Bật đồng hồ ở Focus Dock trước khi học: thời gian học tiếng Anh được tính vào Thống kê như mọi môn khác. Gắn với môn "Tiếng Anh" nếu bạn có môn đó.

### 12.2. (Tùy chọn) Nhúng Phòng luyện IELTS thẳng vào StudyOS

Hiện Phòng luyện IELTS là **artifact trên claude.ai**. claude.ai không cho trang khác nhúng, nên tab IELTS chỉ có nút mở ở tab mới. Muốn học ngay trong StudyOS:

1. Mở dự án IELTS trên Claude Code (link ở logo "IE" góc trái Phòng luyện). Nhờ Claude ở đó:
   > Đưa dự án này lên repo GitHub mới `thanhlampro1012/ielts-room` (public) và bật GitHub Pages từ nhánh `main`.
2. Chờ địa chỉ `https://thanhlampro1012.github.io/ielts-room/` mở được.
3. GitHub repo **Studying-Journey-OS** → **Settings** → **Secrets and variables** → **Actions** → **Variables** → tạo `VITE_IELTS_APP_URL` = địa chỉ ở bước 2 → **Actions** → **Re-run all jobs**.

**Lưu ý trước khi làm:** ra khỏi claude.ai thì Phòng luyện mất 3 thứ chỉ claude.ai cung cấp:
- lưu tiến độ lên cloud;
- chấm Writing/Speaking bằng AI;
- nhận giọng nói.

Tiến độ khi đó lưu trong trình duyệt. Để được chấm bài, bôi đen bài viết rồi bấm **Hỏi Claude** → "Chấm và sửa đoạn này theo band descriptors". Tiến độ đã làm trên claude.ai không tự chuyển sang bản mới.

---

## 13. Chạy SQL `006` (Thống kê nhanh hơn, 2 phút)

**Tại sao:** trang Thống kê ở Cloud không phải tải mọi phiên tập trung 1 năm về máy nữa. PostgreSQL cộng sẵn phút học theo ngày, gửi về tối đa khoảng 380 dòng.

1. Supabase → **SQL Editor** → dán `database/006_analytics_rpc.sql` → **Run** → "Success". Chạy lại nhiều lần không sao.
2. Mở app (Cloud) → **Thống kê**: heatmap và chuỗi ngày phải giống hệt trước khi chạy.
3. Muốn chắc đã dùng RPC: `F12` → **Network** → tải lại trang Thống kê → thấy request `rpc/focus_minutes_by_day`.

Chưa chạy file này thì app tự tính ở client như cũ, không có lỗi gì.

## 14. Nút "Duyệt Drive" (Google Picker, 10 phút)

**Tại sao:** hộp chọn tệp của chính Google (tìm kiếm, duyệt folder, "Gần đây"), tiện khi Drive có nhiều tệp. Cần đã làm bước 11.

1. Google Cloud (project `StudyOS`) → **APIs & Services** → **Library** → tìm **Google Picker API** → **Enable**.
2. **Credentials** → **Create credentials** → **API key** → mở key vừa tạo:
   - *Application restrictions*: **Websites** → thêm `https://thanhlampro1012.github.io/*` (và `http://localhost:5173/*` nếu dev).
   - *API restrictions*: **Restrict key** → chỉ tick **Google Picker API**.
   - **Save**. Giới hạn này là thứ bảo vệ key: người khác copy key cũng không dùng được ở trang của họ.
3. GitHub repo → **Settings** → **Secrets and variables** → **Actions** → **Variables** → tạo `VITE_GOOGLE_API_KEY` = key đó → **Actions** → **Re-run all jobs**.
4. Thử: Reader → **Google Drive** → nút **Duyệt Drive** → chọn một PDF → mở trong Reader.

## 15. Thử môn học offline + nhập bài CP (10 phút)

1. **Môn học offline** (Cloud Mode): `F12` → **Network** → **Offline** → thêm một môn, bấm "+1 chương" ở môn khác → hiện ngay, ô trạng thái báo "N thay đổi chờ gửi" → bật lại **No throttling** → về "Đã đồng bộ" → Supabase **Table Editor** → `subjects` thấy môn mới.
2. **Nhập bài CP** (cần môn Competitive Programming đã gắn folder `CP14` ở bước 11.7): trang **Thuật toán** → ô **Nhập từ Drive** → **Xem trước** → **Nhập N bài**. Bấm tag `buoi1` ở thanh thống kê → chỉ còn bài của buổi 1. Bấm lại **Xem trước** → "Không có bài mới" (không bị trùng).

## 16. Tạo đề bằng AI (Claude API, tùy chọn, 15 phút)

Không làm bước này thì nút **Tạo đề bằng AI** vẫn dùng được theo cách chép–dán claude.ai (miễn phí). Làm xong thì ở Cloud Mode app tự gọi Claude và lưu đề luôn.

**Chi phí:** trả theo token cho tài khoản Claude Console (tách biệt với gói claude.ai). Ước tính 0,25–0,45 USD mỗi đề có 2 file PDF khoảng 30 trang, 20–40 câu.

1. **Lấy API key:** vào <https://platform.claude.com> → đăng nhập → **Billing** nạp tiền, đặt **Spend limit** theo tháng (ví dụ 5 USD) để không bao giờ bị trừ quá mức → **API Keys** → **Create Key** → chép key (bắt đầu bằng `sk-ant-`). Key chỉ hiện một lần. Đừng dán key vào chat, code hay GitHub.
2. **Chạy SQL `008`:** Supabase → **SQL Editor** → dán toàn bộ `database/008_ai_usage.sql` → **Run**. Bảng này giới hạn số lượt mỗi ngày cho từng tài khoản. Người dùng không tự sửa được bộ đếm.
3. **Đặt secret:** Supabase → **Edge Functions** → **Secrets** → **Add new secret**:

   | Tên | Giá trị |
   | :-- | :-- |
   | `ANTHROPIC_API_KEY` | key ở bước 1 |
   | `AI_EXAM_DAILY_LIMIT` | (tùy chọn) số lượt/ngày mỗi tài khoản, mặc định `10` |
   | `AI_EXAM_EFFORT` | (tùy chọn) `low` mặc định; `medium` cho đề kỹ hơn nhưng chậm hơn |

4. **Deploy:**

   ```powershell
   npx supabase functions deploy exam-generator
   ```

5. **Thử:** đăng nhập Cloud Mode → **Thi thử** → **Tạo đề bằng AI** → hiện "Còn 10 lượt hôm nay" là đã bật. Mô tả form đề, chọn tài liệu, rồi bấm **Tạo đề bằng Claude**. Đề lớn mất 1–2 phút. Edge Function có giới hạn 150 giây, nên đề trên 40 câu hãy chia làm 2 lần.

---

## Việc còn lại

- **Phần code của mình đã xong hết** (Chặng 0–5, gồm Realtime Pomodoro, Google Drive và trang Tiếng Anh).
- Việc của bạn: xem mục **"Làm tiếp theo thứ tự này"** ở đầu file. Các phần Cloud (Offline Sync, Realtime, Codeforces, Drive duyệt thư mục, Tạo đề bằng AI qua Claude API) chưa từng chạy với server thật, nên gặp lỗi gì cứ chụp màn hình gửi mình sửa.
- Làm xong bước nào, bảo mình "kiểm tra lại việc cần làm": mình dò lại server và cập nhật bảng ở đầu file.
