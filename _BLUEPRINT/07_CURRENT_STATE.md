# 07. TRẠNG THÁI HIỆN TẠI (BÀN GIAO GIỮA CÁC PHIÊN VỚI CLAUDE OPUS 5.5)

- **Cập nhật lần cuối:** 2026-12-04 · phiên bản `0.5.0`
- **Git:** nhánh `main`.
  - Remote **`origin` = <https://github.com/thanhlampro1012/Studying-Journey-OS>** (public, repo chính từ 03/12/2026).
  - Remote `studyos-old` = repo cũ `StudyOS`, **KHÔNG push vào nữa**.
  - Quy ước: chỉ commit khi typecheck + test + build đều qua, rồi **push ngay** lên `origin` (`gh` đã đăng nhập).
  - CI GitHub Actions chạy cho mọi push (2 job: `verify` + `e2e`).
- **Chặng đang thực hiện:** **CHẶNG 5 — phần cục bộ gần xong** (Analytics + Readiness ✅, Knowledge Graph ✅, CI ✅, Recruiter Tour ✅, Weekly Wrap-up PNG ✅, Playwright E2E ✅, README ✅; còn báo cáo học kỳ PDF, Sentry).
  - Chặng 0–3 đã code xong. Phần cần Supabase **đã viết code nhưng chưa chạy thử**: Cloud Mode thật, Edge Function `codeforces-sync`, Google Drive của Chặng 2.
  - Chủ dự án chủ động hoãn tạo Supabase tới trước Chặng 4.
- **Giải thích chi tiết cho chủ dự án** về đợt giao diện mới + Chặng 5: [`docs/NHAT_KY_PHAT_TRIEN.md`](../docs/NHAT_KY_PHAT_TRIEN.md) (phần 1: mục 1–11, phần 2 ngày 04/12: mục 12–17).
- **Sở thích toàn cục của chủ dự án** nằm ở `~/.claude/CLAUDE.md`: bảng màu GitHub Dark Dimmed (tối) + GitHub Light (sáng) cho MỌI dự án.

## Môi trường

- Node.js 26.14 LTS + npm 11 (cài qua winget). Nếu terminal báo `node: command not found` -> mở lại VS Code để nhận PATH mới.
- Phiên bản thư viện chính: React 19.3, Vite 8, TypeScript 7, Tailwind 4, TanStack Query 5, Zustand 5, Zod 4, Dexie 4, React Router 8, Vitest 5, vite-plugin-pwa 2, pdfjs-dist 6, shiki 4, katex.
- Lệnh: `npm run dev` · `npm run typecheck` · `npm test` · `npm run app` (build + preview cổng cố định 4173) · `npm run e2e` (vite build + Playwright, preview cổng 4174 `--bypass-lock`, trên máy dùng Edge `channel: msedge`).
- **Vitest trên máy này:** phải `cd /d/StudyOS/StudyOS` (ổ `D:` chữ hoa) trước khi chạy; nếu cwd là `d:\` chữ thường, mọi suite lỗi "reading 'config'" (nạp 2 bản runner). Không phải lỗi code.
- CI: `.github/workflows/ci.yml` (Node 24, quyền `contents: read`). Job `verify`: `npm ci` → typecheck → test → `vite build`. Job `e2e`: `npx playwright install --with-deps chromium` → `vite build` → `playwright test`; hỏng thì upload `playwright-report/` + `test-results/`.

## Đã hoàn thành

- **Chặng 0** (`318e913`): Vite + React 19 + TS strict + Tailwind v4, PWA, Repository Pattern Dual-Mode (`LocalGuestRepository` Dexie / `SupabaseRepository` PostgREST, mapper validate Zod), `sessionStore`, `AuthProvider`, `RepositoryProvider` (queryKey luôn có `repo.mode`).
- **Chặng 1** (`ab5514a`): Focus Dock bất tử (`timer.ts` theo `endTimestamp`, `audioEngine` singleton Web Audio, `focusStore` persist), Micro-Log, Zen Mode, Command Palette `Ctrl+K` (tìm không dấu, viết tắt, lệnh tự nhiên).
- **Chặng 2 — phần cục bộ** (`0e704eb` → `40f9dfa`): Môn học CRUD + Daily Pacer, ghi chú (Markdown/KaTeX/shiki/wiki-link), thư viện PDF trên máy (`studyos-files`), Split Reader `/reader`, `Alt+N` Quick Capture → thẻ, `database/002_auto_create_profile.sql`.
- **Chặng 3:**
  - SM-2 + Ôn thẻ (`3d11231`).
  - Tìm trong `Ctrl+K` (`78504be`).
  - Mistake Vault (`f7b4fec`).
  - Thi thử Boss Fight + Portable Deck qua Web Worker (`4f4e6cd`, `3e48d21`).
  - Algo Tracker + Snippet Vault + đồng bộ Codeforces + Edge Function `codeforces-sync` + `database/003_algo_wrong_attempts.sql` (`f353545`).
  - Chi tiết từng phần xem lịch sử git và `PROGRESS.md`.
- **Giao diện mới** (`dc19d16`):
  - Hệ màu biến theo vai trò — từ `ff55916` dùng **GitHub Dark Dimmed** (tối) + **GitHub Light** (sáng), trước đó là Graphite OKLCH (biến `primary/success/warning/info/destructive/scrim/shadow-color` trong `src/index.css`), có **Sáng + Tối + Theo hệ thống**.
    - `lib/theme.ts`: Zod parse, `resolveTheme`, `applyTheme` đổi class `.dark` + `color-scheme` + meta `theme-color`.
    - `app/theme/themeStore.ts`: Zustand, nghe `matchMedia`.
    - `ThemeToggle` ở chân sidebar.
    - Script chống nháy trong `index.html`, chỉ nhận 3 giá trị hợp lệ.
  - shiki dual theme (`defaultColor: false` → biến `--shiki-light/--shiki-dark`).
  - Phản hồi nhấn/thả cho mọi nút (70ms lún + spring 220ms), `press-icon`, hoạt ảnh `enter/fade-in` (fill `backwards`, xem Quyết định), `stagger`, `dialog-in`, `toast-in`, `pop`, `reveal`; tôn trọng `prefers-reduced-motion`.
  - Gỡ chi tiết "giống AI": emoji → icon lucide (`PRESET_ICONS`), bỏ Sparkles, bỏ gradient/shadow-2xl, favicon mới.
- **CI** (`97e4d7e`): GitHub Actions như mục Môi trường.
- **Chặng 5 — Thống kê** (`0be3f33`):
  - `lib/readiness.ts`: 0,35 độ phủ + 0,40 thi thử có trọng số thời gian (bán rã 10 ngày) + 0,25 độ vững thẻ (interval/21). Thiếu dữ liệu tính 0 + báo `missing`, lời khuyên theo thành phần mất điểm nhiều nhất.
  - `features/analytics/lib/studyStats.ts`: `dayKey` theo giờ địa phương, heatmap 53 tuần bắt đầu thứ Hai, streak, dự báo thẻ 7 ngày, tổng kết tuần, điểm yếu theo chương.
  - Trang `/analytics`, điểm Readiness trên thẻ môn.
  - `FocusSessionRepository.listSince`.
  - Lịch sử demo `repositories/guest/demoHistory.ts` (PRNG seed, 120 ngày, 2 lượt thi) + seed bổ sung `history-v1`.
- **Chặng 5 — Knowledge Graph** (`75a010a`):
  - `features/graph/lib/graphModel.ts`:
    - Nút `s:/n:/g:/m:`.
    - Liên kết so khớp tiêu đề qua `normalizeVi`; liên kết tới tiêu đề chưa có → nút ghost.
    - Lỗi sai nối ghi chú cùng môn khi tag ∈ chương, không khớp thì nối vào môn.
    - Ghi chú mồ côi; `filterGraph` giữ hàng xóm chéo môn.
  - `lib/forceLayout.ts`: Fruchterman–Reingold viết tay, đẩy trong bán kính 3k, hút về tâm, làm nguội tuyến tính, `fitToBox`. Chạy trong `graph.worker.ts` qua `layoutClient.ts` (lỗi worker → tính trên main thread).
  - `useGraphLayout` chỉ tính lại khi chữ ký cấu trúc đổi.
  - `GraphCanvas` SVG:
    - Pan/zoom quanh con trỏ (wheel listener `passive: false`).
    - Rê/Tab làm nổi hàng xóm.
    - Enter mở: ghi chú → `/reader?note=`, lỗi sai → `/mistakes?q=`, ghost → tạo ghi chú.
  - 9 ghi chú demo mới + seed bổ sung `notes-v1`.
  - `mulberry32` chuyển sang `src/lib/random.ts`.
- **Sao lưu / khôi phục Guest** (`b18ac70`):
  - `lib/backup/backupFormat.ts`: định dạng `studyos-backup` v1, Zod dùng lại schema domain, kiểm tra tham chiếu lượt thi → bộ đề, lỗi tiếng Việt kèm vị trí, từ chối file phiên bản mới hơn / > 25 MB.
  - `repositories/guest/guestBackup.ts`: export trong transaction đọc; restore trong MỘT transaction ghi + ghi mốc seed.
  - `LocalGuestRepository.exportData/restoreData`.
  - `BackupDialog` mở từ nút "Sao lưu" trên thanh Demo Mode, xem trước trước khi thay thế. PDF không nằm trong bản sao lưu.
- **Bảng màu GitHub Dark Dimmed / Light** (`ff55916`, `c7c9f94`): chỉ đổi biến trong `src/index.css` + `THEME_COLOR`; favicon + icon PWA + ảnh README làm lại.
- **Chặng 5 — Recruiter Tour** (`f105512`):
  - `features/demo-tour/lib/tour.ts` thuần: 4 bước `search/audio/reader/graph`, `stepForSignal` (gõ ≥3 ký tự sau bỏ dấu; audio on hoặc timer running; route), `applySignal` trả lại CHÍNH object nếu không đổi, `parseTourState` (Zod, khóa `studyos:recruiter-tour`).
  - `tourStore.ts` (Zustand, ghi localStorage khi đổi), `RecruiterTour.tsx` (hook `useTourSignals`, thu nhỏ/tắt, nút "Làm giúp tôi"); mount trong `AppShell` khi guest + không Zen.
  - `command-palette/paletteStore.ts`: `open/seedQuery/lastQuery`, `openWith(query)`; `PaletteDialog` có `key={seedQuery}`.
  - Nút "Tour 30 giây" trên `ModeBanner` = `restart`.
- **Chặng 5 — Weekly Wrap-up PNG** (`8455213`):
  - `analytics/lib/wrapupCard.ts` thuần: `buildWrapupCard(input, now, weekOffset)`, `peakHours` (cửa sổ 2 giờ), `activeDays`, `formatDuration`, `fitText` (nhị phân, `measure` truyền vào).
  - `analytics/lib/drawWrapup.ts`: Canvas 2D 1200×675 scale 2, bảng màu GitHub cứng trong file (Canvas không đọc biến CSS của chế độ khác).
  - `WrapupDialog.tsx`: tuần này/trước, Tối/Sáng, Tải PNG, Chép ảnh (`ClipboardItem`). Mở bằng `/analytics?wrapup=1` (lệnh `wrapup` trong `Ctrl+K`).
- **Playwright E2E** (`f4ecb95`): `playwright.config.ts`, `tests/e2e/{helpers,guest-tour,exam-submission,focus-dock-navigation}`. `enterDemo` tắt sẵn tour qua `addInitScript` (trừ test tour). Mỗi test assert không có `pageerror`.
  - Kèm UX: `SelfGradeStep` chấm sẵn "Chưa đúng" cho câu tự luận bỏ trống; gỡ 2 emoji còn sót trong Thi thử.
- **Kiểm chứng:**
  - `tsc` sạch · Vitest **330/330** (40 file) · E2E **3/3** (lặp 3 lần 9/9; CI xanh lần đầu) · build OK.
  - Smoke test Edge headless: Tour (đủ 4 bước, tải lại giữ trạng thái, mở lại, gõ tay trong Ctrl+K), ảnh tổng kết (mở từ Ctrl+K, pixel nền đúng 2 chế độ, Tải PNG) — 0 lỗi console.
- **Kiểm chứng đợt 03/12:**
  - `tsc` sạch · Vitest **314/314** (38 file) · build OK.
  - CI xanh cho mọi commit.
  - Smoke test Edge headless cho giao diện (2 chế độ), Thống kê, Đồ thị (hover/zoom/lọc/điều hướng/tạo từ ghost), Sao lưu (tải → xóa → khôi phục → file hỏng bị chặn) — 0 lỗi console.

## Nhiệm vụ tiếp theo (Ưu tiên số 1)

- [ ] **Không cần Supabase, làm tiếp được ngay:**
  - Xuất **báo cáo học kỳ PDF** (Chặng 5) — có thể vẽ bằng Canvas giống ảnh tổng kết rồi `jsPDF`, hoặc trang in `@media print` (không thêm thư viện).
  - Scratchpad Canvas trong Split Reader (Chặng 5 nhắc tới trong tour).
  - README tiếng Anh (bản song ngữ cho nhà tuyển dụng nước ngoài).
  - Sentry: cần chủ dự án tạo tài khoản + DSN (DSN là công khai, được phép để ở frontend).
- [ ] **(Chủ dự án tự làm, đã hoãn có chủ đích)** Tạo project Supabase:
  1. SQL Editor chạy **theo thứ tự** `database/001_initial_schema.sql` → `002_auto_create_profile.sql` → `003_algo_wrong_attempts.sql`.
  2. Bật Google provider.
  3. Tạo `.env.local` chỉ gồm `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` (TUYỆT ĐỐI không đưa `service_role`).
  4. Thử Cloud Mode toàn bộ tính năng.
  5. `supabase functions deploy codeforces-sync`.
- [ ] **(Chủ dự án)** Dùng thử toàn bộ app (Demo), ghi lại chỗ chưa ưng để sửa theo đợt.
- [ ] **Viết code trước, chạy thử khi có Supabase:**
  - Chặng 2 Google Drive Picker (scope `drive.file`).
  - Edge Functions `/google-oauth-exchange` & `/google-drive-token` (Refresh Token AES-256-GCM chỉ ở `user_oauth_tokens`).
  - Analytics bằng SQL RPC cho Cloud Mode (hiện tính ở client — đủ nhanh với dữ liệu cá nhân).

## Vấn đề / Quyết định kỹ thuật mới phát sinh

- **Zod 4: `.partial()` VẪN điền `.default()`** cho key vắng mặt → patch chỉ đổi tiêu đề từng xóa sạch nội dung ghi chú (`2f16d99`).
  - Quy ước: mỗi entity có `xxxInputFields` không default; `NewX` thêm `.default()`; `XPatch = z.object(fields).partial()`.
- **Seed bổ sung (`SEED_ADDITIONS` trong `LocalGuestRepository`)**: hiện có `cards-v1`, `examBanks-v1`, `history-v1`, `algo-v1`, `notes-v1`.
  - Máy đã dùng Demo chỉ được THÊM dữ liệu mẫu mới, không reset.
  - Phần nào có thể bị người dùng sửa thì chỉ thêm id còn thiếu (`bulkAdd` lọc theo `primaryKeys`).
  - Không tăng `version` của seed trừ khi bắt buộc.
  - Khôi phục sao lưu ghi đủ mọi mốc để seed không nạp đè.
- **Hoạt ảnh có `transform` + `fill-mode: both` làm con `position: fixed` neo sai** (phần tử có transform thành khung tham chiếu) → `enter`/`fade-in` dùng `backwards`.
- **CSS `transform` ghi đè thuộc tính `transform` của SVG** → hiệu ứng phóng nút đồ thị áp lên `<g class="graph-dot">` bọc ngoài hình.
- **Ngày trong thống kê dùng giờ địa phương** (`dayKey`), không dùng `toISOString()` (UTC lệch ngày ở UTC+7).
- **Analytics dùng chung queryKey** với các trang khác (`[mode,'exams',...]`, `[mode,'focusSessions',...]`) để invalidate sẵn có tự làm mới thống kê.
- **Edge Function `codeforces-sync` chỉ là proxy có cache**; app chuẩn hóa + upsert bằng code đã có unit test.
- **Thẻ từ PDF cục bộ / dữ liệu demo:** `sourceRefId` chỉ gửi lên Supabase nếu là UUID.
- **Không đặt tên class lỗi là `NotFoundError`** (Dexie đổi thành `Dexie.NotFoundError`, mất `instanceof`) → `EntityNotFoundError`.
- **Công cụ khi làm việc (cho Claude):**
  - Bash heredoc làm `\\` co thành `\`, và hay báo "unexpected EOF" khi lồng heredoc → sửa file bằng script `.cjs` (ký tự `\` tạo bằng `String.fromCharCode(92)`, LaTeX dùng `String.raw`), tạo file bằng Write tool. Có test `demoSeedLatex` canh lỗi này.
  - Write tool giải mã chuỗi escape unicode của dấu huyền (U+0300) thành ký tự vô hình → dùng `normalizeVi` thay vì regex dấu.
  - Lệnh `rm` trên thư mục bị chặn → tạo thư mục tạm mới thay vì xóa.
- Focus Dock "bất tử" nhờ state ngoài React (Zustand module + `audioEngine` singleton); `audioOn` cố ý không lưu (trình duyệt cấm tự phát tiếng).
- Flowtime dùng `endTimestamp: null` (không dùng `Infinity`, JSON hóa thành `null`).
- PDF trên máy là dữ liệu của thiết bị (queryKey `['device', ...]`), không đồng bộ cloud và không nằm trong bản sao lưu.
- pdf.js 6 bỏ `isEvalSupported`; worker nạp qua `pdfjs-dist/build/pdf.worker.min.mjs?url`. katex ép một phiên bản qua `overrides`.
- **`npm audit` (04/12):** cảnh báo *moderate* ở `glob`/`minimatch` qua `vite-plugin-pwa` → `workbox-build` (chỉ lúc build). `npm audit fix --force` sẽ hạ vite-plugin-pwa (breaking) → KHÔNG làm, chờ workbox.
- **`canvas.toBlob()` trả `undefined`** → không dùng `?? reject(...)` để bắt "không có canvas" (từng làm hỏng nút Tải PNG).
- Smoke test:
  - Script CDP trong scratchpad: header = 34 dòng đầu `smoke16.mjs`; smoke13 = đồ thị, smoke15 = sao lưu, smoke16 = ảnh README, smoke17 = tour, smoke18 = ảnh tổng kết.
  - `edge.kill()` KHÔNG tắt hết tiến trình con → Edge headless cũ chiếm cổng 9337 làm lượt sau nối nhầm. Cuối script chạy `killedge.ps1` (`powershell -ExecutionPolicy Bypass`), chỉ tắt tiến trình có `edge-smoke-` trong command line.
  - Trong hộp thoại có nút trùng tên với sidebar (Sáng/Tối) → giới hạn phạm vi tìm vào dialog.
  - Chạy với `vite preview` cổng 4173.
  - Request Codeforces được chặn bằng `Fetch.enable` và trả fixture.
