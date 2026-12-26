-- 010: Sửa lỗi bảo mật/schema (theme_preference, get_study_heatmap, ai_usage_refund),
-- bổ sung bảng thời khóa biểu tuần (timetable_slots) với RLS nghiêm ngặt theo owner_id,
-- và bổ sung cột neo trang bài giảng (source_doc_id, source_page) cho lỗi sai / câu hỏi đề thi.
begin;

-- 1. Cho phép theme_preference = 'system' khớp với giao diện thực tế (Sáng / Tối / Theo hệ thống)
alter table public.profiles drop constraint if exists profiles_theme_preference_check;
alter table public.profiles add constraint profiles_theme_preference_check
  check (theme_preference in ('system', 'light', 'dark', 'warm-dark'));

-- 2. Siết bảo mật get_study_heatmap: cố định search_path và thu hồi quyền của PUBLIC / anon
create or replace function public.get_study_heatmap(p_year int)
returns table (
  study_date date,
  total_minutes int,
  session_count int
)
language sql
security invoker
set search_path = public
as $$
  select
    date(started_at at time zone 'Asia/Ho_Chi_Minh') as study_date,
    sum(actual_minutes)::int as total_minutes,
    count(*)::int as session_count
  from public.focus_sessions
  where user_id = auth.uid()
    and extract(year from (started_at at time zone 'Asia/Ho_Chi_Minh')) = p_year
  group by 1
  order by 1 asc;
$$;
revoke all on function public.get_study_heatmap(int) from public, anon;
grant execute on function public.get_study_heatmap(int) to authenticated;

-- 3. Hoàn lại 1 lượt tạo đề AI nguyên tử khi Claude API lỗi (401/502/503/504 hoặc timeout)
-- Chỉ service_role (Edge Function) được gọi để client không thể tự cộng thêm lượt.
create or replace function public.ai_usage_refund(
  p_day date,
  p_user uuid default auth.uid(),
  p_feature text default 'exam'
)
returns integer
language sql
security invoker
set search_path = ''
as $$
  update public.ai_usage
  set count = greatest(0, count - 1)
  where user_id = p_user
    and day = p_day
    and feature = p_feature
    and count > 0
  returning count;
$$;
revoke all on function public.ai_usage_refund(date, uuid, text) from public, anon, authenticated;
grant execute on function public.ai_usage_refund(date, uuid, text) to service_role;

-- 4. Bảng thời khóa biểu tuần (Thứ 2 = 1 .. Chủ nhật = 7), RLS nghiêm ngặt owner_id = auth.uid()
create table if not exists public.timetable_slots (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  title text not null check (length(trim(title)) between 1 and 140),
  day_of_week smallint not null check (day_of_week between 1 and 7),
  start_time text not null check (start_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  end_time text not null check (end_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' and end_time > start_time),
  room text check (room is null or length(room) <= 80),
  note text check (note is null or length(note) <= 280),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_timetable_slots_owner_day
  on public.timetable_slots(owner_id, day_of_week, start_time);

drop trigger if exists trg_timetable_slots_updated on public.timetable_slots;
create trigger trg_timetable_slots_updated
  before update on public.timetable_slots
  for each row execute function public.set_updated_at();

alter table public.timetable_slots enable row level security;
drop policy if exists timetable_slots_owner on public.timetable_slots;
create policy timetable_slots_owner on public.timetable_slots
  for all to authenticated
  using (owner_id = auth.uid())
  with check (
    owner_id = auth.uid()
    and (
      subject_id is null
      or exists (select 1 from public.subjects s where s.id = subject_id and s.user_id = auth.uid())
    )
  );
revoke all on public.timetable_slots from public, anon;
grant select, insert, update, delete on public.timetable_slots to authenticated;

-- 5. Neo trang bài giảng (Smart PDF-to-Mistake & Lecture Page Anchor) + giữ ổn định UUID câu hỏi khi sửa đề
alter table public.mistake_vault
  add column if not exists source_doc_id text,
  add column if not exists source_page integer check (source_page is null or source_page > 0);

alter table public.exam_questions
  add column if not exists source_doc_id text,
  add column if not exists source_page integer check (source_page is null or source_page > 0);

create or replace function public.update_study_exam(p_id uuid, p_bank jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if jsonb_typeof(p_bank->'questions') is distinct from 'array' then raise exception 'Invalid questions'; end if;
  if jsonb_array_length(p_bank->'questions') < 1 then raise exception 'Empty exam'; end if;
  if p_bank->>'subjectId' is not null and not exists (
    select 1 from public.subjects where id = (p_bank->>'subjectId')::uuid and user_id = auth.uid()
  ) then raise exception 'Subject unavailable'; end if;

  update public.exam_banks
  set title = p_bank->>'title',
      description = p_bank->>'description',
      subject_id = (p_bank->>'subjectId')::uuid,
      time_limit_minutes = (p_bank->>'timeLimitMinutes')::int
  where id = p_id and user_id = auth.uid();
  if not found then raise exception 'Exam unavailable'; end if;

  delete from public.exam_questions where bank_id = p_id and user_id = auth.uid();
  insert into public.exam_questions(
    id, user_id, bank_id, chapter_tag, question_type, prompt_md, options_json,
    correct_answer_json, explanation_md, difficulty, source_doc_id, source_page, created_at
  )
  select
    case
      when coalesce(q->>'id', '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then (q->>'id')::uuid
      else gen_random_uuid()
    end,
    auth.uid(),
    p_id,
    q->>'chapterTag',
    q->>'questionType',
    q->>'promptMd',
    q->'options',
    q->'correctAnswer',
    q->>'explanationMd',
    (q->>'difficulty')::int,
    nullif(q->>'sourceDocId', ''),
    case when nullif(q->>'sourcePage', '') is not null then (q->>'sourcePage')::int else null end,
    now() + n * interval '1 millisecond'
  from jsonb_array_elements(p_bank->'questions') with ordinality as questions(q, n);
end;
$$;
revoke all on function public.update_study_exam(uuid, jsonb) from public, anon;
grant execute on function public.update_study_exam(uuid, jsonb) to authenticated;

commit;
