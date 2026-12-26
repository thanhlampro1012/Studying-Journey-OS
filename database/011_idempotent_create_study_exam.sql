-- 011: Nâng cấp create_study_exam(p_bank jsonb) thành idempotent nguyên tử theo UUID ổn định từ client.
-- Chạy sau 010. Nếu bộ đề với cùng id của chính auth.uid() đã tồn tại (do timeout sau khi ghi hoặc replay),
-- hàm trả lại đúng bản ghi hiện có mà KHÔNG tạo đề trùng và KHÔNG âm thầm ghi đè bản mới hơn.
begin;

create or replace function public.create_study_exam(p_bank jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  bank_id_new uuid;
  inserted_id uuid;
  result jsonb;
begin
  bank_id_new := case
    when coalesce(p_bank->>'id', '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then (p_bank->>'id')::uuid
    else gen_random_uuid()
  end;

  insert into public.exam_banks(id, user_id, title, source_type)
  values (bank_id_new, auth.uid(), p_bank->>'title', p_bank->>'sourceType')
  on conflict (id) do nothing
  returning id into inserted_id;

  -- Chỉ chèn câu hỏi khi thực sự vừa tạo bộ đề mới; nếu id đã tồn tại thì giữ nguyên bản hiện có (không ghi đè ngầm).
  if inserted_id is not null then
    perform public.update_study_exam(bank_id_new, p_bank);
  end if;

  select to_jsonb(b) || jsonb_build_object(
    'exam_questions',
    coalesce(
      (select jsonb_agg(q order by q.created_at) from public.exam_questions q where q.bank_id = b.id),
      '[]'::jsonb
    )
  )
  into strict result
  from public.exam_banks b
  where b.id = bank_id_new and b.user_id = auth.uid();

  return result;
end;
$$;

revoke all on function public.create_study_exam(jsonb) from public, anon;
grant execute on function public.create_study_exam(jsonb) to authenticated;

commit;
