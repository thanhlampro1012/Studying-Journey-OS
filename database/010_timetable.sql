-- Thời khoá biểu của từng môn: mảng [{day, start, end, room}], kiểm tra kỹ hơn ở app bằng LessonSchema.
begin;
alter table public.subjects add column if not exists lessons jsonb not null default '[]'::jsonb;
alter table public.subjects drop constraint if exists subjects_lessons_check;
alter table public.subjects add constraint subjects_lessons_check check (jsonb_typeof(lessons) = 'array' and jsonb_array_length(lessons) <= 20);
commit;
