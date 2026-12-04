-- ============================================================================
-- 005: Realtime Pomodoro — quyền trên kênh Broadcast riêng tư `focus:<user_id>`
-- Chạy SAU 001 → 004. An toàn khi chạy lại nhiều lần.
--
-- App gửi trạng thái đồng hồ giữa các thiết bị của CÙNG một tài khoản qua Supabase Realtime
-- Broadcast (không ghi vào bảng nào). Kênh được mở với `private: true`, nên Realtime hỏi RLS trên
-- bảng hệ thống `realtime.messages` trước khi cho nghe (SELECT) hoặc gửi (INSERT):
-- chỉ chủ tài khoản được dùng kênh mang đúng user id của mình.
-- ============================================================================

DROP POLICY IF EXISTS "focus_channel_receive" ON realtime.messages;
CREATE POLICY "focus_channel_receive" ON realtime.messages
  FOR SELECT TO authenticated
  USING (
    (SELECT realtime.topic()) = 'focus:' || (SELECT auth.uid())::TEXT
    AND realtime.messages.extension = 'broadcast'
  );

DROP POLICY IF EXISTS "focus_channel_send" ON realtime.messages;
CREATE POLICY "focus_channel_send" ON realtime.messages
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT realtime.topic()) = 'focus:' || (SELECT auth.uid())::TEXT
    AND realtime.messages.extension = 'broadcast'
  );

-- Khuyến nghị (làm trên giao diện, không bằng SQL): Project Settings → Realtime →
-- tắt "Allow public access" để mọi kênh đều phải qua các policy ở trên.
