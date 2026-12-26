/**
 * Exam Cram Mode (Nước rút 7 ngày trước thi) — phong cách Graphite điềm tĩnh.
 * Tự động hiện trên trang Môn học khi có ít nhất 1 môn có `examCountdown <= 7`:
 * tổng hợp chương còn lại (DailyPacer) + thẻ SM-2 yếu + lỗi sai chưa khắc phục + chương yếu nhất (chapterWeakness).
 */
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { BookOpenText, Flame, Layers, Play, Target, TriangleAlert, X } from 'lucide-react'
import { useExamActions } from '@/features/exam/useExams'
import { buildReaderPageUrl, formatPageAnchorLabel } from '@/features/reader/lib/pageAnchor'
import { cn } from '@/lib/cn'
import type { ExamBank } from '@/types/exam'
import { paceMessage } from './lib/dailyPacer'
import { buildCramPracticeBank, type CramSubjectPlan } from './lib/examCram'

interface Props {
  plans: CramSubjectPlan[]
  banks: ExamBank[]
}

export function ExamCramSection({ plans, banks }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { createBank } = useExamActions()
  const navigate = useNavigate()

  const activePlan = plans.find((p) => p.subject.id === selectedId) ?? plans[0]
  if (!activePlan) return null

  const openFor = (subjectId: string) => {
    setSelectedId(subjectId)
    setError(null)
    setDrawerOpen(true)
  }

  const startTargetedPractice = async (plan: CramSubjectPlan) => {
    setError(null)
    const draft = buildCramPracticeBank(plan, banks)
    if (!draft) {
      if (plan.recommendedBankId) {
        void navigate(`/exam/${plan.recommendedBankId}`)
        return
      }
      void navigate(`/exam?compose=${encodeURIComponent(plan.subject.id)}`)
      return
    }
    try {
      const created = await createBank.mutateAsync(draft)
      setDrawerOpen(false)
      void navigate(`/exam/${created.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Chưa tạo được đề nước rút. Hãy thử lại.')
    }
  }

  return (
    <>
      <section
        aria-label="Chế độ nước rút trước kỳ thi"
        className="mb-5 rounded-xl border border-warning/40 bg-card p-4"
      >
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <Flame className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden />
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-foreground">
                Nước rút 7 ngày trước thi · {plans.length} môn cần ưu tiên
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Tổng hợp chương còn lại, thẻ SM-2 yếu, lỗi sai chưa khắc phục và chương yếu nhất từ lịch sử thi thử.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => openFor(activePlan.subject.id)}
            className="pressable inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90"
          >
            Mở bảng nước rút
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {plans.map((p) => (
            <button
              key={p.subject.id}
              type="button"
              onClick={() => openFor(p.subject.id)}
              className="pressable flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-1.5 text-left text-xs hover:border-primary/50"
            >
              <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: p.subject.colorHex }} aria-hidden />
              <span className="font-medium text-foreground">{p.subject.name}</span>
              <span className={cn('font-semibold tabular-nums', p.daysLeft === 0 ? 'text-destructive' : 'text-warning')}>
                {p.daysLeft === 0 ? 'Hôm nay' : `Còn ${p.daysLeft} ngày`}
              </span>
              <span className="text-muted-foreground tabular-nums">
                · {p.pace.chaptersLeft} chương · {p.weakCards.length} thẻ yếu · {p.openMistakes.length} lỗi
              </span>
            </button>
          ))}
        </div>
      </section>

      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end scrim"
          onMouseDown={() => setDrawerOpen(false)}
          onKeyDown={(e) => e.key === 'Escape' && setDrawerOpen(false)}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="cram-drawer-title"
            onMouseDown={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-xl animate-drawer-in flex-col border-l border-border bg-background shadow-soft"
          >
            <header className="flex items-center justify-between gap-3 border-b border-border bg-card px-5 py-4">
              <div className="min-w-0">
                <p className="text-xs font-medium text-warning">Chế độ nước rút ≤ 7 ngày</p>
                <h2 id="cram-drawer-title" className="truncate text-base font-semibold">
                  {activePlan.subject.name}
                  <span className="ml-2 text-xs font-normal text-muted-foreground">
                    {activePlan.daysLeft === 0 ? 'Thi hôm nay!' : `Còn ${activePlan.daysLeft} ngày`}
                  </span>
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Đóng bảng nước rút"
                className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
                autoFocus
              >
                <X className="size-4" />
              </button>
            </header>

            {plans.length > 1 && (
              <div className="flex gap-1.5 overflow-x-auto border-b border-border bg-card/50 px-5 py-2">
                {plans.map((p) => (
                  <button
                    key={p.subject.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(p.subject.id)
                      setError(null)
                    }}
                    className={cn(
                      'whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                      p.subject.id === activePlan.subject.id
                        ? 'bg-secondary text-foreground'
                        : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground',
                    )}
                  >
                    {p.subject.name} ({p.daysLeft}n)
                  </button>
                ))}
              </div>
            )}

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5 text-sm">
              {/* 1. Tiến độ chương (DailyPacer) */}
              <section className="rounded-xl border border-border bg-card p-4">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <Target className="size-4 text-primary" aria-hidden /> Tiến độ chương (Daily Pacer)
                </h3>
                <p className="mt-2 font-medium text-foreground">
                  {activePlan.subject.targetChapters > 0
                    ? `Đã học ${activePlan.subject.completedChapters}/${activePlan.subject.targetChapters} chương (còn ${activePlan.pace.chaptersLeft})`
                    : 'Môn không chia theo chương — tập trung làm đề & rà lỗi sai.'}
                </p>
                {activePlan.subject.targetChapters > 0 && (
                  <p className="mt-1 text-xs text-muted-foreground">{paceMessage(activePlan.pace)}</p>
                )}
              </section>

              {/* 2. Chương yếu nhất từ chapterWeakness() */}
              <section className="rounded-xl border border-border bg-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Chương yếu nhất từ lịch sử thi thử
                  </h3>
                  <button
                    type="button"
                    disabled={createBank.isPending}
                    onClick={() => void startTargetedPractice(activePlan)}
                    className="pressable inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                  >
                    <Play className="size-3.5" aria-hidden />
                    {createBank.isPending ? 'Đang tạo đề…' : 'Luyện tập chương yếu'}
                  </button>
                </div>

                {activePlan.weakChapters.length === 0 ? (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Chưa có thống kê theo chương — hãy làm 1 lượt thi thử để phát hiện lỗ hổng.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {activePlan.weakChapters.slice(0, 5).map((c) => {
                      const pct = Math.round(c.accuracy * 100)
                      return (
                        <li key={c.chapterTag} className="flex items-center gap-3 text-xs">
                          <span className="w-40 truncate text-foreground">{c.chapterTag}</span>
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary" aria-hidden>
                            <div
                              className={cn('h-full rounded-full', pct < 50 ? 'bg-destructive' : pct < 75 ? 'bg-warning' : 'bg-success')}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="w-16 text-right tabular-nums text-muted-foreground">
                            {c.correct}/{c.total} ({pct}%)
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                )}
                {error && (
                  <p role="alert" className="mt-2 text-xs text-destructive">
                    {error}
                  </p>
                )}
              </section>

              {/* 3. Thẻ SM-2 yếu / đến hạn */}
              <section className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <Layers className="size-4 text-primary" aria-hidden /> Thẻ SM-2 yếu / đến hạn ({activePlan.weakCards.length})
                  </h3>
                  <Link
                    to={`/review?subject=${encodeURIComponent(activePlan.subject.id)}`}
                    onClick={() => setDrawerOpen(false)}
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    Ôn thẻ ngay
                  </Link>
                </div>
                {activePlan.weakCards.length === 0 ? (
                  <p className="mt-2 text-xs text-muted-foreground">Không có thẻ yếu hoặc quá hạn cho môn này.</p>
                ) : (
                  <ul className="mt-2.5 space-y-1.5">
                    {activePlan.weakCards.slice(0, 4).map((card) => (
                      <li key={card.id} className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs">
                        <span className="min-w-0 truncate text-foreground">{card.frontMd.replace(/[#>*_`$]/g, '')}</span>
                        <span className="shrink-0 font-mono text-[11px] text-muted-foreground">EF {card.easeFactor.toFixed(2)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {/* 4. Lỗi sai chưa khắc phục trong MistakeVault */}
              <section className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <TriangleAlert className="size-4 text-destructive" aria-hidden /> Lỗi sai chưa khắc phục ({activePlan.openMistakes.length})
                  </h3>
                  <Link
                    to={`/mistakes?subject=${encodeURIComponent(activePlan.subject.id)}`}
                    onClick={() => setDrawerOpen(false)}
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    Mở Kho lỗi sai
                  </Link>
                </div>
                {activePlan.openMistakes.length === 0 ? (
                  <p className="mt-2 text-xs text-muted-foreground">Tuyệt vời — bạn đã khắc phục hết lỗi sai của môn này.</p>
                ) : (
                  <ul className="mt-2.5 space-y-1.5">
                    {activePlan.openMistakes.slice(0, 5).map((m) => {
                      const pageUrl = buildReaderPageUrl({ docId: m.sourceDocId, page: m.sourcePage, subjectId: m.subjectId })
                      const pageLabel = formatPageAnchorLabel(m.sourcePage)
                      return (
                        <li key={m.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs">
                          <span className="min-w-0 flex-1 truncate font-medium text-foreground">{m.title}</span>
                          <span className="rounded bg-secondary px-1.5 py-0.5 text-[11px] text-muted-foreground">{m.chapterTag}</span>
                          {pageUrl && pageLabel && (
                            <Link
                              to={pageUrl}
                              onClick={() => setDrawerOpen(false)}
                              className="inline-flex items-center gap-1 rounded bg-primary/12 px-1.5 py-0.5 text-[11px] font-medium text-primary hover:underline"
                            >
                              <BookOpenText className="size-3" aria-hidden /> {pageLabel}
                            </Link>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                )}
              </section>
            </div>
          </aside>
        </div>
      )}
    </>
  )
}
