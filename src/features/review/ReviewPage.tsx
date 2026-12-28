/**
 * Màn hình ôn thẻ SM-2. Phím tắt: Space/Enter = lật đáp án, 1–4 = Quên / Khó / Tốt / Quá dễ.
 * Lazy-load (MarkdownView kéo theo KaTeX + shiki).
 */
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { FileText, FileUp, Layers, PartyPopper, RotateCcw } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { useRepository } from '@/app/RepositoryProvider'
import { MarkdownView } from '@/components/markdown/MarkdownView'
import { useSubjects } from '@/features/subjects/useSubjects'
import { REVIEW_BUTTONS, formatInterval, nextSchedule } from '@/lib/sm2'
import { cn } from '@/lib/cn'
import type { ReviewCard } from '@/types/cards'
import { normalizeCardFrontKey, parseCardImportText } from './lib/cardCsvImport'
import { answer, currentCard, isComplete, retentionPct, reveal, startSession, type ReviewSession } from './lib/reviewSession'
import { useDueCards, useSaveReview } from './useReview'

const GRADE_STYLE = ['border-destructive/40 hover:bg-destructive/10', 'border-warning/40 hover:bg-warning/10', 'border-success/40 hover:bg-success/10', 'border-info/40 hover:bg-info/10']

export default function ReviewPage() {
  const repo = useRepository()
  const queryClient = useQueryClient()
  const subjects = useSubjects()
  const [params] = useSearchParams()
  const [subjectId, setSubjectId] = useState<string | null>(() => params.get('subject') || null)
  const [sessionKey, setSessionKey] = useState(0)
  const [importing, setImporting] = useState(false)
  const [importNotice, setImportNotice] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const due = useDueCards(subjectId, sessionKey)

  const handleImportCards = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (file.size > 2 * 1024 * 1024) {
      setImportNotice({ tone: 'error', text: 'Tệp quá lớn (tối đa 2 MB mỗi lần nhập).' })
      return
    }
    setImporting(true)
    setImportNotice(null)
    let createdCount = 0
    try {
      const text = await file.text()
      const existing = await repo.cards.list(subjectId ? { subjectId } : undefined)
      const existingKeys = new Set(existing.map((c) => normalizeCardFrontKey(c.frontMd)))
      const { cards, skipped } = parseCardImportText(text, existingKeys)
      if (cards.length === 0) {
        setImportNotice({
          tone: 'error',
          text: skipped > 0 ? `Mọi thẻ hợp lệ trong "${file.name}" đã có sẵn (bỏ qua ${skipped} dòng).` : 'Không tìm thấy cặp Mặt trước / Mặt sau hợp lệ trong tệp CSV/TSV.',
        })
        return
      }
      const MAX_IMPORT_BATCH = 500
      const batch = cards.slice(0, MAX_IMPORT_BATCH)
      for (const item of batch) {
        await repo.cards.create({
          subjectId,
          sourceType: 'flashcard',
          frontMd: item.frontMd,
          backMd: item.backMd,
        })
        createdCount++
      }
      const truncated = cards.length > MAX_IMPORT_BATCH ? ` (giới hạn ${MAX_IMPORT_BATCH} thẻ/lần)` : ''
      setImportNotice({
        tone: 'ok',
        text: `Đã nhập ${createdCount} thẻ từ "${file.name}"${truncated}${skipped > 0 ? ` (bỏ qua ${skipped} dòng trùng/trống)` : ''}.`,
      })
    } catch (err) {
      setImportNotice({
        tone: 'error',
        text: createdCount > 0
          ? `Đã nhập ${createdCount} thẻ trước khi gặp lỗi: ${err instanceof Error ? err.message : 'Lỗi lưu thẻ.'}`
          : (err instanceof Error ? err.message : 'Không đọc được tệp thẻ.'),
      })
    } finally {
      if (createdCount > 0) {
        await queryClient.invalidateQueries({ queryKey: [repo.mode, 'cards'] })
        setSessionKey((k) => k + 1)
      }
      setImporting(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <header className="mb-5 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto flex items-center gap-2 text-xl font-semibold">
          <Layers className="size-5 text-primary" aria-hidden /> Ôn thẻ
        </h1>
        <input ref={fileRef} type="file" accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain" className="sr-only" onChange={(e) => void handleImportCards(e)} aria-label="Nhập bộ thẻ CSV hoặc Anki TSV" />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={importing}
          className="pressable flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 text-sm hover:bg-secondary disabled:opacity-50"
        >
          <FileUp className="size-4" aria-hidden /> {importing ? 'Đang nhập…' : 'Nhập CSV / Anki'}
        </button>
        <select
          value={subjectId ?? ''}
          onChange={(e) => setSubjectId(e.target.value || null)}
          aria-label="Lọc theo môn"
          className="rounded-md border border-border bg-background px-2 py-1 text-sm"
        >
          <option value="">Tất cả môn</option>
          {subjects.data?.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </header>

      {importNotice && (
        <p
          role={importNotice.tone === 'error' ? 'alert' : 'status'}
          className={cn(
            'mb-4 rounded-lg border px-3 py-2 text-sm',
            importNotice.tone === 'error' ? 'border-destructive/40 bg-destructive/5 text-destructive' : 'border-primary/40 bg-primary/5',
          )}
        >
          {importNotice.text}
        </p>
      )}

      {due.isPending && <p className="text-sm text-muted-foreground">Đang lấy thẻ đến hạn…</p>}
      {due.isError && <p className="text-sm text-destructive">Không tải được thẻ: {due.error.message}</p>}
      {due.data && (
        <Session
          key={`${subjectId ?? 'all'}-${sessionKey}`}
          cards={due.data}
          subjectName={(id) => subjects.data?.find((s) => s.id === id)?.name ?? null}
          onRestart={() => setSessionKey((k) => k + 1)}
        />
      )}
    </div>
  )
}

interface SessionProps {
  cards: ReviewCard[]
  subjectName: (id: string | null) => string | null
  onRestart: () => void
}

function Session({ cards, subjectName, onRestart }: SessionProps) {
  const [session, setSession] = useState<ReviewSession>(() => startSession(cards))
  const save = useSaveReview()
  const card = currentCard(session)

  const grade = useCallback(
    (index: number) => {
      const button = REVIEW_BUTTONS[index]
      if (!button) return
      const outcome = answer(session, button.grade, new Date())
      if (!outcome) return
      setSession(outcome.session)
      save.mutate(outcome.updated)
    },
    [session, save],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (e.ctrlKey || e.altKey || e.metaKey || (t && ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return
      if ((e.key === ' ' || e.key === 'Enter') && !session.revealed) {
        e.preventDefault()
        setSession(reveal)
      } else if (session.revealed && /^[1-4]$/.test(e.key)) {
        e.preventDefault()
        grade(Number(e.key) - 1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [session.revealed, grade])

  if (session.total === 0) return <EmptyState />
  if (!card || isComplete(session)) return <Summary session={session} onRestart={onRestart} />

  const subject = subjectName(card.subjectId)
  return (
    <div>
      <div className="mb-2 flex items-center gap-3 text-xs text-muted-foreground">
        <span>
          Đã xong {session.finished}/{session.total}
        </span>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary" aria-hidden>
          <div className="h-full bg-primary transition-all" style={{ width: `${(session.finished / session.total) * 100}%` }} />
        </div>
        {save.isError && <span className="text-destructive">Lỗi lưu — đang thử lại</span>}
      </div>

      <article key={card.id} className="animate-enter rounded-xl border border-border bg-card p-6 shadow-sm" aria-live="polite">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {subject && <span className="rounded bg-secondary px-1.5 py-0.5">{subject}</span>}
          {card.repetitions === 0 && card.lastReviewedAt === null && <span className="text-primary">Thẻ mới</span>}
          {card.sourceType === 'pdf_capture' && card.sourceRefId && (
            <Link to={`/reader?doc=${card.sourceRefId}${card.sourcePage ? `&page=${card.sourcePage}` : ''}`} className="ml-auto flex items-center gap-1 hover:text-foreground">
              <FileText className="size-3.5" aria-hidden /> Mở tài liệu{card.sourcePage ? ` · trang ${card.sourcePage}` : ''}
            </Link>
          )}
        </div>
        <div className="text-lg">
          <MarkdownView markdown={card.frontMd} />
        </div>
        {session.revealed && (
          <div className="mt-5 animate-reveal border-t border-dashed border-border pt-5">
            <MarkdownView markdown={card.backMd} />
          </div>
        )}
      </article>

      {session.revealed ? (
        <div className="mt-4 grid grid-cols-4 gap-2">
          {REVIEW_BUTTONS.map((b, i) => (
            <button key={b.grade} type="button" onClick={() => grade(i)} className={cn('rounded-xl border bg-card px-2 py-2.5 text-sm transition-colors', GRADE_STYLE[i])}>
              <span className="block font-medium">{b.label}</span>
              <span className="block text-[11px] text-muted-foreground">
                {formatInterval(nextSchedule(card, b.grade).intervalDays)} · phím {b.key}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <button type="button" onClick={() => setSession(reveal)} className="mt-4 w-full rounded-xl bg-primary py-3 font-medium text-primary-foreground hover:opacity-90">
          Hiện đáp án <span className="text-xs opacity-70">(Space)</span>
        </button>
      )}
    </div>
  )
}

function Summary({ session, onRestart }: { session: ReviewSession; onRestart: () => void }) {
  const { again, hard, good, easy } = session.tally
  return (
    <div className="rounded-xl border border-border bg-card p-8 text-center">
      <PartyPopper className="mx-auto size-10 text-primary" aria-hidden />
      <h2 className="mt-3 text-lg font-semibold">Xong buổi ôn! {session.total} thẻ</h2>
      <p className="mt-1 text-sm text-muted-foreground">Tỉ lệ nhớ {retentionPct(session)}% · Quên {again} · Khó {hard} · Tốt {good} · Quá dễ {easy}</p>
      <p className="mt-3 text-sm text-muted-foreground">Mỗi thẻ đã được hẹn lịch ôn tiếp theo theo SM-2. Quay lại khi có thẻ đến hạn.</p>
      <button type="button" onClick={onRestart} className="mt-5 inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-secondary">
        <RotateCcw className="size-4" aria-hidden /> Kiểm tra thẻ đến hạn
      </button>
    </div>
  )
}

function EmptyState() {
  return (
    <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
      <Layers className="mx-auto size-10 text-primary/70" aria-hidden />
      <p className="mt-3 font-medium text-foreground">Không còn thẻ nào đến hạn hôm nay</p>
      <p className="mt-1">
        Tạo thẻ mới bằng cách bôi đen chữ trong{' '}
        <Link to="/reader" className="text-primary underline">
          Split Reader
        </Link>{' '}
        rồi bấm <kbd className="rounded bg-secondary px-1">Alt+N</kbd>.
      </p>
    </div>
  )
}
