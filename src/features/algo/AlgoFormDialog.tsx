/** Hộp thoại thêm / sửa bài + Snippet Vault. `problem` có giá trị = chế độ sửa. */
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import { NewAlgoProblemSchema, type AlgoPlatform, type AlgoProblem, type AlgoStatus } from '@/types/domain'
import { ALGO_PLATFORMS, ALGO_STATUSES } from './lib/algoStats'
import { useAlgoActions } from './useAlgo'

interface Props {
  problem: AlgoProblem | null
  onClose: () => void
}

const field = 'mt-1.5 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary'
const area = `${field} resize-y font-mono text-[13px]`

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
  const titleRef = useRef<HTMLInputElement>(null)
  useEffect(() => titleRef.current?.focus(), [])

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
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto scrim p-4" onMouseDown={onClose}>
      <form
        role="dialog"
        aria-modal="true"
        aria-label={problem ? 'Sửa bài thuật toán' : 'Thêm bài thuật toán'}
        onSubmit={(e) => void submit(e)}
        onKeyDown={(e) => e.key === 'Escape' && onClose()}
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-xl border border-border bg-card p-5 shadow-soft"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">{problem ? 'Sửa bài' : 'Thêm bài'}</h2>
          <button type="button" onClick={onClose} className="rounded-md p-1 text-muted-foreground hover:bg-secondary" aria-label="Đóng">
            <X className="size-4" />
          </button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_8rem]">
          <label className="block text-sm font-medium">
            Tên bài
            <input ref={titleRef} value={v.title} onChange={(e) => set('title', e.target.value)} className={field} placeholder="VD: Dijkstra?" />
          </label>
          <label className="block text-sm font-medium">
            Mã bài
            <input value={v.externalId} onChange={(e) => set('externalId', e.target.value)} className={field} placeholder="CF-20C" />
          </label>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-4">
          <label className="block text-sm font-medium">
            Nền tảng
            <select value={v.platform} onChange={(e) => set('platform', e.target.value as AlgoPlatform)} className={field}>
              {ALGO_PLATFORMS.map((x) => (
                <option key={x.value} value={x.value}>
                  {x.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium">
            Trạng thái
            <select value={v.status} onChange={(e) => set('status', e.target.value as AlgoStatus)} className={field}>
              {ALGO_STATUSES.map((x) => (
                <option key={x.value} value={x.value}>
                  {x.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium">
            Rating
            <input value={v.rating} onChange={(e) => set('rating', e.target.value)} inputMode="numeric" className={field} placeholder="1500" />
          </label>
          <label className="block text-sm font-medium">
            Tags
            <input value={v.tags} onChange={(e) => set('tags', e.target.value)} className={field} placeholder="dp, greedy" />
          </label>
        </div>
        <label className="mt-3 block text-sm font-medium">
          Link đề bài
          <input value={v.url} onChange={(e) => set('url', e.target.value)} type="url" className={field} placeholder="https://codeforces.com/contest/20/problem/C" />
        </label>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-medium">
            Độ phức tạp thời gian
            <input value={v.timeComplexity} onChange={(e) => set('timeComplexity', e.target.value)} className={`${field} font-mono`} placeholder="O(n log n)" />
          </label>
          <label className="block text-sm font-medium">
            Độ phức tạp bộ nhớ
            <input value={v.spaceComplexity} onChange={(e) => set('spaceComplexity', e.target.value)} className={`${field} font-mono`} placeholder="O(n)" />
          </label>
        </div>
        <label className="mt-3 block text-sm font-medium">
          Ý tưởng / ghi chú <span className="font-normal text-muted-foreground">(Markdown, $LaTeX$)</span>
          <textarea value={v.notesMd} onChange={(e) => set('notesMd', e.target.value)} rows={3} className={area} />
        </label>
        <label className="mt-3 block text-sm font-medium">
          Snippet Vault <span className="font-normal text-muted-foreground">(template code lời giải)</span>
          <textarea value={v.snippetCode} onChange={(e) => set('snippetCode', e.target.value)} rows={8} spellCheck={false} className={area} />
        </label>

        {error && (
          <p role="alert" className="mt-2 text-xs text-destructive">
            {error}
          </p>
        )}
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg px-3 py-1.5 text-sm hover:bg-secondary">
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
