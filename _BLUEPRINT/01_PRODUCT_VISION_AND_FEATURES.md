# 01. TẦM NHÌN SẢN PHẨM & DANH MỤC TÍNH NĂNG ĐẦY ĐỦ (STUDYOS)

## 1. Triết lý sản phẩm
**StudyOS** không phải một ứng dụng ghi chú rời rạc hay bản sao cồng kềnh của Notion. Nó là một **Hệ điều hành Học tập Cá nhân (Personal Learning OS)** gắn thẳng trên thanh Taskbar Windows (PWA): mở máy lên là vào đúng nhịp học ngay trong 3 giây, không bị xao nhãng bởi tab YouTube hay mạng xã hội.

Mọi tính năng đều phục vụ đồng thời **2 đối tượng**:
- **Sinh viên các ngành:** Bắt đầu với môn của mình, soạn đề từ bài giảng và ôn lại câu sai. Công cụ lập trình là lựa chọn bổ sung. Có hứng thú mở app mỗi ngày, giảm ma sát lúc bắt đầu học, nhớ lâu hơn và nhìn thấy rõ tiến bộ của bản thân trước kỳ thi.
- **Người xem / Nhà tuyển dụng (GitHub & CV):** Mở link Demo lên là thấy "ồ wow" ngay lập tức cả về trải nghiệm lẫn chiều sâu kỹ thuật Full-stack.

---

## 2. Bộ 4 Không gian Lõi (Core Pillars)

### A. Kho Môn học & Tài liệu Google Drive (Subjects & Drive Vault)
- **Quản lý đa môn học linh hoạt:** Tự do thêm/sửa môn học theo từng học kỳ (*Giải tích, Đại số tuyến tính, Mạng máy tính, OOP, CTDL & Giải thuật, Tiếng Anh...*), gắn màu sắc, tín chỉ, giảng viên và ngày thi.
- **Kết nối Google Drive thông minh (`drive.file` + Google Picker):**
  - Mỗi môn liên kết trực tiếp tới thư mục/tệp trên Google Drive — không tốn dung lượng server riêng.
  - Tự động lập chỉ mục metadata (tên file, thẻ tag, môn học, ghi chú liên kết) để tìm kiếm tức thì.
  - **Offline PDF Pinning:** Ghim các file giáo trình/đề cương quan trọng vào **Cache Storage / IndexedDB** để mang máy ra thư viện, quán cà phê mất mạng vẫn đọc mượt.
- **Trình học chia đôi màn hình (Split-Screen Study Reader):**
  - Nửa trái: Trình đọc PDF tích hợp (`PDF.js`) hỗ trợ phóng to, đánh dấu trang (bookmark), nhớ vị trí trang đọc dở.
  - Nửa phải: Trình soạn thảo **Markdown + công thức Toán LaTeX (`KaTeX`) + Code Block** tô màu cú pháp có nút Copy nhanh.
  - **Quick Capture to SM-2 (`Alt + N`):** Đang đọc PDF gặp định lý hay đoạn kiến thức quan trọng, bấm `Alt + N` tạo nhanh 1 thẻ Flashcard (Câu hỏi – Đáp án – Số trang nguồn) đẩy thẳng vào lịch ôn tập mà không rời khỏi trang đang đọc.

### B. Phòng Luyện tập, Thi thử & Kho Lỗi sai (Exam Engine & Mistake Vault)
- **Ngân hàng đề thi đa dạng:** Hỗ trợ trắc nghiệm 1 đáp án, nhiều đáp án, điền khuyết và câu hỏi tự luận kèm rubric tự chấm. Nhập/xuất đề siêu nhanh qua file `.json` / `.md` (Portable Decks chuẩn Zod).
- **Chế độ Thi thử "Boss Fight Mode":**
  - Giao diện toàn màn hình, đồng hồ đếm ngược, cảnh báo khi chuyển tab (giả lập áp lực phòng thi thật), cho phép đánh dấu cờ (Flag) các câu phân vân.
  - **Immutable Exam Snapshot:** Đóng băng đề và đáp án tại thời điểm thi để lịch sử điểm không bao giờ bị lệch nếu sau này bạn sửa ngân hàng câu hỏi.
  - **Post-Mortem Time Analytics:** Sau khi nộp bài, không chỉ báo điểm mà còn phân tích *thời gian bạn dành cho từng câu* — chỉ rõ câu nào "ngốn 4 phút mà vẫn chọn sai" để điều chỉnh chiến thuật làm bài.
- **Kho Lỗi sai (Mistake Vault):**
  - Mọi câu làm sai trong lúc thi thử tự động rơi vào Kho Lỗi sai.
  - Cho phép tự ghi nhận lỗi khi làm bài tập/code kèm phân loại nguyên nhân gốc (*Hổng lý thuyết / Đọc nhầm đề / Thiếu trường hợp biên / Nhầm công thức / TLE-MLE*).
  - Nút **"Tạo đề ôn tập từ lỗi sai"**: gom các câu từng sai thành 1 đề mini 15 phút để diệt tận gốc điểm yếu trước ngày thi.
- **Phân khu Code & Thuật toán (Algo Tracker):**
  - Đồng bộ tiến độ tự động qua **Codeforces API** (có Server Caching) hoặc nhập tay từ SPOJ/LeetCode/AtCoder.
  - Gắn thẻ dạng bài (Graph, DP, Greedy, Two Pointers...), lưu **Snippet Vault** (template code + độ phức tạp Big-O) và tự động lên lịch giải lại bằng thuật toán **Spaced Repetition (SM-2)** sau 1–3–7–14–30 ngày.

### C. Thanh Tập trung Bất tử (Persistent Focus Dock)
- Luôn neo gọn gàng ở đáy màn hình, **không bao giờ ngắt tiếng hay reset** khi bạn chuyển qua lại giữa các trang.
- **Pomodoro linh hoạt:** Hỗ trợ 25/5, 50/10, 90/20 hoặc đếm xuôi (Flowtime — học đến khi hết mạch rồi mới nghỉ).
- **Bộ trộn Âm thanh Tập trung bằng Web Audio API (Zero-Latency DSP):**
  - Tổng hợp trực tiếp bằng `OscillatorNode`, `BiquadFilterNode`, `GainNode`: **Sóng não Binaural Beats** (Alpha 10Hz thư giãn, Beta 16Hz tập trung, Gamma 40Hz học sâu), **Brown Noise / Pink Noise / White Noise** (cực êm tai khi ngồi quán cà phê).
  - Trộn thêm các lớp âm thanh môi trường có thanh trượt âm lượng riêng (tiếng mưa rào, tiếng thư viện yên tĩnh, tiếng phím cơ thocky nhẹ).
- **Hộp thoại chốt phiên 15 giây (Session Micro-Log):** Khi hết giờ Pomodoro, hỏi đúng 2 ô ngắn: *"Vừa hoàn thành gì?"* và *"Phiên sau mở máy làm tiếp từ đâu?"* — giúp lần học tới vào guồng ngay trong 5 giây.

### D. Bảng Thống kê & Điều hướng Toàn cục (Analytics & Command Center)
- **Command Palette (`Ctrl + K`):** Tìm kiếm tiếng Việt không dấu tốc độ mili-giây xuyên suốt mọi môn học, file Google Drive, ghi chú, câu sai và lệnh điều khiển nhanh (*"bắt đầu pomodoro 50p"*, *"bật zen mode"*, *"mở đề mạng máy tính"*).
- **Biểu đồ nhiệt cả năm (GitHub-style Study Heatmap)** & phân bổ thời gian theo từng môn.
- **Biểu đồ mạng nhện lỗ hổng kiến thức (Weakness Radar Chart):** Ghép điểm thi thử từng chương + độ nhớ SM-2 để chỉ rõ phần nào đang yếu nhất.

---

## 3. Bộ 6 Tính năng "Gây Nghiện Cho Người Học & Gây Wow Cho Nhà Tuyển Dụng" (Signature Differentiators)

Đây là những đặc tính nâng cấp giúp StudyOS khác biệt hoàn toàn với 99% đồ án sinh viên trên GitHub:

### 1. Bản đồ Tri thức Tương tác (Interactive Knowledge Graph)
- Vẽ mạng lưới liên kết động (kiểu Obsidian dùng `react-force-graph` hoặc `React Flow`) kết nối: **Môn học ↔ Ghi chú ↔ Tài liệu Drive ↔ Câu sai ↔ Bài thuật toán**.
- Ghi chú hỗ trợ cú pháp `[[Tên ghi chú hoặc Bài toán]]` để tự tạo cạnh nối trên đồ thị.
- *Giá trị:* Người học nhìn thấy bức tranh toàn cảnh kiến thức học kỳ; nhà tuyển dụng mở Demo lên kéo thả các nút đồ thị sáng mượt sẽ ấn tượng ngay lập tức.

### 2. Chỉ số "Sẵn sàng Đi thi" & Bộ chia tải Tự động (Predictive Readiness Score & Exam Pacer)
- Nhập ngày thi và mục tiêu cho từng môn -> Hệ thống tính **Readiness Score (0–100%)** dựa trên công thức minh bạch:
  $$	ext{Readiness} = 0.35 	imes 	ext{Độ phủ tài liệu} + 0.40 	imes 	ext{Điểm thi thử có trọng số thời gian} + 0.25 	imes 	ext{Độ ổn định thẻ SM-2}$$
- Tự động sinh định mức mỗi ngày (*"Còn 9 ngày thi Mạng máy tính — Readiness 68%. Hôm nay cần: đọc 1 slide Chương 4 + làm lại 8 câu sai VLSM"*). Nếu bạn lỡ nghỉ 1 ngày, thuật toán tự tái phân bổ đều cho các ngày còn lại thay vì dồn đống gây nản.

### 3. Bảng Nháp Nhanh tích hợp (Quick Scratchpad Canvas)
- Một ngăn kéo trượt ra từ cạnh phải (phím tắt `Alt + D`) tích hợp bảng vẽ Canvas tối giản (hỗ trợ vẽ đường thẳng, mũi tên, nút đồ thị, tẩy, xóa nhanh).
- Cực kỳ hữu dụng khi giải bài toán đồ thị, vẽ cây nhị phân, chia mạng con VLSM hoặc nháp tích phân ngay trên màn hình mà không cần tìm giấy nháp. Có nút chụp ảnh bảng nháp gắn thẳng vào ghi chú hoặc Mistake Vault.

### 4. Chế độ Học theo Bối cảnh 1-Click (Contextual Study Presets)
Thay vì bấm 5 nút mỗi khi ngồi vào bàn, tạo sẵn các nút kích hoạt nhanh (có thể tự tùy biến):
- **🌙 Học khuya (Late Night Deep Dive):** Giao diện *Warm Dark* dịu mắt + Zen Mode ẩn sidebar + Pomodoro 50/10 + Brown Noise 30% + Gamma 40Hz 15%.
- **⚡ Cày thuật toán (Algo Grind):** Mở thẳng hàng đợi bài Codeforces/SM-2 đến hạn + bật Scratchpad vẽ đồ thị + Pomodoro 45/10.
- **🔥 Nước rút trước thi (Exam Crunch):** Mở Exam Countdown + Mistake Vault + chế độ Thi thử Boss Fight.

### 5. Cơ chế Gamification Tinh tế kiểu Kỹ sư (Dev-Grade Motivation)
Không làm hiệu ứng hoa lá trẻ con, mà dùng phong cách tối giản truyền cảm hứng:
- **Subject Mastery Level & XP:** Mỗi phút tập trung, mỗi bài thi thử hay thẻ SM-2 hoàn thành cộng XP vào đúng môn học đó (ví dụ: *Mạng máy tính — Lv.5 | 1,420 XP*).
- **Focus Consistency Streak + Streak Freeze:** Giữ chuỗi ngày học liên tục, tự động tặng **1 khiên bảo vệ Streak/tuần** khi bạn hoàn thành mục tiêu tuần — giúp bạn không bị mất động lực nếu có ngày bận việc đột xuất hay di chuyển xa.
- **Weekly Wrap-up Card:** Cuối mỗi tuần tự tạo một tấm thẻ tổng kết đẹp mắt (tổng giờ tập trung, môn cày nhiều nhất, số lỗi sai đã tiêu diệt, giờ học hiệu quả nhất trong ngày) có thể tải về dạng ảnh PNG.

### 6. Chế độ "Recruiter Guided Tour" 30 Giây & Xuất Báo cáo PDF
- Khi người lạ (nhà tuyển dụng) vào web ở chế độ **Guest / Demo Mode**, có một thanh nổi nhỏ *"Chế độ Demo cho Nhà tuyển dụng — Xem nhanh 4 điểm nhấn kỹ thuật (30s)"* dẫn họ thử lần lượt:
  1. Bấm `Ctrl + K` gõ tiếng Việt không dấu `"mang may tinh"` xem PostgreSQL/IndexedDB Fuzzy Search.
  2. Bật thử bộ tổng hợp sóng âm Web Audio API trên Focus Dock.
  3. Mở chế độ chia đôi PDF + Markdown/LaTeX + Bảng nháp Canvas.
  4. Xem Interactive Knowledge Graph & Weakness Radar Chart.
- Thêm nút **Xuất Tổng kết Học kỳ (PDF)** để người học lưu trữ thành quả sau mỗi kỳ thi.
