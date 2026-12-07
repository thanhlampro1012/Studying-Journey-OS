begin;
alter table public.subjects drop constraint if exists subjects_target_chapters_check;
alter table public.subjects add constraint subjects_target_chapters_check check(target_chapters >= 0);
create table if not exists public.study_tasks (
 id uuid primary key, user_id uuid not null references auth.users on delete cascade,
 subject_id uuid not null references public.subjects on delete cascade,
 title text not null check(length(trim(title)) between 1 and 200), due_date date not null, done boolean not null default false
);
create index if not exists study_tasks_user_due on public.study_tasks(user_id,due_date,id);
alter table public.study_tasks enable row level security;
drop policy if exists own_tasks on public.study_tasks;
create policy own_tasks on public.study_tasks for all to authenticated using(user_id=auth.uid())
 with check(user_id=auth.uid() and exists(select 1 from public.subjects s where s.id=subject_id and s.user_id=auth.uid()));
grant select,insert,update,delete on public.study_tasks to authenticated;

create or replace function public.update_study_exam(p_id uuid,p_bank jsonb)
returns void language plpgsql security invoker set search_path='' as $$
begin
 if jsonb_typeof(p_bank->'questions') is distinct from 'array' then raise exception 'Invalid questions'; end if;
 if jsonb_array_length(p_bank->'questions') < 1 then raise exception 'Empty exam'; end if;
 if p_bank->>'subjectId' is not null and not exists (
   select 1 from public.subjects where id=(p_bank->>'subjectId')::uuid and user_id=auth.uid()
 ) then raise exception 'Subject unavailable'; end if;
 update public.exam_banks set title=p_bank->>'title', description=p_bank->>'description',
 subject_id=(p_bank->>'subjectId')::uuid,time_limit_minutes=(p_bank->>'timeLimitMinutes')::int
 where id=p_id and user_id=auth.uid();
 if not found then raise exception 'Exam unavailable'; end if;
 delete from public.exam_questions where bank_id=p_id and user_id=auth.uid();
 insert into public.exam_questions(user_id,bank_id,chapter_tag,question_type,prompt_md,options_json,correct_answer_json,explanation_md,difficulty,created_at)
 select auth.uid(),p_id,q->>'chapterTag',q->>'questionType',q->>'promptMd',q->'options',q->'correctAnswer',q->>'explanationMd',(q->>'difficulty')::int,now()+n*interval '1 millisecond'
 from jsonb_array_elements(p_bank->'questions') with ordinality as questions(q,n);
end $$;
revoke all on function public.update_study_exam(uuid,jsonb) from public, anon;
grant execute on function public.update_study_exam(uuid,jsonb) to authenticated;
commit;
