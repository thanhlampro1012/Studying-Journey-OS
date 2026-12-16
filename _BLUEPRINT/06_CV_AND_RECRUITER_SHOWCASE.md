# 06. CHIẾN LƯỢC GITHUB, KIỂM THỬ & GHI CV (RECRUITER SHOWCASE)

Một dự án kỹ thuật tốt nhưng trình bày sơ sài rất dễ bị lướt qua trong 15 giây. Tài liệu này đảm bảo **StudyOS** vừa có chiều sâu thật vừa thể hiện được ngay giá trị trước nhà tuyển dụng.

---

## 1. Quy tắc "10 Giây Ấn Tượng" cho Nhà Tuyển dụng
1. **Không bắt buộc đăng nhập:** Link live mở thẳng vào trang chào gọn đẹp có 2 nút rõ ràng: **"Trải nghiệm Demo ngay (Không cần tài khoản)"** (mặc định nổi bật) và **"Đăng nhập Google"**.
2. **Recruiter Guided Tour (4 bước — 30 giây):** Khi vào Guest Mode, hiện thẻ nhỏ có thể tắt ở góc dưới dẫn qua 4 điểm nhấn kỹ thuật:
   - *Bước 1:* Nhấn `Ctrl + K` gõ `"mang may tinh"` (khoe tìm kiếm không dấu & tốc độ phản hồi tức thì).
   - *Bước 2:* Bấm nút Play trên Focus Dock (khoe Web Audio API tổng hợp sóng não + chuyển trang không ngắt tiếng).
   - *Bước 3:* Vào môn *Mạng máy tính* -> mở Split Reader PDF + Markdown/LaTeX + Bảng nháp Canvas.
   - *Bước 4:* Mở *Knowledge Graph* & *Analytics Dashboard* (Readiness Score + Weakness Radar).

---

## 2. Bộ Kiểm thử & CI/CD Chuẩn Kỹ sư (Chứng minh Code Chất lượng)

### A. Unit Tests (Vitest — `tests/unit/`, hiện có 602 test trong 68 file)
Tập trung test các khối logic có thuật toán & xử lý biên rõ ràng:
- `sm2.test.ts`: Kiểm tra tính khoảng cách ngày, hạ `ease_factor` không bao giờ thấp hơn `1.3`, reset khi `q < 3`.
- `readiness.test.ts`: Kiểm tra công thức tính Readiness Score với môn chưa thi lần nào, môn mới đọc 1 phần, môn quá hạn thẻ SM-2.
- `examGrader.test.ts`: Chấm đúng trắc nghiệm 1 đáp án, nhiều đáp án, điền đáp án ngắn, kiểm tra snapshot bất biến.
- `syncEngine.test.ts` & `syncRules.test.ts`: Kiểm tra gom trùng mutation, thứ tự gửi FIFO, backoff và xử lý Conflict Copy khi timestamp server mới hơn.
- `portableDeck.test.ts`: Kiểm tra Zod bắt lỗi file JSON deck hỏng hoặc thiếu đáp án đúng.
- `focusStore.test.ts` & `focusSync.test.ts`: Kiểm tra đồng hồ Focus đa tab, giữ `sessionId` qua reload/pause và phân xử `rev` kiểu Lamport.

### B. End-to-End Tests (Playwright — `tests/e2e/`, hiện có 49 luồng)
- `guest-tour.spec.ts`: Vào Guest Mode -> Kiểm tra dữ liệu mẫu hiển thị -> Đi hết Recruiter Tour 4 bước.
- `focus-dock-navigation.spec.ts` & `focus-realtime.spec.ts`: Bắt đầu Pomodoro -> Chuyển trang / đồng bộ đa tab / Web Locks chống ghi đúp Micro-Log -> Xác nhận đồng hồ vẫn chạy liên tục.
- `exam-submission.spec.ts` & `cloud-exam.spec.ts`: Làm bài thi -> Nộp bài (cả offline Cloud giả lập) -> Vào Kho lỗi sai & Báo cáo xác nhận dữ liệu khớp.

### C. GitHub Actions CI (`.github/workflows/ci.yml`)
Mỗi lần tạo Pull Request hoặc Push lên `main`, tự động chạy song song `verify` (`Oxlint -> TypeScript Typecheck (tsc --noEmit) -> Vitest 602 tests -> Vite Production Build`) và `e2e` (`49 luồng Playwright`); khi push vào `main` và cả 2 job xanh thì chạy tiếp `pages-build` -> `deploy` lên GitHub Pages.
Gắn huy hiệu xanh (`CI Passing`) ngay đầu file `README.md`.

---

## 3. Mẫu viết vào CV (Chuẩn công thức Action + Tech + Impact)

Bạn có thể điều chỉnh số liệu thực tế sau khi hoàn thành để đưa thẳng vào mục **Projects** của CV tiếng Anh:

> **StudyOS — Offline-First Personal Learning OS (PWA)** | *React 19, TypeScript, Tailwind CSS, PostgreSQL (Supabase), Edge Functions (Deno), Google Drive API, Web Audio API*
> - Architected a **Dual-Mode (Local/Guest + Cloud Offline-First)** PWA using Repository Pattern and per-account **IndexedDB (Dexie.js)** outbox queues, enabling instant Optimistic UI updates, idempotent retries, and optimistic-concurrency `(Conflict Copy)` resolution.
> - Engineered a **Server-Side Google OAuth 2.0 Refresh Flow** (**AES-256-GCM** server-only token encryption + PostgreSQL **RLS**) and **Google Drive Delta Sync** (`changes.list` from pre-fetched `startPageToken`), keeping credentials isolated from the browser.
> - Built multi-device & multi-tab **Realtime Pomodoro** synchronization (`Supabase Broadcast` on private RLS channels, Lamport-style `rev` conflict resolution, Web Locks API Micro-Log deduplication), Vietnamese accent-insensitive FTS (`unaccent` + `pg_trgm` GIN), and an immutable-snapshot **Exam & SM-2 Engine**.
> - Maintained strict type safety (`TypeScript strict`, end-to-end **Zod** validation), non-blocking **Web Workers** (PDF, deck parsing, Fruchterman–Reingold graph layout), **Oxlint**, **602 Vitest unit tests**, **49 Playwright E2E flows**, and automated **GitHub Actions CI/CD**.

*Tóm tắt tiếng Việt để trả lời phỏng vấn:*
- Tự thiết kế **Offline Sync Engine** + **Repository Pattern** tách biệt UI khỏi nguồn dữ liệu (IndexedDB / Supabase PostgreSQL + RLS).
- Giải quyết đồng bộ **Pomodoro đa tab & đa thiết bị** (Lamport `rev`, bù lệch giờ, Web Locks API chống ghi đúp Micro-Log) và **OAuth Refresh Token phía server** (mã hóa AES-256-GCM + Drive Delta Sync).
- Đảm bảo chất lượng kỹ sư: TS `strict`, Zod mọi biên, Web Workers tránh nghẽn UI, Oxlint 0 cảnh báo, 602 unit test + 49 luồng E2E trên CI.

---

## 4. Checklist Đóng gói Repo GitHub trước khi công khai
- [x] Không có bất kỳ file `.env` hay API Key thật nào trong lịch sử Git (`git log -p` sạch).
  - *Kiểm 05/12/2026:* chỉ từng commit `.env.example` (giá trị giả); quét mọi commit theo mẫu JWT, `GOCSPX-`, `sk-ant-`, `AIza`, `sbp_`, `ghp_`, private key: 0 kết quả.
- [x] Ảnh GIF / Video 15 giây chất lượng cao ở đầu `README.md`.
  - `docs/media/demo.gif` (20 giây, 13 cảnh), tạo lại bằng `scripts/record-demo.mjs` + `scripts/make-demo-gif.py`.
- [x] Sơ đồ kiến trúc (Mermaid diagram) và mục **"Key Technical Challenges & Solutions"** giải thích ngắn gọn 3 bài toán khó nhất bạn đã tự tay giải quyết. *(README: mục "Kiến trúc" + "Điểm kỹ thuật đáng chú ý".)*
- [x] Link Live Demo hoạt động ổn định 24/7 trên Vercel/Netlify.
  - Dùng **GitHub Pages** thay cho Vercel/Netlify: <https://thanhlampro1012.github.io/Studying-Journey-OS/>, tự đăng sau mỗi lần CI xanh. Vercel vẫn là tùy chọn (`docs/VIEC_CAN_LAM.md` bước 6b).
