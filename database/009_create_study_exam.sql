-- Chạy sau 007, trước khi phát hành frontend. Tạo đề và toàn bộ câu hỏi trong một transaction.
begin;
create or replace function public.create_study_exam(p_bank jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  bank_id_new uuid;
  result jsonb;
begin
  insert into public.exam_banks(user_id, title, source_type)
  values (auth.uid(), p_bank->>'title', p_bank->>'sourceType')
  returning id into bank_id_new;

  -- Dùng chung kiểm tra môn, câu hỏi và thứ tự với thao tác sửa. Lỗi sẽ rollback cả đề.
  perform public.update_study_exam(bank_id_new, p_bank);

  select to_jsonb(b) || jsonb_build_object('exam_questions', (
    select jsonb_agg(q order by q.created_at)
    from public.exam_questions q where q.bank_id = b.id
  )) into strict result from public.exam_banks b where b.id = bank_id_new;
  return result;
end $$;
revoke all on function public.create_study_exam(jsonb) from public, anon;
grant execute on function public.create_study_exam(jsonb) to authenticated;
commit;
