# StudyOS — Studying Journey OS

[![CI](https://github.com/thanhlampro1012/Studying-Journey-OS/actions/workflows/ci.yml/badge.svg)](https://github.com/thanhlampro1012/Studying-Journey-OS/actions/workflows/ci.yml)
![Version](https://img.shields.io/badge/version-0.17.0-3b6ea8)
![Unit tests](https://img.shields.io/badge/unit%20tests-602%20passing-2f8f5b)
![E2E](https://img.shields.io/badge/e2e-49%20flows-2f8f5b)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)

**Tiếng Việt** · [English](README.en.md)

**Hệ điều hành học tập cá nhân cho sinh viên nhiều ngành**, cài được lên Taskbar Windows (PWA) và chạy được khi không có mạng. StudyOS gom vào một chỗ:

- Môn học, lịch thi và đầu việc có hạn nộp. Mục **Hôm nay** gom việc sắp hạn, lịch thi, tiến độ học và thẻ cần ôn.
- Đọc tài liệu song song với ghi chú hoặc mở trình xem bằng **Alt + O**. Chọn **Tạo tài liệu** để viết, mở và tải PDF, Word (.docx) hoặc mã nguồn LaTeX (.tex).
- Ôn thẻ theo lặp ngắt quãng (SM-2).
- Phòng thi thử và kho lỗi sai. Trình soạn lưu nháp tự động, cho sửa đề đã lưu và chấp nhận nhiều cách trả lời câu hỏi ngắn.
- Theo dõi bài thuật toán (đồng bộ Codeforces).
- Thống kê độ sẵn sàng đi thi, bản đồ điểm yếu, báo cáo học kỳ in ra PDF.
- Đồ thị tri thức.
- Bảng nháp vẽ tay (`Alt + D`).
- Góc tập trung có nhạc nền tự tổng hợp.
- Góc Tiếng Anh: app từ vựng + Phòng luyện IELTS, hỏi Claude ngay trên trang.

> *A personal learning OS for university students — React 19 + TypeScript + IndexedDB/Supabase, offline-first PWA.*

**Buổi học đầu tiên.** Chọn **Bắt đầu với môn của tôi** → **Thêm môn** → **Soạn đề ôn tập** trên thẻ môn. Nhập câu hỏi cùng đáp án ngắn hoặc đáp án mẫu cho câu tự luận, rồi chọn **Lưu đề và luyện tập**. Kết quả dẫn đến Kho lỗi sai. Sổ cá nhân và Demo lưu riêng trên thiết bị.

**Xem thử Demo, không cần tài khoản:**

1. Mở **https://thanhlampro1012.github.io/Studying-Journey-OS/** (hoặc chạy local: `npm install && npm run app`).
2. Bấm **"Trải nghiệm Demo"**.
3. Làm theo thẻ **Tour 30 giây** ở góc phải dưới: nó dẫn qua 4 điểm nhấn kỹ thuật và tự nhận biết khi bạn làm xong từng bước.

Toàn bộ dữ liệu mẫu chạy trong trình duyệt (IndexedDB).

![StudyOS: Demo Mode, Focus Dock chạy suốt khi chuyển trang, Ctrl+K, Split Reader, ôn thẻ SM-2, thống kê, đồ thị tri thức, thi thử, giao diện tối và sáng](docs/media/demo.gif)

<sub>Ảnh động 20 giây, tự tạo bằng Playwright trên bản build thật: `scripts/record-demo.mjs`.</sub>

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
| **Tiếng Anh** | Nhúng app từ vựng **LinhLamEnglish** + **Phòng luyện IELTS**; đọc tiến độ từ vựng (cùng origin, chỉ đọc) thành badge và biểu đồ 14 ngày; bong bóng **Hỏi Claude** soạn sẵn câu hỏi rồi mở claude.ai |
| **Thống kê** | Heatmap 12 tháng, **Readiness Score** từng môn, tổng kết tuần, dự báo thẻ đến hạn, điểm yếu theo chương; **Bản đồ điểm yếu** (radar SVG: độ phủ / thi thử / độ vững thẻ theo môn); **ảnh "Tổng kết tuần" PNG** để chia sẻ |
| **Báo cáo học kỳ** | Trang `/report` tổng hợp học kỳ / 90 ngày / toàn bộ; **xuất PDF** bằng chính trình duyệt (CSS in ấn A4, luôn nền trắng kể cả khi đang ở giao diện tối) |
| **Đồ thị tri thức** | Môn học, ghi chú, lỗi sai thành một mạng lưới; thấy liên kết chéo môn, ghi chú mồ côi, chủ đề chưa viết |
| **Focus Dock** | Pomodoro/Flowtime **không bao giờ bị ngắt** khi chuyển trang; âm thanh Binaural/noise tự tổng hợp bằng Web Audio |
| **Bảng nháp `Alt + D`** | Canvas vẽ nhanh đồ thị, cây, sơ đồ khi giải bài: bút, đường, mũi tên, nút tròn, tẩy; hoàn tác/làm lại; chép/tải PNG; tự lưu |
| **`Ctrl + K`** | Bảng lệnh tìm **không dấu**, viết tắt (`mmt` → *Mạng máy tính*); **tìm toàn văn** trong ghi chú, lỗi sai, thẻ ôn (Demo: trên IndexedDB; Cloud: Full-Text Search của PostgreSQL) |
| **Dữ liệu** | Sổ cá nhân hoặc Demo (IndexedDB riêng), hoặc Cloud Mode (Supabase) có **hàng đợi offline** tự đồng bộ; **sao lưu/khôi phục JSON**; giao diện Sáng/Tối; theo dõi lỗi **Sentry tùy chọn** (tắt mặc định) |
| **Demo cho nhà tuyển dụng** | **Tour 30 giây** tự nhận biết từng bước đã làm (không phải bấm "Tiếp"), có nút "Làm giúp tôi" |

---

## Kiến trúc

```mermaid
flowchart LR
  UI["React 19 UI<br/>(features/*)"] -->|TanStack Query| REPO{{"IRepository"}}
  REPO --> GUEST["LocalGuestRepository<br/>Dexie · IndexedDB"]
  REPO --> OFFLINE["OfflineRepository<br/>hàng đợi · Sync Engine"]
  OFFLINE --> CLOUD["SupabaseRepository<br/>PostgreSQL + RLS + FTS"]
  CLOUD --> EDGE["Edge Functions<br/>codeforces-sync · google-drive · exam-generator"]
  DOCK <-.->|Broadcast kênh private| RT["Supabase Realtime"]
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

- **Offline Sync Engine tự viết.** Ghi vào hàng đợi IndexedDB trước, gửi lên server theo thứ tự khi có mạng; gộp các lần sửa cùng bản ghi; thử lại theo backoff 2 s → 60 s; ghi idempotent (UUID do client tạo + upsert); ghi chú bị sửa ở hai nơi thì giữ cả hai bản ("Conflict Copy") thay vì ghi đè.
- **Tìm kiếm toàn văn tiếng Việt trên PostgreSQL** (`database/004`). Cột `tsvector` sinh tự động + chỉ mục GIN, bỏ dấu bằng `unaccent` nên `dinh tuyen` khớp *Định tuyến*; truy vấn tiền tố để gõ dở vẫn ra; `pg_trgm` bắt lỗi gõ sai tiêu đề. Hàm chạy `SECURITY INVOKER` nên RLS vẫn áp dụng; đã chạy thử trên Postgres thật (PGlite) với 2 người dùng.
- **Realtime Pomodoro nhiều thiết bị.** Bấm Bắt đầu trên máy tính, điện thoại hiện đúng đồng hồ đang chạy. Dùng Supabase Broadcast trên kênh **private** (RLS trên `realtime.messages`); hai máy bấm cùng lúc thì phân xử bằng số `rev` kiểu đồng hồ Lamport, bù lệch giờ giữa các máy; chỉ máy bắt đầu phiên mới ghi nhật ký nên không nhân đôi.
- **Google Drive + Delta Sync.** OAuth Authorization Code Flow qua Edge Function: **Refresh Token chỉ nằm phía server**, mã hóa **AES-256-GCM** (WebCrypto), không bao giờ về trình duyệt; app chỉ giữ Access Token trong RAM. Lần đồng bộ sau chỉ hỏi `changes.list` từ `startPageToken` (lấy *trước* khi liệt kê để không sót tệp).
- **SM-2 viết tay.** EF sàn 1.3, chuỗi khoảng 1 → 6 → I·EF, trần 10 năm. Phiên ôn là một reducer thuần.
- **Readiness Score** = 0,35 · độ phủ chương + 0,40 · điểm thi thử **có trọng số bán rã 10 ngày** + 0,25 · độ vững thẻ SM-2. Điểm tổng xuất hiện khi đủ dữ liệu cả ba thành phần. Khi thiếu, ứng dụng hiển thị phần đã biết và gợi ý bước tiếp theo.
- **Knowledge Graph.**
  - Bố cục lực **Fruchterman–Reingold tự viết** (không thêm thư viện), seed cố định nên cùng dữ liệu cho cùng hình, chạy trong Web Worker.
  - Vẽ bằng SVG: pan/zoom quanh con trỏ, điều khiển được bằng bàn phím.
- **Exam engine.** Câu hỏi là *discriminated union* (Zod). Mỗi lượt thi lưu **snapshot bất biến** của đề, nên sửa đề về sau không làm sai lịch sử. Thời gian từng câu đo theo mốc thời gian.
- **Đồng bộ Codeforces chống rate-limit.**
  - Throttle 30 phút phía client, kèm cache phía server (Edge Function).
  - Upsert theo khóa UNIQUE, **không hạ cấp trạng thái và không ghi đè snippet** người dùng viết.
  - Edge Function dùng JWT người dùng nên RLS vẫn áp dụng, không cần `service_role`.
- **Migration IndexedDB có test.** Dexie v1 → v8, cộng cơ chế *seed bổ sung*: máy đã dùng bản cũ chỉ được **thêm** dữ liệu mẫu mới, không mất dữ liệu đã nhập.
- **Ảnh tổng kết tuần vẽ bằng Canvas 2D**, không chụp DOM: không thêm thư viện, ảnh cố định 1200×675 nét gấp 2. Phần số liệu (khung 2 giờ hiệu quả bằng cửa sổ trượt, cắt chữ bằng tìm kiếm nhị phân) là hàm thuần có test.
- **Bảng nháp lưu nét vẽ dạng vector** (không phải ảnh): hoàn tác/tẩy theo từng nét, lưu localStorage vài KB qua Zod, màu lưu theo *vai trò* nên đổi Sáng/Tối là nét tự đổi màu. Cục tẩy lấy mẫu cả đoạn chuột quét qua để không "nhảy cóc" qua nét khi rê nhanh.
- **Error Boundary cấp trang**: một trang lỗi chỉ thay vùng nội dung bằng thông báo, thanh bên và Focus Dock vẫn chạy.
- **Sentry opt-in, tôn trọng quyền riêng tư**: không có `VITE_SENTRY_DSN` thì SDK không có trong bản build; có DSN thì tải động và trước khi gửi xóa email/IP/query string, cắt ngắn breadcrumb.
- **Recruiter Tour là máy trạng thái thuần** nhận "tín hiệu" từ các store sẵn có (từ khóa `Ctrl+K`, đồng hồ, đường dẫn), lưu tiến độ qua Zod.
- **Sao lưu an toàn.** File JSON được validate bằng chính schema của app, khôi phục trong **một transaction** (lỗi giữa chừng thì tự hoàn tác).
- **Giao diện.**
  - Semantic tokens theo vai trò, bảng màu **GitHub Dark Dimmed** (tối) / **GitHub Light** (sáng); đổi cả bảng màu chỉ cần sửa một file CSS. Script chống nháy trắng trong `<head>`.
  - Phản hồi nhấn/thả kiểu spring, tôn trọng `prefers-reduced-motion`.
  - **Accessibility đo bằng script** (Playwright, 10 trang × 2 chế độ màu × 2 cỡ màn hình): tương phản đạt WCAG AA 4.5:1, vùng bấm ≥ 44px trên màn hình cảm ứng, skip link, menu điện thoại trả focus đúng chỗ.
- **Bảo mật.**
  - RLS bật trên mọi bảng; client chỉ dùng anon key.
  - Trigger dùng `SECURITY DEFINER` + `search_path = ''`.
  - Refresh Token Google Drive chỉ nằm phía server, mã hóa AES-256-GCM; bảng token không có policy cho client, chỉ Edge Function chạm được.

## Chất lượng

- TypeScript `strict` + `noUncheckedIndexedAccess`, không dùng `any`.
- **Oxlint** (luật hooks, `no-explicit-any`, regex, Vitest...): 0 lỗi, 0 cảnh báo. Dùng Oxlint thay ESLint vì `typescript-eslint` chưa hỗ trợ TypeScript 7.
- **602 unit test** (Vitest, 68 file) cho logic thuần, gồm Sync Engine, tìm kiếm, Realtime, mã hóa token, Drive Delta và tạo đề AI.
- **49 luồng E2E Playwright**, chạy trên bản build production:
  - vào Demo + đi hết Tour; mọi trang mở được, không lỗi console, **không gửi request nào ra ngoài**;
  - Sổ cá nhân (offline), ôn thẻ SM-2, thêm môn, đầu việc Hôm nay, kho lỗi sai theo môn, sửa ghi chú `[[wiki]]`, đọc/tạo PDF·Word·LaTeX·EPUB·ODS·ZIP;
  - sao lưu JSON → khôi phục; tự soạn/sửa đề, tạo đề AI, nộp bài thi (kể cả Cloud offline exam giả lập) → câu sai vào Kho lỗi sai;
  - Focus Dock đa tab & Realtime Pomodoro giả lập (chống ghi đúp Micro-Log, giữ phiên khi chuyển trang/Error Boundary/YouTube);
  - đồng bộ Codeforces & duyệt thư mục Google Drive (giả lập), điện thoại 375px (menu trượt, `Esc`, skip link), trang Tiếng Anh.
- **GitHub Actions, 2 job song song:** `verify` (lint → typecheck → unit test → build) và `e2e` (lưu báo cáo + trace khi hỏng).
- Smoke test giao diện trên Edge headless cho từng tính năng. Trang nặng được lazy-load.

## Hiệu năng

Đo trên máy dev (Windows, Edge, không giới hạn mạng/CPU), bản build production. Tự đo lại: `npm run bench` và `npm run bench:demo`.

| Chỉ số | Kết quả |
| :--- | ---: |
| Màn hình chào hiện chữ đầu tiên (FCP) | ~488 ms |
| Bấm "Trải nghiệm Demo" → có dữ liệu mẫu (gồm ghi IndexedDB) | ~246 ms |
| JS tải lần đầu (nén gzip) | ~215 kB |
| Bố cục đồ thị 150 nút / 298 cạnh, 300 vòng (trong Web Worker) | ~22 ms |
| Bố cục đồ thị 300 nút / 598 cạnh, 300 vòng | ~74 ms |
| Tìm `Ctrl+K` không dấu trên 2.000 mục | ~5,5 ms |
| SM-2: chấm 10.000 thẻ | ~14 ms |

Những gì giữ cho lần tải đầu nhẹ:
- pdf.js, KaTeX, shiki chỉ tải khi mở trang cần (lazy route); riêng Shiki tải lười tiếp từng grammar ngôn ngữ theo code block thực tế;
- `supabase-js` chỉ tải khi đã cấu hình Cloud: Demo Mode bớt ~56 kB gzip;
- Sentry bị loại hẳn khỏi bản build khi không cấu hình DSN.

## Công nghệ

React 19 · Vite 8 · TypeScript 7 · Tailwind CSS 4 · TanStack Query 5 · Zustand 5 · Zod 4 · Dexie 4 (IndexedDB) · React Router 8 · Supabase (PostgreSQL, Auth, Edge Functions) · pdf.js · shiki · KaTeX · vite-plugin-pwa · Vitest · Playwright · Oxlint · Sentry (tùy chọn)

## Chạy trên máy

Yêu cầu: Node.js 22+.

```bash
npm install
npm run app         # build + mở bản cài được (PWA) ở http://localhost:4173
npm run dev         # chế độ phát triển (http://localhost:5173)
npm test            # unit test
npm run e2e         # build + Playwright E2E (trên Windows dùng Edge có sẵn)
npm run typecheck   # kiểm tra TypeScript
npm run lint        # Oxlint
npm run bench       # benchmark logic lõi
npm run bench:demo  # đo thời gian vào Demo trên bản build thật
```

Không cần cấu hình gì để dùng Demo. Muốn bật **Cloud Mode**:

1. Tạo project Supabase.
2. Chạy lần lượt `database/001` → `009` (theo thứ tự số).
3. Tạo `.env.local` từ `.env.example`, chỉ gồm `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY`.

Hướng dẫn chi tiết từng bước (Supabase, Google OAuth, Edge Function, Sentry, đưa lên mạng): [`docs/VIEC_CAN_LAM.md`](docs/VIEC_CAN_LAM.md).

## Cấu trúc thư mục

```text
src/
├── app/            # AppShell (layout gốc + Focus Dock), router, theme, session
├── features/       # Mỗi tính năng một thư mục: UI + hook + lib/ (logic thuần)
│   ├── subjects/  reader/  review/  exam/  mistakes/  algo/
│   ├── analytics/  graph/  report/  scratchpad/  focus-studio/  command-palette/  demo-tour/  drive/  sync/
├── repositories/   # IRepository + LocalGuestRepository (Dexie) + SupabaseRepository
├── lib/            # sm2, readiness, search (bỏ dấu), wikiLinks, backup, theme, audio, monitoring...
└── types/          # Schema Zod cho mọi entity
tests/unit/         # Vitest
tests/e2e/          # Playwright: 49 luồng (tour, Sổ cá nhân, Cloud offline, Focus đa tab, Drive...)
tests/bench/        # Benchmark logic lõi (tinybench)
scripts/            # bench-demo.mjs: đo thời gian vào Demo
database/           # SQL schema, RLS, migration
supabase/functions/ # Edge Functions (Deno)
contracts/          # Dữ liệu demo + định dạng bộ đề (JSON Schema)
_BLUEPRINT/         # Tài liệu thiết kế: tầm nhìn, kiến trúc, DB, lộ trình, trạng thái
docs/               # Nhật ký phát triển, ảnh chụp màn hình
```

## Tài liệu

- [`docs/VIEC_CAN_LAM.md`](docs/VIEC_CAN_LAM.md): **việc chủ dự án cần tự làm**, từng bước (tài khoản, khóa, triển khai).
- [`PROGRESS.md`](PROGRESS.md): app đang làm được gì, tiến độ theo lộ trình, hướng dẫn cài lên Windows.
- [`docs/NHAT_KY_PHAT_TRIEN.md`](docs/NHAT_KY_PHAT_TRIEN.md): giải thích từng quyết định kỹ thuật của đợt gần nhất.
- [`_BLUEPRINT/`](_BLUEPRINT/): tầm nhìn sản phẩm, kiến trúc, schema + RLS, các bài toán backend khó, lộ trình 6 chặng.
- [`CLAUDE.md`](CLAUDE.md): quy tắc kỹ thuật bắt buộc của dự án.

## Lộ trình

| Chặng | Trạng thái |
| :--- | :--- |
| 0–3 · Nền tảng, Focus Dock, Split Reader, SM-2, Thi thử, Kho lỗi sai, Thuật toán | Code xong; đã chạy SQL `001`–`009` + RLS (15/15 bảng) và deploy `codeforces-sync`, `exam-generator` trên Supabase |
| 4 · Offline Sync Queue, FTS tiếng Việt, Drive Delta Sync, Realtime | Code xong; đã deploy `google-drive` & bật Google OAuth — còn kiểm chứng chéo 2 thiết bị và tài khoản Drive/Codeforces thật |
| 5 · Thống kê, Knowledge Graph, Recruiter Tour, ảnh Tổng kết tuần, Bản đồ điểm yếu, Báo cáo học kỳ PDF, Bảng nháp, Error Boundary + Sentry, Oxlint, E2E + CI, benchmark | Xong phần code + CI/GitHub Pages; Sentry và `ANTHROPIC_API_KEY` là tùy chọn |
