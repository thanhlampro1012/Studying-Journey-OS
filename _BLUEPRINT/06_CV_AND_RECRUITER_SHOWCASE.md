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

### A. Unit Tests (Vitest — `tests/unit/`)
Tập trung test các khối logic có thuật toán & xử lý biên rõ ràng:
- `sm2.test.ts`: Kiểm tra tính khoảng cách ngày, hạ `ease_factor` không bao giờ thấp hơn `1.3`, reset khi `q < 3`.
- `readiness.test.ts`: Kiểm tra công thức tính Readiness Score với môn chưa thi lần nào, môn mới đọc 1 phần, môn quá hạn thẻ SM-2.
- `examGrader.test.ts`: Chấm đúng trắc nghiệm 1 đáp án, nhiều đáp án, kiểm tra snapshot bất biến.
- `syncQueue.test.ts`: Kiểm tra gom trùng mutation, thứ tự gửi FIFO, xử lý Conflict Copy khi timestamp server mới hơn.
- `deckSchema.test.ts`: Kiểm tra Zod bắt lỗi file JSON deck hỏng hoặc thiếu đáp án đúng.

### B. End-to-End Tests (Playwright — `tests/e2e/`)
- `guest-mode.spec.ts`: Vào Guest Mode -> Kiểm tra dữ liệu mẫu hiển thị -> Tìm `Ctrl + K` ra đúng môn.
- `focus-dock.spec.ts`: Bắt đầu Pomodoro -> Chuyển qua 3 trang khác nhau -> Xác nhận đồng hồ vẫn đang chạy liên tục không bị reset.
- `exam-to-mistake.spec.ts`: Làm 1 bài thi cố tình sai 1 câu -> Nộp bài -> Vào Mistake Vault xác nhận câu sai đó đã tự động xuất hiện.

### C. GitHub Actions CI (`.github/workflows/ci.yml`)
Mỗi lần tạo Pull Request hoặc Push lên `main`, tự động chạy 4 bước:
`ESLint -> TypeScript Typecheck (tsc --noEmit) -> Vitest Unit Tests -> Vite Production Build`.
Gắn huy hiệu xanh (`CI Passing`) ngay đầu file `README.md`.

---

## 3. Mẫu viết vào CV (Chuẩn công thức Action + Tech + Impact)

Bạn có thể điều chỉnh số liệu thực tế sau khi hoàn thành để đưa thẳng vào mục **Projects** của CV tiếng Anh:

> **StudyOS — Offline-First Personal Learning OS (PWA)** | *React, TypeScript, Tailwind, PostgreSQL (Supabase), Google Drive API, Web Audio API*
> - Architected a **Dual-Mode (Cloud + Offline-First)** PWA with Repository Pattern and **IndexedDB (Dexie.js)** mutation queue, enabling instant Optimistic UI updates and automated conflict resolution when reconnecting.
> - Engineered a secure **Server-Side OAuth 2.0 Refresh Token flow** (AES-256-GCM encryption + PostgreSQL **RLS**) and **Google Drive Delta Sync** (`changes.list`), reducing metadata sync latency by ~80% while keeping credentials isolated from the client.
> - Implemented Vietnamese accent-insensitive fuzzy search (`unaccent` + `pg_trgm` GIN indexes), **Web Audio API** zero-asset focus sound synthesis, and an immutable-snapshot **Exam & SM-2 Spaced Repetition Engine** backed by SQL RPC analytics.
> - Ensured code reliability with end-to-end **Zod** validation, **Web Workers** for non-blocking PDF/deck parsing, **Vitest + Playwright** automated testing, and **GitHub Actions CI/CD**.

---

## 4. Checklist Đóng gói Repo GitHub trước khi công khai
- [x] Không có bất kỳ file `.env` hay API Key thật nào trong lịch sử Git (`git log -p` sạch).
  - *Kiểm 05/12/2026:* chỉ từng commit `.env.example` (giá trị giả); quét mọi commit theo mẫu JWT, `GOCSPX-`, `sk-ant-`, `AIza`, `sbp_`, `ghp_`, private key: 0 kết quả.
- [x] Ảnh GIF / Video 15 giây chất lượng cao ở đầu `README.md`.
  - `docs/media/demo.gif` (20 giây, 13 cảnh), tạo lại bằng `scripts/record-demo.mjs` + `scripts/make-demo-gif.py`.
- [x] Sơ đồ kiến trúc (Mermaid diagram) và mục **"Key Technical Challenges & Solutions"** giải thích ngắn gọn 3 bài toán khó nhất bạn đã tự tay giải quyết. *(README: mục "Kiến trúc" + "Điểm kỹ thuật đáng chú ý".)*
- [x] Link Live Demo hoạt động ổn định 24/7 trên Vercel/Netlify.
  - Dùng **GitHub Pages** thay cho Vercel/Netlify: <https://thanhlampro1012.github.io/Studying-Journey-OS/>, tự đăng sau mỗi lần CI xanh. Vercel vẫn là tùy chọn (`docs/VIEC_CAN_LAM.md` bước 6b).
