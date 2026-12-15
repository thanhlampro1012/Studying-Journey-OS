-- 008: Giới hạn số lượt tạo đề bằng Claude mỗi ngày cho từng tài khoản (Edge Function `exam-generator`).
--
-- TẠI SAO bảng riêng thay vì sync_checkpoints: policy của sync_checkpoints cho người dùng GHI dòng của mình,
-- nên ai cũng tự đặt lại bộ đếm qua REST được -> tiêu tiền API key của chủ dự án. Ở đây người dùng chỉ ĐỌC;
-- chỉ Edge Function (service role, không bao giờ nằm ở app) mới ghi, qua hàm tăng bộ đếm nguyên tử.
begin;

create table if not exists public.ai_usage (
  user_id uuid not null references auth.users on delete cascade,
  day date not null,
  feature text not null check (length(feature) between 1 and 40),
  count integer not null default 0 check (count >= 0),
  primary key (user_id, day, feature)
);

alter table public.ai_usage enable row level security;
drop policy if exists ai_usage_read_own on public.ai_usage;
create policy ai_usage_read_own on public.ai_usage for select to authenticated using (user_id = auth.uid());
-- Chỉ cho client đã đăng nhập đọc bộ đếm của mình, kể cả khi schema cấp thêm quyền mặc định.
revoke all privileges on public.ai_usage from public, anon, authenticated;
grant select on public.ai_usage to authenticated;
grant select, insert, update on public.ai_usage to service_role;

-- Lấy 1 lượt: còn lượt -> trả số lượt đã dùng hôm nay (sau khi cộng); hết lượt -> NULL.
-- Một câu INSERT ... ON CONFLICT DO UPDATE ... WHERE nên 2 request cùng lúc không vượt giới hạn được.
create or replace function public.ai_usage_take(p_user uuid, p_feature text, p_limit integer)
returns integer language sql security invoker set search_path = '' as $$
  insert into public.ai_usage as u (user_id, day, feature, count)
  values (p_user, (now() at time zone 'Asia/Ho_Chi_Minh')::date, p_feature, 1)
  on conflict (user_id, day, feature) do update set count = u.count + 1 where u.count < p_limit
  returning count;
$$;
revoke execute on function public.ai_usage_take(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.ai_usage_take(uuid, text, integer) to service_role;

commit;
