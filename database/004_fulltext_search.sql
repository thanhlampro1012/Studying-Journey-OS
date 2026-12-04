-- ============================================================================
-- 004: Tìm kiếm TOÀN VĂN tiếng Việt cho Ctrl+K (Cloud Mode)
-- Chạy SAU 001 → 003. An toàn khi chạy lại nhiều lần.
--
-- Bản search_workspace trong 001 chỉ so tiêu đề bằng trigram. Bản này:
--   * tìm cả NỘI DUNG ghi chú, lỗi sai, thẻ ôn (tsvector + chỉ mục GIN),
--   * không phân biệt dấu: "dinh tuyen" khớp "Định tuyến" (unaccent trước khi tách từ),
--   * gõ dở vẫn khớp: từ cuối "tuy" khớp "tuyến" (truy vấn tiền tố :*),
--   * gõ sai nhẹ tiêu đề vẫn ra nhờ pg_trgm (word_similarity: so với TỪNG đoạn của tiêu đề, không phải cả câu),
--   * trả kèm một đoạn trích quanh chỗ khớp để hiện dưới kết quả.
-- Dùng cấu hình 'simple' (không stemming): tiếng Việt là ngôn ngữ đơn lập, không có biến tố.
-- SECURITY INVOKER + RLS: hàm chạy bằng quyền người gọi, chỉ thấy dữ liệu của chính họ.
-- ============================================================================

-- 1. Hàm phụ (IMMUTABLE để dùng được trong cột sinh tự động / chỉ mục)

-- Chữ -> tsvector không dấu có trọng số (A = tiêu đề, B = thân bài, C = thẻ/chương)
CREATE OR REPLACE FUNCTION public.vi_tsv(p_text TEXT, p_weight "char")
RETURNS tsvector
LANGUAGE sql
IMMUTABLE PARALLEL SAFE
AS $$
  SELECT setweight(to_tsvector('simple', public.immutable_unaccent(lower(coalesce(p_text, '')))), p_weight);
$$;

-- array_to_string chỉ là STABLE nên không dùng thẳng trong cột sinh; với text[] kết quả luôn cố định.
CREATE OR REPLACE FUNCTION public.vi_join_tags(p_tags TEXT[])
RETURNS TEXT
LANGUAGE sql
IMMUTABLE PARALLEL SAFE
AS $$
  SELECT coalesce(array_to_string(p_tags, ' '), '');
$$;

-- "Định tuyến OSP" -> 'dinh':* & 'tuyen':* & 'osp':*  (chỉ giữ chữ + số nên không thể chèn cú pháp tsquery)
CREATE OR REPLACE FUNCTION public.vi_prefix_query(p_query TEXT)
RETURNS tsquery
LANGUAGE sql
IMMUTABLE PARALLEL SAFE
AS $$
  SELECT CASE WHEN count(*) = 0 THEN NULL
              ELSE to_tsquery('simple', string_agg(w || ':*', ' & ')) END
  FROM unnest(regexp_split_to_array(public.immutable_unaccent(lower(left(coalesce(p_query, ''), 200))), '[^[:alnum:]]+')) AS w
  WHERE w <> '';
$$;

-- Đoạn trích ~200 ký tự quanh từ khớp đầu tiên (vị trí tìm trên chuỗi không dấu, cắt trên chuỗi gốc:
-- unaccent giữ nguyên số ký tự với chữ Việt dựng sẵn). Client cắt gọn lại bằng findSnippet.
CREATE OR REPLACE FUNCTION public.vi_excerpt(p_body TEXT, p_query TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE PARALLEL SAFE
AS $$
  WITH flat AS (
    SELECT regexp_replace(coalesce(p_body, ''), '\s+', ' ', 'g') AS body
  ), hit AS (
    SELECT min(nullif(strpos(public.immutable_unaccent(lower(flat.body)), w), 0)) AS at
    FROM flat, unnest(regexp_split_to_array(public.immutable_unaccent(lower(left(coalesce(p_query, ''), 200))), '[^[:alnum:]]+')) AS w
    WHERE length(w) >= 2
  )
  SELECT CASE WHEN hit.at IS NULL THEN NULL
              ELSE substr(flat.body, greatest(hit.at - 80, 1), 240) END
  FROM flat, hit;
$$;

-- 2. Cột tsvector sinh tự động + chỉ mục GIN (Postgres tự cập nhật khi INSERT/UPDATE)

ALTER TABLE public.notes ADD COLUMN IF NOT EXISTS search_tsv tsvector
  GENERATED ALWAYS AS (
    public.vi_tsv(title, 'A') || public.vi_tsv(content_md, 'B') || public.vi_tsv(public.vi_join_tags(tags), 'C')
  ) STORED;

ALTER TABLE public.mistake_vault ADD COLUMN IF NOT EXISTS search_tsv tsvector
  GENERATED ALWAYS AS (
    public.vi_tsv(title, 'A')
    || public.vi_tsv(problem_md || ' ' || coalesce(wrong_approach_md, '') || ' ' || correct_solution_md, 'B')
    || public.vi_tsv(chapter_tag, 'C')
  ) STORED;

ALTER TABLE public.sm2_cards ADD COLUMN IF NOT EXISTS search_tsv tsvector
  GENERATED ALWAYS AS (public.vi_tsv(front_md, 'A') || public.vi_tsv(back_md, 'B')) STORED;

CREATE INDEX IF NOT EXISTS idx_notes_search_tsv ON public.notes USING gin (search_tsv);
CREATE INDEX IF NOT EXISTS idx_mistakes_search_tsv ON public.mistake_vault USING gin (search_tsv);
CREATE INDEX IF NOT EXISTS idx_cards_search_tsv ON public.sm2_cards USING gin (search_tsv);

-- 3. RPC cho Ctrl+K. Kiểu trả về đổi so với 001 -> phải DROP trước khi tạo lại.

DROP FUNCTION IF EXISTS public.search_workspace(TEXT, INT);

CREATE FUNCTION public.search_workspace(p_query TEXT, p_limit INT DEFAULT 20)
RETURNS TABLE (
  entity_type TEXT,
  entity_id UUID,
  title TEXT,
  subject_id UUID,
  excerpt TEXT,
  rank_score REAL
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
  WITH q AS (
    SELECT public.vi_prefix_query(p_query) AS tsq,
           public.immutable_unaccent(lower(trim(left(coalesce(p_query, ''), 200)))) AS plain,
           least(greatest(coalesce(p_limit, 20), 1), 50) AS lim
  ), hits AS (
    SELECT 'note'::TEXT AS kind, n.id, n.title, n.subject_id,
           public.vi_excerpt(n.content_md, p_query) AS excerpt,
           (coalesce(ts_rank_cd(n.search_tsv, q.tsq), 0)
            + word_similarity(q.plain, public.immutable_unaccent(lower(n.title))))::REAL AS score
    FROM public.notes n, q
    WHERE n.user_id = auth.uid()
      AND (n.search_tsv @@ q.tsq OR q.plain <% public.immutable_unaccent(lower(n.title)))
    UNION ALL
    SELECT 'mistake', m.id, m.title, m.subject_id,
           public.vi_excerpt(m.problem_md || ' ' || m.correct_solution_md, p_query),
           (coalesce(ts_rank_cd(m.search_tsv, q.tsq), 0)
            + word_similarity(q.plain, public.immutable_unaccent(lower(m.title))))::REAL
    FROM public.mistake_vault m, q
    WHERE m.user_id = auth.uid()
      AND (m.search_tsv @@ q.tsq OR q.plain <% public.immutable_unaccent(lower(m.title)))
    UNION ALL
    SELECT 'card', c.id, left(regexp_replace(c.front_md, '\s+', ' ', 'g'), 160), c.subject_id,
           public.vi_excerpt(c.back_md, p_query),
           coalesce(ts_rank_cd(c.search_tsv, q.tsq), 0)::REAL
    FROM public.sm2_cards c, q
    WHERE c.user_id = auth.uid() AND c.search_tsv @@ q.tsq
    UNION ALL
    SELECT 'subject', s.id, s.name, s.id, NULL,
           similarity(public.immutable_unaccent(lower(s.name)), q.plain)::REAL
    FROM public.subjects s, q
    WHERE s.user_id = auth.uid() AND s.is_archived = FALSE
      AND (public.immutable_unaccent(lower(s.name)) % q.plain
           OR public.immutable_unaccent(lower(s.name)) LIKE '%' || q.plain || '%')
  )
  SELECT hits.kind, hits.id, hits.title, hits.subject_id, hits.excerpt, hits.score
  FROM hits, q
  WHERE q.plain <> ''
  ORDER BY hits.score DESC, hits.title
  LIMIT (SELECT lim FROM q);
$$;

COMMENT ON FUNCTION public.search_workspace(TEXT, INT) IS
  'Ctrl+K Cloud Mode: tìm toàn văn không dấu trên ghi chú, lỗi sai, thẻ ôn, môn học. Chạy bằng quyền người gọi (RLS).';

-- Chỉ người đã đăng nhập được gọi (anon không có dữ liệu, chặn luôn cho gọn)
REVOKE ALL ON FUNCTION public.search_workspace(TEXT, INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.search_workspace(TEXT, INT) TO authenticated;
