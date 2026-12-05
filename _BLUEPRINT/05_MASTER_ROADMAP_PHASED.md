# 05. LỘ TRÌNH TRIỂN KHAI 6 CHẶNG (TỪ BẢN V1.0 DÙNG THẬT ĐẾN V2.0 CHUẨN PRODUCTION)

- **Dành cho:** Sinh viên đầu năm hai CNTT làm việc cùng **Claude Opus 5.5**.
- **Nguyên tắc:** **Cuốn chiếu để dùng thật sớm** — cuối Chặng 1 (sau 1–2 tuần) đã có app gắn lên Taskbar Windows để bật lên học mỗi ngày, sau đó nâng cấp dần lên full tính năng Backend khó ở Chặng 4–5.
- **Trạng thái (05/12/2026, bản `0.10.0`):** code xong cả 6 chặng, có test. `[x]` = đã có trong code (Claude kiểm lại từng mục trong `src/`). Chỗ nào làm khác kế hoạch gốc đều ghi **"Khác kế hoạch"** kèm lý do. Phần chạy với Supabase/Google thật: xem `docs/VIEC_CAN_LAM.md`.

---

## BƯỚC ĐỆM (3–7 ngày nếu chưa quen React/SQL)
Không sa lầy vào các khóa học dài hàng chục giờ — chỉ cần nắm nhanh đúng 4 thứ rồi nhảy thẳng vào code cùng Claude:
1. JavaScript `async/await`, `fetch`, Destructuring và kiểu `interface/type` của TypeScript.
2. React cơ bản (`useState`, `useEffect`, component props) + cách đọc class Tailwind.
3. SQL căn bản (`SELECT`, `INSERT`, `UPDATE`, `JOIN`, `GROUP BY`, khóa chính/khóa ngoại).
4. Git cơ bản (`branch`, `commit`, `merge`) + sử dụng tab `Network` và `Console` trong DevTools.

---

## CHẶNG 0: Dựng Móng Dự án, Database & PWA Skeleton *(Tuần 1 — 3 ngày)*
### Đầu việc
- [x] Khởi tạo dự án **Vite + React + TypeScript (Strict) + Tailwind CSS + shadcn/ui**.
  - *Khác kế hoạch:* không dùng shadcn/ui; component tự viết bằng Tailwind theo bảng màu GitHub Dimmed/Light (ít phụ thuộc, bundle nhỏ hơn).
- [x] Tạo dự án **Supabase** miễn phí, chạy toàn bộ file `database/001_initial_schema.sql` để dựng 13 bảng + RLS + Extensions (`unaccent`, `pg_trgm`). *(Đã chạy trên server thật, `001`–`004`.)*
- [x] Thiết lập `vite-plugin-pwa` (`manifest.json`, icon, `display: standalone`), test cài đặt app ra thanh **Taskbar Windows**. *(Ghim Taskbar: chủ dự án tự làm, bước 8.)*
- [x] Thiết lập khung **Repository Pattern** (`IRepository`, `LocalGuestRepository` dùng Dexie.js + `demo_seed_data.json`, `SupabaseRepository`) và **Auth Context** hỗ trợ chuyển mượt giữa *Guest Mode* và *Cloud Mode*.
- [x] Cấu hình **Vitest** + chạy 1 test mẫu thành công.
### Tiêu chí hoàn thành (DoD)
- Mở app độc lập từ Taskbar Windows, vào được chế độ Guest Mode thấy sẵn 4 môn học CNTT mẫu và không có lỗi TypeScript.

---

## CHẶNG 1: Không gian Tập trung Bất tử (Focus Studio) & Command Center *(Tuần 1–2)*
### Đầu việc
- [x] Xây dựng **Web Audio DSP Engine** (`src/lib/audioEngine.ts`): Binaural Beats (Alpha/Beta/Gamma), Brown/Pink Noise + lớp âm thanh môi trường có anti-click ramp.
- [x] Xây dựng **Persistent Focus Dock** đặt tại Root Layout: Pomodoro/Flowtime tính theo `endTimestamp` chống lag khi ẩn tab + **Session Micro-Log 15s** cuối phiên.
- [x] Xây dựng **Contextual Study Presets** (*Học khuya / Cày thuật toán / Nước rút trước thi*) + **Zen Mode** + giao diện Warm Dark dịu mắt.
- [x] Xây dựng **Command Palette (`Ctrl + K`)** điều hướng nhanh toàn bộ app và điều khiển Focus Dock bằng bàn phím.
### Tiêu chí hoàn thành (DoD)
- Bạn đã có thể bật app từ Taskbar ngồi học mỗi tối; chuyển trang liên tục âm thanh sóng não và đồng hồ không bao giờ ngắt; lịch sử phiên học được lưu chính xác.
- **🚀 Nâng cấp nếu dư tiến độ:** ✅ đã làm — **Quick Scratchpad Canvas (`Alt + D`)** vẽ nháp nhanh ngay trong phiên học.

---

## CHẶNG 2: Quản lý Môn học, Google Drive Vault & Split Reader *(Tuần 2–3)*
### Đầu việc
- [x] Hoàn thiện CRUD Môn học + **Exam Countdown & Daily Pacer** (tự chia tải học hằng ngày theo ngày thi).
- [x] Tích hợp **Google Drive API v3 + Google Picker** (scope `drive.file`) gắn thư mục/file vào từng môn.
  - *Khác kế hoạch:* dùng scope `drive.readonly` + Edge Function liệt kê PDF thay cho Picker, vì Delta Sync (Chặng 4) cần thấy thay đổi của MỌI tệp PDF, còn Picker chỉ cấp quyền từng tệp đã chọn. Chờ chạy với Google thật (bước 11).
- [x] Xây dựng **Split-Screen Study Reader**: bên trái đọc PDF (`pdfjs-dist`, nhớ trang đang đọc), bên phải ghi chú **Markdown + LaTeX (`KaTeX`) + Code Block (`shiki`)**.
- [x] Làm phím tắt **`Alt + N` (Quick Capture)** tạo nhanh thẻ ôn tập SM-2 trực tiếp từ trang PDF đang xem.
- [x] Triển khai Backend khó #1: **Server-Side Google OAuth Refresh Flow** (Supabase Edge Functions `/google-oauth-exchange` & `/google-drive-token` mã hóa AES-256-GCM) để không bao giờ bị văng đăng nhập Drive sau 1 giờ.
  - *Khác kế hoạch:* gộp thành MỘT function `google-drive` với các action `exchange / token / sync / status / disconnect` (dùng chung code giải mã, ít chỗ phải deploy).
### Tiêu chí hoàn thành (DoD)
- Chọn file giáo trình từ Google Drive, đọc mượt trên Split Reader kèm gõ công thức toán LaTeX & code C++/Python, tắt máy hôm sau mở lại không phải đăng nhập lại Google Drive.

---

## CHẶNG 3: Phòng Thi thử "Boss Fight", Mistake Vault & Algo SM-2 *(Tuần 3–4 — Đạt mốc v1.0!)*
### Đầu việc
- [x] Viết thuật toán thuần `src/lib/sm2.ts` + phủ 100% Unit Test Vitest.
- [x] Xây dựng **Exam Engine (Boss Fight Mode)**: đếm ngược toàn màn hình, cảnh báo chuyển tab, gắn cờ câu phân vân, lưu **Immutable Snapshot** + **Post-Mortem Time Analytics** (thời gian trên từng câu).
- [x] Xây dựng **Mistake Vault**: tự gom câu làm sai, cho tự thêm lỗi sai bài tập/code kèm thẻ nguyên nhân gốc, nút *"Tạo đề mini diệt lỗi sai"*.
- [x] Xây dựng **Portable Decks (Export/Import JSON/MD)** validate bằng Zod trên Web Worker (test ngay bằng `contracts/sample_deck_networks.json`).
- [x] Xây dựng **Algo Tracker**: giao diện quản lý bài tập thuật toán + Snippet Vault (Big-O) + Edge Function `/codeforces-sync` có Server Caching chống Rate Limit.
### Tiêu chí hoàn thành (DoD)
- **Đạt mốc v1.0 hoàn chỉnh:** Đủ cả 4 trụ cột, deploy lên Vercel/Netlify chạy mượt *(đã deploy trên GitHub Pages; Vercel là tùy chọn, `docs/VIEC_CAN_LAM.md` bước 6b)*, dùng thực tế ôn thi học kỳ được ngay.

---

## CHẶNG 4: Backend Nâng cao — Offline Sync, FTS Tiếng Việt, Drive Delta & Realtime *(Tuần 5–6 — Bước lên v2.0)*
### Đầu việc
- [x] Triển khai **Offline-First Sync Engine** (`src/sync/`): Dexie `mutation_queue`, Optimistic UI, tự đồng bộ khi có mạng lại, Exponential Backoff và xử lý Conflict Copy cho ghi chú.
- [x] Kích hoạt **PostgreSQL Full-Text Search tiếng Việt không dấu** (`search_workspace` RPC với `unaccent` + `pg_trgm`) nối thẳng vào `Ctrl + K`.
- [x] Triển khai **Google Drive Delta Sync** (`/google-drive-delta` dùng `changes.list` & `pageToken`).
- [x] Triển khai **Offline PDF Pinning** dùng Cache Storage API + hiển thị dung lượng bộ nhớ đệm.
  - *Khác kế hoạch:* lưu PDF trong **IndexedDB** (`localDocuments`), không dùng Cache Storage: metadata và nhị phân ghi trong MỘT transaction nên không bao giờ lệch nhau, và Service Worker không tự xóa nhầm khi dọn cache.
- [x] Bật **Supabase Realtime WebSockets** đồng bộ trạng thái đồng hồ Pomodoro giữa máy tính và điện thoại.
### Tiêu chí hoàn thành (DoD)
- Tắt Wi-Fi hoàn toàn: vẫn mở được PDF đã ghim, viết ghi chú, hoàn thành Pomodoro, làm đề thi thử; bật Wi-Fi lại mọi thứ tự đồng bộ mượt lên PostgreSQL không mất dữ liệu.

---

## CHẶNG 5: Tính năng "Gây Wow" (Knowledge Graph, Analytics) & Chuẩn hóa CV/CI-CD *(Tuần 7–8)*
### Đầu việc
- [x] Xây dựng **Interactive Knowledge Graph** (phân tích `[[wiki-links]]` + liên kết môn/file/lỗi sai thành đồ thị tương tác 2D).
- [x] Hoàn thiện **Analytics Dashboard** dùng SQL RPC: Study Heatmap 365 ngày, **Weakness Radar Chart**, **Predictive Readiness Score**, Subject Mastery XP + Streak Freeze và **Weekly Wrap-up Card** (tải ảnh PNG).
  - *Khác kế hoạch:* số liệu tính ở client (hàm thuần có test, chạy giống nhau ở Demo và Cloud). Dữ liệu một người dùng đủ nhỏ để tính nhanh; RPC `get_study_heatmap` vẫn có sẵn trong SQL nếu sau này cần.
- [x] Xây dựng **Recruiter 30s Guided Tour** trên Guest Mode + nút xuất **Báo cáo tổng kết học kỳ (PDF)**.
- [x] Viết **Playwright E2E Tests** cho 3 luồng chính (`guest-tour`, `exam-submission`, `focus-dock-navigation`), gắn **GitHub Actions CI** (`lint -> typecheck -> vitest -> build`) và tích hợp **Sentry** theo dõi lỗi miễn phí.
  - Đã vượt kế hoạch: 17 luồng E2E, CI thêm job `e2e` + `deploy`. Sentry có sẵn trong code, bật khi có DSN (bước 7).
- [x] Hoàn thiện `README.md` chuẩn Portfolio (GIF 15s, sơ đồ kiến trúc, bảng benchmark kỹ thuật) và cập nhật bullet points CV.
  - Ảnh GIF demo tạo tự động bằng Playwright (`docs/media/demo.gif`, script `scripts/record-demo.mjs`); sơ đồ Mermaid; bảng benchmark từ `npm run bench`.

---

## Tùy chọn Đẩy nhanh & Mở rộng Dài hạn
- **✅ Đã thêm ngoài kế hoạch (0.10.0):** trang **Tiếng Anh** nối app từ vựng LinhLamEnglish + Phòng luyện IELTS, bong bóng "Hỏi Claude" (`_BLUEPRINT/07_CURRENT_STATE.md`).
- **⚡ Đẩy nhanh (Fast-Track — 3 tuần ra bản v1.0):** Ở Chặng 2 tạm dùng Google Drive Client-side trước (chưa làm Edge Function Refresh Token), bỏ qua Chặng 4 cho đến kỳ nghỉ hè; ưu tiên làm xong Focus Dock + Split Reader + Exam Engine + Guest Mode để kịp dùng cho kỳ thi trước mắt.
- **🚀 Nâng cấp v2.1 (Cuối năm hai / Trước khi xin thực tập Backend):**
  - Tách tầng Edge Functions ra thành 1 repo/service **Node.js (Fastify hoặc NestJS) + PostgreSQL + Redis** riêng biệt để khoe trọn bộ kiến trúc Backend doanh nghiệp.
  - Bọc nguyên Frontend bằng **Tauri** để có phím tắt Windows toàn cục (`Ctrl+Shift+F` bật Focus ngay cả khi đang code trong Visual Studio / VS Code) và thông báo native.
