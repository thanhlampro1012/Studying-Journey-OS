/** Hộp thoại ghi nhận / sửa một lỗi sai. `mistake` có giá trị = chế độ sửa. */
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import { useLocalDocuments } from '@/features/reader/useReaderData'
import { useSubjects } from '@/features/subjects/useSubjects'
import { NewMistakeSchema, type Mistake, type RootCause } from '@/types/domain'
import { ROOT_CAUSES } from './lib/mistakes'
import { useMistakeActions } from './useMistakes'

interface Props {
  mistake: Mistake | null
  defaultSubjectId: string | null
  defaultSourceDocId?: string | null
  defaultSourcePage?: number | null
  defaultProblemMd?: string
  onClose: (created?: boolean) => void
}

const field = 'mt-1.5 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary'
const area = `${field} resize-y font-mono text-[13px]`

export function MistakeFormDialog({ mistake, defaultSubjectId, defaultSourceDocId = null, defaultSourcePage = null, defaultProblemMd = '', onClose }: Props) {
  const subjects = useSubjects()
  const docs = useLocalDocuments()
  const { create, update } = useMistakeActions()
  const [v, setV] = useState({
    subjectId: mistake?.subjectId ?? defaultSubjectId,
    chapterTag: mistake?.chapterTag ?? '',
    title: mistake?.title ?? '',
    problemMd: mistake?.problemMd ?? defaultProblemMd,
    wrongApproachMd: mistake?.wrongApproachMd ?? '',
    correctSolutionMd: mistake?.correctSolutionMd ?? '',
    rootCause: mistake?.rootCause ?? ('concept_gap' as RootCause),
    sourceDocId: mistake?.sourceDocId ?? defaultSourceDocId ?? '',
    sourcePage: mistake?.sourcePage ? String(mistake.sourcePage) : defaultSourcePage ? String(defaultSourcePage) : '',
  })
  const [error, setError] = useState<string | null>(null)
  const titleRef = useRef<HTMLInputElement>(null)
  useEffect(() => titleRef.current?.focus(), [])

  const set = <K extends keyof typeof v>(k: K, value: (typeof v)[K]) => setV((s) => ({ ...s, [k]: value }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const rawPage = v.sourcePage.trim()
    const parsedPage = rawPage ? Number(rawPage) : null
    if (rawPage && (!Number.isInteger(parsedPage) || (parsedPage ?? 0) <= 0)) {
      setError('Trang bài giảng phải là số nguyên dương.')
      return
    }
    const parsed = NewMistakeSchema.safeParse({
      subjectId: v.subjectId,
      chapterTag: v.chapterTag.trim() || 'General',
      title: v.title,
      problemMd: v.problemMd,
      wrongApproachMd: v.wrongApproachMd,
      correctSolutionMd: v.correctSolutionMd,
      rootCause: v.rootCause,
      sourceDocId: v.sourceDocId.trim() || null,
      sourcePage: parsedPage,
    })
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Thông tin chưa hợp lệ')
    try {
      if (mistake) {
        const { sourceAttemptId: _ignored, ...patch } = parsed.data
        await update.mutateAsync({ id: mistake.id, patch })
        onClose(false)
      } else {
        await create.mutateAsync(parsed.data)
        onClose(true)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không lưu được')
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto scrim p-4" onMouseDown={() => onClose(false)}>
      <form
        role="dialog"
        aria-modal="true"
        aria-label={mistake ? 'Sửa lỗi sai' : 'Ghi nhận lỗi sai'}
        onSubmit={(e) => void submit(e)}
        onKeyDown={(e) => e.key === 'Escape' && onClose(false)}
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-xl border border-border bg-card p-5 shadow-soft"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">{mistake ? 'Sửa lỗi sai' : 'Ghi nhận lỗi sai'}</h2>
          <button type="button" onClick={() => onClose(false)} className="rounded-md p-1 text-muted-foreground hover:bg-secondary" aria-label="Đóng">
            <X className="size-4" />
          </button>
        </div>

        <label className="mt-4 block text-sm font-medium">
          Tiêu đề
          <input ref={titleRef} value={v.title} onChange={(e) => set('title', e.target.value)} className={field} placeholder="VD: Quên kiểm tra dist cũ trong Dijkstra" />
        </label>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <label className="block text-sm font-medium">
            Môn
            <select value={v.subjectId ?? ''} onChange={(e) => set('subjectId', e.target.value || null)} className={field}>
              <option value="">Không gắn môn</option>
              {subjects.data?.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium">
            Chương / dạng bài
            <input value={v.chapterTag} onChange={(e) => set('chapterTag', e.target.value)} className={field} placeholder="Graph, VLSM…" />
          </label>
          <label className="block text-sm font-medium">
            Nguyên nhân gốc
            <select value={v.rootCause} onChange={(e) => set('rootCause', e.target.value as RootCause)} className={field}>
              {ROOT_CAUSES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="mt-3 block text-sm font-medium">
          Đề bài / tình huống <span className="font-normal text-muted-foreground">(Markdown, $LaTeX$)</span>
          <textarea value={v.problemMd} onChange={(e) => set('problemMd', e.target.value)} rows={3} className={area} />
        </label>
        <label className="mt-3 block text-sm font-medium">
          Mình đã làm sai thế nào <span className="font-normal text-muted-foreground">(tùy chọn)</span>
          <textarea value={v.wrongApproachMd} onChange={(e) => set('wrongApproachMd', e.target.value)} rows={2} className={area} />
        </label>
        <label className="mt-3 block text-sm font-medium">
          Cách làm đúng
          <textarea value={v.correctSolutionMd} onChange={(e) => set('correctSolutionMd', e.target.value)} rows={3} className={area} />
        </label>
        <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_9rem]">
          <label className="block text-sm font-medium">
            Tài liệu bài giảng <span className="font-normal text-muted-foreground">(tùy chọn)</span>
            <select value={v.sourceDocId} onChange={(e) => set('sourceDocId', e.target.value)} className={field}>
              <option value="">Không gắn tài liệu</option>
              {(docs.data ?? []).map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium">
            Trang bài giảng
            <input
              type="number"
              min={1}
              inputMode="numeric"
              value={v.sourcePage}
              onChange={(e) => set('sourcePage', e.target.value)}
              placeholder="VD: 12"
              className={field}
            />
          </label>
        </div>

        {error && (
          <p role="alert" className="mt-2 text-xs text-destructive">
            {error}
          </p>
        )}
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={() => onClose(false)} className="rounded-lg px-3 py-1.5 text-sm hover:bg-secondary">
            Hủy
          </button>
          <button type="submit" disabled={create.isPending || update.isPending} className="rounded-lg bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60">
            Lưu
          </button>
        </div>
      </form>
    </div>
  )
}
