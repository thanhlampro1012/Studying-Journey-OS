# StudyOS

[![CI](https://github.com/thanhlampro1012/Studying-Journey-OS/actions/workflows/ci.yml/badge.svg)](https://github.com/thanhlampro1012/Studying-Journey-OS/actions/workflows/ci.yml)

**Tiếng Việt** | [English](README.en.md)

Cuốn vở điện tử của sinh viên. Mở ra là thấy hôm nay phải làm gì, học môn nào mấy giờ, còn bao nhiêu ngày tới buổi thi. Cài được lên máy như một app, mất mạng vẫn dùng được.

**Dùng thử:** <https://thanhlampro1012.github.io/Studying-Journey-OS/>. Bấm "Xem sổ mẫu" để lật cuốn vở của một bạn năm hai đang ôn thi, hoặc "Mở vở mới" để viết tên mình vào nhãn. Không cần tài khoản.

![Bàn học: trang vở của hôm nay, tờ lịch ngày thi và vở các môn](docs/screenshots/home-light.png)

| Bài thi được chấm bút đỏ | Bảng đen (giao diện tối) |
| :---: | :---: |
| ![Bài thi thử có ô điểm, lời phê và phần chữa từng câu](docs/screenshots/exam-light.png) | ![Trang ôn thẻ trên nền bảng xanh](docs/screenshots/review-dark.png) |
| **Thời khoá biểu** | **Phiếu bé ngoan mỗi tuần** |
| ![Thời khoá biểu tuần, nhập bằng một câu](docs/screenshots/timetable-light.png) | ![Phiếu bé ngoan tổng kết một tuần tự học](docs/screenshots/slip.png) |

## Trong vở có gì

- **Bàn học.** Việc phải nộp, thẻ tới hạn, buổi học hôm nay, tờ lịch ngày thi gần nhất. Gõ "nộp bài lab mạng thứ 6" là thành một việc có hạn.
- **Thời khoá biểu.** Gõ "thứ 3, thứ 5 7h-9h30 giải tích B4-302" là buổi học nằm vào bảng. Chồng giờ thì báo. In ra giấy được.
- **Giờ tự học.** Cây thước ở đáy màn hình là đồng hồ, hết giờ thì trống trường đánh. Sang trang khác hay mở tab khác đồng hồ vẫn chạy. Tiếng mưa, tiếng ve, quạt trần đều do máy tự tạo, không tải tệp âm thanh nào.
- **Đọc và ghi.** Giáo trình một bên, ghi chú một bên. Đọc được PDF, Word, Excel, PowerPoint, EPUB, notebook. Bôi đen một câu rồi bấm `Alt N` là thành thẻ ôn.
- **Ôn thẻ.** Thẻ quên thì gặp lại sớm, thẻ nhớ thì giãn ra (thuật toán SM-2).
- **Thi thử.** Tự soạn đề, nhập đề từ tệp hoặc nhờ Claude ra đề từ slide của mình. Nộp bài có điểm và lời phê, câu sai tự vào sổ lỗi sai.
- **Sổ lỗi sai.** Ghi sai ở đâu, vì sao, làm đúng thế nào. Có thể ra một đề ngắn từ các lỗi chưa sửa.
- **Thống kê và báo cáo.** Bảng điểm sẵn sàng của từng môn, một năm tự học, phiếu bé ngoan để khoe bạn, báo cáo học kỳ in ra PDF.
- **Thêm cho ai cần:** sổ bài thuật toán lấy từ Codeforces, sơ đồ các trang ghi chú nối với nhau, góc tiếng Anh, giấy nháp vẽ tay (`Alt D`).

`Ctrl K` tìm mọi thứ, không cần gõ dấu.

Dữ liệu nằm trong trình duyệt của bạn. Có nút sao lưu cả sổ ra một tệp. Muốn dùng trên nhiều máy thì đăng nhập Google để đồng bộ (cần dựng Supabase, xem bên dưới).

## Chạy trên máy

Cần Node.js 22 trở lên.

```bash
npm install
npm run app    # build rồi mở bản cài được ở http://localhost:4173
npm run dev    # chế độ phát triển, http://localhost:5173
```

Không phải cấu hình gì. Muốn bật đồng bộ:

1. Tạo project Supabase, chạy các tệp trong `database/` theo thứ tự từ `001` đến `010`.
2. Chép `.env.example` thành `.env.local`, điền `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY`.

Các bước chi tiết (Google, Edge Function, đưa lên mạng) ở [`docs/VIEC_CAN_LAM.md`](docs/VIEC_CAN_LAM.md).

## Bên trong

React 19, TypeScript, Vite, Tailwind CSS 4, Dexie (IndexedDB), TanStack Query, Zustand, Zod. Phần đồng bộ dùng Supabase.

```mermaid
flowchart LR
  UI["Giao diện<br/>src/features"] --> REPO{{"IRepository"}}
  REPO --> LOCAL["Trên máy<br/>Dexie, IndexedDB"]
  REPO --> QUEUE["Hàng đợi offline"] --> CLOUD["Supabase<br/>PostgreSQL + RLS"]
  UI -.-> WORKER["Web Worker<br/>PDF, Word, sơ đồ"]
  UI --- DOCK["Đồng hồ và âm thanh<br/>nằm ngoài Router"]
```

- Giao diện chỉ biết `IRepository`, nên sổ trên máy và sổ đồng bộ dùng chung mọi trang.
- Khi đồng bộ, thay đổi ghi vào hàng đợi trên máy trước rồi mới gửi. Hai máy cùng sửa một ghi chú thì giữ cả hai bản.
- Dữ liệu vào ra đều qua Zod. Mọi bảng trên Supabase đều bật Row Level Security. Refresh token của Google Drive chỉ nằm ở server, đã mã hóa.
- Phần tính toán (SM-2, chấm thi, điểm sẵn sàng, xếp sơ đồ, đọc câu tiếng Việt) là hàm thuần có test riêng.

```bash
npm test           # 647 unit test
npm run e2e        # 49 luồng Playwright trên bản build thật
npm run lint
npm run typecheck
```

Đọc thêm: [tiến độ](PROGRESS.md), [nhật ký kỹ thuật](docs/NHAT_KY_PHAT_TRIEN.md), [tài liệu thiết kế](_BLUEPRINT/).

Phông chữ viết tay và phông chữ in dùng giấy phép SIL OFL, xem [`public/LICENSE-fonts.txt`](public/LICENSE-fonts.txt).
