# Nhật ký phát triển — Đợt "Giao diện mới + Chặng 5"

> Ngày: **03/12/2026** (phần 1, `0.4.0`), **04/12/2026** (phần 2, `0.5.0`; phần 3, `0.6.0`; phần 4–5, `0.7.0`–`0.8.0`; phần 6, `0.9.0`) · Repo: <https://github.com/thanhlampro1012/Studying-Journey-OS>
>
> Tài liệu này giải thích **từng bước** đã làm trong đợt này: làm **gì**, làm **thế nào**, và quan trọng nhất là **TẠI SAO** chọn cách đó.
> Mỗi phần có mục **"Nếu phỏng vấn hỏi"** để bạn tập trả lời bằng lời của mình.
> Đọc theo thứ tự từ trên xuống, hoặc nhảy thẳng tới phần cần xem qua mục lục.

## Mục lục

1. [Tạo repo GitHub mới và quy ước tự push](#1-tạo-repo-github-mới-và-quy-ước-tự-push)
2. [Đổi hệ màu: bỏ ngả vàng, có Sáng + Tối](#2-đổi-hệ-màu-bỏ-ngả-vàng-có-sáng--tối)
3. [Gỡ những chi tiết "trông như AI làm"](#3-gỡ-những-chi-tiết-trông-như-ai-làm)
4. [Hiệu ứng nhấn / thả và hoạt ảnh](#4-hiệu-ứng-nhấn--thả-và-hoạt-ảnh)
5. [CI: GitHub tự kiểm tra mỗi lần push](#5-ci-github-tự-kiểm-tra-mỗi-lần-push)
6. [Trang Thống kê và Readiness Score](#6-trang-thống-kê-và-readiness-score)
7. [Đồ thị tri thức (Knowledge Graph)](#7-đồ-thị-tri-thức-knowledge-graph)
8. [Sao lưu / khôi phục dữ liệu Demo](#8-sao-lưu--khôi-phục-dữ-liệu-demo)
9. [Mình đã kiểm tra mọi thứ như thế nào](#9-mình-đã-kiểm-tra-mọi-thứ-như-thế-nào)
10. [Danh sách commit của đợt này](#10-danh-sách-commit-của-đợt-này)
11. [Bạn cần làm gì tiếp](#11-bạn-cần-làm-gì-tiếp)

**Phần 2 (04/12):** [12. GitHub Dark Dimmed](#12-đổi-sang-bảng-màu-github-dark-dimmed) · [13. Recruiter Tour](#13-recruiter-tour-30-giây) · [14. Ảnh Tổng kết tuần](#14-ảnh-tổng-kết-tuần-png) · [15. Playwright E2E](#15-playwright-e2e--test-như-người-dùng-thật) · [16. Lỗi thật](#16-các-lỗi-thật-gặp-trong-đợt-này) · [17. Commit](#17-commit-của-đợt-2)

---

## 1. Tạo repo GitHub mới và quy ước tự push

### Đã làm

1. Tạo repo **public** bằng GitHub CLI: `gh repo create "Studying-Journey-OS" --public`.
   GitHub **không cho dấu cách trong tên repo**, nên "Studying Journey OS" tự thành `Studying-Journey-OS`. Đây là quy định của GitHub, không phải lỗi.
2. Sắp lại remote trong Git:
   - `origin` → repo mới `Studying-Journey-OS`. Từ giờ mọi lần push đều đi vào đây.
   - `studyos-old` → repo cũ `StudyOS`. Chỉ giữ lại để tham khảo, **không bao giờ push vào nữa**.
3. Push toàn bộ lịch sử commit lên repo mới. Lịch sử được giữ nguyên, nên người xem vẫn thấy quá trình làm từ Chặng 0.
4. Quy ước từ giờ:

   > **Chỉ commit khi `typecheck` + test + build đều qua → commit → push ngay.**

   Mình đã ghi quy ước này vào bộ nhớ làm việc, để các phiên sau vẫn nhớ.

### Tại sao không push thẳng lên repo cũ?

- Bạn yêu cầu một repo mới có tên rõ nghĩa hơn để đưa vào CV.
- Đổi remote thay vì tạo lại từ đầu giúp **giữ nguyên lịch sử commit**. Với nhà tuyển dụng, lịch sử commit đều đặn, có thông điệp rõ ràng là bằng chứng bạn làm thật và làm có quy trình.

---

## 2. Đổi hệ màu: bỏ ngả vàng, có Sáng + Tối

### Vấn đề

Giao diện cũ tên "Warm Dark". Màu nền có **sắc độ (hue) khoảng 60–80**, tức vùng vàng–cam, nên mọi thứ trông hơi ố vàng. Ngoài ra:

- App chỉ có chế độ tối.
- Màu được viết thẳng trong component: `text-emerald-400`, `bg-amber-500/10`, `bg-red-500`... Muốn đổi màu thì phải sửa hàng chục file.

> **Cập nhật 04/12/2026 — đổi sang GitHub Dark Dimmed.** Theo yêu cầu, chế độ Tối giờ dùng đúng bảng màu *GitHub Dark Dimmed* (nền `#22272e`, thẻ `#2d333b`, viền `#444c56`, chữ `#adbac7`, nhấn `#539bf5`), chế độ Sáng dùng *GitHub Light* (nền `#ffffff`, thẻ `#f6f8fa`, nhấn `#0969da`). Nhờ **Bước 3** bên dưới (biến theo vai trò), việc đổi cả bảng màu chỉ là **sửa ~40 dòng trong `src/index.css`** + màu `theme-color` — không đụng một component nào. Đây chính là lợi ích thật của semantic tokens: đổi "da" mà không đổi "xương". Phần dưới giữ nguyên để giải thích cách hệ màu được thiết kế lúc đầu (Graphite, OKLCH).

### Giải pháp ban đầu: hệ màu "Graphite" dùng biến theo **vai trò**

File chính là [`src/index.css`](../src/index.css).

**Bước 1 — Chọn bảng màu.**

- Nền xám **trung tính hơi lạnh**, hue khoảng 250–255 (vùng xanh lam), với **độ bão hòa cực thấp**, khoảng 0,002–0,008. Mắt chỉ thấy "xám sạch", không thấy xanh.
- Chỉ **một màu nhấn**: xanh thép, hue khoảng 245–248.
- Các ứng dụng chuyên nghiệp như Linear hay GitHub đều làm vậy. Ít màu thì trông có chủ đích hơn.

**Bước 2 — Viết màu bằng `oklch(L C H)` thay vì mã hex.**

| Thành phần | Ý nghĩa | Khoảng giá trị |
| :--- | :--- | :--- |
| `L` | Độ sáng **theo cảm nhận của mắt người** | 0–1 |
| `C` | Độ đậm của màu | 0 = xám |
| `H` | Góc màu | 0–360 |

Lợi ích: cùng một giá trị `L` thì mắt thấy sáng ngang nhau, bất kể màu gì. Nhờ vậy dễ đảm bảo **độ tương phản chữ ≥ 4.5:1 (chuẩn WCAG AA)** ở cả hai chế độ. Với hex, hai màu cùng "độ sáng" trên giấy có thể trông chênh nhau rất nhiều.

**Bước 3 — Đặt tên biến theo VAI TRÒ chứ không theo tên màu.**

```css
:root {            /* chế độ Sáng */
  --background: oklch(0.985 0.002 250);
  --primary:    oklch(0.52 0.12 248);
  --success:    oklch(0.52 0.12 155);
  --warning:    oklch(0.58 0.13 65);
  --destructive:oklch(0.55 0.19 27);
}
.dark {            /* chế độ Tối: cùng tên biến, khác giá trị */
  --background: oklch(0.175 0.006 255);
  --primary:    oklch(0.73 0.11 245);
  --success:    oklch(0.74 0.13 155);
}
```

- Component chỉ viết `text-success`, `bg-warning/10`, `text-destructive`.
- Đổi Sáng/Tối chỉ là **thêm/bớt class `.dark` trên thẻ `<html>`**. Không component nào phải biết đang ở chế độ nào.
- Muốn đổi màu nhấn của cả app? Sửa **đúng 2 dòng** `--primary`.
- Có thêm vài biến phụ:
  - `--scrim`: lớp phủ tối sau hộp thoại.
  - `--shadow-color`: màu bóng đổ. Bóng đổ ở chế độ tối phải đậm hơn mới thấy được.

**Bước 4 — Thay màu cứng ở khoảng 18 file** bằng biến tương ứng:

| Cũ | Mới |
| :--- | :--- |
| emerald | `success` |
| amber / orange | `warning` |
| sky | `info` |
| red | `destructive` |
| `bg-black/60` | `scrim` |
| `shadow-2xl` | `shadow-soft` |

**Bước 5 — Bộ chọn giao diện Sáng / Tối / Theo hệ thống.** Nằm ở góc dưới sidebar.

- [`src/lib/theme.ts`](../src/lib/theme.ts) chứa logic thuần:
  - `parseThemePreference` đọc localStorage **qua Zod**. Giá trị lạ thì về `system`.
  - `resolveTheme` đổi `system` thành `light` hoặc `dark` theo cài đặt của hệ điều hành.
  - `applyTheme` gắn class `.dark`, đặt `color-scheme` (để thanh cuộn và ô nhập của trình duyệt cũng đổi màu), và đổi thẻ `<meta name="theme-color">` (màu thanh tiêu đề khi cài app).
- [`src/app/theme/themeStore.ts`](../src/app/theme/themeStore.ts) là store Zustand.
  - Store **lắng nghe `matchMedia('(prefers-color-scheme: dark)')`**.
  - Khi bạn chọn "Theo hệ thống" rồi đổi Windows từ sáng sang tối, app đổi theo ngay, không cần tải lại.
- Có test: [`tests/unit/theme.test.ts`](../tests/unit/theme.test.ts).

**Bước 6 — Chống "nháy trắng" khi mở app.**

- **Vấn đề:** React chỉ chạy **sau khi** tải xong file JS. Nếu đợi React mới gắn class `.dark`, người dùng chế độ tối sẽ thấy trang trắng lóe lên khoảng 0,1 giây. Lỗi này gọi là **FOUC** (flash of unstyled content).
- **Cách làm:** đặt một đoạn `<script>` rất nhỏ ngay trong `<head>` của [`index.html`](../index.html). Nó chạy **trước khi trang được vẽ**:
  1. Đọc localStorage.
  2. Chỉ chấp nhận đúng 3 giá trị `light`, `dark`, `system`. Đây là "whitelist", vì localStorage có thể bị sửa tay.
  3. Gắn class `.dark` nếu cần.
- Đoạn script được bọc `try/catch`, vì có trình duyệt chặn localStorage (chế độ riêng tư) và sẽ ném lỗi.

**Bước 7 — Code trong ghi chú cũng đổi màu theo.**

- Thư viện tô màu code **shiki** được cấu hình hai theme cùng lúc: `github-light` và `github-dark-dimmed`.
- Thêm tùy chọn `defaultColor: false`. Shiki sẽ ghi màu vào **biến CSS** `--shiki-light` / `--shiki-dark` thay vì màu cố định.
- CSS chọn biến tương ứng theo class `.dark`. Đổi chế độ thì **không phải tô màu lại code**.

### Nếu phỏng vấn hỏi

- **"Làm dark mode thế nào?"**
  Dùng CSS custom properties đặt theo vai trò (semantic tokens), đổi bằng class trên `<html>`. Có script chặn FOUC trong `<head>`, và đồng bộ với `prefers-color-scheme` qua `matchMedia`.
- **"Vì sao dùng OKLCH?"**
  Không gian màu đồng đều theo cảm nhận, nên dễ kiểm soát độ tương phản giữa hai chế độ.

---

## 3. Gỡ những chi tiết "trông như AI làm"

Bạn muốn app "giống một lập trình viên có chiều sâu xây dựng". Mình rà từng màn hình và sửa các dấu hiệu sau:

| Dấu hiệu "AI-generated" | Vì sao trông giả | Đã đổi thành |
| :--- | :--- | :--- |
| Emoji trong giao diện (🔥 ✨ 🎯 ✅ ❌) | Emoji hiển thị khác nhau trên mỗi máy, trông như văn mẫu | Icon vẽ nét (lucide) cùng độ dày; Đúng/Sai dùng icon `Check`/`X` kèm chữ |
| Icon ✨ "Sparkles" ở khắp nơi | Gần như "logo" không chính thức của sản phẩm AI | Bỏ hẳn |
| Preset tập trung dùng emoji 🌙⚡🔥 | Như trên | `PRESET_ICONS` ánh xạ sang icon Moon / Zap / Flame (`presets.ts`) |
| Bo góc lớn `rounded-2xl` + bóng `shadow-2xl` đậm | Kiểu "card nổi bồng bềnh" của template | Bo `rounded-xl`, bóng mềm nhiều lớp `shadow-soft` |
| Banner Demo màu gradient | Gradient là dấu hiệu template | Thanh trung tính + nhãn nhỏ "Demo Mode" |
| Câu chào chung chung | Văn mẫu, không mang thông tin | Hiện **ngày hôm nay** ("Thứ Năm, 3 tháng 12") — có ích thật |
| Tiêu đề tab "🔥 25:00 Focus" | Emoji trên tab trình duyệt | `25:00 Tập trung · StudyOS` |
| Dòng phụ đề kiểu quảng cáo | "Khám phá sức mạnh..." | Câu nói rõ dữ liệu lấy từ đâu ("Tính từ phiên tập trung, thẻ ôn, lượt thi...") |

**Favicon:** vẽ lại `public/favicon.svg`: cuốn sách xanh trên nền tối (nay là `#22272e` của GitHub Dark Dimmed), khớp màu mới. Bộ icon PWA được sinh lại từ file này.

**Nguyên tắc chung:** mỗi chữ, mỗi icon trên màn hình phải **mang thông tin**. Thứ gì chỉ để "trang trí cho có" thì bỏ.

---

## 4. Hiệu ứng nhấn / thả và hoạt ảnh

Toàn bộ hiệu ứng nằm trong [`src/index.css`](../src/index.css). Component gần như không phải sửa gì, vì hiệu ứng gắn theo **thẻ HTML** và **vai trò**.

### 4.1. Phản hồi khi nhấn / thả nút

```css
button:active { transform: translateY(1px) scale(0.985); transition-duration: 70ms; }
button        { transition: transform 220ms cubic-bezier(0.34, 1.56, 0.64, 1); }
```

- **Khi nhấn:** nút lún xuống 1px và co nhẹ, **rất nhanh (70ms)**. Tay bấm thì phản hồi phải tức thì, nếu không sẽ có cảm giác "lag".
- **Khi thả:** nút bật về trong 220ms theo đường cong **spring** `cubic-bezier(0.34, 1.56, 0.64, 1)`. Số `1.56` lớn hơn 1 làm nút **vượt quá vị trí cũ một chút rồi mới về**, giống lò xo, nên cảm giác "nảy".
- **Nút chỉ có icon** (đóng, phóng to...) dùng class `press-icon`: co mạnh hơn (`scale(0.88)`), vì nút nhỏ cần phản hồi rõ hơn mới cảm nhận được.
- **Nút bị vô hiệu** (`disabled`) thì không phản hồi, để không đánh lừa người dùng rằng bấm được.

### 4.2. Hoạt ảnh xuất hiện

| Tên | Ở đâu | Cảm giác |
| :--- | :--- | :--- |
| `animate-enter` | Mỗi lần chuyển trang | Nội dung trồi lên 6px + hiện dần, 240ms |
| `.stagger` | Danh sách (môn học, đề thi, lỗi sai, bài thuật toán...) | Từng dòng xuất hiện lần lượt, cách nhau 30ms |
| `dialog-in` | Mọi hộp thoại (tự áp cho `[role=dialog][aria-modal=true]`) | Phóng nhẹ từ 98% |
| `toast-in` | Thông báo nhỏ góc màn hình | Nảy lên (spring) |
| `pop` | Số thẻ đến hạn ở sidebar | Phóng to 118% rồi về **mỗi khi con số đổi** |
| `reveal` | Lật mặt sau thẻ ôn | Lật nhẹ theo trục X (3D) |

Mẹo cho `pop`: badge được đặt `key={số thẻ}`. Khi số đổi, React coi đó là phần tử mới và gắn lại nó, nên hoạt ảnh chạy lại.

### 4.3. Một lỗi thật đáng kể khi phỏng vấn

**Triệu chứng:** sau khi thêm hoạt ảnh chuyển trang, **hộp thoại và Focus Dock bị lệch vị trí** trong lúc hoạt ảnh chạy.

**Nguyên nhân:** theo chuẩn CSS, phần tử nào **có `transform`** sẽ trở thành "khung tham chiếu" cho các con `position: fixed` bên trong. Hoạt ảnh `enter` dùng `transform`, và nó **giữ nguyên transform sau khi chạy xong** (`fill-mode: both`). Vì vậy hộp thoại (fixed) bị neo vào trang chứ không vào cửa sổ.

**Cách sửa:** đổi `fill-mode` thành **`backwards`**. Hoạt ảnh chỉ áp giá trị ban đầu **trước** khi chạy; chạy xong thì **không để lại transform nào**, nên `fixed` hoạt động bình thường trở lại.

### 4.4. Tôn trọng người nhạy cảm với chuyển động

Windows có tùy chọn "Hiển thị hoạt ảnh" (tắt được). Khi tắt, trình duyệt báo `prefers-reduced-motion: reduce`. Lúc đó app rút mọi hoạt ảnh xuống 0,01ms. Đây là yêu cầu trợ năng (accessibility): có người bị chóng mặt vì chuyển động trên màn hình.

---

## 5. CI: GitHub tự kiểm tra mỗi lần push

File: [`.github/workflows/ci.yml`](../.github/workflows/ci.yml)

### CI là gì?

**Continuous Integration.** Mỗi lần push, GitHub thuê một máy Linux sạch, tải code về và chạy kiểm tra. Nếu bước nào hỏng, commit bị đánh dấu ❌ đỏ trên GitHub.

### Các bước và lý do

| Bước | Lệnh | Vì sao |
| :--- | :--- | :--- |
| 1 | `actions/checkout@v5` | Tải code về máy CI |
| 2 | `actions/setup-node@v5` (Node 24, cache npm) | Cài Node; cache giúp lần sau cài thư viện nhanh hơn |
| 3 | `npm ci` | Cài **đúng phiên bản trong `package-lock.json`**. `npm install` có thể tự nâng phiên bản, dẫn tới "máy mình chạy, máy CI hỏng" |
| 4 | `npm run typecheck` | TypeScript bắt lỗi kiểu |
| 5 | `npm test` | Chạy toàn bộ unit test (Vitest) |
| 6 | `npx vite build` | Đảm bảo bản production build được |

Hai thiết lập phụ:

- **`concurrency` + `cancel-in-progress`:** push liên tiếp thì lượt chạy cũ bị hủy, chỉ giữ lượt mới nhất. Tiết kiệm phút chạy miễn phí.
- **`permissions: contents: read`:** CI chỉ được **đọc** repo. Nguyên tắc **quyền tối thiểu**: nếu một thư viện bị chèn mã độc, nó cũng không ghi được vào repo.

### Xem kết quả ở đâu?

Vào tab **Actions** trên trang repo. Mọi lượt chạy của đợt này đều ✅ xanh.

### Nếu phỏng vấn hỏi

**"Dự án có CI không?"** Có. GitHub Actions chạy typecheck → unit test → build cho mọi push, dùng `npm ci` để tái lập đúng môi trường, quyền chỉ đọc.

---

## 6. Trang Thống kê và Readiness Score

Đường dẫn trong app: **Thống kê** (`/analytics`) ở sidebar.

### 6.1. Readiness Score: "đã sẵn sàng đi thi môn này chưa?"

File: [`src/lib/readiness.ts`](../src/lib/readiness.ts). Đây là hàm thuần, có 7 test.

```
Readiness = 0,35 × Độ phủ chương + 0,40 × Điểm thi thử (theo thời gian) + 0,25 × Độ vững thẻ ôn
```

**Ba thành phần:**

1. **Độ phủ chương** = số chương đã học ÷ tổng số chương.
   Chưa học thì chắc chắn chưa sẵn sàng, nhưng học xong cũng chưa chắc làm được bài, nên chỉ chiếm 35%.

2. **Điểm thi thử theo thời gian (40%, nặng nhất).** Làm đề là thước đo **sát nhất** với kỳ thi thật.
   - Mỗi lượt thi có **trọng số giảm dần theo tuổi**, bán rã 10 ngày: `trọng số = 0,5^(số ngày trước / 10)`.
   - Đề làm hôm nay nặng 1; cách 10 ngày nặng 0,5; cách 20 ngày nặng 0,25.
   - **Vì sao:** đề làm tuần trước nói lên trình độ *hiện tại* nhiều hơn đề làm tháng trước.
   - **Ví dụ:** lượt 1 đạt 50%, cách 12 ngày (trọng số 0,435); lượt 2 đạt 75%, cách 2 ngày (trọng số 0,871).
     Kết quả = (0,435×50 + 0,871×75) ÷ (0,435+0,871) ≈ **66,7%**.
     Trung bình thường sẽ ra 62,5%. Cách có trọng số "tin" bài gần đây hơn.

3. **Độ vững thẻ ôn (25%)** = trung bình của `min(1, khoảng ôn hiện tại ÷ 21 ngày)`.
   Thuật toán SM-2 chỉ giãn khoảng ôn khi bạn **nhớ được nhiều lần liên tiếp**. Thẻ đã giãn tới ≥ 21 ngày coi như đã nhớ lâu.

**Ví dụ tính trọn:** môn Mạng học 5/8 chương (0,625), thi thử 66,7%, giả sử thẻ vững 0,3:

```
0,35×0,625 + 0,40×0,667 + 0,25×0,3 = 0,219 + 0,267 + 0,075 = 0,561  →  56/100 ("Đang tiến bộ")
```

**Các quyết định "trung thực":**

- **Thiếu dữ liệu thì tính 0 và nói rõ** ("Chưa thi thử môn này"). Không tự bỏ thành phần đó đi để điểm trông đẹp hơn.
- **Lời khuyên cụ thể:** app tìm thành phần đang **làm mất nhiều điểm nhất**, tức `trọng số × (1 − giá trị)`, rồi khuyên đúng chỗ đó. Ví dụ: "Còn 3 chương chưa học — ưu tiên học tiếp chương mới."
- **Mức:** ≥ 75 là *Sẵn sàng*, ≥ 50 là *Đang tiến bộ*, dưới 50 là *Chưa sẵn sàng*.
- Điểm này cũng hiện trên **thẻ từng môn** ở trang Môn học. Bấm vào sẽ mở trang Thống kê.

### 6.2. Lịch học 12 tháng (heatmap)

Các file: [`studyStats.ts`](../src/features/analytics/lib/studyStats.ts) và [`StudyHeatmap.tsx`](../src/features/analytics/StudyHeatmap.tsx).

- Lưới **53 tuần × 7 ngày**, giống biểu đồ đóng góp của GitHub. Ô càng đậm là ngày đó học càng lâu. Các ngưỡng: 25 / 50 / 100 phút.
- **Chỉ dùng một màu (primary) đậm dần.** Dữ liệu "nhiều/ít" là dữ liệu tuần tự, dùng nhiều màu sẽ khiến mắt hiểu nhầm là các nhóm khác nhau.
- **Bẫy múi giờ:** ngày được tính theo **giờ địa phương** (`dayKey`), không dùng `toISOString()`.
  ISO là giờ UTC. Ở Việt Nam (UTC+7), phiên học lúc 6 giờ sáng sẽ bị tính sang **ngày hôm trước**.
- Tuần bắt đầu từ **thứ Hai** (kiểu Việt Nam), không phải Chủ nhật (kiểu Mỹ).
- **Một tooltip dùng chung** + "event delegation": chỉ một bộ lắng nghe trên khung lưới. Không gắn 371 bộ lắng nghe cho 371 ô.
- **Trợ năng:** có bảng ẩn (`sr-only`) tổng số phút theo tháng, để trình đọc màn hình đọc được. Một lưới màu thì người khiếm thị không "nhìn" được.

### 6.3. Các ô thông tin khác

| Ô | Nội dung |
| :--- | :--- |
| **Chuỗi hiện tại / dài nhất** | Số ngày liên tiếp có học |
| **Tuần này** | Phút học, thẻ đã ôn, lượt thi, lỗi sai mới, bài AC — **so với tuần trước** (↑/↓ %) |
| **Thẻ đến hạn 7 ngày tới** | Biểu đồ cột, để biết trước ngày nào sẽ nặng |
| **Điểm yếu cần xử lý** | Chương có tỷ lệ sai cao nhất qua các lượt thi + lỗi sai chưa khắc phục |

### 6.4. Dữ liệu mẫu cho Demo

Trước đây Demo không có lịch sử học, nên trang Thống kê sẽ trống trơn. File [`demoHistory.ts`](../src/repositories/guest/demoHistory.ts) sinh dữ liệu như sau:

- Khoảng **4 tháng phiên tập trung** và **2 lượt thi thử**, tính **tương đối theo ngày mở Demo**, nên lúc nào cũng trông "gần đây".
- Dùng bộ sinh số ngẫu nhiên **có seed** (`mulberry32`): cùng ngày thì cùng dữ liệu, nên test lặp lại được.
- Có cố ý một quãng nghỉ khoảng 9 ngày, để chuỗi ngày học trông thật (người thật không học liên tục 120 ngày).
- Máy đã dùng Demo từ trước nhận dữ liệu này qua **seed bổ sung `history-v1`**: chỉ **thêm**, không xóa dữ liệu bạn đã nhập.

---

## 7. Đồ thị tri thức (Knowledge Graph)

Đường dẫn: **Đồ thị tri thức** (`/graph`) ở sidebar, hoặc `Ctrl+K` → gõ "do thi".

### 7.1. Nó cho bạn thấy gì?

| Nút | Hình dạng |
| :--- | :--- |
| Môn học | Chấm lớn, màu của môn |
| Ghi chú | Chấm nhỏ cùng màu môn — càng nhiều liên kết càng to |
| "Ghi chú chưa viết" | Vòng tròn nét đứt. Bạn đã viết `[[Quy hoạch động trên DAG]]` nhưng ghi chú đó chưa tồn tại → **bấm để tạo ngay** |
| Lỗi sai | Hình thoi đỏ, nối vào ghi chú liên quan |

**Ý nghĩa với việc học:**

- Thấy được **liên kết chéo môn**, ví dụ Dijkstra (Giải thuật) ↔ OSPF (Mạng máy tính): OSPF dùng chính Dijkstra để tìm đường.
- Thấy ghi chú **mồ côi** (không nối với gì), để nối thêm.
- Thấy chủ đề **được nhắc tới nhưng chưa viết**, để biết nên học gì tiếp.

**Thao tác:**

- Kéo nền để di chuyển; lăn chuột để phóng to **quanh con trỏ**.
- Rê chuột vào một nút: nút đó và các nút kề sáng lên, phần còn lại mờ đi.
- Bấm ghi chú → mở trong Split Reader. Bấm lỗi sai → Kho lỗi sai, **tìm sẵn đúng lỗi đó**.
- Lọc theo môn. Bật/tắt lỗi sai và ghi chú chưa viết.
- Dùng được bằng bàn phím: `Tab` tới từng nút, `Enter` để mở.

Để đồ thị có ý nghĩa, mình thêm **9 ghi chú mẫu** liên kết chéo nhau (IPv4/CIDR, VLSM, TCP, biểu diễn đồ thị, BFS/DFS, Heap, xác suất có điều kiện, Bayes, IELTS Writing). Máy cũ nhận qua seed bổ sung `notes-v1`.

### 7.2. Kiến trúc: 3 lớp tách bạch

```
Dữ liệu (môn, ghi chú, lỗi sai)
   │  buildKnowledgeGraph()   ← hàm thuần, 7 test        [graphModel.ts]
   ▼
Nút + cạnh
   │  forceLayout()           ← hàm thuần, 4 test, chạy trong Web Worker   [forceLayout.ts, graph.worker.ts]
   ▼
Toạ độ (x, y) từng nút
   │  <GraphCanvas/>          ← chỉ vẽ SVG + xử lý chuột/bàn phím   [GraphCanvas.tsx]
   ▼
Màn hình
```

**Vì sao tách như vậy?** Logic (dựng đồ thị, tính bố cục) **không dính React**, nên viết unit test dễ, và đem vào Web Worker được. Đây cũng là quy tắc trong `CLAUDE.md`: "tách Logic thuần khỏi UI".

### 7.3. Dựng đồ thị: `graphModel.ts`

- **Khóa nút có tiền tố** `s:` (môn), `n:` (ghi chú), `g:` (chưa viết), `m:` (lỗi sai). Mục đích: id của các loại khác nhau không bao giờ đụng nhau.
- **So khớp liên kết bằng tiêu đề đã bỏ dấu và viết thường** (`normalizeVi`). Viết `[[dinh ly bayes]]` vẫn trỏ đúng "Định lý Bayes", vì người học hay gõ không dấu cho nhanh.
- **Cạnh vô hướng không trùng:** A trỏ B và B trỏ A chỉ tạo **một** cạnh. Khóa cạnh là cặp id đã sắp thứ tự.
- **Lỗi sai nối với ghi chú** khi một **tag của ghi chú xuất hiện trong tên chương của lỗi**. Ví dụ chương "IPv4 & VLSM" khớp ghi chú có tag `vlsm`. Hai điều kiện đi kèm:
  - **Chỉ trong cùng môn**, để tag `graph` của môn Giải thuật không nối nhầm sang môn khác.
  - Không khớp ghi chú nào thì lỗi gắn vào môn, để không "trôi nổi" một mình.
- **Lọc theo môn** vẫn giữ các nút **môn khác có liên kết trực tiếp**. Liên kết chéo môn là điều thú vị nhất của đồ thị, lọc mất thì phí.

### 7.4. Bố cục bằng "lực": `forceLayout.ts`

Làm sao xếp 20, hay 500, nút cho đẹp mà **không cần tự đặt tay**? Mình dùng thuật toán **Fruchterman–Reingold (1991)**, tự viết khoảng 100 dòng thay vì kéo thư viện d3-force (khoảng 40 KB).

Hình dung mỗi nút là **một hạt mang điện**, mỗi cạnh là **một lò xo**:

| Lực | Công thức | Tác dụng |
| :--- | :--- | :--- |
| Đẩy (mọi cặp nút) | `k² / d` | Nút gần nhau đẩy rất mạnh, nên không chồng lên nhau |
| Kéo (mỗi cạnh) | `d² / k` | Ghi chú liên quan bị kéo lại gần nhau |
| Hút về tâm | tỉ lệ với khoảng cách tới tâm | Các cụm rời không trôi khỏi khung |

Trong đó `d` là khoảng cách giữa hai nút, còn `k = √(diện tích / số nút)` là "khoảng cách lý tưởng".

**Vòng lặp (300 lần):**

1. Cộng mọi lực, tính hướng di chuyển cho từng nút.
2. Dịch mỗi nút theo hướng đó, nhưng **không quá "nhiệt độ" hiện tại**.
3. Giảm nhiệt độ một chút.

Nhiệt độ cao lúc đầu cho phép nút **chạy xa để thoát khỏi thế xếp xấu**; nhiệt độ thấp lúc cuối chỉ **tinh chỉnh**. Ý tưởng mượn từ luyện kim (simulated annealing).

**Tinh chỉnh dựa trên ảnh chụp thật.** Bản đầu tiên đẩy hai cụm IELTS và Xác suất ra tận góc khung, cụm chính bị co nhỏ, chữ khó đọc. Lý do: lực đẩy `k²/d` tác dụng ở **mọi khoảng cách**. Mình sửa hai chỗ:

- Chỉ đẩy khi hai nút **cách nhau dưới 3k**. Đây là biến thể phổ biến của thuật toán.
- Tăng lực hút về tâm.

Chạy lại thì các cụm cân đối. Sau đó mình chỉnh thêm cỡ chữ cho dễ đọc.

**Vị trí ban đầu lấy từ bộ sinh ngẫu nhiên có seed cố định**, nên **cùng dữ liệu cho cùng một hình**. Đồ thị không "nhảy" mỗi lần mở trang, và test được (test "cùng seed thì cùng bố cục"). Hàm `mulberry32` được chuyển sang [`src/lib/random.ts`](../src/lib/random.ts) để dữ liệu Demo và đồ thị dùng chung.

### 7.5. Vì sao chạy trong Web Worker?

- Mỗi vòng lặp so **mọi cặp nút**: O(n²). Với 500 ghi chú thì khoảng 125.000 cặp × 300 vòng, tức **hàng chục triệu phép tính**.
- Chạy trên luồng chính (Main Thread) thì trang **đơ** trong lúc tính, và âm thanh Focus Dock có thể bị rè. `CLAUDE.md` cấm điều này.
- Web Worker là một **luồng riêng**:
  - [`graph.worker.ts`](../src/features/graph/graph.worker.ts) nhận số nút và danh sách cạnh **dạng chỉ số** (mảng số gửi qua luồng nhanh hơn chuỗi), tính xong trả về tọa độ.
  - [`layoutClient.ts`](../src/features/graph/lib/layoutClient.ts) bọc worker thành Promise.
  - Nếu worker lỗi, client **tự tính trên luồng chính** để không bao giờ trắng màn hình.
- [`useGraphLayout.ts`](../src/features/graph/useGraphLayout.ts) tạo **chữ ký cấu trúc** (danh sách nút + cạnh). Chỉ tính lại khi cấu trúc đổi. Sửa *nội dung* ghi chú thì đồ thị đứng yên. Trong lúc tính hình mới, hình cũ vẫn được giữ trên màn hình.

### 7.6. Vẽ và tương tác: `GraphCanvas.tsx`

**Chọn SVG thay vì Canvas:**

- Sắc nét khi phóng to.
- Mỗi nút là một phần tử thật, nên `Tab` tới được, có `aria-label` cho trình đọc màn hình, và CSS `:hover` dùng được.
- Với vài trăm nút, SVG thừa sức. Hàng chục nghìn nút mới cần Canvas/WebGL.

**Phóng to quanh con trỏ** (giống Google Maps). Toán học đằng sau:

- Điểm dưới con trỏ có tọa độ "thế giới" là `w = (p − x) / k`, với `p` là vị trí con trỏ, `x` là độ dịch, `k` là mức zoom.
- Muốn điểm đó **đứng yên** sau khi zoom sang `k'` thì `p = x' + w·k'`.
- Suy ra **`x' = p − (p − x)·k'/k`**.

**Hai bẫy đã gặp:**

1. **Lăn chuột cuộn luôn cả trang.** `onWheel` của React là bộ lắng nghe "passive", không gọi `preventDefault()` được. Cách sửa: gắn bộ lắng nghe thủ công với `{ passive: false }`.
2. **Phóng to nút khi rê chuột thì hình thoi lỗi sai mất góc xoay.** Thuộc tính CSS `transform` **ghi đè** thuộc tính `transform="rotate(45)"` của SVG. Cách sửa: bọc hình trong một `<g>` riêng và áp hiệu ứng lên `<g>` đó.

**Chữ trên nút có viền cùng màu nền** (`paint-order: stroke`), nên vẫn đọc được khi đè lên đường nối.

**Hiệu ứng:** rê chuột thì chấm phóng nhẹ (spring), nhấn thì co lại. Cùng phong cách với nút bấm ở phần 4.

---

## 8. Sao lưu / khôi phục dữ liệu Demo

Nút **"Sao lưu"** nằm trên thanh *Demo Mode* ở đầu trang.

### Vì sao cần?

Ở Demo/Guest Mode, mọi dữ liệu chỉ nằm trong **IndexedDB của một trình duyệt**. Nếu bạn dùng Demo như dữ liệu thật thì chỉ cần:

- "Xóa dữ liệu duyệt web", hoặc
- đổi máy, hoặc
- cài lại Windows

là **mất hết**. Một file JSON sao lưu giải quyết chuyện này. Sau này nó còn là đường chuyển dữ liệu từ Demo lên Cloud.

### Cách hoạt động

**Định dạng file** ([`backupFormat.ts`](../src/lib/backup/backupFormat.ts)):

```json
{ "format": "studyos-backup", "version": 1, "exportedAt": "...", "appVersion": "0.4.0",
  "data": { "profile": ..., "subjects": [...], "notes": [...], "cards": [...], ... } }
```

- `format` và `version` cho phép **nhận ra file** và **nâng cấp định dạng** sau này. File của phiên bản mới hơn sẽ bị từ chối kèm lời nhắc cập nhật app.
- File PDF **không** nằm trong bản sao lưu: nặng, và bạn vẫn còn file gốc.

**Kiểm tra bằng Zod rất kỹ.** File đến từ bên ngoài, có thể bị sửa tay, hỏng, hoặc là file của app khác.

- Mọi bảng dùng lại **đúng schema Zod** mà app đang dùng: `SubjectSchema`, `NoteSchema`...
- Có kiểm tra tham chiếu: lượt thi phải trỏ tới bộ đề có trong file.
- Lỗi được báo bằng tiếng Việt **kèm vị trí**, ví dụ: *File sao lưu bị lỗi ở "data.subjects.0.colorHex"...*
- Ghi dữ liệu sai hình dạng vào IndexedDB sẽ làm app hỏng ở một chỗ khác, rất khó lần ra. Vì vậy phải chặn ngay ở cửa vào.

**Khôi phục an toàn** ([`guestBackup.ts`](../src/repositories/guest/guestBackup.ts)):

- **Một transaction duy nhất**: xóa mọi bảng rồi ghi lại. Nếu có lỗi giữa chừng, IndexedDB **tự hoàn tác**, nên không bao giờ rơi vào trạng thái "nửa cũ nửa mới". Đây chính là tính **Atomicity** trong ACID.
- Sau khi khôi phục, app ghi các mốc "đã seed". Lần mở sau, dữ liệu Demo gốc **không nạp đè** lên dữ liệu vừa khôi phục. Có test cho cả trường hợp **máy mới chưa từng mở Demo**.

**Giao diện:**

- Thấy ngay số lượng dữ liệu hiện có.
- Bấm **"Tải file .json"** để lưu.
- **Khôi phục là thao tác phá hủy**, nên app luôn **cho xem trước** nội dung file (ngày sao lưu, số môn, ghi chú...) rồi mới hiện nút đỏ "Thay thế dữ liệu hiện tại".

---

## 9. Mình đã kiểm tra mọi thứ như thế nào

Ba lớp kiểm tra cho mỗi tính năng:

1. **Unit test (Vitest)**: **314 test trong 38 file**, tất cả pass. Test mới của đợt này:

   | File test | Kiểm tra gì | Số test |
   | :--- | :--- | ---: |
   | `theme.test.ts` | Đọc lựa chọn giao diện, theo hệ thống, vòng chuyển | 3 |
   | `readiness.test.ts` | Công thức, bán rã thời gian, thiếu dữ liệu, lời khuyên | 7 |
   | `studyStats.test.ts` | Ngày theo giờ địa phương, heatmap, chuỗi ngày, dự báo thẻ | 6 |
   | `demoHistory.test.ts` | Dữ liệu mẫu ổn định, có quãng nghỉ, lượt thi chấm đúng | 3 |
   | `graphModel.test.ts` | Liên kết bỏ dấu, ghi chú chưa viết, lỗi sai cùng môn, mồ côi, lọc | 7 |
   | `forceLayout.test.ts` | Cùng seed cùng hình, nằm trong khung, nút nối gần hơn, biên | 4 |
   | `backup.test.ts` | File hỏng/lạ/mới hơn, vòng xuất→sửa→khôi phục, không bị seed đè | 8 |
   | `demoSeed.test.ts` (thêm) | `wikiLinks` của ghi chú mẫu khớp nội dung | +1 |
   | `localGuestRepository.test.ts` (thêm) | Seed bổ sung `notes-v1` không ghi đè ghi chú đã sửa | +1 |

2. **Smoke test trên trình duyệt thật.** Mình viết script điều khiển **Microsoft Edge chạy ngầm** (headless, qua Chrome DevTools Protocol). Script bấm nút, gõ phím, chụp màn hình y như người dùng:
   - **Giao diện:** theo hệ điều hành, chọn tay rồi tải lại vẫn giữ, chụp cả hai chế độ để soi màu.
   - **Thống kê:** 368 ô heatmap, tooltip đúng ngày/giờ, Readiness hiện cho 4 môn.
   - **Đồ thị:** 19 nút / 28 cạnh, không có tọa độ lỗi (`NaN`); rê chuột làm mờ 13 nút không liên quan; zoom; lọc môn Xác suất còn đúng 3 nút; bấm ghi chú mở Reader; bấm "chưa viết" tạo ghi chú mới; bấm lỗi sai mở Kho lỗi sai với đúng 1 kết quả.
   - **Sao lưu:** tải file → xóa ghi chú và lỗi sai trong IndexedDB → khôi phục từ file → đủ lại 11 ghi chú, 2 lỗi sai; file hỏng bị chặn kèm thông báo.
   - **0 lỗi console** ở mọi lượt.

3. **CI trên GitHub** chạy lại typecheck + test + build cho mỗi commit. Tất cả ✅.

---

## 10. Danh sách commit của đợt này

| Commit | Nội dung |
| :--- | :--- |
| `dc19d16` | Giao diện Graphite Sáng/Tối, hiệu ứng nhấn/thả, hoạt ảnh, gỡ chi tiết "AI" |
| `97e4d7e` | CI GitHub Actions |
| `0be3f33` | Thống kê: Readiness Score, heatmap 12 tháng, tổng kết tuần, dự báo thẻ, điểm yếu |
| `75a010a` | Đồ thị tri thức (Knowledge Graph) |
| `b18ac70` | Sao lưu / khôi phục dữ liệu Demo |
| *(commit tài liệu)* | File này + cập nhật `PROGRESS.md`, `07_CURRENT_STATE.md`, phiên bản `0.4.0` |

---

## 11. Bạn cần làm gì tiếp

**Không có việc bắt buộc.** Nên làm khi rảnh:

1. **Xem thử toàn bộ:** `npm run app` → mở <http://localhost:4173> → **Trải nghiệm Demo**. Đi lần lượt các trang:
   - Môn học → Thống kê → Đồ thị tri thức.
   - Đổi Sáng/Tối ở góc dưới sidebar.
   - Thử nút **Sao lưu**.

   Nếu đã từng mở Demo trước đây, dữ liệu mẫu mới **tự được thêm vào**, không mất gì của bạn.
2. **Ghi lại chỗ chưa ưng** (màu, chữ, vị trí nút, tính năng thừa/thiếu) rồi gửi mình một lượt. Mình sửa theo đợt.
3. **Supabase** (để bật Cloud Mode, đồng bộ Codeforces qua server, Google Drive): vẫn hoãn được tới trước Chặng 4. Hướng dẫn chi tiết nằm trong [`_BLUEPRINT/07_CURRENT_STATE.md`](../_BLUEPRINT/07_CURRENT_STATE.md), mục "Nhiệm vụ tiếp theo".

**Cập nhật 04/12:** Tour 30 giây, ảnh "Tổng kết tuần", Playwright E2E và README đều đã xong. Xem **Phần 2** ngay bên dưới.

---

# Phần 2 — Đợt 04/12/2026: GitHub Dark Dimmed + hoàn tất Chặng 5 phần cục bộ

12. [Đổi sang bảng màu GitHub Dark Dimmed](#12-đổi-sang-bảng-màu-github-dark-dimmed)
13. [Recruiter Tour 30 giây](#13-recruiter-tour-30-giây)
14. [Ảnh "Tổng kết tuần" (PNG)](#14-ảnh-tổng-kết-tuần-png)
15. [Playwright E2E — test như người dùng thật](#15-playwright-e2e--test-như-người-dùng-thật)
16. [Các lỗi thật gặp trong đợt này](#16-các-lỗi-thật-gặp-trong-đợt-này)
17. [Commit của đợt 2](#17-commit-của-đợt-2)

## 12. Đổi sang bảng màu GitHub Dark Dimmed

**Đã làm:** chế độ Tối dùng đúng bảng *GitHub Dark Dimmed*, chế độ Sáng dùng *GitHub Light*.

| Vai trò | Tối (Dark Dimmed) | Sáng (Light) |
| :--- | :--- | :--- |
| Nền | `#22272e` | `#ffffff` |
| Thẻ | `#2d333b` | `#f6f8fa` |
| Viền | `#444c56` | `#d1d9e0` |
| Chữ | `#adbac7` | `#1f2328` |
| Màu nhấn | `#539bf5` | `#0969da` |

**Thế nào:**

- Chỉ sửa khối biến trong [`src/index.css`](../src/index.css) (khoảng 40 dòng).
- Sửa thêm màu thanh tiêu đề PWA (`theme-color` trong `index.html`, `vite.config.ts`, `lib/theme.ts`).
- Vẽ lại favicon theo màu mới, sinh lại bộ icon PWA (`npm run generate-pwa-assets`), rồi chụp lại toàn bộ ảnh trong README.

**Tại sao nhanh như vậy:** nhờ hệ "biến theo vai trò" ở phần 2. Component chỉ biết `bg-card`, `text-primary`..., không biết mã màu, nên đổi cả bảng màu **không phải sửa component nào**.

> **Nếu phỏng vấn hỏi** *"Muốn đổi theme cho cả app thì tốn bao lâu?"*: "Vài phút. Màu được tách thành semantic tokens; component chỉ tham chiếu vai trò. Lần đổi sang GitHub Dark Dimmed chỉ chạm 1 file CSS và 3 chỗ `theme-color`."

## 13. Recruiter Tour 30 giây

### Nó làm gì?

Khi vào Demo, góc phải dưới có một thẻ nhỏ dẫn người xem qua **4 điểm nhấn kỹ thuật**:

1. **Tìm kiếm không dấu:** `Ctrl + K`, gõ "mang may tinh" vẫn ra *Mạng máy tính*.
2. **Focus Dock bất tử:** bật đồng hồ hoặc âm thanh rồi chuyển trang.
3. **Split Reader:** ghi chú Markdown/LaTeX với liên kết `[[wiki]]`.
4. **Đồ thị tri thức & Thống kê.**

- Mỗi bước có nút **"Làm giúp tôi"** cho người vội.
- Xong cả 4 bước, thẻ báo "Xong trong X giây" kèm nút **Xem mã nguồn** (link GitHub).
- Thẻ thu nhỏ được, tắt được, và mở lại bằng nút **Tour 30 giây** trên thanh Demo.

### Điểm thiết kế quan trọng: tour **tự nhận biết**, không bắt bấm "Tiếp"

Tour kiểu thường là chuỗi popup "Tiếp → Tiếp → Xong", người xem bấm qua mà không thử gì. Ở đây mỗi bước tự đánh dấu xong khi app nhận được **tín hiệu** tương ứng:

| Tín hiệu | Lấy từ đâu | Hoàn thành bước |
| :--- | :--- | :--- |
| Gõ ≥ 3 ký tự trong `Ctrl + K` | `paletteStore.lastQuery` | Tìm kiếm |
| Bật âm thanh **hoặc** đồng hồ chạy | `focusStore` | Focus Dock |
| Đường dẫn `/reader` | `useLocation()` | Split Reader |
| Đường dẫn `/graph` hoặc `/analytics` | `useLocation()` | Đồ thị & Thống kê |

Làm theo **thứ tự nào cũng được**: bước hiện tại luôn là bước đầu tiên chưa xong.

### Kiến trúc (3 file)

- [`demo-tour/lib/tour.ts`](../src/features/demo-tour/lib/tour.ts): **logic thuần**.
  - `stepForSignal`: tín hiệu nào ứng với bước nào.
  - `applySignal`: áp một tín hiệu vào trạng thái.
  - `currentStep`, `parseTourState` (Zod).
  - Không dính React, nên có **8 unit test** ([`recruiterTour.test.ts`](../tests/unit/recruiterTour.test.ts)).
- [`demo-tour/tourStore.ts`](../src/features/demo-tour/tourStore.ts): store **Zustand**, chỉ ghi `localStorage` khi trạng thái **thật sự đổi**.
- [`demo-tour/RecruiterTour.tsx`](../src/features/demo-tour/RecruiterTour.tsx): giao diện + hook `useTourSignals` lắng nghe tín hiệu.

**Một chi tiết hiệu năng nhỏ:** `applySignal` trả về **chính object cũ** khi không có gì thay đổi, ví dụ khi gõ thêm chữ sau khi bước tìm kiếm đã xong. Store so sánh `next === current` thì bỏ qua: không ghi `localStorage`, không re-render với mỗi phím gõ.

**Thay đổi phụ:**

- Bảng lệnh `Ctrl + K` trước giữ trạng thái mở/đóng trong `useState` của chính nó, nên nơi khác không mở được.
- Mình chuyển nó sang store nhỏ [`paletteStore.ts`](../src/features/command-palette/paletteStore.ts) có `openWith(query)`, nhờ vậy tour mở được bảng lệnh với sẵn chữ "mang may tinh".
- Dòng "Ctrl K mở bảng lệnh" ở sidebar giờ cũng bấm được.

> **Nếu phỏng vấn hỏi** *"Sao không dùng thư viện tour như react-joyride?"*: "Thư viện tour chỉ trỏ vào phần tử rồi bắt bấm Tiếp. Tôi muốn tour xác nhận người xem đã *thật sự làm* thao tác, nên mô hình hóa nó thành máy trạng thái nhỏ nhận tín hiệu từ các store sẵn có. Logic thuần nên test được, và không thêm phụ thuộc."

## 14. Ảnh "Tổng kết tuần" (PNG)

### Nó làm gì?

Trang **Thống kê** → nút **Ảnh tổng kết tuần** (hoặc `Ctrl + K` → "tong ket tuan"). Hộp thoại hiện ảnh 1200×675 gồm:

- Tổng giờ tập trung, kèm % so với tuần trước.
- Biểu đồ cột 7 ngày.
- Môn học nhiều nhất, kèm % thời gian.
- **Khung 2 giờ học hiệu quả nhất** trong ngày.
- Số ngày có học trong tuần.
- Thẻ đã ôn, đề thi thử, lỗi sai mới, bài thuật toán AC.

Chọn **Tuần này / Tuần trước**, nền **Tối / Sáng**, rồi **Tải PNG** hoặc **Chép ảnh** (dán thẳng vào Messenger, Discord, LinkedIn).

### Vì sao tự vẽ bằng Canvas thay vì "chụp màn hình" HTML?

Cách phổ biến là dùng thư viện `html2canvas` chụp một khối HTML. Mình không chọn cách đó vì:

1. Thư viện nặng khoảng 45 KB và hay vẽ sai biến CSS, màu `oklch`, font hệ thống.
2. Ảnh chụp **phụ thuộc kích thước cửa sổ** của người dùng, nên mỗi máy ra một kiểu.
3. Tự vẽ bằng **Canvas 2D** thì ảnh luôn đúng 1200×675 (16:9 vừa khung bài đăng), vẽ ở **scale 2** nên nét trên màn hình độ phân giải cao, và không thêm thư viện.

### Tách "tính" và "vẽ"

- [`analytics/lib/wrapupCard.ts`](../src/features/analytics/lib/wrapupCard.ts) là **hàm thuần**: nhận dữ liệu và `now`, trả về object `WrapupCard`.
  - Ví dụ `peakHours`: cộng phút học theo giờ bắt đầu phiên vào 24 ô, rồi trượt một cửa sổ rộng 2 giờ để tìm khung có tổng lớn nhất (hòa thì lấy khung sớm hơn).
  - Có **8 unit test** ([`wrapupCard.test.ts`](../tests/unit/wrapupCard.test.ts)).
- [`analytics/lib/drawWrapup.ts`](../src/features/analytics/lib/drawWrapup.ts) chỉ **vẽ** object đó.
  - Bảng màu của ảnh dùng đúng mã GitHub Dark Dimmed / Light, vì Canvas không đọc được biến CSS của chế độ *khác* với chế độ đang bật.
- `fitText` cắt tên môn quá dài và thêm "…" bằng **tìm kiếm nhị phân** trên độ dài chuỗi.
  - Hàm đo chữ được **truyền vào**: `ctx.measureText` trong app, hàm giả "mỗi ký tự 10px" trong test. Nhờ vậy test được mà không cần Canvas thật.

**Một quyết định sản phẩm:**

- Ban đầu ảnh có ô "Chuỗi ngày học". Giữa tuần, nếu hôm nay và hôm qua chưa học thì ô này hiện "0 ngày", trông như thất bại và mâu thuẫn với chip "12 ngày liên tiếp" ở trang Môn học.
- Mình đổi thành **"Số ngày có học: 2/7"**: đúng nghĩa *tổng kết tuần* và không bao giờ mâu thuẫn.

## 15. Playwright E2E — test như người dùng thật

### Unit test chưa đủ sao?

- Unit test kiểm tra **từng hàm** đúng.
- E2E kiểm tra **cả app ghép lại** chạy đúng trong trình duyệt thật: router, IndexedDB, Web Worker, lazy chunk...
- Có những lỗi chỉ xuất hiện khi mọi thứ ghép với nhau.

### 3 luồng (đúng như lộ trình Chặng 5)

| File | Luồng |
| :--- | :--- |
| [`guest-tour.spec.ts`](../tests/e2e/guest-tour.spec.ts) | Vào Demo không tài khoản → tự gõ `Ctrl + K` không dấu → đi hết Tour → tải lại trang vẫn "đã xong" |
| [`exam-submission.spec.ts`](../tests/e2e/exam-submission.spec.ts) | Làm đề, **cố tình chọn sai** câu chia mạng con (/25 thay vì /26) → nộp → câu sai **tự xuất hiện** trong Kho lỗi sai |
| [`focus-dock-navigation.spec.ts`](../tests/e2e/focus-dock-navigation.spec.ts) | Bật Pomodoro + âm thanh → chuyển 4 trang → đồng hồ **chỉ giảm, không bao giờ về 25:00**, âm thanh vẫn bật |

Mỗi test còn bắt **mọi lỗi JavaScript** (`pageerror`) và yêu cầu danh sách lỗi rỗng.

### Cấu hình ([`playwright.config.ts`](../playwright.config.ts))

- Chạy trên **bản build production** (`vite preview`), không phải dev server, để bắt cả lỗi chỉ có sau khi đóng gói.
- **Trên máy bạn:** dùng **Edge có sẵn** (`channel: 'msedge'`), không phải tải thêm trình duyệt khoảng 150 MB. Lệnh: `npm run e2e`.
- **Trên CI:** job `e2e` riêng, chạy song song với job kiểm tra.
  - Job cài Chromium, build, rồi chạy test.
  - Nếu hỏng thì **tải lên báo cáo HTML + trace** (ghi lại từng bước, DOM, mạng) để mở ra xem test hỏng ở đâu.
- Mỗi test là một **browser context mới** (IndexedDB trống), giống hệt nhà tuyển dụng lần đầu mở link.
- Đã chạy lặp mỗi test 3 lần (`--repeat-each=3`): 9/9 pass, không chập chờn. Trên GitHub: 3/3 pass ở lần chạy đầu.

### E2E tìm ra một chỗ UX đáng sửa

- Câu tự luận **bỏ trống** chỉ có thể chấm "Chưa đúng" (nút "Đúng" bị khóa), vậy mà người dùng vẫn phải tự bấm thì mới xem được kết quả.
- Giờ app **tự chấm sẵn** những câu này ([`SelfGradeStep.tsx`](../src/features/exam/SelfGradeStep.tsx)).

> **Nếu phỏng vấn hỏi** *"Test E2E của bạn có chập chờn không?"*: "Tôi dùng locator theo vai trò trợ năng (`getByRole`) thay vì class CSS, dùng `expect.poll` thay vì `sleep` cố định, và mỗi test có trạng thái sạch. Tôi chạy lặp 3 lần trước khi đưa lên CI."

## 16. Các lỗi thật gặp trong đợt này

1. **`canvas.toBlob()` trả về `undefined`.**
   - Code đầu tiên viết `canvas?.toBlob(cb) ?? reject(...)` với ý "không có canvas thì báo lỗi".
   - Nhưng `toBlob` *luôn* trả `undefined` (kết quả đến qua callback), nên vế `?? reject` **luôn chạy** và nút "Tải PNG" hỏng hoàn toàn.
   - Smoke test bắt được ngay lần chạy đầu. Cách sửa: kiểm tra `if (!canvas)` riêng rồi mới gọi `toBlob`.
   - **Bài học:** đừng dùng `??` để bắt lỗi với API kiểu callback.
2. **Vitest báo 38/38 file lỗi** ("Cannot read properties of undefined (reading 'config')") dù code không đổi.
   - Nguyên nhân: thư mục hiện tại là `d:\...` (chữ thường) trong khi Node resolve ra `D:\...`.
   - Trên Windows, hai đường dẫn chỉ khác hoa/thường bị coi là **hai module khác nhau**, nên vitest nạp hai bản runner.
   - Cách sửa: `cd /d/StudyOS/StudyOS` (ra `D:\`). Đây là lỗi môi trường, không phải lỗi code; CI chạy Linux nên không gặp.
3. **Test E2E dùng sai selector** (lỗi ở test, không phải ở app):
   - Tên ghi chú vừa nằm trong `<option>` ẩn vừa nằm trong ô `<input>`, mà `getByText` không đọc giá trị của input. Mình đổi sang kiểm tra nội dung ghi chú.
   - Nút tự chấm dùng `role="radio"` (đúng chuẩn trợ năng cho lựa chọn một trong hai), nên tìm theo `button` không thấy.
4. **Ảnh "0 ngày":** xem quyết định sản phẩm ở mục 14.

**Về `npm audit`:** hiện có vài cảnh báo mức *moderate* trong `glob`/`minimatch`, do `vite-plugin-pwa` → `workbox-build` kéo theo.

- Đây là công cụ **chỉ chạy lúc build**, không nằm trong app gửi tới người dùng.
- Cách "sửa" npm gợi ý là hạ `vite-plugin-pwa` xuống bản cũ có thay đổi phá vỡ, nên mình **không** làm. Chờ workbox cập nhật.

## 17. Commit của đợt 2

| Commit | Nội dung |
| :--- | :--- |
| `ff55916` | Đổi bảng màu sang GitHub Dark Dimmed + GitHub Light |
| `c7c9f94` | Favicon, ảnh chụp và tài liệu theo bảng màu mới |
| `f105512` | Recruiter Tour 30 giây |
| `8455213` | Ảnh Tổng kết tuần (PNG, Canvas 2D) |
| `f4ecb95` | Playwright E2E 3 luồng + job `e2e` trên CI; tự chấm câu tự luận bỏ trống |
| *(commit tài liệu)* | Phần 2 của file này, `PROGRESS.md`, `07_CURRENT_STATE.md`, README, phiên bản `0.5.0` |


---

# Phần 3 — Đợt 04/12/2026 (tiếp): hoàn tất Chặng 5 + kiểm tra hồi quy toàn bộ

18. [Bản đồ điểm yếu, Báo cáo học kỳ, Bảng nháp](#18-bản-đồ-điểm-yếu-báo-cáo-học-kỳ-bảng-nháp)
19. [Lint bằng Oxlint (và vì sao không phải ESLint)](#19-lint-bằng-oxlint-và-vì-sao-không-phải-eslint)
20. [Error Boundary + Sentry opt-in](#20-error-boundary--sentry-opt-in)
21. [Kiểm tra lại các tính năng cũ: 12 luồng E2E mới](#21-kiểm-tra-lại-các-tính-năng-cũ-12-luồng-e2e-mới)
22. [Làm lần tải đầu nhẹ hơn (có số đo)](#22-làm-lần-tải-đầu-nhẹ-hơn-có-số-đo)
23. [Benchmark tái lập được](#23-benchmark-tái-lập-được)
24. [Sẵn sàng đưa lên mạng + tài liệu việc cần làm](#24-sẵn-sàng-đưa-lên-mạng--tài-liệu-việc-cần-làm)
25. [Lỗi thật gặp trong đợt này + commit](#25-lỗi-thật-gặp-trong-đợt-này--commit)

## 18. Bản đồ điểm yếu, Báo cáo học kỳ, Bảng nháp

Ba tính năng cuối của Chặng 5. Cả ba đều theo cùng một khuôn: **logic thuần trong `lib/` có unit test**, còn component chỉ hiển thị.

**Bản đồ điểm yếu (radar, trang Thống kê).**
- Mỗi môn một trục, 3 lớp: độ phủ chương, điểm thi thử, độ vững thẻ SM-2 (đúng 3 thành phần của Readiness Score).
- Vẽ bằng SVG thuần (`radar.ts`: tọa độ cực → đa giác), không thêm thư viện biểu đồ.
- Trục sắp theo **mã môn**, không theo điểm. Nếu sắp theo điểm thì mỗi lần điểm đổi, hình xoay lung tung, người xem không so được với tuần trước.

**Báo cáo học kỳ (`/report`) → PDF.**
- Không dùng jsPDF. Trang báo cáo là HTML bình thường, nút "Xuất PDF" gọi `window.print()`, còn khối `@media print` trong `index.css` lo khổ A4, lề, chống cắt ngang khối.
- **Tại sao:** trình duyệt vốn in PDF rất tốt (chữ chọn được, tiếng Việt chuẩn, nét vector), lại không thêm 300 KB thư viện.
- Bẫy gặp phải: đang ở giao diện Tối mà in thì lề trang bị đen, vì `theme.ts` đặt `color-scheme: dark` **inline** trên `<html>`, đè lên CSS in. Phải dùng `!important` trong `@media print`.

**Bảng nháp `Alt + D`.**
- Nét vẽ lưu dạng **vector** (danh sách điểm), không phải ảnh. Nhờ vậy hoàn tác và tẩy được theo từng nét, lưu localStorage chỉ vài KB (đi qua Zod khi đọc lại).
- Màu lưu theo **vai trò** (`ink`, `accent`...), không lưu mã màu, nên đổi Sáng/Tối là nét tự đổi màu.
- Nét đang vẽ giữ trong `useRef` và vẽ bằng `requestAnimationFrame`, không `setState` ở mỗi lần di chuột, nên không re-render 60 lần/giây.
- Lỗi thật: rê cục tẩy nhanh thì "nhảy cóc" qua nét, vì chuột báo vị trí cách nhau vài chục px. Sửa bằng `samplesBetween`: lấy điểm cách đều trên cả đoạn đã quét. Có test tái hiện đúng tình huống này.

> **Nếu phỏng vấn hỏi** *"Sao không dùng thư viện vẽ / thư viện PDF?"*: "Vì nhu cầu hẹp: canvas 2D và CSS in đủ dùng. Mỗi thư viện thêm vào là thêm dung lượng tải, thêm rủi ro bảo mật, thêm thứ phải nâng cấp."

## 19. Lint bằng Oxlint (và vì sao không phải ESLint)

**Lộ trình yêu cầu:** CI chạy `lint → typecheck → test → build`.

**Vấn đề:** ESLint đọc TypeScript qua `typescript-eslint`, nhưng gói này chỉ hỗ trợ TypeScript **dưới 6.1**. Dự án dùng TypeScript 7 (bản trình biên dịch viết lại bằng Go, chưa có API JavaScript ổn định). Ép cài bằng `--force` sẽ cho ra một linter "chạy được" nhưng có thể hiểu sai code mà không báo.

**Quyết định:** dùng **Oxlint**, linter viết bằng Rust, có parser TypeScript riêng nên không phụ thuộc gói `typescript`. Nó có sẵn các luật cần thiết (`react-hooks`, `no-explicit-any`, luật Vitest...) và chạy toàn bộ dự án dưới 1 giây.

**Lần chạy đầu bắt được lỗi thật:**

| Chỗ | Lỗi | Sửa |
| :--- | :--- | :--- |
| `NoteEditor.tsx` | Ghi `ref.current = onSave` ngay trong lúc render. React có thể render nháp rồi bỏ, nên ref có thể trỏ nhầm. | Chuyển vào `useLayoutEffect` |
| `MistakesPage.tsx` | `mistakes.data ?? []` tạo mảng **mới** mỗi lần render, nên các `useMemo` phía sau tính lại liên tục | Bọc `useMemo` |
| `wikiLinks.ts` | Regex có ký tự escape thừa | Bỏ escape |

**Những luật đã tắt, và tại sao:** nhóm luật của *React Compiler* (`purity`, `set-state-in-effect`...). Dự án không dùng compiler, và các chỗ bị báo đều có chủ đích (ví dụ đọc `?page=` trên URL rồi xóa đi). Những chỗ cố ý vi phạm một luật còn bật thì có chú thích `oxlint-disable-next-line ... -- lý do` ngay tại dòng đó.

## 20. Error Boundary + Sentry opt-in

**Error Boundary (lỗ hổng có thật).**
- Trước đây chỉ cần một component ném lỗi khi render là **cả app thành màn hình trắng**, kể cả Focus Dock đang phát nhạc.
- Giờ có 2 lớp:
  - **Cấp trang** bọc `<Outlet/>` trong AppShell. Trang lỗi chỉ thay vùng giữa bằng thông báo "Trang này gặp lỗi"; thanh bên và Focus Dock vẫn chạy. AppShell đặt `key` theo đường dẫn, nên chuyển sang trang khác là boundary tự làm mới.
  - **Cấp gốc** trong `main.tsx`, lưới an toàn cuối cùng (nút "Tải lại ứng dụng").
- React chỉ hỗ trợ Error Boundary bằng **class component**; chưa có hook tương đương.
- Error Boundary **không** bắt lỗi trong event handler, `setTimeout` hay Promise. Những lỗi đó Sentry tự bắt qua `window.onerror` / `unhandledrejection`.

**Sentry: chỉ bật khi bạn muốn.**
- Không có `VITE_SENTRY_DSN` thì thư viện Sentry **không nằm trong bản build**, và app không gửi gì. Điều kiện `if (!import.meta.env.VITE_SENTRY_DSN) return` được Vite thay bằng hằng số lúc build, nên Rollup bỏ hẳn nhánh `import()`.
- Có DSN thì Sentry được tải động thành chunk riêng, không làm chậm lần mở đầu.
- **Quyền riêng tư (2 lớp):**
  1. Cấu hình `dataCollection` của Sentry tắt user, cookie, header, body, query string.
  2. Hàm thuần `scrubEvent` (có 6 unit test) xóa email/IP, bỏ `?note=...` trên URL, cắt ngắn log console (có thể chứa nội dung ghi chú).
- **DSN là khóa công khai:** nó chỉ cho phép *gửi* lỗi vào project, không đọc được gì, nên được phép nằm ở Frontend. Khác hẳn `service_role` của Supabase.
- Đã kiểm tra thật: build với DSN giả, giả lập một trang lỗi, chặn request tới sentry.io để xem nội dung. Lỗi được gửi đúng, không có email/IP, `release = studyos@0.6.0`.

## 21. Kiểm tra lại các tính năng cũ: 12 luồng E2E mới

Bạn dặn "làm cái mới thì kiểm tra lại cái cũ". Thay vì bấm tay một lần rồi quên, mình viết thành **test tự động chạy trên CI mỗi lần push**, nên lần sau sửa gì làm hỏng tính năng cũ là CI báo đỏ ngay.

| File | Kiểm tra |
| :--- | :--- |
| `all-pages.spec.ts` | Đi qua **mọi trang** ở thanh bên + `/report` + trang 404: tiêu đề hiện, **0 lỗi console**, **không có request nào ra ngoài localhost**. `Ctrl+K` điều hướng; Sáng/Tối nhớ qua tải lại |
| `learning-flows.spec.ts` | Ôn thẻ SM-2 (chấm "Tốt" → tải lại thì bớt 1 thẻ đến hạn); thêm môn + "+1 chương"; Kho lỗi sai "Đã khắc phục"; sửa ghi chú có `[[wiki]]`; thêm bài thuật toán + tìm không dấu. Tất cả **còn sau khi tải lại trang** |
| `backup-restore.spec.ts` | Tải file sao lưu → thêm môn → khôi phục → môn mới biến mất, dữ liệu cũ còn; file hỏng bị từ chối |
| `insights-and-tools.spec.ts` | Radar, ảnh tổng kết tuần, báo cáo học kỳ, bảng nháp (vẽ, hoàn tác, tự lưu); **Error Boundary**: giả lập trang Đồ thị bị lỗi → chỉ vùng giữa báo lỗi, Focus Dock vẫn còn, chuyển trang là hồi phục |

**Cộng 3 luồng cũ thành 15 luồng.** Chạy lặp 3 lần liên tiếp: 45/45 qua.

**E2E tìm ra một lỗi giao diện thật:** trang Kho lỗi sai hiện "0 chưa khắc phục · 0 đã khắc phục" trong lúc đang tải, trông như mất hết dữ liệu. Test đọc trúng con số đó nên thỉnh thoảng hỏng. Sửa: chỉ hiện bộ đếm khi dữ liệu đã có, trước đó hiện khung xám nhấp nháy.

**Cách giả lập trang lỗi:** `page.route` trả về một file JS chỉ có `throw new Error(...)` thay cho chunk `GraphPage-*.js`. Phải chặn Service Worker trong test này, vì Service Worker phục vụ file từ cache sẽ đi vòng qua `page.route`.

## 22. Làm lần tải đầu nhẹ hơn (có số đo)

**Phát hiện:** bundle chính nặng 895 kB. Đọc sourcemap thì thấy cả bộ `@supabase/*` (auth, realtime, storage, postgrest) nằm trong đó, dù Demo Mode không gọi Supabase dòng nào.

**Sửa:** `lib/supabaseClient.ts` chuyển sang `import()` động:
- `loadSupabase()`: AuthProvider gọi khi `.env.local` có cấu hình Cloud. Chưa cấu hình thì không bao giờ tải.
- `peekSupabase()`: lấy client đã tải, dùng khi tạo Cloud Repository. An toàn vì Cloud Repository chỉ được tạo **sau khi đăng nhập**, lúc đó client chắc chắn đã có.
- Bấm "Đăng nhập Google" khi chunk chưa tải xong thì hàm đăng nhập tự chờ.

**Kết quả:** bundle chính 895 → 676 kB (gzip **265 → 208 kB**). Thêm vào đó, precache của PWA giảm từ 4,40 → 3,95 MB nhờ bỏ chunk Sentry khi không dùng.

> **Nếu phỏng vấn hỏi** *"Bạn tối ưu hiệu năng thế nào?"*: "Đo trước bằng sourcemap để biết cái gì nặng, rồi mới sửa. Thư viện backend chỉ cần cho người đăng nhập nên chuyển thành dynamic import; Demo Mode bớt khoảng 56 kB gzip. Có E2E kiểm tra Demo không gửi request nào ra ngoài."

## 23. Benchmark tái lập được

Con số trong README phải có nguồn gốc, nên mình viết thành lệnh ai cũng chạy lại được:

- **`npm run bench`**: logic lõi, dùng `tinybench` (thư viện Vitest dùng bên dưới, vì Vitest 5 đã bỏ API `bench()` cũ). Dữ liệu sinh bằng PRNG có seed nên lần nào cũng cùng đầu vào.
- **`npm run bench:demo`**: build bản production, mở 5 lượt với hồ sơ trình duyệt trống, đo FCP, thời gian từ lúc bấm "Trải nghiệm Demo" tới khi có dữ liệu, và dung lượng JS tải lần đầu. Lấy trung vị.

| Chỉ số (máy dev) | Kết quả |
| :--- | ---: |
| FCP màn hình chào | ~170 ms |
| Bấm Demo → có dữ liệu | ~190 ms |
| JS lần đầu (gzip) | ~205 kB |
| Bố cục đồ thị 150 nút / 300 nút | ~18 ms / ~67 ms |
| Tìm không dấu 2.000 mục | ~4,6 ms |
| SM-2 chấm 10.000 thẻ | ~14 ms |

Benchmark **không** chạy trên CI, vì máy CI nhanh chậm thất thường; một con số lệch không có nghĩa là code tệ đi.

## 24. Sẵn sàng đưa lên mạng + tài liệu việc cần làm

- **`vercel.json`**:
  - Mọi đường dẫn đều trả về `index.html`, nên mở thẳng link `/review` không bị 404.
  - `sw.js` không cache, để người dùng luôn nhận bản mới.
  - `/assets/*` cache 1 năm (tên file có hash nên an toàn).
- **`public/_redirects`**: rewrite tương tự cho Netlify / Cloudflare Pages.
- **[`docs/VIEC_CAN_LAM.md`](VIEC_CAN_LAM.md)**: mọi việc **chỉ bạn làm được**, viết từng bước, có thời gian ước tính và lý do:
  1. Checklist tự kiểm tra Demo.
  2. Tạo Supabase và chạy SQL, kèm câu lệnh kiểm tra cả 13 bảng đều bật RLS.
  3. Google OAuth.
  4. `.env.local`.
  5. Deploy Edge Function.
  6. Vercel.
  7. Sentry.
  8. Ghim Taskbar.
  9. Câu hỏi phỏng vấn để tự luyện.

## 25. Lỗi thật gặp trong đợt này + commit

| Lỗi | Nguyên nhân | Cách sửa |
| :--- | :--- | :--- |
| Cài `typescript-eslint` thất bại | Chỉ hỗ trợ TS < 6.1 | Dùng Oxlint |
| `sendDefaultPii` không tồn tại | Sentry v11 đổi sang `dataCollection` | Dùng `dataCollection` |
| `__APP_VERSION__` ra "dev" | `npm_package_version` chỉ có khi chạy qua `npm run` | Đọc thẳng `package.json` trong `vite.config.ts` |
| Bỏ `?? {}` theo gợi ý lint thì TypeScript báo lỗi | TS không cho spread kiểu có thể `null` | Giữ `?? {}`, tắt luật đó |
| Script benchmark để lại `vite preview` chạy ngầm | `taskkill` bất đồng bộ, script thoát trước | `spawnSync` |
| `mergeConfig` chạy cả 357 unit test khi bench | Nó **nối** mảng `include` | Viết config bench độc lập |
| Kho lỗi sai nháy "0 chưa khắc phục" | Hiện bộ đếm khi dữ liệu chưa tải | Chỉ hiện khi có dữ liệu |

| Commit | Nội dung |
| :--- | :--- |
| `750ed4f` | Bản đồ điểm yếu (radar SVG) |
| `f9a786f` | Báo cáo tổng kết học kỳ (PDF) |
| `712a31b` | Bảng nháp Canvas `Alt + D` |
| `21bda81` | Oxlint + bước lint trên CI, sửa lỗi lint |
| `535c39c` | Error Boundary + Sentry opt-in |
| `d964d8c` | 12 luồng E2E hồi quy + sửa bộ đếm Kho lỗi sai |
| `d7af7d6` | Tải `supabase-js` động |
| `d78844b` | Benchmark + bỏ chunk Sentry khỏi precache |
| *(commit tài liệu)* | Phần 3 của file này, `docs/VIEC_CAN_LAM.md`, `vercel.json`, README, `PROGRESS.md`, `07_CURRENT_STATE.md`, phiên bản `0.6.0` |

---

# Phần 4 — Đợt 04/12/2026 (tiếp): Chặng 4 — Offline Sync Engine

App đã lên GitHub Pages, nên bước tiếp theo hợp lý là làm cho **Cloud Mode chịu được mất mạng**: ngồi thư viện Wi-Fi chập chờn vẫn ghi chú, chấm thẻ bình thường, có mạng lại thì tự đẩy lên.

## 26. Ý tưởng chính: "Outbox-first"

**TẠI SAO:** Nếu mỗi lần bấm Lưu là gọi thẳng server, mất mạng = mất thao tác (hoặc spinner treo). Thay vào đó, mọi thao tác ghi quan trọng đi vào một **hàng đợi trong IndexedDB** trước (bền qua tắt trình duyệt, mất điện), rồi một **Sync Engine** đẩy dần lên server. UI coi như đã lưu ngay (optimistic). Đây cũng là cách các app như Notion, Linear, Figma xử lý offline.

- Mỗi thay đổi là một **mutation** `{ entity, op: insert|update|delete, recordId, payload, baseUpdatedAt, ... }`, validate bằng Zod khi đọc lại từ IndexedDB (bản hỏng bị bỏ qua thay vì làm kẹt cả hàng đợi).
- **Gộp (coalesce):** sửa một ghi chú 10 lần lúc offline chỉ gửi 1 lần; tạo rồi xóa khi chưa gửi thì server không cần biết. Không gộp vào mutation **đang được gửi**, vì nếu gộp, phản hồi của lần gửi cũ về sau sẽ làm mất thay đổi mới (có test).
- **Thứ tự:** gửi FIFO theo `seq` tự tăng. Lỗi mạng thì **dừng cả lượt** chứ không nhảy sang mutation sau, để không bao giờ "sửa" một ghi chú trước khi nó được "tạo".

## 27. Khi mạng hỏng: thử lại thế nào cho đúng

- Phân loại lỗi bằng mã HTTP mà `unwrap` giữ lại trong `RemoteError`: mất mạng (0), 408, 429, 5xx → **thử lại**; 4xx khác (dữ liệu sai, RLS chặn) → gửi lại bao nhiêu lần cũng vậy → đánh dấu `failed`, hiện ở thanh bên với nút **Thử lại / Bỏ** (gọi là *dead letter*).
- **Exponential backoff** 2s → 4s → 8s … tối đa 60s, cộng jitter ngẫu nhiên tới 20% để nhiều tab không dồn vào server cùng một lúc.
- Engine tự chạy khi: có mạng lại (`online`), tab hiện lại, mỗi 30 giây, và ngay sau mỗi lần ghi.
- **Idempotent:** nếu request đã tới server nhưng phản hồi bị mất, engine sẽ gửi lại. Vì id do client tạo (UUID) và insert dùng `upsert ... ignoreDuplicates`, lần gửi thứ hai không tạo bản trùng.

## 28. Xung đột: sửa cùng một ghi chú ở hai máy

**TẠI SAO không dùng "ai lưu sau thắng" cho ghi chú:** laptop offline sửa ghi chú, điện thoại cũng sửa; laptop có mạng lại và ghi đè thì mất sạch phần sửa trên điện thoại mà không ai biết.

- Mỗi mutation update mang `baseUpdatedAt` = `updated_at` **của server** lúc client đọc ghi chú (dùng giờ server nên máy lệch đồng hồ cũng không sai).
- Applier chỉ ghi khi server vẫn còn đúng mốc đó: `update ... .eq('id', x).eq('updated_at', base)` (optimistic concurrency control). Nếu 0 dòng bị sửa thì có người đã sửa trước.
- Khi đó **không ghi đè**: bản của bạn được lưu thành ghi chú mới "Tiêu đề (Conflict Copy)" và hiện thông báo. Bản sao dùng id của mutation, nên gửi lại cũng không sinh hai bản sao.
- Sau khi một update được nhận, các update chờ sau của **chính mình** đổi sang mốc mới (`rebase`), để thay đổi kế tiếp không bị coi là xung đột với chính mình (có test).
- Thẻ ôn và cờ "đã khắc phục" của lỗi sai dùng last-write-wins: xung đột hiếm và vô hại.

## 29. Đọc thấy ngay thứ mình vừa ghi + bảo mật

- **Read-your-writes:** khi đọc danh sách từ server, các mutation chưa gửi được **chồng lên** (thêm bản mới, áp phần sửa, bỏ bản đã xóa). Không có bước này, chỗ vừa sửa sẽ "biến mất" mỗi khi TanStack Query tải lại. Thẻ vừa chấm cũng rời khỏi danh sách đến hạn và bộ đếm giảm ngay.
- Mất mạng thì trả **bản đọc gần nhất** (trong RAM). Lỗi khác như RLS chặn vẫn được báo, không bị che bằng dữ liệu cũ (có test).
- **Hàng đợi riêng cho từng tài khoản** (`studyos-sync-<userId>`): nếu A đăng xuất khi còn thay đổi chưa gửi, B đăng nhập cùng máy sẽ không bao giờ gửi chúng vào tài khoản của B.
- `requireUserId` chuyển từ `getUser()` (gọi mạng, offline là lỗi) sang `getSession()` (đọc phiên cục bộ). Vẫn an toàn vì quyền thật do RLS kiểm tra bằng JWT trên server: gửi `user_id` giả thì policy `WITH CHECK (auth.uid() = user_id)` chặn ngay.
- UI và các hook **không đổi một dòng**: `OfflineRepository` bọc `SupabaseRepository` và vẫn là một `IRepository`. Đây chính là lợi ích của Repository Pattern đã chọn từ Chặng 0.

## 30. Lỗi thật gặp trong đợt này

| Lỗi | Nguyên nhân | Cách sửa |
| :--- | :--- | :--- |
| `await engine.flush()` xong mà chưa gửi hết | Gọi `flush` khi đang chạy trả về promise của lượt CŨ; lượt chạy lại không được chờ | Một promise bao cả vòng `do…while (again)` |
| `getById` lúc offline báo lỗi dù ghi chú đang hiện trong danh sách | Bộ nhớ đọc theo khóa id chưa có | Mất mạng thì dùng bản đã biết từ danh sách + chồng hàng đợi |
| Lint `react(refs)` ở `RepositoryProvider` | Đọc `ref.current` trong `useMemo` | Dùng `Set` cục bộ trong closure của `useMemo` |
| E2E trắng trang toàn bộ | Build không có `VITE_BASE` nhưng test chạy ở subpath | Build cùng `VITE_BASE=/Studying-Journey-OS/` (CI đã đặt sẵn) |

**Câu hỏi phỏng vấn tự luyện:** Vì sao dừng cả hàng đợi khi một mutation lỗi mạng, mà không dừng khi lỗi 403? · Idempotency là gì, và vì sao UUID do client tạo giải quyết được nó? · So sánh optimistic concurrency (`updated_at`) với CRDT: khi nào cần CRDT?

---

# Phần 5 — Đợt 04/12/2026 (tiếp): Chặng 4 — Tìm kiếm toàn văn tiếng Việt + README tiếng Anh

## 31. Vì sao cần Full-Text Search trên server

**TẠI SAO:** ở Demo, `Ctrl+K` lọc ghi chú ngay trong trình duyệt vì mọi thứ đã nằm trong IndexedDB. Ở Cloud Mode, làm vậy nghĩa là tải **toàn bộ** ghi chú, lỗi sai, thẻ ôn về máy mỗi lần tìm: chậm và tốn mạng khi dữ liệu lớn. PostgreSQL có sẵn Full-Text Search với chỉ mục GIN, tìm trong vài ms mà chỉ trả về 20 kết quả.

- `database/004_fulltext_search.sql` thêm cột `search_tsv` **sinh tự động** (`GENERATED ALWAYS AS ... STORED`) cho `notes`, `mistake_vault`, `sm2_cards`, kèm chỉ mục GIN. Postgres tự cập nhật cột khi ghi, app không phải làm gì.
- Trọng số: A = tiêu đề / mặt trước thẻ, B = thân bài, C = tag / chương. `ts_rank_cd` dùng trọng số này nên khớp tiêu đề xếp trên khớp thân bài.
- **Không dấu:** chữ đi qua `unaccent` trước khi tách từ, nên `dinh tuyen` khớp *Định tuyến*. `unaccent` gốc chỉ là STABLE, không dùng được trong cột sinh tự động, nên dùng hàm bọc `immutable_unaccent` đã có từ `001`.
- **Cấu hình `simple`, không stemming:** tiếng Việt là ngôn ngữ đơn lập (từ không biến đổi theo ngữ pháp), stemmer tiếng Anh chỉ làm hỏng từ.
- **Gõ dở vẫn ra:** `vi_prefix_query` biến `Định tuyến OSP` thành `'dinh':* & 'tuyen':* & 'osp':*`. Hàm **chỉ giữ chữ và số**, nên người dùng gõ `'; drop table` hay `&|!` cũng không chèn được cú pháp tsquery (đã thử).
- **Gõ sai nhẹ:** tiêu đề còn được so bằng `word_similarity` của `pg_trgm` (so với *từng đoạn* của tiêu đề). Lúc đầu mình dùng `similarity` (so cả câu) thì `dinh tuyn` không ra vì tiêu đề dài; đổi sang `word_similarity` thì ra. Chỉ mục trigram trên tiêu đề có sẵn từ `001` dùng được cho toán tử `<%`.
- **Đoạn trích:** `vi_excerpt` tìm vị trí trên chuỗi không dấu rồi cắt trên chuỗi gốc có dấu (chữ Việt dựng sẵn giữ nguyên số ký tự khi bỏ dấu). Client cắt gọn lại bằng `findSnippet` có sẵn.

## 32. Bảo mật và hai lỗi của bản cũ

- Hàm `search_workspace` chạy `SECURITY INVOKER` (quyền người gọi) + lọc `user_id = auth.uid()`: RLS vẫn áp dụng, không ai tìm thấy dữ liệu của người khác. `SET search_path` cố định để không bị đánh tráo hàm qua schema khác. Chỉ vai trò `authenticated` được gọi.
- Bản `search_workspace` trong `001` có lỗi: viết bằng plpgsql với cột trả về tên `rank_score`, nhưng `ORDER BY rank_score` bên trong trỏ vào **biến OUT** cùng tên chứ không phải cột (cột con tên `score`), nên sắp xếp sai hoặc báo "ambiguous". Bản mới viết bằng `LANGUAGE sql`, không có biến nên không còn nhập nhằng. Kiểu trả về đổi (thêm `excerpt`) nên phải `DROP FUNCTION` trước khi tạo lại.
- **Kiểm thử SQL thật trước khi đưa bạn chạy:** mình chạy `001 → 004` (004 chạy hai lần để chắc chạy lại không lỗi) trên **PGlite** (PostgreSQL thật biên dịch sang WebAssembly, có `unaccent` + `pg_trgm`), giả lập `auth.uid()`, tạo 2 người dùng A và B. Kết quả: A tìm `dinh tuyen` ra 2 ghi chú của A, **không** ra ghi chú "Định tuyến của B".

## 33. Phía app: một interface, ba cách tìm

- `IRepository` có thêm `search.query(text, limit)` trả `SearchHit[]` (schema Zod `types/search.ts`).
  - **Guest:** `createLocalSearch` đọc qua chính các repository khác rồi xếp hạng bằng `lib/workspaceSearch.ts` (hàm thuần, cùng quy tắc với SQL: khớp tiêu đề trên, khớp thân bài dưới, kèm đoạn trích).
  - **Cloud:** `supabaseSearch.ts` gọi RPC, kiểm tra từng hàng bằng Zod; loại kết quả lạ (server mới hơn client) bị bỏ qua thay vì làm hỏng cả danh sách.
  - **Cloud mất mạng** (hoặc 5xx), hoặc **chưa chạy 004** (RPC trả 404): `OfflineRepository` tự chuyển sang tìm cục bộ trên bản đệm, `Ctrl+K` không bao giờ trống. Lỗi khác như 403 vẫn báo lên.
- `Ctrl+K` giờ tìm thêm **lỗi sai** (mở `/mistakes?q=`) và **thẻ ôn** (mở trang Ôn thẻ), ở cả Demo.
- Cloud Mode chờ 200 ms sau phím cuối mới gọi server (debounce), và giữ kết quả cũ trong lúc chờ (`keepPreviousData`) để danh sách không nháy trống.
- Kết quả nội dung đã xếp hạng ở tầng tìm kiếm nên được đánh dấu `ranked`: palette không lọc lại theo nhãn nữa. Trước đây palette lọc theo tiêu đề nên một ghi chú chỉ khớp ở thân bài phải nhét cả thân bài vào `keywords`.
- 10 unit test mới (`tests/unit/workspaceSearch.test.ts`): xếp hạng, đoạn trích có dấu, thẻ, môn lưu trữ, giới hạn, đổi hàng RPC, các nhánh dự phòng offline / 404 / 403.

## 34. README tiếng Anh

`README.en.md` là bản tiếng Anh đầy đủ (tính năng, kiến trúc, điểm kỹ thuật, chất lượng, hiệu năng) cho nhà tuyển dụng không đọc tiếng Việt; hai bản liên kết qua lại ở đầu trang. Bản tiếng Anh nói rõ giao diện app là tiếng Việt.

**Câu hỏi phỏng vấn tự luyện:** Vì sao chỉ mục GIN hợp với tsvector hơn B-tree? · `SECURITY INVOKER` khác `SECURITY DEFINER` thế nào, khi nào dùng cái nào? · Vì sao không ghép chuỗi người dùng gõ thẳng vào `to_tsquery`?

---

# Phần 6 — Đợt 04/12/2026 (tiếp): Realtime Pomodoro, Google Drive, audit UI/UX (`0.9.0`)

Đợt này khép lại **Chặng 4**: mọi phần code đã xong. Phần còn lại là bạn chạy thử với Supabase và Google thật (`docs/VIEC_CAN_LAM.md` bước 10–11).

## 35. Realtime Pomodoro: một đồng hồ, nhiều thiết bị

**Vấn đề:** bạn bấm Bắt đầu trên máy tính rồi mở điện thoại. Điện thoại cần biết "đang chạy, còn 18:42" mà không phải hỏi database liên tục.

**TẠI SAO chọn Broadcast chứ không phải Postgres Changes:** trạng thái đồng hồ là dữ liệu "nóng", đổi mỗi lần bấm và không cần lưu lâu. Ghi vào bảng rồi nghe thay đổi thì tốn một lần ghi DB cho mỗi cú bấm. Broadcast gửi tin nhắn thẳng giữa các thiết bị qua server Realtime, nhẹ hơn nhiều. Phiên học **xong** thì vẫn ghi vào `focus_sessions` như cũ.

- **Kênh riêng tư** `focus:<userId>`. `database/005_realtime_focus.sql` đặt RLS trên `realtime.messages`: chỉ người có `auth.uid()` trùng phần đuôi tên kênh mới nghe/gửi được. App gọi `setAuth()` trước khi `subscribe` để server biết bạn là ai. (Đã thử trên PGlite: A đọc/gửi được, B thì không.)
- **Hai loại tin:** `state` (trạng thái đồng hồ đầy đủ) và `hello` (máy mới mở hỏi "đang chạy gì không?", máy đang có phiên trả lời bằng `state`).
- **Ai thắng khi 2 máy bấm cùng lúc?** Mỗi trạng thái mang số `rev` tăng dần, kiểu **đồng hồ Lamport**: nhận được `rev` lớn hơn thì áp dụng, bấm tiếp thì `rev = max(của mình, đã thấy) + 1`. Bằng nhau thì máy có `deviceId` lớn hơn thắng. Quy tắc này giống nhau ở mọi máy, nên mọi máy chốt cùng một kết quả mà không cần server làm trọng tài.
- **Giờ máy lệch nhau:** đồng hồ lưu `endTimestamp` (giờ kết thúc), nên máy chạy nhanh 30 giây sẽ đếm sai. Tin nhắn mang `sentAt`, máy nhận dịch mọi mốc thời gian đi `receivedAt - sentAt` (giới hạn 12 giờ để chặn giá trị vô lý).
- **Không nhân đôi Micro-Log:** trạng thái có trường `owner` (máy bấm Bắt đầu). Hết giờ thì chỉ máy `owner` hỏi Micro-Log và ghi `focus_sessions`. Máy kia chỉ hiện biểu tượng "đang chạy ở thiết bị khác".
- **Chỉ phát thao tác người dùng:** `tick` mỗi giây không được gửi (máy nào cũng tự tính từ `endTimestamp`).
- **Dễ test:** logic thuần nằm trong `focusSync.ts` (`nextRev`, `shouldApply`, `shiftTimer`), phần mạng qua một `transport` trừu tượng. 11 unit test dùng transport giả, không cần Supabase.

**Nếu phỏng vấn hỏi:** "Vì sao không dùng `Date.now()` để biết tin nào mới hơn?" → giờ máy có thể lệch, còn `rev` chỉ phụ thuộc thứ tự sự kiện.

## 36. Google Drive: Refresh Token không bao giờ chạm trình duyệt

**Luồng (Authorization Code Flow):**
1. App chuyển tới Google với `scope=drive.readonly`, `access_type=offline`, `prompt=consent`, và một `state` ngẫu nhiên (lưu sessionStorage 10 phút để chống giả mạo callback, tức **CSRF**).
2. Google trả `code` về `/drive-callback`. App kiểm `state` rồi gửi `code` cho Edge Function `google-drive` (action `exchange`).
3. Function đổi `code` lấy **Refresh Token** + **Access Token**. Refresh Token được **mã hóa AES-256-GCM** rồi cất vào `user_oauth_tokens`. Chỉ Access Token (sống ~1 giờ) trả về app, và app giữ nó **trong RAM**.
4. Access Token còn < 5 phút hoặc Google trả 401 → app gọi action `token`, function giải mã Refresh Token và xin token mới.

**TẠI SAO AES-256-**GCM**:** GCM là mã hóa *có xác thực*. Ngoài việc giấu nội dung, nó còn gắn `authTag`: ai sửa một byte trong DB thì giải mã báo lỗi ngay, thay vì trả ra rác. Mỗi lần mã hóa dùng `iv` ngẫu nhiên mới, lưu dạng `iv:authTag:cipherText`. Khóa nằm trong secret `TOKEN_ENCRYPTION_KEY`, không nằm trong DB. Lộ DB mà không có khóa thì token vô dụng.

**Phân quyền:** `user_oauth_tokens` không có policy cho client, chỉ client **service-role bên trong function** chạm được. Còn `drive_resources` (danh sách PDF) được ghi bằng client mang **JWT của người dùng**, nên RLS vẫn kiểm tra. `service_role` không bao giờ rời khỏi Supabase.

**Delta Sync:**
- Lần đầu: lấy `startPageToken` **TRƯỚC**, rồi mới liệt kê toàn bộ PDF (`files.list`). Nếu làm ngược lại, tệp thêm vào *trong lúc* đang liệt kê sẽ bị sót mãi mãi. Lấy trước thì tệp đó sẽ hiện ở lần delta sau (có thể bị thấy 2 lần, nhưng `upsert` làm việc đó vô hại).
- Các lần sau: `changes.list` từ token đã lưu → `planDriveChanges` (hàm thuần, có test) chia thành "thêm/sửa" và "xóa" (tệp bị xóa, bỏ vào thùng rác, hoặc không còn là PDF).

**Vì sao `drive.readonly` mà không dùng Google Picker (`drive.file`)?** Picker chỉ cấp quyền cho từng tệp bạn chọn, nên Delta Sync không thấy PDF mới. StudyOS chỉ **đọc**, không bao giờ sửa hay xóa gì trên Drive.

PDF bạn mở được **ghim** vào kho PDF trên máy theo `driveFileId`. Lần sau mở lại không tải nữa.

**Kiểm chứng:** `deno check` cho Edge Function; unit test cho mã hóa (khứ hồi, sai khóa, sửa 1 byte bị phát hiện, khóa hex và base64), xây URL OAuth, đọc callback, `planDriveChanges`, ghim PDF.

## 37. Audit UI/UX theo bộ quy tắc ui-ux-pro-max

Mình không chỉ "nhìn thấy đẹp", mà viết một script Playwright đo trên **bản build thật**: 10 trang × 2 chế độ màu × 2 cỡ màn hình (375px điện thoại cảm ứng, 1280px máy tính). Script đo tương phản chữ, kích thước vùng bấm, nút icon không có tên, cuộn ngang, `h1`, skip link.

**Tìm ra và đã sửa:**
1. **Nghiêm trọng: điện thoại không chuyển trang được.** Sidebar ẩn dưới 768px mà không có gì thay thế. → `app/MobileNav.tsx`: thanh trên cùng (Menu, logo, Tìm kiếm) + menu trượt từ trái. Menu tự đóng khi đổi trang, đóng bằng `Esc` hoặc bấm nền, rồi **trả focus về nút Menu** để người dùng bàn phím không bị "lạc". Danh sách trang tách ra `app/navigation.tsx`, dùng chung cho cả hai.
2. **Tương phản chế độ tối dưới chuẩn WCAG AA (4.5:1):** chữ phụ 4.33 trên nền thẻ, 3.67 trên nền phụ; chữ đỏ 3.44. → Chỉnh nhẹ 4 màu (`muted-foreground`, `primary`, `destructive`, `success`) vẫn trong tông GitHub Dark Dimmed. Chế độ sáng vốn đã đạt.
3. **Vùng bấm quá nhỏ:** nút đổi giao diện 22px, chip 20px, thanh trượt 16px, checkbox 13px. → Tối thiểu 24px với chuột, **44px khi `pointer: coarse`** (màn hình cảm ứng). Dùng media query nên giao diện máy tính không bị "phình".
4. **Không có skip link:** người dùng bàn phím phải Tab qua cả sidebar mới tới nội dung. → Link "Bỏ qua tới nội dung chính", chỉ hiện khi được focus.
5. **Split Reader không có `h1`:** trình đọc màn hình không biết đang ở trang nào. → `h1` ẩn (`sr-only`).
6. **Thẻ Tour che gần hết màn hình điện thoại.** → Trên màn hình hẹp, tour bắt đầu ở dạng nút thu gọn.

Còn lại duy nhất: checkbox nằm trong `<label>`. Đây là ngoại lệ hợp lệ của WCAG 2.5.8, vì bấm vào chữ cũng chọn được.

Những thứ đã đạt sẵn: `prefers-reduced-motion`, viền focus, nút icon đều có `aria-label`, không cuộn ngang, ảnh có `alt`.

**Một lỗi thật:** gọi `button.focus()` ngay trong hàm đóng menu thì focus vẫn rơi về `body`. Lý do: React render lại và gỡ menu *sau* khi gọi `focus()`. Cách sửa là đưa việc trả focus vào `useEffect`, chạy sau khi DOM đã cập nhật. E2E mới (`all-pages.spec.ts`, màn hình 375px) canh luôn lỗi này.

**Nếu phỏng vấn hỏi:** "Bạn làm accessibility thế nào?" → kể con số: tương phản 4.5:1, vùng bấm 44px, skip link, focus trả về đúng chỗ, và *đo bằng script* chứ không chỉ nhìn.

## 38. Kiểm chứng + commit

- Oxlint 0/0 · `tsc` sạch · Vitest **421/421** (51 file) · E2E **16/16** · build OK · audit UI/UX sạch.
- Commit: `8174a8d` Realtime Pomodoro · `261f188` Google Drive + Delta Sync · `d53e600` audit UI/UX · commit tài liệu + `0.9.0`.

**Câu hỏi phỏng vấn tự luyện:** Đồng hồ Lamport giải quyết vấn đề gì? · Vì sao Refresh Token phải ở server còn Access Token được ở client? · `state` trong OAuth chống tấn công gì? · Vì sao Delta Sync lấy `startPageToken` trước khi liệt kê? · WCAG AA yêu cầu tương phản bao nhiêu?

---

# Phần 7 — Đợt 05/12/2026: Trang Tiếng Anh (`0.10.0`)

## 39. Nối 2 app có sẵn thay vì viết lại

Bạn đã có 2 app tiếng Anh chạy tốt: **LinhLamEnglish** (từ vựng, 1 file HTML 1,4 MB, đồng bộ Firebase) và **Phòng luyện IELTS** (artifact trên claude.ai). Viết lại bằng React thì mất nhiều phiên và dễ mất tính năng.

**Cách làm:** StudyOS thành "trung tâm". Trang `/english` nhúng 2 app bằng iframe và đọc số liệu để đưa vào thanh bên, `Ctrl+K`, trang Tổng quan.

**TẠI SAO đọc được dữ liệu LinhLam:** trình duyệt chia bộ nhớ theo **origin** = giao thức + tên miền + cổng (không tính đường dẫn).
- `https://thanhlampro1012.github.io/Studying-Journey-OS/` và `https://thanhlampro1012.github.io/LinhLamEnglish/` có cùng origin, nên dùng chung `localStorage`.
- StudyOS đọc khóa `linhlam_vocab_v5` mà không cần sửa LinhLam.
- Chạy ở `localhost` thì khác origin, nên không đọc được. Trang báo rõ điều này thay vì hiện số 0.

**TẠI SAO chỉ đọc:** LinhLam đã có lịch ôn riêng (hệ hộp kiểu Leitner) và đồng bộ Firebase giữa các máy. Nếu StudyOS cũng ghi (hoặc chép từ vựng sang SM-2 của mình), sẽ có **2 lịch ôn** cho cùng một từ, và hai bên sẽ ghi đè nhau. Quy tắc: **mỗi loại dữ liệu chỉ có một nguồn sự thật**. StudyOS chỉ hiển thị.

- `lib/linhlamStats.ts` là hàm thuần, có 5 test:
  - Từ đến hạn = đã học và `due <= bây giờ` (đúng công thức `isDue` trong mã LinhLam).
  - Cộng bộ đếm theo ngày của **mọi thiết bị**.
  - Chuỗi ngày: hôm nay chưa học thì đếm từ hôm qua.
  - Bỏ tiến độ cũ hơn lần "đặt lại bộ có sẵn".
  - Đọc bằng Zod với `.catch()`: một thẻ hỏng chỉ bị bỏ qua, không làm mất cả bảng.
- `useLinhLamStats` dùng `useSyncExternalStore` và đọc lại khi:
  - có sự kiện `storage`, tức LinhLam trong iframe vừa ghi (sự kiện này bắn sang document *khác* cùng origin);
  - tab hiện lại;
  - mỗi phút, vì từ đến hạn thay đổi theo giờ dù không ai ghi gì.
- Chuỗi thô được giữ trong bộ nhớ, nên render không phải đọc lại `localStorage`.

## 40. Iframe an toàn và dễ dùng

- **`sandbox`** chỉ cấp đúng quyền app cần: script, cùng origin, form, popup đăng nhập Google, hộp thoại, tải file. Không cấp `allow-top-navigation`, nên app nhúng không thể đưa cả trang StudyOS đi nơi khác.
  - Oxlint cảnh báo "script + same-origin cùng lúc" vì khi đó app nhúng có thể tự gỡ sandbox. Ở đây app nhúng là app của chính mình và cần cả hai, nên tắt luật đúng một dòng, kèm lý do.
- `allow="microphone …"` để LinhLam luyện phát âm được ngay trong iframe.
- Iframe chỉ được tạo **khi mở tab lần đầu** (không tải 1,4 MB nếu bạn chỉ xem Tổng quan). Đổi tab thì chỉ **ẩn**, nên bài đang làm không bị mất.
- Tab theo mẫu **WAI-ARIA Tabs**: `role="tablist/tab/tabpanel"`, phím ← → chuyển tab, tab đang chọn lưu trên URL (`?tab=vocab`). Nhờ vậy `Ctrl+K` và nút "Ôn 40 từ đến hạn" mở thẳng đúng tab.
- Trang dùng chế độ "full-bleed" như Split Reader: iframe chiếm trọn vùng nội dung. Focus Dock nằm ngoài trang nên vẫn đếm giờ trong lúc bạn học ở iframe.

## 41. "Hỏi Claude" mà không cần API key

**Vấn đề:** bạn muốn hỏi Claude ngay trên trang, đăng nhập bằng Google. Anthropic không cho app bên ngoài dùng tài khoản claude.ai. Còn API key thì tốn phí riêng.

**Giải pháp:** bong bóng soạn sẵn câu hỏi, gồm:
- vai trò ("sinh viên Việt Nam luyện IELTS 7.0+, trả lời tiếng Việt");
- đang học ở đâu;
- đoạn đang bôi đen: đọc được cả bên trong iframe nhờ cùng origin; khác origin thì trình duyệt ném lỗi và app bỏ qua.

Sau đó app **chép vào clipboard** rồi mở `claude.ai/new?q=…`.
- Câu dài hơn 1.800 ký tự thì không nhét vào URL (dễ bị cắt). Khi đó chỉ mở chat trống và bạn dán bằng `Ctrl+V`.
- Không có gì rời khỏi máy cho tới khi bạn tự bấm gửi trên claude.ai.

Chi tiết nhỏ: gọi `clipboard.writeText` **trước** `window.open`. Mở tab mới xong thì trang mất focus, và trình duyệt sẽ từ chối ghi clipboard.

## 42. Phòng luyện IELTS: vì sao chưa nhúng được

Phòng luyện là artifact trên claude.ai. claude.ai không cho trang khác nhúng, và mã nguồn nằm trong dự án Claude Code trên cloud, không có trên máy. Bản artifact lại rất nặng vì nhúng sẵn audio. Nên:
- Tab IELTS hiện nút mở bản trên claude.ai.
- Khi bạn đưa dự án lên GitHub Pages và đặt biến `VITE_IELTS_APP_URL`, tab tự nhúng, không cần sửa code (`docs/VIEC_CAN_LAM.md` bước 12.2).
- Phòng luyện vốn dùng `window.claude.use(...)` (lưu cloud, chấm AI, nhận giọng nói) và đã có nhánh dự phòng khi không có. Ra ngoài claude.ai, app vẫn chạy với tiến độ lưu trong trình duyệt.

## 43. Kiểm chứng + commit

- Oxlint 0/0 · `tsc` sạch · Vitest **429/429** (52 file) · E2E **17/17**. E2E mới: badge, thống kê, iframe (app thật được thay bằng trang giả để test không gọi mạng), `Ctrl+K` vào IELTS, Hỏi Claude soạn đúng link, `Esc` trả focus, phím mũi tên.
- Chụp màn hình sáng 1280px + tối 375px: không lỗi JS, không có vùng bấm nhỏ hơn chuẩn.
- Commit: `8b09851` trang Tiếng Anh · commit tài liệu + `0.10.0`.

**Câu hỏi phỏng vấn tự luyện:** Same-origin policy là gì, origin gồm những phần nào? · Vì sao không nên để 2 hệ thống cùng ghi một dữ liệu? · `sandbox` của iframe chặn được gì, và vì sao `allow-scripts` + `allow-same-origin` làm nó yếu đi? · `useSyncExternalStore` giải quyết vấn đề gì so với `useEffect` + `useState`?

---

# Phần 8 — Gắn folder Google Drive vào môn học (0.11.0, 06/12/2026)

## 44. Vấn đề

Bảng `subjects` có sẵn cột `drive_folder_id` từ `001`, nhưng app chưa dùng chỗ nào. Hộp thoại Drive liệt kê **mọi** PDF trong Drive, trộn lẫn tất cả các môn. Bạn đã xếp tài liệu theo folder (`Mạng máy tính`, `Vi tích phân 2`, `CP14`, `Hệ thống máy tính`), nên tận dụng luôn cách xếp đó.

**Kết quả:** môn nào gắn folder thì mọi PDF trong folder đó (kể cả folder con) tự gắn vào môn khi đồng bộ. Hộp thoại Drive lọc được theo môn, và thẻ môn có nút mở folder.

## 45. Từng bước

1. **Domain** (`types/domain.ts`): thêm `driveFolderId` vào `Subject`.
   - Dùng `.optional()`, **không** dùng `.default(null)`. Lý do: Zod 4 `.partial()` vẫn điền default (lỗi từng gặp ở `2f16d99`). Nếu dùng default, patch chỉ đổi tên môn sẽ gửi kèm `driveFolderId: null` và **xóa mất** folder. Có test canh lỗi này.
   - Dữ liệu Demo cũ và bản sao lưu cũ không có trường này vẫn hợp lệ.
   - Mapper Supabase đọc/ghi `drive_folder_id`. Không cần SQL mới.
2. **Đọc link folder** (`subjects/lib/driveFolder.ts`, hàm thuần): nhận ID trần, link `/drive/folders/<id>` (kể cả `/u/1/` và `?usp=sharing`), link `open?id=`. Từ chối link tới **file** (`/file/d/`): gắn nhầm file thì không PDF nào khớp, mà lại rất khó phát hiện.
3. **Form môn**: thêm ô "Folder Google Drive". Lỗi hiện ngay dưới ô. Form dài hơn nên cho cuộn được trên điện thoại (`max-h-[90dvh]`).
4. **Edge Function**: xem mục 46.
5. **Hộp thoại Drive**:
   - Có ô chọn môn, chỉ liệt kê môn **đang có file**, kèm số file, cộng thêm mục "Chưa gắn môn".
   - Mỗi file hiện chấm màu và tên môn.
   - Có nút "Quét lại toàn bộ".

## 46. Dò ngược cây folder (Edge Function)

Drive chỉ cho biết **folder cha trực tiếp** của file (`parents`). Mà bài CP nằm sâu tới 4 tầng: `CP14/Thang12/Buoi1/Reversort/x.pdf`.

**Cách làm:**
1. Đọc các môn có folder bằng client **người dùng** (RLS: chỉ thấy môn của mình).
2. Nếu có môn gắn folder **và** có file cần xét, hỏi Drive một lần danh sách mọi folder, chỉ lấy `id,parents`, rất nhẹ. Từ đó dựng bảng "con → cha".
3. Với mỗi PDF, `resolveSubjectId` đi ngược lên **theo chiều rộng (BFS)**, gặp folder môn **gần nhất** thì dừng.
   - Gần nhất thắng: folder môn A nằm trong folder môn B thì file trong A thuộc A.
   - Có tập `seen` và giới hạn 32 tầng, nên dữ liệu lạ (vòng lặp) không làm treo function.
4. Ghi `subject_id` vào `drive_resources`. File chuyển ra khỏi folder môn thì `subject_id` về `null`: môn của file **suy ra từ folder**, không ai nhập tay.

**Ví dụ đời thường:** bạn biết địa chỉ nhà một người ("số 5, ngõ 3"), muốn biết thuộc quận nào thì đi ngược lên: ngõ → phố → phường → quận. Gặp quận đầu tiên là xong.

## 47. Khi nào phải quét lại toàn bộ?

Delta Sync chỉ báo những **file** đổi trên Drive. Có 2 trường hợp nó không thấy:

1. **Bạn đổi folder của môn trong StudyOS.** Trên Drive không có gì đổi, nên file cũ không bao giờ được gắn lại.
   → `drive/lib/folderLinks.ts` lưu một "chữ ký" của bảng môn → folder (`s1=f1|s2=f2`, đã sắp xếp) trong localStorage, riêng từng tài khoản. Mở hộp thoại Drive mà chữ ký khác lần trước thì app **tự** gửi `sync { full: true }` một lần. Chữ ký chỉ có id, không có gì bí mật.
2. **Bạn di chuyển cả folder trên Drive.** Google chỉ báo folder đổi, không báo từng file bên trong.
   → Bấm "Quét lại toàn bộ".

**Lỗi tiềm ẩn đã vá luôn:** quét toàn bộ sẽ đặt lại mốc Delta. File bị xóa trên Drive từ sau lần sync trước sẽ không còn thay đổi nào báo nữa, nên nằm mãi trong danh sách. Vì vậy quét toàn bộ giờ tự so với `drive_resources` để đánh dấu xóa những file không còn trên Drive.

## 48. Kiểm chứng

- Oxlint sạch · `tsc` sạch · Vitest **450/450** (53 file, thêm `driveFolderLinks.test.ts` + test cây folder trong `googleDrive.test.ts`) · E2E **17/17**.
- **Chưa** chạy `deno check` cho `google-drive/index.ts` (máy không có Deno). Phần logic ở `_shared/googleDrive.ts` thì `tsc` và Vitest đã kiểm.
- **Chưa chạy với Google thật**, vì function `google-drive` chưa deploy (xem `VIEC_CAN_LAM.md` bước 11).

**Câu hỏi phỏng vấn tự luyện:** Vì sao BFS chứ không phải DFS khi tìm folder môn gần nhất? · Delta Sync bỏ sót những trường hợp nào, và bạn bù lại thế nào? · Vì sao `subject_id` nên là dữ liệu *suy ra* thay vì để người dùng nhập tay song song?

---

# Phần 9 — Môn học offline, nhập bài CP từ Drive, Analytics RPC, Google Picker (0.12.0, 06/12/2026)

## 49. Môn học đi qua hàng đợi offline

**Trước:** chỉ 4 loại ghi đi qua hàng đợi (ghi chú, phiên tập trung, chấm thẻ, lỗi sai). Thêm môn hoặc bấm "+1 chương" lúc mất mạng thì báo lỗi.

**Giờ:** `sync/offline/offlineSubjects.ts` bọc `SubjectRepository`, giữ nguyên interface:
- **Tạo môn:** id do **client** sinh (`crypto.randomUUID()`), đưa vào hàng đợi, trả về ngay. Vì sao id phải do client tạo? Ngay sau đó bạn có thể tạo ghi chú hoặc bấm Pomodoro cho môn này, và các bản ghi đó cần biết `subject_id` **trước** khi server biết môn tồn tại.
- **Khóa ngoại không bao giờ bị vi phạm:** hàng đợi gửi theo thứ tự **FIFO**. Môn vào hàng đợi trước, nên lên server trước ghi chú trỏ tới nó. Có test kiểm đúng thứ tự này.
- **Sửa môn:** last-write-wins theo từng trường. Hai máy cùng sửa số chương thì máy gửi sau thắng: hiếm gặp, dễ sửa tay, không đáng làm "(Conflict Copy)" như nội dung ghi chú.
- **Đọc:** dữ liệu server + **chồng** thay đổi chờ gửi (read-your-writes). Lưu trữ môn lúc offline thì môn biến khỏi danh sách ngay.
- `getById` của môn vừa tạo offline lấy thẳng từ hàng đợi. Lỗi bắt được nhờ test: lúc đầu code hỏi server trước, mà mất mạng thì server lỗi.
- **Applier:** `upsert ... ignoreDuplicates` với id client, nên gửi lại 2 lần (mất phản hồi) cũng không tạo 2 môn.

## 50. Nhập bài CP từ folder Drive vào Algo Tracker

Trang **Thuật toán** có ô "Nhập từ Drive" (chỉ Cloud Mode, đã kết nối Drive, có môn gắn folder). Hai bước: **Xem trước** → **Nhập N bài**.

- **Đọc cây folder bằng 1–2 request:** hỏi Drive "mọi folder của tôi" (chỉ `id, name, parents`), rồi tự dựng cây ở client. Hỏi từng folder một thì cây CP (2 tháng × 8 buổi × 5 bài) tốn khoảng 100 request.
- **Folder nào là một bài?** (`algo/lib/driveImport.ts`, hàm thuần)
  - Tên có số đầu ("1. Reversort", "4) Fruit") là một bài, và **không đi sâu hơn**, vì bên trong là code/test.
  - Folder không còn folder con cũng là một bài.
  - Folder ở giữa (`Thang12`, `Buoi1`) thành **tag** → lọc "buoi1" ra đúng bài của buổi đó.
- **Không tạo bài trùng:** `externalId = gd-<id folder>`. Cặp (platform, externalId) là duy nhất, và bài đã có thì bỏ qua, nên trạng thái bạn đã sửa (Đã giải, Cần ôn) không bị ghi đè. Đổi tên folder trên Drive vẫn nhận ra là bài cũ, vì so bằng **id**, không so bằng tên.
- Mỗi bài có link mở thẳng folder bài trên Drive.

## 51. Analytics bằng SQL RPC (`database/006_analytics_rpc.sql`)

**Vấn đề:** trang Thống kê ở Cloud tải **mọi** phiên tập trung 380 ngày chỉ để cộng phút theo ngày (heatmap, chuỗi ngày). Học 2 năm thì vài nghìn dòng.

**Giải pháp:** hàm SQL `focus_minutes_by_day(p_since, p_tz)` cộng ngay trong PostgreSQL, trả tối đa ~380 dòng `(ngày, phút)`.
- `SECURITY INVOKER`: chạy bằng quyền **người gọi**, nên RLS vẫn áp dụng. Thêm `user_id = auth.uid()` để dùng đúng index `idx_focus_user_started`.
- `SET search_path`: không ai chèn được bảng giả vào schema khác để đánh tráo.
- Chỉ role `authenticated` được gọi; `anon` bị từ chối.
- **Chia ngày theo múi giờ của bạn:** học lúc 23h30 vẫn tính cho hôm đó, giống `dayKey` ở client.
- Đã chạy thử trên PGlite (3/3): chia đúng ngày giờ VN, không thấy dữ liệu người khác, `anon` bị chặn, múi giờ sai thì báo lỗi.

**Client (`useStudyMinutes`) ghép 2 nguồn:**
- Ngày **cũ hơn 14 ngày**: lấy từ RPC.
- **14 ngày gần nhất**: tính từ phiên tải về. Lý do: phiên vừa học lúc offline còn nằm trong hàng đợi, server chưa biết. 14 ngày cũng đủ cho "tuần này + tuần trước" và ảnh tổng kết tuần.
- `mergeDailyMinutes` lấy mỗi ngày từ **đúng một nguồn**, nên không cộng trùng.
- Chưa chạy `006`, mất mạng, hay Guest Mode: tự quay về cách cũ (tải đủ 380 ngày, tính ở client).

## 52. Google Picker (nút "Duyệt Drive")

Hộp chọn tệp "chính chủ" của Google: tìm kiếm, duyệt folder, mục "Gần đây". Nó **bổ sung** cho danh sách đồng bộ, không thay thế: Delta Sync vẫn cần `drive.readonly` để thấy thay đổi của mọi tệp.
- Dùng chính access token trong RAM, nên **không xin thêm quyền**.
- **Không thêm thư viện npm:** script `apis.google.com/js/api.js` chỉ nạp khi bấm nút lần đầu (không làm nặng lần tải trang), kiểu dữ liệu tự khai báo đúng phần dùng.
- Chọn file đã đồng bộ thì giữ đúng môn. Chọn file chưa đồng bộ vẫn mở được, chỉ chưa gắn môn.
- Cần biến `VITE_GOOGLE_API_KEY`: API key trình duyệt, công khai như anon key, nhưng **phải giới hạn** trên Google Cloud (chỉ Picker API, chỉ tên miền app), để người khác lấy key cũng không dùng được. Thiếu biến thì nút tự ẩn.

## 53. Kiểm chứng

- Oxlint sạch · `tsc` sạch · Vitest **464/464** (56 file; mới: `offlineSubjects`, `driveImport`, `googlePicker`, `mergeDailyMinutes`) · E2E **17/17** · SQL `006` trên PGlite 3/3.
- **Chưa chạy với server thật:** RPC `006` (bạn cần chạy SQL), Picker (cần API key), nhập bài CP (cần Drive đã kết nối).

**Câu hỏi phỏng vấn tự luyện:** Vì sao id do client sinh lại quan trọng cho offline-first? · Hàng đợi FIFO giúp giữ toàn vẹn khóa ngoại thế nào? · `SECURITY INVOKER` khác `SECURITY DEFINER` ra sao, và vì sao chọn INVOKER ở đây? · Vì sao vẫn tính 14 ngày gần nhất ở client dù đã có RPC? · API key "công khai" thì bảo vệ bằng cách nào?

---

# Phần 10 — Thẻ ôn + lỗi sai offline, bản đệm đọc bền (0.13.0, 07/12/2026)

## 54. Tạo / xóa thẻ ôn và lỗi sai khi mất mạng

Trước đây chỉ *chấm* thẻ và *sửa* lỗi sai đi qua hàng đợi; *tạo* và *xóa* vẫn gọi thẳng server → đang offline mà bôi đen PDF + `Alt + N` là báo lỗi. Giờ cả 3 thao tác đều vào hàng đợi, giống ghi chú:
- **Tạo:** id là UUID do app sinh, thẻ mới mang trạng thái SM-2 ban đầu (`freshCardState`) → hiện ngay trong danh sách, trong "đến hạn hôm nay" và bộ đếm. Ví dụ đời thường: viết phiếu có số thứ tự sẵn rồi mới bỏ vào hòm thư — gửi 2 lần thì bưu điện thấy trùng số, chỉ nhận 1 (`upsert ... ignoreDuplicates`).
- **Chấm thẻ vừa tạo offline:** hàng đợi *gộp* vào lệnh insert (chỉ gửi 1 bản ghi đầy đủ).
- **Xóa thẻ vừa tạo offline:** hàng đợi bỏ cả insert lẫn delete — server không bao giờ biết thẻ đó từng tồn tại.
- Danh sách đọc offline giờ **lọc lại** theo môn/tài liệu và **sắp lại** theo hạn ôn, vì bản ghi tạo offline không đi qua câu truy vấn của server.

## 55. Tải lại trang lúc offline vẫn thấy dữ liệu

`ReadCache` có thêm tầng IndexedDB (`studyos-cache-<userId>`):
- Đọc online thành công → lưu RAM + ghi đĩa (không chờ ghi, để trang không chậm).
- Lỗi **mạng** + RAM trống (vừa tải lại trang) → đọc đĩa. Lỗi khác (RLS chặn...) vẫn báo lỗi như cũ — không che lỗi thật.
- Dữ liệu từ đĩa có thể là phiên bản cũ hoặc bị sửa tay → **qua Zod**; sai thì coi như không có.
- Tách DB với hàng đợi (`studyos-sync-<userId>`) để **đăng xuất xóa cache** (máy dùng chung) mà **giữ** thay đổi chưa gửi.
- Khóa của "thẻ đến hạn" bỏ mốc phút, vì nếu giữ thì sau khi tải lại không bao giờ trùng khóa; kết quả vẫn được lọc lại theo giờ hiện tại.

## 56. Việc khác + kiểm chứng

- `deno check` thay thế: máy không có Deno, nên kiểm Edge Function bằng `tsc` + file khai báo giả cho Deno (map `npm:@supabase/supabase-js@2` vào `node_modules`). `google-drive` + `codeforces-sync` sạch; cố ý cài 1 lỗi thì bắt được.
- `npm audit`: vẫn chỉ cảnh báo *moderate* trong `workbox-build` (chỉ chạy lúc build). Cách "sửa" duy nhất là hạ `vite-plugin-pwa` → không làm.
- Oxlint sạch · `tsc` sạch · Vitest **473/473** (58 file; mới: `offlineStudyCreate`, `readStore`) · E2E **17/17**.
- Chưa có test cho `supabaseApplier` (cần Supabase client giả) — các nhánh insert/delete mới chỉ được typecheck, cần thử với server thật.

**Câu hỏi phỏng vấn tự luyện:** Vì sao insert + delete chưa gửi thì bỏ cả hai? · Vì sao dữ liệu đọc từ IndexedDB vẫn phải validate? · Vì sao tách DB cache khỏi DB hàng đợi?

---

# Phần 11 — Âm thanh tập trung theo lựa chọn: mưa, sóng não, nhạc YouTube (0.14.0, 07/12/2026)

## 57. Hai nguồn âm thanh, một nút tai nghe

Trong **Focus Studio → Bộ trộn âm thanh** có 2 tab:
- **Mưa · sóng não · noise** (có sẵn từ trước, tổng hợp bằng Web Audio, chạy cả offline). Thêm hàng **Chọn nhanh**: *Tiếng mưa*, *Sóng não*, *Mưa + sóng não*, *Brown noise*. Bấm một nút là đặt cả 4 thanh trượt cùng lúc và bật tiếng luôn.
- **Nhạc YouTube**: dán link video hoặc playlist (đặt tên nếu muốn) → bấm để phát. Danh sách lưu trên máy (tối đa 30 mục), cùng chỗ với cấu hình đồng hồ.

Nút tai nghe ở Focus Dock và thanh âm lượng tổng điều khiển nguồn đang chọn. Chọn YouTube mà danh sách trống thì tự dùng bộ trộn — để "đang phát" luôn có tiếng.

## 58. Trình phát YouTube hoạt động thế nào

- Nằm trong AppShell **ngoài `<Outlet/>`** (giống Focus Dock) → chuyển trang nhạc vẫn chạy.
- Nhúng bằng `youtube-nocookie.com` (chế độ hạn chế cookie). **Không thêm thư viện**: bật/tắt/âm lượng gửi bằng `postMessage` theo giao thức của YouTube (`playVideo`, `pauseVideo`, `setVolume`).
- `postMessage` chỉ gửi tới đúng origin YouTube (không dùng `'*'`); tin nhắn nhận về phải đến từ đúng origin VÀ đúng iframe, rồi parse an toàn (dữ liệu bên ngoài).
- Link nhúng chỉ dựng **một lần** khi mở. Đổi link = tải lại video. Tạm dừng chỉ gửi lệnh, nên phát tiếp đúng chỗ đang nghe.
- Video phải hiện, không được giấu (điều khoản YouTube). Vì vậy trình phát là khung nổi góc phải, có nút thu gọn (điện thoại mở sẵn dạng thu gọn) và nút X để tắt hẳn.
- Dữ liệu cũ trong localStorage vẫn đọc được: trường mới có `.default()`. Danh sách hỏng chỉ reset danh sách nhờ `.catch()`, không làm mất cấu hình đồng hồ.

## 59. Kiểm chứng

- Đã thử với **YouTube thật**: player báo `onReady` → đang phát (`playerState 1`) → tạm dừng (`2`) → phát tiếp, âm lượng 80 → 30 theo thanh trượt của Dock, chuyển trang vẫn phát.
- Ban đầu định để sẵn luồng *Lofi Girl*, nhưng kênh này **chặn nhúng** (lỗi 150) → bỏ, danh sách bắt đầu rỗng. App báo lỗi này bằng câu dễ hiểu.
- Thêm `tests/unit/supabaseApplier.test.ts` (client Supabase giả) cho nhánh insert/delete thẻ ôn + lỗi sai của 0.13.0.
- Oxlint sạch · `tsc` sạch · Vitest **510/510** (61 file; mới: `youtube`, `focusAudioSource`, `supabaseApplier`) · E2E **18/18** (mới: `focus-youtube.spec.ts`, YouTube được thay bằng trang giả nên không cần Internet).

**Câu hỏi phỏng vấn tự luyện:** Vì sao trình phát phải nằm ngoài Router? · `postMessage` với `targetOrigin` cụ thể bảo vệ được gì? · Vì sao dùng `.catch()` cho từng trường khi đọc localStorage?

# Phần 12 — Mở mọi loại file ngay trong app: panel bên kiểu artifact (0.15.0, 07/12/2026)

## 60. Dùng thế nào

- **Panel bên phải** mở được ở MỌI trang: bấm `Alt + O`, nút "mở / xem file" ở thanh bên, lệnh Ctrl+K "Mở / xem file", hoặc **kéo thả file vào bất kỳ đâu**.
- Kéo cạnh trái để đổi bề rộng (hoặc chọn tay nắm rồi bấm ← →), nút phóng to, `Esc` để đóng. Điện thoại: panel phủ toàn màn hình.
- Mở được: **PDF, ảnh, Word (.docx), Excel (.xlsx), PowerPoint (.pptx), Markdown, code, CSV, JSON, HTML, âm thanh, video, file chữ**. File Google Docs/Sheets/Slides trên Drive được xuất ra PDF khi ghim.
- Split Reader cũng mở được mọi loại file trên (PDF vẫn có ghi chú/tiến độ như cũ). Nút 📖 trong panel mở cùng file trong Reader.
- File Office đời cũ (.doc/.xls/.ppt) là định dạng nhị phân → chưa đọc được, app gợi ý lưu lại thành .docx/.xlsx/.pptx hoặc tải về.

## 61. Vì sao không thêm thư viện mà vẫn đọc được Word/Excel/PowerPoint

- File `.docx/.xlsx/.pptx` thực chất là **file ZIP chứa XML**. Trình duyệt hiện đại có sẵn `DecompressionStream('deflate-raw')` → chỉ cần tự đọc mục lục ZIP (End Of Central Directory → Central Directory → từng file) là giải nén được.
- XML được parse bằng parser nhỏ tự viết (không dùng `DOMParser` vì Web Worker không có).
- Ví dụ đời thường: thay vì mua cả bộ dụng cụ (thư viện vài trăm KB), mình chỉ dùng cái tua vít có sẵn trong nhà (API trình duyệt) cho đúng việc cần làm.
- Đổi lại: chỉ hiển thị **nội dung** (chữ, tiêu đề, danh sách, bảng, ảnh, slide, ghi chú) — bố cục có thể khác bản gốc, app ghi rõ điều này.

## 62. An toàn & hiệu năng

- Loại file đoán theo **magic bytes trước** (`%PDF-`, `PK..`, PNG...), sau đó mới tới đuôi/MIME → đổi đuôi không lừa được. File `.pdf` giả vẫn bị chặn.
- **ZIP bomb**: mỗi file bên trong giới hạn 64MB sau giải nén.
- Parse Office chạy trong **Web Worker** (đúng quy tắc không chặn main thread); worker lỗi thì tự chạy lại ở main thread.
- HTML hiển thị trong `iframe sandbox=""` (không chạy script, không gửi form); SVG qua `<img>` (script trong SVG không chạy). Object URL được thu hồi khi đóng.
- Code chỉ tô màu khi < 150k ký tự, bảng chia trang 300 dòng → file lớn không làm treo.
- File luôn lưu ở IndexedDB trên máy → mở lại không cần mạng; Reader và panel dùng chung một nguồn.

## 63. Kiểm chứng

- `tests/unit/fileViewerLib.test.ts` (29 test: nhận diện loại, ZIP có/không nén, XML, docx/xlsx/pptx mẫu dựng bằng `tests/fixtures/makeZip.ts`, CSV, JSON); `localDocuments` thêm ca nhận file không phải PDF; `googleDrive`/`googlePicker` cập nhật.
- E2E mới `file-viewer.spec.ts`: Alt+O → chọn .md/.csv/.docx (nén deflate, qua Worker thật) → xem → chuyển trang vẫn còn → mở trong Reader → Esc đóng.
- Oxlint sạch · `tsc` sạch · Vitest **540/540** (62 file) · E2E **19/19** · chụp màn hình desktop (tối) + điện thoại (sáng).
- **Việc của chủ dự án:** deploy lại Edge Function `google-drive` (`supabase functions deploy google-drive`) để đồng bộ Drive lấy được các loại file mới.

**Câu hỏi phỏng vấn tự luyện:** Vì sao nhận diện file bằng magic bytes an toàn hơn đuôi file? · ZIP bomb là gì, chặn thế nào? · `sandbox=""` trên iframe tắt những gì?

## 64. Sổ học cá nhân và luồng ôn thi cho sinh viên nhiều ngành (0.16.0, 07/12/2026)

- **Bắt đầu học.** Trang chào mở sổ cá nhân trống bằng lựa chọn “Bắt đầu với môn của tôi”. Thêm môn, bấm “Soạn đề ôn tập” trên thẻ môn, nhập câu hỏi và đáp án rồi chọn “Lưu đề và luyện tập”. Câu trả lời ngắn được chấm tự động. Câu tự luận có đáp án mẫu để người học tự chấm. Người dùng có thể soạn nhiều câu trong một đề. Các công cụ Thuật toán, Tiếng Anh và Đồ thị nằm trong mục mở rộng ở sổ cá nhân và Cloud.
- **Dữ liệu cục bộ.** Chế độ `personal` dùng lại `LocalGuestRepository`, với hai kho IndexedDB riêng `studyos-personal` và `studyos-personal-files`. Sổ cá nhân bắt đầu trống và bỏ qua seed Demo. Demo cũ tiếp tục mở bằng lựa chọn đã lưu. Cả hai hỗ trợ sao lưu dữ liệu học JSON, còn file đính kèm phải giữ riêng. Khi đặt lại Demo, hộp thoại hiển thị số mục từng loại, nút tải bản sao và bước xác nhận trước khi ghi.
- **Ngoại tuyến.** QueryClient tách theo không gian học và tài khoản. Query dùng `offlineFirst`, mutation dùng `always` để repository được thực thi khi mất mạng. Phạm vi offline của Cloud phụ thuộc loại dữ liệu mà OfflineRepository hỗ trợ. Workbox lưu cả PDF worker đuôi `.mjs`.
- **Đang làm bài.** Bản nháp trong sessionStorage gắn với tab, chế độ lưu, tài khoản Cloud, đề và kiểu thi. Khi quay lại hoặc tải lại trang, app kiểm tra bản nháp bằng Zod và dùng hạn nộp ban đầu. Lượt thi và lỗi sai có ID ổn định qua các lần thử lưu. Đóng tab chấm dứt phạm vi lưu nháp.
- **Thống kê.** Readiness chỉ hiện điểm tổng khi có đủ dữ liệu cho cả ba thành phần. Radar chỉ so sánh giá trị quan sát được. Báo cáo toàn bộ lấy cả phiên học cũ và lượt thi trước buổi tập trung đầu tiên. Truy vấn Supabase đọc theo trang và thứ tự xác định.
- **Kiểm chứng local.** Lint, TypeScript và build production đạt. 544 unit test trong 63 file và 23 luồng Playwright. Bốn luồng mới ở `tests/e2e/personal-study.spec.ts` thử ngắt mạng thật trong trình duyệt, quay lại bài đang làm, đặt lại Demo, lịch sử 61 lượt thi và soạn đề tự luận ở màn hình 375 px.
- **Bàn giao.** Phiên này chưa triển khai lên hosting. Cần kiểm tra với tài khoản Supabase thật việc nộp đề, đồng bộ lỗi sai và đọc báo cáo qua nhiều trang. Cần quan sát sinh viên các ngành tự thêm môn, soạn đề đầu tiên và quay lại ôn lỗi để đánh giá độ phù hợp thực tế.

## 65. Đầu việc theo môn, sửa đề và tạo tài liệu (0.17.0, 07/12/2026)

- Sinh viên có thể theo dõi đồ án, bài thực hành hoặc thực tập bằng đầu việc có hạn nộp. Trang môn học hiển thị việc trễ hoặc đến hạn trong bảy ngày, lịch thi, số chương gợi ý và thẻ cần ôn. Môn bỏ trống số chương dùng kết quả thi và thẻ ôn để tính độ sẵn sàng khi có đủ dữ liệu.
- Trình soạn đề lưu nháp trên trình duyệt, tách theo không gian học và bộ đề. Có thể sửa đề đã lưu, thêm câu trắc nghiệm một hoặc nhiều lựa chọn và nhập các đáp án ngắn tương đương trên từng dòng.
- Trong Artifact (Alt + O) và Split Reader, **Tạo tài liệu** lưu PDF nhiều trang với phông Noto Sans, Word (.docx) hoặc mã nguồn LaTeX (.tex) vào kho tài liệu trên thiết bị. Worker chạy jsPDF. fflate đóng gói Word. Giấy phép phông ở `public/LICENSE-NotoSans.txt`.
- Trình xem bổ sung nội dung OpenDocument, văn bản EPUB theo thứ tự chương, tệp trong ZIP/CBZ/JAR và ô cùng kết quả dạng chữ của Jupyter. Từng mục ZIP xem trước tối đa 8 MB. Office đời cũ cần chuyển đổi. LaTeX mở dạng mã nguồn.
- Dexie v8 thêm đầu việc và nhận sao lưu từ phiên bản trước. Cloud dùng migration 007 cho bảng đầu việc có RLS, môn có thể có 0 chương và RPC sửa đề trong một giao dịch. Cần triển khai lại Edge Function `google-drive` rồi đồng bộ toàn bộ để tìm tài liệu cũ thuộc các định dạng mới.
- Kiểm tra trên bản build production với Edge, gồm tạo và tải cả ba định dạng khi ngắt mạng, trích được chữ tiếng Việt có dấu từ PDF sang trang thứ hai, đọc mẫu ODS/EPUB/ZIP/Jupyter, phục hồi nháp và chấm đáp án tương đương. Tổng cộng 553 unit test và 27 E2E đạt. Chưa triển khai hay thử Cloud trực tiếp.

## 66. Giảm chunk JavaScript chính khi mở app (08/12/2026)

- **Vấn đề:** chunk `index` nặng 762 kB (234 kB gzip). Mọi trang đã lazy-load sẵn, nên phải đo xem bên trong có gì. Mình build với sourcemap rồi cộng số byte theo từng module. Kết quả: react-dom 202 kB, dexie 96 kB, zod 93 kB, react-router 37 kB, TanStack Query 32 kB. Đây là thư viện lõi trang đầu cần ngay, không cắt được.
- **Cách làm 1: lazy-load phần không cần cho lần vẽ đầu.** Màn hình chào chỉ hiện lần đầu vì app nhớ chế độ. Bảng lệnh `Ctrl K`, bảng nháp `Alt D`, Recruiter Tour và panel xem file chỉ tải code khi được mở.
- **Bẫy gặp phải:** phím tắt từng nằm trong chính component bảng lệnh và bảng nháp. Khi lazy-load, bấm phím trước lúc chunk tải xong thì không có ai nghe phím, và 2 E2E fail đúng chỗ này. Sửa bằng cách chuyển phím mở/đóng sang `app/useGlobalHotkeys.ts` (nằm trong chunk chính). Các phím chỉ dùng khi đang mở (hoàn tác, chọn công cụ) vẫn ở trong component.
- **Cách làm 2: tách thư viện lõi ra chunk riêng** (`build.rolldownOptions.output.codeSplitting.groups`, cú pháp Vite 8/Rolldown thay cho `manualChunks`). `react-vendor` gồm react, router, TanStack, zustand. `data-vendor` gồm dexie, zod. Thư viện ít đổi nên trình duyệt giữ cache qua các bản cập nhật app. Mình cố ý **không** gom cả `node_modules`, vì làm vậy sẽ kéo pdf.js và shiki (đang lazy) vào lần tải đầu.
- **Kết quả:** `index` còn 160 kB (51 kB gzip), `react-vendor` 294 kB, `data-vendor` 194 kB. Code của app đổi thì chỉ phải tải lại khoảng 51 kB gzip. Cảnh báo chunk lớn còn lại đến từ `cpp` (ngữ pháp C++ của Shiki, 61 kB gzip). File này chỉ tải khi tô màu code C++, nên mình giữ nguyên.
- Kiểm tra: lint, typecheck, 554 unit test, 30 E2E đạt.

## 67. Tự tải lại khi có bản mới, duyệt Google Drive theo thư mục (08/12/2026)

### Lỗi "Failed to fetch dynamically imported module"

- **Triệu chứng:** đang dùng app, chuyển công cụ hoặc đổi tài khoản thì hiện "Trang này gặp lỗi" kèm dòng trên.
- **Nguyên nhân (version skew, lệch phiên bản):** tên file JS có mã hash (`index-abc.js`). Mỗi lần deploy, file đổi tên và file cũ bị xóa khỏi GitHub Pages. Tab đang mở vẫn chạy code cũ, nên khi mở trang lazy chưa tải, nó xin file tên cũ và nhận 404. Đợt tách chunk ở mục 66 làm đổi tên nhiều file nên lỗi dễ gặp hơn.
- **Cách chữa (theo tài liệu Vite):** `src/lib/chunkReload.ts` bắt sự kiện `vite:preloadError` và tự tải lại trang **một lần** để nhận bản mới. Error Boundary cũng nhận ra loại lỗi này: nó tự tải lại, và nếu vẫn lỗi thì hiện "Có bản cập nhật mới" kèm nút "Tải lại ứng dụng" thay cho thông báo kỹ thuật. Lỗi này không gửi lên Sentry vì không phải bug.
- **Chốt chặn vòng lặp:** lần tải lại được ghi vào `sessionStorage`. Nếu trong 15 giây lại lỗi (mạng hỏng thật) thì không tự tải lại nữa, tránh trang nhấp nháy mãi.

### Duyệt Drive như drive.google.com

- **Trước đây:** hộp thoại chỉ có danh sách phẳng các file đã đồng bộ, phải nhớ tên file để lọc.
- **Bây giờ:** tab mặc định là **Duyệt thư mục**. Có các mục Drive của tôi, Được chia sẻ, Gần đây và nút tắt tới thư mục Drive của từng môn. Đường dẫn bấm được để quay lại, thư mục xếp trước, xem dạng lưới hoặc danh sách, ô tìm theo tên trên toàn Drive. Icon có màu theo loại file (PDF đỏ, Word xanh, Excel lục, PowerPoint vàng). Tab **Đã đồng bộ** giữ danh sách cũ, có lọc theo môn.
- **Vì sao gọi thẳng Drive API mà không dùng bảng `drive_resources`:** bảng chỉ lưu file đã đồng bộ, không lưu cây thư mục. Quyền `drive.readonly` đã có sẵn, và access token đã nằm trong RAM (làm mới tự động), nên không cần sửa Edge Function hay database. Cách này cũng thấy cả file chưa đồng bộ.
- **Chi tiết:** `lib/driveBrowse.ts` là logic thuần: tạo câu truy vấn `q` (escape dấu nháy để tên file có `'` không phá được truy vấn), đi theo shortcut tới thư mục hoặc file đích, chặn file Google không xuất được (Forms, Sites). Mở file từ thư mục của môn thì tự gắn vào môn đó (thư mục gần nhất thắng, giống Edge Function khi đồng bộ). `useDriveFolder` dùng `useInfiniteQuery` cho nút "Xem thêm" và cache 60 giây khi quay lại thư mục vừa xem.
- Kiểm tra: lint, typecheck, 567 unit test (thêm `chunkReload`, `driveBrowse`), 31 E2E (thêm luồng duyệt thư mục giả lập Drive API: vào thư mục, quay lại bằng đường dẫn, tìm kiếm, mở file). Đã xem ảnh chụp giao diện ở 1280px và 390px.

## 68. Tạo đề thi bằng AI từ form đề và tài liệu (08/12/2026)

- **Luồng:** Thi thử → **Tạo đề bằng AI** → mô tả form đề (hoặc chọn file form đề / đề mẫu) → chọn tài liệu trong kho hoặc thêm từ máy → chọn môn, số câu, thời gian. Claude đối chiếu từng yêu cầu của form đề với tài liệu:
  - **Thiếu:** app liệt kê phần thiếu ("Chương 5 – Bảo mật: cần slide chương 5"). Bạn thêm tài liệu rồi tạo lại, hoặc bấm **Vẫn tạo với phần đang có**.
  - **Đủ:** app chuyển kết quả thành đề, kiểm tra bằng Zod, lưu, rồi mở trình sửa đề để bạn xem lại trước khi thi.
- **Hai đường kết nối:**
  - **Cloud và server có key:** Edge Function `exam-generator` gọi Claude Opus 5.5. API key chỉ nằm trong secret của Supabase. System prompt và JSON schema cố định ở server, nên key không thể bị dùng làm chatbot tự do. Có bật `fallbacks: "default"` (khi bộ lọc an toàn từ chối nhầm, API tự chạy lại bằng model dự phòng).
  - **Demo, Sổ cá nhân, chưa có key hoặc hết lượt:** app chép prompt, mở claude.ai, bạn đính kèm file ở đó (có nút tải file về), rồi dán JSON về. **Vì sao không dùng thẳng tài khoản claude.ai:** Anthropic không cho app bên ngoài dùng tài khoản claude.ai, chỉ cho dùng API key trả phí theo token.
- **Vì sao Claude trả JSON "phẳng"** (`correctIndexes`, `correctTexts`) thay vì `correctAnswer` nhiều kiểu: schema không có `anyOf` thì structured outputs chắc chắn khớp, và người đọc prompt cũng dễ hiểu. `lib/aiExam.ts` đổi sang câu hỏi chuẩn rồi validate lại bằng `ExamQuestionSchema`. Câu nào sai (ví dụ đáp án trỏ tới phương án không tồn tại) thì bị bỏ kèm cảnh báo, không bao giờ lưu đề hỏng.
- **Tài liệu gửi cho Claude** (`lib/aiExamDocs.ts`): PDF và ảnh gửi nguyên file, vì Claude đọc được cả hình, bảng và công thức. Word, PowerPoint và Excel thì trích chữ bằng parser Office có sẵn (chạy trong Worker). Markdown, code và văn bản thì gửi dạng chữ. Tổng tối đa 20 MB cho một lần.
- **Giới hạn lượt chống tiêu tiền vô tội vạ** (`database/008_ai_usage.sql`): mình cố ý không dùng `sync_checkpoints`, vì policy bảng đó cho người dùng ghi dòng của mình, tức là ai cũng tự đặt lại bộ đếm được. Bảng `ai_usage` chỉ cho đọc. Chỉ Edge Function (service role) mới gọi được `ai_usage_take`, và hàm này tăng bộ đếm bằng một câu `INSERT … ON CONFLICT DO UPDATE … WHERE count < limit`, nên 2 request cùng lúc không vượt giới hạn được. Đã chạy thử trên PGlite: lượt thứ 3 khi giới hạn là 2 trả `null`, người dùng bị chặn cả khi sửa bảng lẫn khi tự gọi hàm.
- **Bẫy gặp phải:** khi thêm file từ máy, xóa `input.value` trước khi đọc `FileList` làm danh sách rỗng (vì `FileList` là danh sách "sống"). Sửa bằng cách chép ra mảng trước. E2E đã bắt được lỗi này.
- Kiểm tra: lint, typecheck, 579 unit test (thêm `aiExam`), 34 E2E (thêm chép–dán có báo thiếu tài liệu, JSON sai, và đường Cloud giả lập Edge Function). Edge Function đã type-check với `@anthropic-ai/sdk` 1.18.0 thật (cài ở thư mục tạm, không thêm vào dự án). **Chưa gọi Claude thật** vì cần API key của bạn.

## 69. Guest không tải code Cloud + dò lại server (09/12/2026)

- **Tách chunk Cloud Mode** (`src/repositories/cloud.ts`): `SupabaseRepository`, hàng đợi offline và Sync Engine giờ nằm trong một chunk riêng, chỉ tải khi vào Cloud Mode. Chunk `RepositoryProvider` mà ai cũng tải giảm từ 55 kB xuống 17 kB; phần 36 kB còn lại chỉ người dùng Cloud mới tải.
  - **Tại sao dùng `use(promise)`:** React 19 cho phép "chờ" một promise ngay trong component; khi chưa xong, React hiện `<Suspense fallback>` ("Đang mở không gian Cloud…"). Promise phải **ổn định** (cùng một object mỗi lần render), nên `loadCloudRepository()` giữ nó ở biến cấp module. Nếu tải lỗi vì mạng, biến được xóa để lần sau thử lại, còn lỗi hiện qua ErrorBoundary sẵn có (bản cũ bị xóa sau deploy thì `chunkReload` tự tải lại trang).
  - `use()` được phép gọi trong `if`/toán tử 3 ngôi, khác với các hook khác.
- **Thống kê không gọi lại RPC đang thiếu:** khi server trả `PGRST202` (chưa chạy SQL 006), app nhớ trong phiên và tính ở client luôn, khỏi một request 404 mỗi lần mở trang. Lỗi mạng hoặc 5xx thì vẫn thử lại lần sau.
- **Dò server bằng anon key** (chỉ đọc những gì RLS cho phép): `007` ✅, function `google-drive` ✅; `006`, `008`, `codeforces-sync`, `exam-generator` chưa có. Bảng ở đầu `docs/VIEC_CAN_LAM.md` đã cập nhật.
- Kiểm tra: lint, typecheck, Vitest 581/581 (thêm `remoteDailyMinutes`), E2E 34/34 (có các kịch bản Cloud giả lập).
