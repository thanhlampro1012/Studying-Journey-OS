/** Hộp thoại thêm / sửa bài, kèm ghi chú và lời giải. `problem` có giá trị = chế độ sửa. */
import { useState, type FormEvent } from 'react'
import { Dialog, Field, field } from '@/components/Dialog'
import { button } from '@/components/paper'
import { cn } from '@/lib/cn'
import { NewAlgoProblemSchema, type AlgoPlatform, type AlgoProblem, type AlgoStatus } from '@/types/domain'
import { ALGO_PLATFORMS, ALGO_STATUSES } from './lib/algoStats'
import { useAlgoActions } from './useAlgo'

interface Props {
  problem: AlgoProblem | null
  onClose: () => void
}

const area = cn(field, 'resize-y font-mono text-sm')

export function AlgoFormDialog({ problem, onClose }: Props) {
  const { create, update } = useAlgoActions()
  const [v, setV] = useState({
    platform: problem?.platform ?? ('codeforces' as AlgoPlatform),
    externalId: problem?.externalId ?? '',
    title: problem?.title ?? '',
    url: problem?.url ?? '',
    rating: problem?.rating?.toString() ?? '',
    status: problem?.status ?? ('todo' as AlgoStatus),
    tags: problem?.tags.join(', ') ?? '',
    timeComplexity: problem?.timeComplexity ?? '',
    spaceComplexity: problem?.spaceComplexity ?? '',
    snippetCode: problem?.snippetCode ?? '',
    notesMd: problem?.notesMd ?? '',
  })
  const [error, setError] = useState<string | null>(null)

  const set = <K extends keyof typeof v>(k: K, value: (typeof v)[K]) => setV((s) => ({ ...s, [k]: value }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const rating = v.rating.trim() ? Number(v.rating) : null
    const solved = v.status === 'solved' || v.status === 'needs_review'
    const parsed = NewAlgoProblemSchema.safeParse({
      ...v,
      rating: rating !== null && Number.isFinite(rating) ? Math.round(rating) : null,
      tags: [...new Set(v.tags.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean))],
      // Giữ ngày AC cũ; đánh dấu AC lần đầu thì ghi nhận ngay
      solvedAt: solved ? (problem?.solvedAt ?? new Date().toISOString()) : null,
      wrongAttempts: problem?.wrongAttempts ?? 0,
    })
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Thông tin chưa hợp lệ')
    try {
      if (problem) await update.mutateAsync({ id: problem.id, patch: parsed.data })
      else await create.mutateAsync(parsed.data)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không lưu được')
    }
  }

  return (
    <Dialog title={problem ? 'Sửa bài' : 'Thêm bài'} onClose={onClose} className="max-w-2xl">
      <form onSubmit={(e) => void submit(e)} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_9rem]">
          <Field label="Tên bài"><input autoFocus value={v.title} onChange={(e) => set('title', e.target.value)} className={field} placeholder="Dijkstra?" /></Field>
          <Field label="Mã bài"><input value={v.externalId} onChange={(e) => set('externalId', e.target.value)} className={field} placeholder="CF-20C" /></Field>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-[1fr_1fr_7rem]">
          <Field label="Nền tảng">
            <select value={v.platform} onChange={(e) => set('platform', e.target.value as AlgoPlatform)} className={field}>
              {ALGO_PLATFORMS.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
            </select>
          </Field>
          <Field label="Trạng thái">
            <select value={v.status} onChange={(e) => set('status', e.target.value as AlgoStatus)} className={field}>
              {ALGO_STATUSES.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
            </select>
          </Field>
          <Field label="Độ khó"><input value={v.rating} onChange={(e) => set('rating', e.target.value)} inputMode="numeric" className={field} placeholder="1500" /></Field>
        </div>
        <Field label="Dạng bài" hint="Cách nhau dấu phẩy."><input value={v.tags} onChange={(e) => set('tags', e.target.value)} className={field} placeholder="dp, greedy" /></Field>
        <Field label="Đường dẫn đề bài"><input value={v.url} onChange={(e) => set('url', e.target.value)} type="url" className={field} placeholder="https://codeforces.com/contest/20/problem/C" /></Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Độ phức tạp thời gian"><input value={v.timeComplexity} onChange={(e) => set('timeComplexity', e.target.value)} className={cn(field, 'font-mono')} placeholder="O(n log n)" /></Field>
          <Field label="Độ phức tạp bộ nhớ"><input value={v.spaceComplexity} onChange={(e) => set('spaceComplexity', e.target.value)} className={cn(field, 'font-mono')} placeholder="O(n)" /></Field>
        </div>
        <Field label="Ý tưởng, chỗ hay vấp" hint="Viết được Markdown và công thức $LaTeX$."><textarea value={v.notesMd} onChange={(e) => set('notesMd', e.target.value)} rows={3} className={area} /></Field>
        <Field label="Lời giải"><textarea value={v.snippetCode} onChange={(e) => set('snippetCode', e.target.value)} rows={8} spellCheck={false} className={area} /></Field>

        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <footer className="flex justify-end">
          <button type="submit" disabled={create.isPending || update.isPending} className={button.main}>Lưu</button>
        </footer>
      </form>
    </Dialog>
  )
}
