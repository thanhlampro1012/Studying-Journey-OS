# 03. THIẾT KẾ CƠ SỞ DỮ LIỆU POSTGRESQL & BẢO MẬT RLS

File SQL hoàn chỉnh sẵn sàng chạy nằm tại **`database/001_initial_schema.sql`**. Tài liệu này giải thích kiến trúc đằng sau 13 bảng dữ liệu để bạn nắm vững và tự tin trình bày khi phỏng vấn.

---

## 1. Tổng quan 13 Bảng Quan hệ

| Nhóm | Bảng | Vai trò chính |
| :--- | :--- | :--- |
| **Người dùng & Bảo mật** | `profiles` | Hồ sơ người học, cài đặt theme, preset học tập, số `streak_freezes`, cấu hình Codeforces handle. |
| | `user_oauth_tokens` | **(Server-only)** Lưu Google Drive `refresh_token_encrypted` (AES-256-GCM) và `drive_start_page_token` cho Delta Sync. **Chặn 100% truy cập từ Client via RLS.** |
| **Môn học & Tài liệu** | `subjects` | Môn học (tên, mã môn, màu sắc, `exam_date`, `target_chapters`, `drive_folder_id`, `xp`). |
| | `drive_resources` | Metadata file trên Google Drive (`drive_file_id`, `mime_type`, `last_read_page`, `is_pinned_offline`, `tags`). |
| | `notes` | Ghi chú Markdown/LaTeX/Code gắn với môn học hoặc file PDF; tự động lưu mảng `wiki_links` để dựng Knowledge Graph. |
| **Thi thử & Kho Lỗi sai** | `exam_banks` | Bộ đề thi thử (nhập tay hoặc import từ Portable Deck). |
| | `exam_questions` | Câu hỏi thuộc `exam_banks` (loại câu, nội dung Markdown/LaTeX, đáp án, chương/chủ đề, giải thích). |
| | `exam_attempts` | Lịch sử các lần thi thử — lưu **`snapshot_json`** đóng băng đề/đáp án + **`time_per_question_json`** cho Post-Mortem Analytics. |
| | `mistake_vault` | Kho lỗi sai (tự động chép từ câu sai khi thi hoặc tự thêm từ bài tập/code), phân loại `root_cause` & trạng thái đã khắc phục (`mastered`). |
| **Thuật toán & SM-2** | `algo_problems` | Danh sách bài lập trình (Codeforces/SPOJ/LeetCode), rating, tags, `snippet_code`, độ phức tạp Big-O. |
| | `sm2_cards` | Hàng đợi ôn tập ngắt quãng dùng chung cho cả Flashcard lý thuyết (Quick Capture), Câu sai và Bài thuật toán (`ease_factor`, `interval_days`, `repetitions`, `next_review_at`). |
| **Tập trung & Đồng bộ** | `focus_sessions` | Nhật ký từng phiên Pomodoro/Flowtime (`subject_id`, `duration_minutes`, `preset_used`, `micro_log_done`, `micro_log_next`). |
| | `sync_checkpoints` | Theo dõi mốc đồng bộ thiết bị / lịch sử cache API bên ngoài (như Codeforces API TTL). |

---

## 2. 4 Điểm ăn tiền trong thiết kế Database (Rất đáng ghi vào CV)

### 1. Row Level Security (RLS) tuyệt đối
- Mọi bảng đều bật `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`.
- Chính sách chuẩn: `USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id)`.
- Riêng bảng `user_oauth_tokens`: **không tạo bất kỳ policy SELECT/INSERT/UPDATE nào cho role `authenticated` hay `anon`**. Chỉ có `service_role` (Edge Function / Backend Server) mới đọc và giải mã được Refresh Token.

### 2. Tìm kiếm Tiếng Việt Không dấu & Gõ sai chính tả (`unaccent` + `pg_trgm`)
- Cài sẵn 2 PostgreSQL extension: `unaccent` và `pg_trgm`.
- Tạo hàm `immutable_unaccent(text)` và cột sinh tự động (`GENERATED ALWAYS AS ... STORED`) hoặc **GIN Trigram Index** trên `notes`, `drive_resources`, `subjects`, `mistake_vault`.
- Hàm RPC `search_workspace(query_text text)` trả về kết quả xếp hạng theo độ tương đồng (`similarity`) trong vài mili-giây: gõ `"mang may tinh"` hay `"vlsm subnet"` đều khớp chính xác `"Mạng máy tính — Chia mạng con VLSM"`.

### 3. Đóng băng Lịch sử Thi thử (Immutable Snapshot Pattern)
- Sai lầm phổ biến của sinh viên khi làm app thi trắc nghiệm là chỉ lưu `question_id` và `selected_option`. Nếu sau đó sửa lại câu hỏi hoặc xóa câu hỏi, toàn bộ lịch sử bài thi cũ bị sai điểm hoặc crash.
- Trong `exam_attempts`, cột `snapshot_json` lưu bản chụp bất biến của câu hỏi, lựa chọn, đáp án đúng và thời gian làm từng câu tại đúng thời điểm nộp bài.

### 4. Thống kê bằng SQL RPC (Không kéo toàn bộ DB về trình duyệt)
- Viết hàm SQL phía server:
  - `get_study_heatmap(p_year int)`: Gom nhóm tổng phút tập trung theo ngày trong 365 ngày.
  - `get_subject_readiness(p_subject_id uuid)`: Tính trực tiếp Điểm sẵn sàng đi thi (Readiness Score) và phân rã điểm yếu theo từng chương (Weakness Radar).
- Giảm tới 95% băng thông mạng so với việc kéo hàng nghìn dòng về JS rồi chạy `.reduce()`.

### 5. Đầu việc theo môn và cập nhật đề

Migration `database/007_student_work.sql` thêm `study_tasks` theo người dùng, môn và hạn nộp. RLS giới hạn truy cập theo tài khoản và kiểm tra quyền sở hữu môn khi ghi. Môn có thể có 0 chương. RPC `update_study_exam` dùng quyền của người gọi để lưu thông tin đề và thay các câu hỏi trong cùng giao dịch. Lượt thi đã nộp tiếp tục đọc từ snapshot.
