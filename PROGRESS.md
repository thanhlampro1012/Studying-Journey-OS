# StudyOS — Tiến độ & Tính năng hiện có

> Cập nhật: **16/12/2026** · Phiên bản: `0.17.0` · Repo: <https://github.com/thanhlampro1012/Studying-Journey-OS>
>
> Giải thích chi tiết từng bước (phần 1–7, gồm Chặng 4, audit UI/UX và trang Tiếng Anh): [`docs/NHAT_KY_PHAT_TRIEN.md`](docs/NHAT_KY_PHAT_TRIEN.md).
>
> **Việc bạn cần tự làm (tài khoản, khóa, triển khai), từng bước:** [`docs/VIEC_CAN_LAM.md`](docs/VIEC_CAN_LAM.md).
>
> File này dành cho người muốn biết nhanh **app đang dùng được gì**. Chi tiết kỹ thuật bàn giao giữa các phiên làm việc nằm ở [`_BLUEPRINT/07_CURRENT_STATE.md`](_BLUEPRINT/07_CURRENT_STATE.md); lộ trình đầy đủ ở [`_BLUEPRINT/05_MASTER_ROADMAP_PHASED.md`](_BLUEPRINT/05_MASTER_ROADMAP_PHASED.md).

---

**Bản 0.17.0** thêm đầu việc có hạn nộp, màn hình Hôm nay, lưu nháp và sửa đề, mở EPUB/OpenDocument/ZIP/notebook và tạo tài liệu PDF, Word, LaTeX. Migration 007 và Edge Function Google Drive đã triển khai trên Supabase production. Trạng thái cấu hình OAuth và phát hành web nằm ở đầu bản bàn giao.

**Từ phiên bản 0.16.0**, sinh viên có thể mở sổ cá nhân trống, thêm môn và tự soạn đề đáp án ngắn hoặc tự luận. Bài thi đang làm khôi phục được khi quay lại cùng tab. Sổ cá nhân, Demo và Cloud có lối vào riêng. Chi tiết bàn giao ở mục 64 của nhật ký.

## 1. Tiến độ theo lộ trình 6 chặng

| Chặng | Nội dung | Trạng thái |
| :--- | :--- | :--- |
| **0** | Móng dự án, Database, PWA, Guest/Cloud Mode | 🟢 **Code + DB xong** — đã chạy SQL `001`–`009` (RLS 15/15 bảng) và bật Google OAuth trên Supabase; còn ghim Taskbar |
| **1** | Focus Dock bất tử, Web Audio, Micro-Log, `Ctrl + K` | 🟢 **Code xong** — đã bổ sung đồng bộ đa tab + Web Locks chống ghi đúp Micro-Log |
| **2** | Môn học + Daily Pacer, Split Reader PDF/Markdown/LaTeX, `Alt+N`, Google Drive | 🟢 **Đã deploy Edge Function `google-drive`** — còn mở file và kiểm tra thay đổi trên Drive thật |
| **3** | Ôn thẻ SM-2, Kho lỗi sai, Thi thử Boss Fight, Algo Tracker → **mốc v1.0** | 🟢 **Đã deploy `codeforces-sync` & `exam-generator`** — còn đối chiếu Cloud offline exam trên 2 thiết bị và thử Codeforces Cloud thật |
| **4** | Offline Sync, tìm kiếm FTS tiếng Việt, Drive Delta, Realtime → **v2.0** | 🟢 **Code + SQL xong** — đã có `004`–`009` trên production và 4 E2E Realtime giả lập; còn kiểm chứng trên 2 thiết bị thật |
| **5** | Knowledge Graph, Analytics, Recruiter Tour, E2E + CI/CD | 🟢 **Code + CI/Pages xong** — 602 unit test + 49 luồng E2E + GitHub Pages tự động; Sentry và `ANTHROPIC_API_KEY` là tùy chọn |

**Ước lượng tổng thể:** code và hạ tầng production (Supabase `001`–`009`, 3 Edge Functions, GitHub Pages) đã sẵn sàng. Còn lại là **kiểm chứng tích hợp trên tài khoản/thiết bị thật** và **quan sát sinh viên dùng thử** theo [`docs/VIEC_CAN_LAM.md`](docs/VIEC_CAN_LAM.md).

---

## 2. App đã làm được gì (góc nhìn người dùng)

### 🚪 Vào app

- **Trải nghiệm Demo không cần đăng nhập:** bấm 1 nút là vào ngay với dữ liệu mẫu (4 môn CNTT, ghi chú, 8 thẻ ôn, đề thi thử, lỗi sai, 7 bài thuật toán) — hiện đầy đủ trong ~0,13 giây.
- **Dữ liệu Demo lưu ngay trên trình duyệt** (IndexedDB): tắt mạng vẫn dùng được; nút **"Đặt lại demo"** khôi phục dữ liệu gốc. Bản cập nhật mới chỉ **thêm** dữ liệu mẫu mới, không xóa dữ liệu bạn đã nhập.
- **Cloud Mode (đăng nhập Google qua Supabase):** đã có sẵn luồng đăng nhập và lưu dữ liệu lên PostgreSQL — *chỉ hoạt động khi đã cấu hình Supabase trong `.env.local`*, nếu chưa thì nút được làm mờ kèm hướng dẫn.
- App **nhớ chế độ đã chọn**: lần sau mở là vào thẳng, không hỏi lại.
- **Tour 30 giây cho nhà tuyển dụng:** thẻ nhỏ góc phải dưới dẫn qua 4 điểm nhấn (tìm không dấu, Focus Dock, Split Reader, Đồ thị). Tự nhận biết khi bạn làm xong từng bước — không phải bấm "Tiếp"; có nút "Làm giúp tôi"; xong thì báo số giây và link mã nguồn. Mở lại bằng nút **"Tour 30 giây"** trên thanh Demo.
- **Sao lưu / khôi phục** (nút "Sao lưu" trên thanh Demo Mode): tải toàn bộ dữ liệu về một file `.json`, khôi phục lại trên máy khác hoặc sau khi xóa dữ liệu trình duyệt. File được kiểm tra kỹ, luôn cho xem trước rồi mới thay thế.
- **Dùng tốt trên điện thoại và bằng bàn phím:** màn hình hẹp có thanh trên cùng với nút **Menu** + **Tìm kiếm**; nút đủ lớn để bấm bằng ngón tay (44px); nhấn `Tab` đầu tiên có nút "Bỏ qua tới nội dung chính"; chữ đạt độ tương phản chuẩn WCAG AA ở cả 2 giao diện.
- **Giao diện Sáng / Tối / Theo hệ thống** (góc dưới sidebar): bảng màu **GitHub Dark Dimmed** (tối) / **GitHub Light** (sáng), đổi mượt, không nháy trắng khi mở app. Nút nào cũng có phản hồi khi nhấn/thả; chuyển trang, danh sách, hộp thoại có hoạt ảnh nhẹ (tự tắt nếu Windows bật "giảm chuyển động").

### 📚 Trang Môn học

- **Thêm / sửa / lưu trữ môn**: mã môn, tên, màu, ngày thi, số chương. Bấm là thấy ngay, lỗi thì tự hoàn tác.
- **Đếm ngược ngày thi** đổi màu theo độ gấp. **Daily Pacer** chia số chương còn lại theo số ngày tới thi (chừa 2 ngày ôn) → "Hôm nay cần 1 chương", nút **"+1 chương"**.
- Thanh tiến độ chương, XP, **chuỗi ngày học** và **lượt đóng băng streak**.
- Mỗi môn hiện **điểm "Sẵn sàng đi thi" X/100** — bấm để xem chi tiết ở trang Thống kê.

### 📖 Split Reader — đọc PDF + ghi chú chia đôi màn hình

- **Mở PDF từ máy** (tối đa 150 MB/file), file **lưu ngay trong app**, lần sau mở không cần chọn lại, **không cần mạng**. Tự nhớ trang đang đọc, hiện % đã đọc.
- Đọc mượt: vừa khung, zoom, phím ← →, gõ số trang. **Bôi đen / copy được chữ** trên PDF.
- **Ghi chú Markdown** tự lưu: **LaTeX** `$2^{32-26}$`, **code tô màu** như VS Code, **liên kết `[[Tên ghi chú]]`**.
- **Google Drive** (Cloud Mode): kết nối một lần, xem danh sách PDF trong Drive, bấm là mở trong Reader (tải về máy, lần sau không tải lại); nút **Đồng bộ** chỉ lấy phần thay đổi.
- **`Alt + N` — Quick Capture:** bôi đen chữ trên PDF → tạo **thẻ ôn** điền sẵn, nhớ **tài liệu + số trang**.

### 🃏 Ôn thẻ theo lịch SM-2 (`/review`)

- Mỗi ngày app tự đưa ra **các thẻ đến hạn** (badge số thẻ ở sidebar). `Space` để lật, phím `1`–`4` chấm **Quên / Khó / Tốt / Quá dễ** — mỗi nút hiện trước lần ôn kế tiếp (VD "6 ngày").
- Thẻ **"Quên"** quay lại cuối phiên tới khi nhớ. Hết phiên hiện tỷ lệ nhớ.
- Thẻ tạo từ PDF có nút **"Mở tài liệu · trang N"** → mở đúng trang trong Split Reader.

### ⚠️ Kho lỗi sai (`/mistakes`)

- Ghi lại từng lỗi: đề, **mình đã làm sai thế nào**, cách đúng, và **nguyên nhân gốc** (hổng kiến thức, đọc sai đề, tính toán, áp sai công thức, quá giờ…).
- Thống kê **"Điểm yếu lớn nhất hiện tại"** kèm mẹo khắc phục; bấm nguyên nhân để lọc, tìm không dấu.
- **"Tạo thẻ ôn"** đưa lỗi vào lịch SM-2; **"Đã khắc phục"** để gạch khỏi danh sách.

### ⚔️ Thi thử (`/exam`)

- 4 loại câu: **một đáp án, nhiều đáp án, điền đáp án ngắn, tự luận** (tự chấm sau khi xem đáp án mẫu).
- **Boss Fight:** toàn màn hình + Zen, đồng hồ đếm ngược, **ghi lại số lần rời tab**. Phím `←/→` chuyển câu, `A`–`H` chọn đáp án, `F` cắm cờ.
- **Phân tích sau thi:** điểm, câu **chậm mà sai**, **vội mà sai**, **cắm cờ mà sai**, bỏ trống, điểm theo chương.
- Câu sai **tự vào Kho lỗi sai** (nguyên nhân đoán từ thời gian làm); nút **"Đề diệt lỗi sai"** tạo đề 15 phút từ các lỗi chưa khắc phục.
- **Nhập / xuất bộ đề** dạng file JSON (Portable Deck) để chia sẻ với bạn bè — đọc file trên **Web Worker** nên không giật.

### 📊 Thống kê (`/analytics`)

- **Lịch học 12 tháng** kiểu GitHub: mỗi ô một ngày, đậm hơn là học lâu hơn; rê chuột xem số phút. **Chuỗi ngày học** hiện tại và dài nhất.
- **Độ sẵn sàng đi thi (Readiness Score)** từng môn: 0,35 × độ phủ chương + 0,40 × điểm thi thử (bài gần đây nặng hơn) + 0,25 × độ vững thẻ ôn. Thiếu dữ liệu thì nói rõ, kèm **lời khuyên cụ thể** cho phần đang kéo điểm xuống.
- **Tuần này so với tuần trước:** phút học, thẻ đã ôn, lượt thi, lỗi sai mới, bài AC. **Thẻ đến hạn 7 ngày tới.** **Điểm yếu** theo chương.
- **Bản đồ điểm yếu** (radar): mỗi môn một trục, 3 lớp *độ phủ chương / điểm thi thử / độ vững thẻ*; môn nào "lõm" vào là chỗ cần học thêm, kèm câu gợi ý điểm yếu nhất.
- **Ảnh "Tổng kết tuần"** (nút ở đầu trang, hoặc `Ctrl + K` → "tong ket tuan"): ảnh 1200×675 gồm giờ tập trung, biểu đồ 7 ngày, môn học nhiều nhất, **khung giờ học hiệu quả nhất**, số ngày có học... Chọn tuần này/tuần trước, nền Tối/Sáng; **Tải PNG** hoặc **Chép ảnh** để dán vào Messenger/LinkedIn.

### Báo cáo học kỳ (`/report`)

- Nút **"Báo cáo học kỳ"** trên trang Thống kê (hoặc `Ctrl + K` → "bao cao"). Chọn **Học kỳ này / 90 ngày / Toàn bộ**.
- Gồm tổng giờ học, phút theo tháng, Readiness từng môn, thẻ đã thuộc, kết quả thi thử, lỗi sai theo nguyên nhân, bài thuật toán.
- **Xuất PDF** bằng chính trình duyệt (chọn "Lưu dưới dạng PDF"): khổ A4, luôn nền trắng dễ in kể cả khi đang dùng giao diện Tối. File mẫu: `docs/samples/bao-cao-hoc-ky-demo.pdf`.

### Bảng nháp `Alt + D`

- Ngăn kéo bên phải để **vẽ nhanh** khi giải bài: bút, đường thẳng, mũi tên, nút tròn (vẽ đồ thị/cây), tẩy; 4 màu. Phím tắt `P L A O E`, `Ctrl + Z` / `Ctrl + Y`, `Esc` đóng.
- **Tự lưu** trên máy; **Chép ảnh** / **Tải PNG** để dán vào ghi chú. Đổi Sáng/Tối là nét tự đổi màu cho hợp nền.

### 🕸️ Đồ thị tri thức (`/graph`)

- Môn học, ghi chú (nối bằng `[[Tên ghi chú]]`) và lỗi sai hiện thành **một mạng lưới**: thấy liên kết chéo môn (Dijkstra ↔ OSPF), ghi chú **chưa liên kết**, chủ đề **được nhắc tới nhưng chưa viết** (bấm là tạo ngay).
- Kéo để di chuyển, lăn chuột để phóng to, rê chuột để làm nổi các nút liên quan, lọc theo môn; bấm nút để mở ghi chú / lỗi sai. Dùng được bằng bàn phím (`Tab`, `Enter`).

### 💻 Thuật toán (`/algo`)

- **Đồng bộ Codeforces:** nhập handle → kéo về các bài đã nộp (tên, link, rating, tag, ngày AC). Bài **AC sau ≥ 2 lần sai** được đánh **"Cần ôn lại"**. Giới hạn 1 lần / 30 phút để không bị Codeforces chặn.
- **Thống kê:** số bài theo trạng thái (bấm để lọc), **biểu đồ bài đã AC theo rating**, **dạng bài hay gặp** (bấm tag để lọc), gợi ý **"Nên giải lại"**.
- **Snippet Vault:** lưu template code lời giải (tô màu), ý tưởng, độ phức tạp thời gian/bộ nhớ. Đồng bộ lại **không bao giờ ghi đè** những gì bạn tự viết.
- **"Lên lịch giải lại"** tạo thẻ SM-2 để app nhắc giải lại đúng lúc. Thêm bài thủ công từ LeetCode, AtCoder, SPOJ…

### 🇬🇧 Tiếng Anh (`/english`)

- **Từ vựng:** app **LinhLamEnglish** nhúng thẳng vào trang (đăng nhập, đồng bộ Firebase, lịch ôn giữ nguyên).
- **Tổng quan:** từ đến hạn, từ đã học, chuỗi ngày, lượt ôn 14 ngày. Số từ đến hạn hiện thành badge ở thanh bên. StudyOS **chỉ đọc** dữ liệu LinhLam (chỉ có trên bản GitHub Pages vì cần cùng tên miền).
- **Phòng luyện IELTS:** mở bản trên claude.ai; tự nhúng vào trang khi bạn đưa nó lên GitHub Pages (`docs/VIEC_CAN_LAM.md` bước 12.2).
- **Hỏi Claude:** bong bóng góc phải soạn câu hỏi (kèm đoạn đang bôi đen), chép vào clipboard rồi mở claude.ai bằng tài khoản của bạn. Không cần API key.
- `Ctrl + K` → "từ vựng" hoặc "ielts" để vào thẳng.

### 🎧 Focus Dock + bộ trộn âm thanh

- **Pomodoro** 25/5 · 50/10 · 90/20 hoặc **Flowtime**; **3 preset** Học khuya · Cày thuật toán · Nước rút trước thi.
- **Không bao giờ bị ngắt** khi chuyển trang hay đổi chế độ; đóng app giữa chừng mở lại vẫn chạy đúng giờ. Tiêu đề cửa sổ hiện `24:13 Tập trung · StudyOS`.
- Âm thanh **tự tổng hợp bằng Web Audio**: Binaural Alpha/Beta/Gamma, Brown/Pink noise, mưa — chuyển mượt không tiếng "tách".
- **Micro-Log 15 giây** cuối phiên: "Vừa hoàn thành gì?" / "Phiên sau làm tiếp từ đâu?" → lần sau app nhắc lại.
- **Đồng hồ chung nhiều thiết bị** (Cloud Mode): bấm Bắt đầu trên máy tính → điện thoại hiện đúng đồng hồ đang chạy; tạm dừng ở máy nào cũng được, nhật ký phiên không bị ghi 2 lần.

### ⌨️ Bảng lệnh `Ctrl + K`

- Chuyển mọi trang, điều khiển Focus Dock, preset, sóng não — **hoàn toàn bằng bàn phím**. Tìm **không dấu, viết tắt** (`mmt` → *Mạng máy tính*), hiểu `pomodoro 50p`.
- **Tìm trong nội dung ghi chú và tên tài liệu PDF**, hiện đoạn trích quanh chỗ khớp; chọn là mở thẳng trong Split Reader.

### 💻 Cài như app desktop

- **PWA**: cài từ Edge/Chrome, **ghim Taskbar Windows**, giao diện **Sáng / Tối**, **chạy offline** sau lần mở đầu.

---

## 3. Chưa làm được (để khỏi kỳ vọng nhầm)

| Tính năng | Tình trạng / Dự kiến |
| :--- | :--- |
| Đối chiếu Cloud offline exam & Realtime Pomodoro trên **2 thiết bị thật** | Đã chạy tốt trên test giả lập; chờ kiểm chứng thực tế (`docs/VIEC_CAN_LAM.md` mục P0 & bước 4, 10) |
| Kết nối Google Drive & đồng bộ Codeforces Cloud với tài khoản thật | Edge Function đã ACTIVE; chờ thử tải file thật / sync trên 2 máy (bước 5, 11, 15) |
| Tạo đề bằng AI tự động qua Claude API | Edge Function `exam-generator` đã ACTIVE; hiện dùng chép–dán JSON (đặt `ANTHROPIC_API_KEY` ở bước 16 nếu muốn tự động) |
| Theo dõi lỗi bằng Sentry & Google Picker ("Duyệt Drive") | Code xong, tắt mặc định; bật khi đặt `VITE_SENTRY_DSN` / `VITE_GOOGLE_API_KEY` (bước 7, 14) |
| Thông báo hệ thống (Windows notification) khi hết phiên | Khi cần (hoặc bọc Tauri v2.1) |

---

## 4. Điểm kỹ thuật nổi bật (cho CV / phỏng vấn)

- **Offline-first Sync Engine:** ghi vào hàng đợi IndexedDB trước (UI phản hồi ngay, mất mạng không mất dữ liệu), gộp nhiều lần sửa thành 1 lần gửi, gửi FIFO với exponential backoff, insert idempotent bằng UUID client; xung đột ghi chú phát hiện bằng `updated_at` của server (optimistic concurrency) và giữ bản của người dùng thành "(Conflict Copy)" thay vì ghi đè.
- **Realtime Pomodoro:** Supabase Broadcast trên kênh private (RLS trên `realtime.messages`), phân xử bấm đồng thời bằng `rev` kiểu đồng hồ Lamport, bù lệch giờ giữa các máy, chỉ máy `owner` ghi nhật ký.
- **Google Drive an toàn:** OAuth Authorization Code Flow qua Edge Function; Refresh Token mã hóa AES-256-GCM chỉ ở server, client giữ Access Token trong RAM; Delta Sync bằng `changes.list` + `startPageToken`.
- **Accessibility có số đo:** script Playwright kiểm 10 trang × 2 giao diện × 2 cỡ màn hình (tương phản 4.5:1, vùng bấm 44px cảm ứng, skip link, nút icon có tên); E2E canh menu điện thoại.
- **Repository Pattern + Dual-Mode:** UI chỉ biết `IRepository`; Guest chạy trên IndexedDB (Dexie), Cloud chạy trên PostgreSQL (Supabase). Môn học, ghi chú, phiên tập trung, thẻ, lỗi sai, đề thi, bài thuật toán đều đi qua đây.
- **SM-2 viết tay, thuần và có test:** EF sàn 1.3, chuỗi khoảng 1 → 6 → I·EF, trần 10 năm; phiên ôn là reducer thuần (thẻ quên quay lại cuối phiên).
- **Exam engine:** câu hỏi là discriminated union (Zod), lượt thi lưu **snapshot bất biến** (sửa/xóa đề không làm sai lịch sử), thời gian từng câu đo theo mốc thời gian, post-mortem phát hiện "chậm mà sai / vội mà sai" so với trung vị.
- **Đồng bộ Codeforces chống rate limit:** throttle 30 phút ở client + Edge Function cache phía server (`sync_checkpoints`), trả `stale` khi Codeforces bảo trì; upsert theo khóa UNIQUE, **gộp không hạ cấp trạng thái và không ghi đè snippet** người dùng viết. Edge Function dùng JWT của người dùng nên **RLS vẫn có hiệu lực** (không dùng `service_role`).
- **Validate mọi dữ liệu vào/ra bằng Zod:** seed JSON, dòng PostgreSQL (kể cả `NUMERIC` dạng chuỗi), phản hồi Codeforces, localStorage, form, file deck, file PDF (chữ ký `%PDF-`).
- **Migration IndexedDB có test:** Dexie v1 → v7, kèm "seed bổ sung" cho máy đã dùng bản cũ — test giả lập đúng máy người dùng cũ.
- **Hiệu năng:** pdf.js và parse bộ đề chạy trên **Web Worker**; Reader, Ôn thẻ, Thi thử, Kho lỗi sai, Thuật toán đều **lazy-load**; tô màu code tải từng ngôn ngữ khi cần.
- **Bug thật được test bắt:** Zod 4 `.partial()` vẫn điền giá trị mặc định → sửa tiêu đề ghi chú từng xóa sạch nội dung (đã sửa + test hồi quy); class lỗi tên `NotFoundError` bị Dexie đổi thành lỗi nội bộ.
- **Knowledge Graph tự viết:** bố cục lực Fruchterman–Reingold (không thư viện), seed cố định nên cùng dữ liệu cùng hình, chạy trong **Web Worker**; SVG pan/zoom quanh con trỏ, điều khiển bằng bàn phím.
- **Readiness Score có cơ sở:** điểm thi thử trọng số bán rã 10 ngày, độ vững thẻ từ khoảng ôn SM-2, thiếu dữ liệu tính 0 và báo rõ — hàm thuần có test.
- **Hệ màu semantic tokens** cho Sáng/Tối (nay là GitHub Dark Dimmed / GitHub Light — đổi cả bảng màu chỉ sửa 1 file CSS), script chống nháy trong `<head>`, tôn trọng `prefers-reduced-motion`.
- **Recruiter Tour là máy trạng thái thuần:** mỗi bước tự hoàn thành khi app nhận "tín hiệu" (gõ trong `Ctrl+K`, đồng hồ chạy, vào trang); trạng thái lưu localStorage qua Zod; có unit test.
- **Ảnh Tổng kết tuần vẽ bằng Canvas 2D** thay vì chụp DOM (html2canvas): không thêm thư viện, ảnh cố định 1200×675 nét gấp 2; phần tính số liệu là hàm thuần có test (khung 2 giờ hiệu quả bằng cửa sổ trượt, cắt chữ bằng tìm kiếm nhị phân).
- **Sao lưu an toàn:** file JSON validate bằng chính schema Zod của app, khôi phục trong **một transaction** IndexedDB (lỗi giữa chừng tự hoàn tác).
- **CI GitHub Actions, 2 job song song:** `verify` (lint → typecheck → unit test → build) và `e2e` (**Playwright 16 luồng** trên bản build production: mọi trang không lỗi console và không gửi request ra ngoài, Tour, ôn thẻ, ghi chú, sao lưu/khôi phục, thi thử → Kho lỗi sai, Focus Dock không ngắt, Error Boundary); hỏng thì tải lên báo cáo + trace.
- **Error Boundary cấp trang + Sentry opt-in:** trang lỗi không làm trắng app, Focus Dock vẫn chạy. Sentry chỉ có trong bản build khi đặt `VITE_SENTRY_DSN`; trước khi gửi xóa email/IP/query string.
- **Tối ưu lần tải đầu có số đo:** `supabase-js` tải động chỉ khi cấu hình Cloud (−56 kB gzip), Sentry bị loại khỏi build khi không dùng; vào Demo ~190 ms, JS lần đầu ~205 kB gzip (`npm run bench:demo`).
- **Bảng nháp vector:** nét lưu dạng điểm (không phải ảnh) nên hoàn tác/tẩy theo nét, lưu vài KB qua Zod; cục tẩy lấy mẫu cả đoạn chuột quét để không bỏ sót nét khi rê nhanh.
- **Oxlint thay ESLint:** `typescript-eslint` chưa hỗ trợ TypeScript 7; Oxlint có parser TS riêng. Lần chạy đầu bắt được ghi ref trong lúc render, `useMemo` tính lại mỗi lần render, regex thừa ký tự escape.
- **Bảo mật:** RLS bật trên mọi bảng; client chỉ dùng anon key; trigger tạo hồ sơ dùng `SECURITY DEFINER` + `search_path = ''`; Refresh Token Google chỉ nằm phía server (AES-256-GCM), bảng token không có policy cho client.

---

## 5. Chất lượng mã nguồn

| Chỉ số | Hiện tại |
| :--- | :--- |
| TypeScript | `strict` + `noUncheckedIndexedAccess`, **0 lỗi**, không dùng `any` |
| Lint (Oxlint) | **0 lỗi, 0 cảnh báo** (`npm run lint`, chạy trên CI trước typecheck) |
| Unit test (Vitest) | **602/602 pass** trong 68 file · chạy lại trên **GitHub Actions** mỗi lần push |
| E2E (Playwright) | **49 luồng** pass · trên máy/CI chạy Playwright Chromium (`npm run e2e`) |
| Build production | ✅ gói chính ~208 KB gzip (trước tối ưu 265 KB), các trang nặng lazy-load (Thống kê ~9 KB kể cả ảnh tổng kết, Đồ thị ~6 KB) · `npm audit`: vài cảnh báo *moderate* chỉ trong công cụ build (`workbox-build` → `glob`), không vào app |
| Smoke test giao diện | ✅ Tự động trên Edge headless cho mọi tính năng: Demo, Môn học, Focus, offline, Reader, Quick Capture, Ôn thẻ, tìm ghi chú, Kho lỗi sai, Boss Fight, nhập deck, Algo + đồng bộ Codeforces (dữ liệu giả, không gọi mạng thật), giao diện Sáng/Tối, Thống kê, Đồ thị tri thức, Sao lưu/khôi phục, Recruiter Tour, ảnh Tổng kết tuần — 0 lỗi console |
| Hiệu năng | FCP ~488 ms · vào Demo ~246 ms · JS lần đầu ~215 kB gzip · đồ thị 150 nút ~22 ms · tìm 2.000 mục ~5,5 ms (`npm run bench`, `npm run bench:demo`) |
| Quy mô | ~14.200 dòng TypeScript/TSX trong 148 file (`src/`) |

**Phân bổ test:**

| File test | Kiểm tra gì | Số test |
| :--- | :--- | ---: |
| `demoSeedLatex.test.ts` | LaTeX trong dữ liệu mẫu không bị hỏng ký tự `\` | 19 |
| `search.test.ts` | Bỏ dấu tiếng Việt, xếp hạng, viết tắt, lệnh "pomodoro 50p" | 18 |
| `sketch.test.ts` | Bảng nháp: khoảng cách tới đoạn, tẩy chạm viền nút, tẩy quét nhanh, lưu/đọc Zod, hoàn tác | 10 |
| `semesterReport.test.ts` | Ranh giới học kỳ, khoảng 90 ngày, gom theo tháng, thẻ đã thuộc | 7 |
| `sentryConfig.test.ts` | Opt-in theo DSN, xóa email/IP/query string, cắt breadcrumb, không sửa object gốc | 6 |
| `radar.test.ts` | Tọa độ cực, đa giác radar, chọn điểm yếu nhất | 4 |
| `recruiterTour.test.ts` | Tín hiệu → bước, làm theo thứ tự bất kỳ, đo thời gian, localStorage hỏng | 8 |
| `wrapupCard.test.ts` | Số liệu tuần theo ngày địa phương, tuần trước, khung giờ hiệu quả, cắt chữ | 8 |
| `sm2.test.ts` | Thuật toán SM-2: EF, khoảng ôn, trần, định dạng | 17 |
| `codeforces.test.ts` | Parser Codeforces, đếm lần sai, throttle 30 phút, lỗi mạng | 15 |
| `timer.test.ts` | Pomodoro/Flowtime, pause/resume, tab ngủ quá giờ | 14 |
| `dailyPacer.test.ts` | Chia chương theo ngày thi, cảnh báo quá tải | 11 |
| `guestCards.test.ts` | Thẻ: đến hạn, lưu kết quả ôn, mapper PostgreSQL | 11 |
| `mistakes.test.ts` | Thống kê nguyên nhân gốc, lọc, lỗi → thẻ | 11 |
| `portableDeck.test.ts` | Nhập/xuất bộ đề, validate, tên file | 11 |
| `quickCapture.test.ts` | Alt+N, làm sạch chữ PDF, chữ vào mặt nào | 10 |
| `algoStats.test.ts` | Thống kê rating/tag, lọc, gợi ý giải lại, bài → thẻ | 9 |
| `examCountdown.test.ts` | Đếm ngày thi, mức độ gấp | 9 |
| `examGrader.test.ts` | Chấm 4 loại câu, post-mortem | 9 |
| `backup.test.ts` | File sao lưu hỏng/lạ/mới hơn, xuất → sửa → khôi phục, không bị seed đè | 8 |
| `localGuestRepository.test.ts` | Nạp demo 1 lần, tạo/sửa môn, seed bổ sung ghi chú, đặt lại demo | 8 |
| `graphModel.test.ts` · `readiness.test.ts` | Đồ thị tri thức (liên kết bỏ dấu, ghi chú chưa viết, lọc) · Readiness Score | 7 · 7 |
| `studyStats.test.ts` | Ngày theo giờ địa phương, heatmap, chuỗi ngày, dự báo thẻ | 6 |
| `forceLayout.test.ts` | Bố cục lực: cùng seed cùng hình, nằm trong khung, nút nối gần hơn | 4 |
| `theme.test.ts` · `demoHistory.test.ts` | Giao diện Sáng/Tối · lịch sử học mẫu | 3 · 3 |
| `noise.test.ts` | Bộ sinh nhiễu, vòng lặp liền mạch, Binaural | 8 |
| `findSnippet.test.ts` | Trích đoạn kết quả tìm kiếm (cả emoji, tiếng Việt) | 7 |
| `guestAlgo.test.ts` | CRUD bài, upsert không trùng/không mất snippet, seed bổ sung | 7 |
| `highlighter.test.ts` | Tô màu code, alias ngôn ngữ | 7 |
| `focusStore.test.ts` · `guestExams.test.ts` · `guestNotes.test.ts` · `localDocuments.test.ts` · `supabaseMappers.test.ts` | Focus Dock, đề thi + seed bổ sung, ghi chú + migration, thư viện PDF, mapper PostgreSQL | 6 mỗi file |
| `examLinks.test.ts` · `examSession.test.ts` · `reviewSession.test.ts` · `subjectForm.test.ts` · `wikiLinks.test.ts` | Câu sai → lỗi sai, phiên thi, phiên ôn, form môn, wiki-link | 5 mỗi file |
| `demoSeed.test.ts` · `wikiMarkdown.test.ts` · `patchSchemas.test.ts` | Hợp đồng dữ liệu mẫu (cả wiki-link khớp nội dung), wiki-link trong Markdown, patch Zod không điền mặc định | 5 · 4 · 2 |

---

## 6. Lịch sử commit

| Commit | Nội dung |
| :--- | :--- |
| `8b09851` | Trang Tiếng Anh: nhúng LinhLamEnglish + Phòng luyện IELTS, badge từ đến hạn, bong bóng Hỏi Claude |
| `d78844b` | Benchmark tái lập được (`npm run bench`, `bench:demo`), bỏ chunk Sentry khỏi precache |
| `d7af7d6` | Tải `supabase-js` động — bundle chính 265 → 208 kB gzip |
| `d964d8c` | 12 luồng E2E hồi quy + sửa bộ đếm Kho lỗi sai nháy số 0 |
| `535c39c` | Error Boundary + Sentry opt-in |
| `21bda81` | Oxlint + bước lint trên CI, sửa lỗi lint |
| `712a31b` | Bảng nháp Canvas (`Alt + D`) |
| `f9a786f` | Báo cáo tổng kết học kỳ (PDF) |
| `750ed4f` | Bản đồ điểm yếu (radar SVG) |
| `f4ecb95` | Playwright E2E 3 luồng + job `e2e` trên CI |
| `8455213` | Chặng 5 — Ảnh Tổng kết tuần (PNG, Canvas 2D) |
| `f105512` | Chặng 5 — Recruiter Tour 30 giây |
| `c7c9f94` | Favicon, ảnh chụp, tài liệu theo bảng màu mới |
| `ff55916` | Đổi bảng màu sang GitHub Dark Dimmed + GitHub Light |
| `b18ac70` | Sao lưu / khôi phục dữ liệu Demo (JSON + Zod, một transaction) |
| `75a010a` | Chặng 5 — Đồ thị tri thức (force layout trong Web Worker) |
| `0be3f33` | Chặng 5 — Thống kê: Readiness Score, heatmap 12 tháng, tổng kết tuần |
| `97e4d7e` | CI GitHub Actions (typecheck → test → build) |
| `dc19d16` | Giao diện Graphite Sáng/Tối, hiệu ứng nhấn/thả, hoạt ảnh |
| `f353545` | Chặng 3 — Algo Tracker, Snippet Vault, đồng bộ Codeforces (+ Edge Function, migration 003) |
| `3e48d21` | Chặng 3 — Phòng thi Boss Fight, kết quả + phân tích, nhập/xuất bộ đề |
| `4f4e6cd` | Chặng 3 — Lõi chấm thi, Portable Deck, repository đề thi |
| `f7b4fec` | Chặng 3 — Kho lỗi sai + thống kê nguyên nhân gốc |
| `2f16d99` | Sửa lỗi: sửa tiêu đề ghi chú từng xóa nội dung (Zod partial) |
| `78504be` | Tìm ghi chú và PDF trong `Ctrl+K` |
| `3d11231` | Chặng 3 — Thuật toán SM-2 + màn hình ôn thẻ |
| `40f9dfa` · `a6f5084` · `e38d3f9` · `0e704eb` | Chặng 2 — Quick Capture, Split Reader, ghi chú/PDF, môn học + Daily Pacer |
| `ab5514a` | Chặng 1 — Focus Dock, Web Audio DSP, Micro-Log, Command Palette |
| `318e913` | Chặng 0 — Khung PWA, Repository Pattern Dual-Mode, Guest Demo |
| `cf048cb` | Nhập bộ thiết kế (blueprint), schema PostgreSQL, contracts |

> Mã nguồn công khai tại **<https://github.com/thanhlampro1012/Studying-Journey-OS>** — mỗi commit đều được push ngay và kiểm tra tự động bằng CI.

---

## 7. Hướng dẫn chạy & biến StudyOS thành app trên máy (Windows)

### 7.1. Chuẩn bị (làm 1 lần)

| Cần có | Kiểm tra | Nếu chưa có |
| :--- | :--- | :--- |
| **Node.js 22+** (máy đang dùng 26 LTS) | Mở terminal, gõ `node -v` | `winget install OpenJS.NodeJS.LTS`, rồi **đóng hẳn và mở lại VS Code** |
| **Edge hoặc Chrome** | — | Edge có sẵn trên Windows |
| **Mã nguồn** | Thư mục `d:\StudyOS\StudyOS` | `git clone <link repo GitHub>` |

Mở terminal trong VS Code (`` Ctrl + ` ``), đứng ở thư mục dự án và cài thư viện (chỉ cần 1 lần, hoặc khi `package.json` thay đổi):

```bash
cd d:/StudyOS/StudyOS
npm install
```

### 7.2. Cài StudyOS thành app (làm 1 lần)

1. Chạy:

   ```bash
   npm run app
   ```

   Lệnh này build bản production rồi mở `http://localhost:4173` trên trình duyệt mặc định. Chờ tới khi terminal hiện `➜  Local: http://localhost:4173/`.
2. Nếu trình duyệt mặc định không phải Edge/Chrome, tự mở **Edge** hoặc **Chrome** và vào `http://localhost:4173`.
3. Chờ trang tải xong **khoảng 3–5 giây**, để Service Worker kịp lưu toàn bộ app vào máy.
4. Bấm biểu tượng **"Cài đặt ứng dụng"** ở cuối thanh địa chỉ (hình màn hình có mũi tên ⊕):
   - **Edge:** nếu không thấy, vào menu `···` → **Ứng dụng** → **Cài đặt trang web này thành ứng dụng**.
   - **Chrome:** nếu không thấy, vào menu `⋮` → **Truyền, lưu và chia sẻ** → **Cài đặt trang dưới dạng ứng dụng**.
5. Bấm **Cài đặt**. StudyOS mở trong cửa sổ riêng, không có thanh địa chỉ.
6. **Ghim lên Taskbar:** chuột phải biểu tượng StudyOS dưới Taskbar → **Ghim vào thanh tác vụ**. *(Tùy chọn: bấm phím Windows, gõ "StudyOS", chuột phải → **Ghim vào Start**.)*
7. Quay lại terminal, bấm `Ctrl + C` để tắt server. **Từ giờ không cần nó nữa.**

### 7.3. Dùng hằng ngày

- Bấm biểu tượng StudyOS trên Taskbar là học, **không cần mở VS Code hay terminal, không cần mạng**.
- Lý do: lần cài đầu, Service Worker đã lưu toàn bộ giao diện vào máy, còn dữ liệu Demo nằm trong IndexedDB của trình duyệt. *(Đã kiểm chứng tự động: tắt server rồi mở lại app, cả trang Môn học và Focus Studio vẫn hiện đầy đủ.)*
- Lần đầu mở trong ngày, bấm 🎧 trên Focus Dock để bật âm thanh (trình duyệt không cho trang tự phát tiếng).

### 7.4. Cập nhật lên phiên bản mới

Sau mỗi lần có code mới (mình commit xong, hoặc bạn `git pull`):

```bash
npm install      # chỉ cần nếu package.json đổi; chạy thừa cũng không sao
npm run app
```

Mở app StudyOS từ Taskbar **trong lúc server đang chạy**, đóng app rồi mở lại 1 lần nữa để Service Worker nạp bản mới. Sau đó tắt server bằng `Ctrl + C`. App đã cài **không cần cài lại**, dữ liệu vẫn giữ nguyên.

### 7.5. Những điều cần biết để không mất dữ liệu

> ⚠️ Dữ liệu Demo/Guest **gắn với đúng địa chỉ `http://localhost:4173`**: đổi cổng là thành một "app" khác, với dữ liệu trống.

- **Luôn dùng `npm run app`.** Lệnh này cố định cổng 4173 và báo lỗi thay vì tự nhảy sang cổng khác nếu 4173 đang bận.
- `npm run dev` (cổng **5173**) chỉ dùng để code. Nó có dữ liệu riêng và **không** phải app đã cài.
- Đừng bấm **Xóa dữ liệu duyệt web → Cookie và dữ liệu trang web** cho `localhost` trong Edge/Chrome: thao tác này xóa sạch phiên học Guest. Khi dùng Cloud Mode (đăng nhập Google), dữ liệu nằm trên Supabase nên không lo mất.
- **Sao lưu định kỳ:** bấm **"Sao lưu" → "Tải file .json"** trên thanh Demo Mode (ví dụ mỗi tuần). Mất dữ liệu hay đổi cổng/đổi máy thì mở **"Sao lưu" → "Chọn file sao lưu…"** để khôi phục. File PDF không nằm trong bản sao lưu.
- **File PDF trong Split Reader chỉ nằm trên máy này** (kể cả ở Cloud Mode), không tự đồng bộ sang máy khác. Ghi chú và thẻ ôn tập ở Cloud Mode thì có trên Supabase. Giữ bản gốc PDF trong thư mục của bạn; xóa tài liệu trong app không xóa ghi chú.
- Nếu báo `Port 4173 is in use`: có một server cũ đang chạy. Đóng terminal cũ, hoặc chạy `netstat -ano | findstr :4173` rồi `taskkill /PID <số cuối dòng> /F`.

### 7.6. Gỡ cài đặt

Mở app StudyOS → menu `···` ở góc trên cửa sổ app → **Gỡ cài đặt StudyOS**. Hoặc vào **Settings → Apps → Installed apps** của Windows.

### 7.7. Lệnh cho người phát triển

```bash
npm run dev         # chế độ phát triển, tự tải lại khi sửa code: http://localhost:5173
npm test            # chạy toàn bộ unit test (Vitest)
npm run typecheck   # kiểm tra TypeScript
npm run lint        # Oxlint (0 lỗi, 0 cảnh báo)
npm run e2e         # build + 49 luồng Playwright
npm run bench       # benchmark logic lõi · npm run bench:demo: đo thời gian vào Demo
npm run build       # build production vào thư mục dist/
npm run app         # build + mở bản cài được (PWA) ở http://localhost:4173
```

Người xem lần đầu chỉ cần bấm **"Trải nghiệm Demo"**, không cần cấu hình gì thêm. Muốn dùng Cloud Mode: tạo project Supabase, chạy lần lượt `database/001` → `009` theo thứ tự số, rồi tạo `.env.local` từ `.env.example` (chỉ `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` — không bao giờ đưa `service_role` vào app). Từng bước chi tiết (kèm Google OAuth, Edge Function, Vercel, Sentry): [`docs/VIEC_CAN_LAM.md`](docs/VIEC_CAN_LAM.md).
