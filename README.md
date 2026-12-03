# StudyOS — Studying Journey OS

[![CI](https://github.com/thanhlampro1012/Studying-Journey-OS/actions/workflows/ci.yml/badge.svg)](https://github.com/thanhlampro1012/Studying-Journey-OS/actions/workflows/ci.yml)
![Version](https://img.shields.io/badge/version-0.5.0-3b6ea8)
![Unit tests](https://img.shields.io/badge/unit%20tests-330%20passing-2f8f5b)
![E2E](https://img.shields.io/badge/e2e-Playwright-2f8f5b)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)

**Hệ điều hành học tập cá nhân cho sinh viên CNTT**, cài được lên Taskbar Windows (PWA) và chạy được khi không có mạng. StudyOS gom vào một chỗ:

- Môn học và lịch thi.
- Đọc PDF song song với ghi chú.
- Ôn thẻ theo lặp ngắt quãng (SM-2).
- Phòng thi thử và kho lỗi sai.
- Theo dõi bài thuật toán (đồng bộ Codeforces).
- Thống kê độ sẵn sàng đi thi.
- Đồ thị tri thức.
- Góc tập trung có nhạc nền tự tổng hợp.

> *A personal learning OS for CS students — React 19 + TypeScript + IndexedDB/Supabase, offline-first PWA.*

**Xem thử trong vài giây, không cần tài khoản:**

1. `npm install && npm run app`
2. Bấm **"Trải nghiệm Demo"**.
3. Làm theo thẻ **Tour 30 giây** ở góc phải dưới: nó dẫn qua 4 điểm nhấn kỹ thuật và tự nhận biết khi bạn làm xong từng bước.

Toàn bộ dữ liệu mẫu chạy trong trình duyệt (IndexedDB).

| Đồ thị tri thức | Thống kê & Readiness Score |
| :---: | :---: |
| ![Đồ thị tri thức nối môn học, ghi chú và lỗi sai](docs/screenshots/graph-dark.png) | ![Heatmap 12 tháng và điểm sẵn sàng đi thi từng môn](docs/screenshots/analytics-light.png) |
| **Môn học + Daily Pacer** | **Ôn thẻ SM-2 (LaTeX)** |
| ![Trang môn học với tiến độ chương, nhịp học và điểm sẵn sàng](docs/screenshots/subjects-dark.png) | ![Thẻ ôn hiển thị công thức Bayes](docs/screenshots/review-light.png) |

---

## Tính năng

| Khu vực | Làm được gì |
| :--- | :--- |
| **Môn học** | Đếm ngược ngày thi, **Daily Pacer** chia chương theo ngày còn lại, XP, chuỗi ngày học, điểm *Sẵn sàng đi thi* |
| **Split Reader** | PDF lưu ngay trong app (offline) + ghi chú Markdown/LaTeX/code, liên kết `[[wiki]]`; `Alt+N` biến đoạn bôi đen trên PDF thành thẻ ôn (nhớ cả số trang) |
| **Ôn thẻ** | Thuật toán **SM-2** tự viết; phím `Space`, `1`–`4`; thẻ "Quên" quay lại cuối phiên |
| **Thi thử** | 4 loại câu, chế độ **Boss Fight** (toàn màn hình, đếm rời tab), phân tích sau thi (chậm mà sai, vội mà sai...), nhập/xuất bộ đề JSON |
| **Kho lỗi sai** | Ghi nguyên nhân gốc, thống kê điểm yếu, biến lỗi thành thẻ ôn hoặc "đề diệt lỗi sai" 15 phút |
| **Thuật toán** | Đồng bộ **Codeforces** (throttle + cache), Snippet Vault, biểu đồ theo rating, lên lịch giải lại bằng SM-2 |
| **Thống kê** | Heatmap 12 tháng, **Readiness Score** từng môn, tổng kết tuần, dự báo thẻ đến hạn, điểm yếu theo chương; **ảnh "Tổng kết tuần" PNG** để chia sẻ |
| **Đồ thị tri thức** | Môn học, ghi chú, lỗi sai thành một mạng lưới; thấy liên kết chéo môn, ghi chú mồ côi, chủ đề chưa viết |
| **Focus Dock** | Pomodoro/Flowtime **không bao giờ bị ngắt** khi chuyển trang; âm thanh Binaural/noise tự tổng hợp bằng Web Audio |
| **`Ctrl + K`** | Bảng lệnh tìm **không dấu**, viết tắt (`mmt` → *Mạng máy tính*), tìm trong nội dung ghi chú |
| **Dữ liệu** | Guest Mode (IndexedDB) hoặc Cloud Mode (Supabase); **sao lưu/khôi phục JSON**; giao diện Sáng/Tối |
| **Demo cho nhà tuyển dụng** | **Tour 30 giây** tự nhận biết từng bước đã làm (không phải bấm "Tiếp"), có nút "Làm giúp tôi" |

---

## Kiến trúc

```mermaid
flowchart LR
  UI["React 19 UI<br/>(features/*)"] -->|TanStack Query| REPO{{"IRepository"}}
  REPO --> GUEST["LocalGuestRepository<br/>Dexie · IndexedDB"]
  REPO --> CLOUD["SupabaseRepository<br/>PostgreSQL + RLS"]
  CLOUD --> EDGE["Edge Functions<br/>codeforces-sync"]
  UI -.->|postMessage| WORKERS["Web Workers<br/>pdf.js · deck parser · graph layout"]
  UI --- DOCK["Focus Dock<br/>Zustand + Web Audio (ngoài Router)"]
```

- **Repository Pattern, hai chế độ.**
  - UI chỉ biết interface `IRepository`. Guest Mode chạy 100% trên IndexedDB; Cloud Mode chạy trên PostgreSQL (Supabase) với **Row Level Security** trên mọi bảng.
  - Mọi dữ liệu vào/ra (dòng DB, JSON, localStorage, phản hồi API, file người dùng) đều được **validate bằng Zod**.
- **Không chặn luồng chính.** Đọc PDF, parse bộ đề và tính bố cục đồ thị đều chạy trong **Web Worker**.
- **Focus Dock bất tử.** State nằm ngoài cây component (Zustand module + `AudioContext` singleton), nên chuyển trang không làm ngắt nhạc hay đồng hồ.
- **Logic thuần tách khỏi UI.** SM-2, chấm thi, Readiness Score, chuẩn hóa Codeforces, dựng đồ thị và bố cục lực đều là hàm thuần có unit test.

## Điểm kỹ thuật đáng chú ý

- **SM-2 viết tay.** EF sàn 1.3, chuỗi khoảng 1 → 6 → I·EF, trần 10 năm. Phiên ôn là một reducer thuần.
- **Readiness Score** = 0,35 · độ phủ chương + 0,40 · điểm thi thử **có trọng số bán rã 10 ngày** + 0,25 · độ vững thẻ SM-2. Thiếu dữ liệu thì tính 0 và báo rõ, không "làm đẹp" con số.
- **Knowledge Graph.**
  - Bố cục lực **Fruchterman–Reingold tự viết** (không thêm thư viện), seed cố định nên cùng dữ liệu cho cùng hình, chạy trong Web Worker.
  - Vẽ bằng SVG: pan/zoom quanh con trỏ, điều khiển được bằng bàn phím.
- **Exam engine.** Câu hỏi là *discriminated union* (Zod). Mỗi lượt thi lưu **snapshot bất biến** của đề, nên sửa đề về sau không làm sai lịch sử. Thời gian từng câu đo theo mốc thời gian.
- **Đồng bộ Codeforces chống rate-limit.**
  - Throttle 30 phút phía client, kèm cache phía server (Edge Function).
  - Upsert theo khóa UNIQUE, **không hạ cấp trạng thái và không ghi đè snippet** người dùng viết.
  - Edge Function dùng JWT người dùng nên RLS vẫn áp dụng, không cần `service_role`.
- **Migration IndexedDB có test.** Dexie v1 → v7, cộng cơ chế *seed bổ sung*: máy đã dùng bản cũ chỉ được **thêm** dữ liệu mẫu mới, không mất dữ liệu đã nhập.
- **Ảnh tổng kết tuần vẽ bằng Canvas 2D**, không chụp DOM: không thêm thư viện, ảnh cố định 1200×675 nét gấp 2. Phần số liệu (khung 2 giờ hiệu quả bằng cửa sổ trượt, cắt chữ bằng tìm kiếm nhị phân) là hàm thuần có test.
- **Recruiter Tour là máy trạng thái thuần** nhận "tín hiệu" từ các store sẵn có (từ khóa `Ctrl+K`, đồng hồ, đường dẫn), lưu tiến độ qua Zod.
- **Sao lưu an toàn.** File JSON được validate bằng chính schema của app, khôi phục trong **một transaction** (lỗi giữa chừng thì tự hoàn tác).
- **Giao diện.**
  - Semantic tokens theo vai trò, bảng màu **GitHub Dark Dimmed** (tối) / **GitHub Light** (sáng); đổi cả bảng màu chỉ cần sửa một file CSS. Script chống nháy trắng trong `<head>`.
  - Phản hồi nhấn/thả kiểu spring, tôn trọng `prefers-reduced-motion`.
- **Bảo mật.**
  - RLS bật trên mọi bảng; client chỉ dùng anon key.
  - Trigger dùng `SECURITY DEFINER` + `search_path = ''`.
  - Refresh Token Google (Drive) được thiết kế để chỉ nằm phía server, mã hóa AES-256-GCM.

## Chất lượng

- TypeScript `strict` + `noUncheckedIndexedAccess`, không dùng `any`.
- **330 unit test** (Vitest) cho logic thuần.
- **E2E Playwright** cho 3 luồng chính, chạy trên bản build production:
  - vào Demo + đi hết Tour;
  - nộp bài thi → câu sai tự vào Kho lỗi sai;
  - chuyển 4 trang mà đồng hồ Pomodoro và âm thanh không bị ngắt.
- **GitHub Actions, 2 job song song:** `verify` (typecheck → unit test → build) và `e2e` (lưu báo cáo + trace khi hỏng).
- Smoke test giao diện trên Edge headless cho từng tính năng. Trang nặng được lazy-load.

## Công nghệ

React 19 · Vite 8 · TypeScript 7 · Tailwind CSS 4 · TanStack Query 5 · Zustand 5 · Zod 4 · Dexie 4 (IndexedDB) · React Router 8 · Supabase (PostgreSQL, Auth, Edge Functions) · pdf.js · shiki · KaTeX · vite-plugin-pwa · Vitest · Playwright

## Chạy trên máy

Yêu cầu: Node.js 22+.

```bash
npm install
npm run app         # build + mở bản cài được (PWA) ở http://localhost:4173
npm run dev         # chế độ phát triển (http://localhost:5173)
npm test            # unit test
npm run e2e         # build + Playwright E2E (trên Windows dùng Edge có sẵn)
npm run typecheck   # kiểm tra TypeScript
```

Không cần cấu hình gì để dùng Demo. Muốn bật **Cloud Mode**:

1. Tạo project Supabase.
2. Chạy lần lượt `database/001` → `002` → `003`.
3. Tạo `.env.local` từ `.env.example`, chỉ gồm `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY`.

## Cấu trúc thư mục

```text
src/
├── app/            # AppShell (layout gốc + Focus Dock), router, theme, session
├── features/       # Mỗi tính năng một thư mục: UI + hook + lib/ (logic thuần)
│   ├── subjects/  reader/  review/  exam/  mistakes/  algo/
│   ├── analytics/  graph/  focus-studio/  command-palette/  demo-tour/
├── repositories/   # IRepository + LocalGuestRepository (Dexie) + SupabaseRepository
├── lib/            # sm2, readiness, search (bỏ dấu), wikiLinks, backup, theme, audio...
└── types/          # Schema Zod cho mọi entity
tests/unit/         # Vitest
tests/e2e/          # Playwright: guest-tour, exam-submission, focus-dock-navigation
database/           # SQL schema, RLS, migration
supabase/functions/ # Edge Functions (Deno)
contracts/          # Dữ liệu demo + định dạng bộ đề (JSON Schema)
_BLUEPRINT/         # Tài liệu thiết kế: tầm nhìn, kiến trúc, DB, lộ trình, trạng thái
docs/               # Nhật ký phát triển, ảnh chụp màn hình
```

## Tài liệu

- [`PROGRESS.md`](PROGRESS.md): app đang làm được gì, tiến độ theo lộ trình, hướng dẫn cài lên Windows.
- [`docs/NHAT_KY_PHAT_TRIEN.md`](docs/NHAT_KY_PHAT_TRIEN.md): giải thích từng quyết định kỹ thuật của đợt gần nhất.
- [`_BLUEPRINT/`](_BLUEPRINT/): tầm nhìn sản phẩm, kiến trúc, schema + RLS, các bài toán backend khó, lộ trình 6 chặng.
- [`CLAUDE.md`](CLAUDE.md): quy tắc kỹ thuật bắt buộc của dự án.

## Lộ trình

| Chặng | Trạng thái |
| :--- | :--- |
| 0–3 · Nền tảng, Focus Dock, Split Reader, SM-2, Thi thử, Kho lỗi sai, Thuật toán | Code xong; phần Cloud chờ chạy trên Supabase thật |
| 4 · Offline Sync Queue, FTS tiếng Việt, Drive Delta Sync, Realtime | Chưa bắt đầu |
| 5 · Thống kê, Knowledge Graph, Recruiter Tour, ảnh Tổng kết tuần, E2E + CI ✅ · Báo cáo học kỳ PDF, Sentry | Gần xong |
