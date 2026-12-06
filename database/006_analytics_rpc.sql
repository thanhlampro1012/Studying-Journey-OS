-- ============================================================================
-- 006: Analytics RPC — cộng phút học theo NGÀY ngay trong PostgreSQL
-- Chạy SAU 001 → 005. An toàn khi chạy lại nhiều lần.
--
-- Trước đây trang Thống kê ở Cloud Mode tải MỌI phiên tập trung 380 ngày về trình duyệt chỉ để cộng
-- theo ngày (vẽ heatmap + tính chuỗi ngày). Hàm này trả tối đa ~380 dòng (ngày, phút), dù bạn có
-- hàng nghìn phiên. Chưa chạy file này thì app tự quay về cách cũ (tính ở client).
--
-- An toàn:
--  - SECURITY INVOKER (mặc định): hàm chạy với quyền của NGƯỜI GỌI -> RLS của focus_sessions vẫn áp dụng,
--    người này không bao giờ đọc được phút học của người khác. Thêm `user_id = auth.uid()` để
--    planner dùng đúng index idx_focus_user_started (RLS cũng lọc y hệt).
--  - `search_path` cố định: không ai chèn được hàm/bảng giả vào schema khác để đánh tráo.
--  - Ngày tính theo MÚI GIỜ của người dùng (p_tz, VD 'Asia/Ho_Chi_Minh'): học lúc 23h vẫn tính cho
--    hôm đó, giống `dayKey` phía client. Múi giờ sai -> PostgreSQL báo lỗi, app tự tính ở client.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.focus_minutes_by_day(p_since TIMESTAMPTZ, p_tz TEXT DEFAULT 'Asia/Ho_Chi_Minh')
RETURNS TABLE (day DATE, minutes INT)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
  SELECT (fs.started_at AT TIME ZONE p_tz)::DATE AS day,
         SUM(fs.actual_minutes)::INT AS minutes
  FROM public.focus_sessions AS fs
  WHERE fs.user_id = (SELECT auth.uid())
    AND fs.started_at >= p_since
  GROUP BY 1
  ORDER BY 1;
$$;

REVOKE ALL ON FUNCTION public.focus_minutes_by_day(TIMESTAMPTZ, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.focus_minutes_by_day(TIMESTAMPTZ, TEXT) TO authenticated;
