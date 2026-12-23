/** Hộp thoại ghi nhận / sửa một lỗi sai. `mistake` có giá trị = chế độ sửa. */
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Dialog, Field, field } from '@/components/Dialog'
import { button } from '@/components/paper'
import { useSubjects } from '@/features/subjects/useSubjects'
import { NewMistakeSchema, type Mistake, type RootCause } from '@/types/domain'
import { ROOT_CAUSES } from './lib/mistakes'
import { useMistakeActions } from './useMistakes'

interface Props {
  mistake: Mistake | null
  defaultSubjectId: string | null
  onClose: () => void
}

const area = `${field} resize-y`

export function MistakeFormDialog({ mistake, defaultSubjectId, onClose }: Props) {
  const subjects = useSubjects()
  const { create, update } = useMistakeActions()
  const [v, setV] = useState({
    subjectId: mistake?.subjectId ?? defaultSubjectId,
    chapterTag: mistake?.chapterTag ?? '',
    title: mistake?.title ?? '',
    problemMd: mistake?.problemMd ?? '',
    wrongApproachMd: mistake?.wrongApproachMd ?? '',
    correctSolutionMd: mistake?.correctSolutionMd ?? '',
    rootCause: mistake?.rootCause ?? ('concept_gap' as RootCause),
  })
  const [error, setError] = useState<string | null>(null)
  const titleRef = useRef<HTMLInputElement>(null)
  useEffect(() => titleRef.current?.focus(), [])

  const set = <K extends keyof typeof v>(k: K, value: (typeof v)[K]) => setV((s) => ({ ...s, [k]: value }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const parsed = NewMistakeSchema.safeParse({ ...v, chapterTag: v.chapterTag.trim() || 'General' })
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Thông tin chưa hợp lệ')
    try {
      if (mistake) {
        const { sourceAttemptId: _ignored, ...patch } = parsed.data
        await update.mutateAsync({ id: mistake.id, patch })
      } else await create.mutateAsync(parsed.data)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không lưu được')
    }
  }

  return (
    <Dialog title={mistake ? 'Sửa lỗi sai' : 'Ghi một lỗi sai'} onClose={onClose} className="max-w-2xl">
      <form onSubmit={(e) => void submit(e)} className="space-y-4">
        <Field label="Sai cái gì?">
          <input ref={titleRef} value={v.title} onChange={(e) => set('title', e.target.value)} className={field} placeholder="Quên kiểm tra dist cũ trong Dijkstra" />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field label="Môn">
            <select value={v.subjectId ?? ''} onChange={(e) => set('subjectId', e.target.value || null)} className={field}>
              <option value="">Không ghi môn</option>
              {subjects.data?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
          <Field label="Chương hoặc dạng bài">
            <input value={v.chapterTag} onChange={(e) => set('chapterTag', e.target.value)} className={field} placeholder="Chia mạng con" />
          </Field>
          <Field label="Sai vì">
            <select value={v.rootCause} onChange={(e) => set('rootCause', e.target.value as RootCause)} className={field}>
              {ROOT_CAUSES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Đề bài" hint="Viết công thức trong dấu $, ví dụ $x^2 + 1$.">
          <textarea value={v.problemMd} onChange={(e) => set('problemMd', e.target.value)} rows={3} className={area} />
        </Field>
        <Field label="Mình đã làm (không bắt buộc)">
          <textarea value={v.wrongApproachMd} onChange={(e) => set('wrongApproachMd', e.target.value)} rows={2} className={area} />
        </Field>
        <Field label="Làm đúng">
          <textarea value={v.correctSolutionMd} onChange={(e) => set('correctSolutionMd', e.target.value)} rows={3} className={area} />
        </Field>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <footer className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={button.quiet}>Thôi</button>
          <button type="submit" disabled={create.isPending || update.isPending} className={button.main}>Lưu vào sổ</button>
        </footer>
      </form>
    </Dialog>
  )
}
