/**
 * Trang "Tiếng Anh": trung tâm nối 2 app học tiếng Anh vào StudyOS.
 * - Tổng quan: tiến độ từ vựng (đọc từ LinhLam), lối vào Phòng luyện IELTS.
 * - Từ vựng: LinhLamEnglish nhúng nguyên vẹn (vẫn tự đồng bộ Firebase, tự quản lịch ôn).
 * - Phòng luyện IELTS: nhúng nếu đã có địa chỉ host (VITE_IELTS_APP_URL), chưa có thì mở bản trên claude.ai.
 * Cây thước đo giờ nằm ngoài trang (AppShell) nên vẫn đếm giờ trong lúc học ở iframe.
 * Tab lưu trên URL (`?tab=vocab`) để Ctrl+K và nút "Ôn ngay" mở thẳng đúng tab.
 */
import { useRef, useState, type KeyboardEvent } from 'react'
import { useSearchParams } from 'react-router'
import { Sheet, button } from '@/components/paper'
import { IELTS_ARTIFACT_URL, ieltsAppUrl, vocabAppUrl } from '@/lib/env'
import { cn } from '@/lib/cn'
import { AskClaudeBubble } from './AskClaudeBubble'
import { EmbeddedApp } from './EmbeddedApp'
import { EnglishOverview } from './EnglishOverview'
import { useLinhLamStats } from './useLinhLamStats'

const TABS = [
  { id: 'overview', label: 'Hôm nay', place: 'trang Tổng quan tiếng Anh của StudyOS' },
  { id: 'vocab', label: 'Từ vựng', place: 'app ôn từ vựng LinhLamEnglish (flashcard, spaced repetition)' },
  { id: 'ielts', label: 'Phòng luyện IELTS', place: 'Phòng luyện IELTS (buổi học 120 phút: từ vựng, ngữ pháp, nghe, đọc, viết, nói)' },
] as const
type TabId = (typeof TABS)[number]['id']

const isTab = (v: string | null): v is TabId => TABS.some((t) => t.id === v)

/** Đọc chữ đang bôi đen: trong iframe (chỉ được khi cùng origin, khác origin trình duyệt ném lỗi) hoặc trong StudyOS. */
function selectionIn(frame: HTMLIFrameElement | null): string {
  try {
    const inner = frame?.contentWindow?.getSelection()?.toString() ?? ''
    if (inner.trim()) return inner
  } catch {
    // khác origin: không đọc được, bỏ qua
  }
  return window.getSelection()?.toString() ?? ''
}

export default function EnglishPage() {
  const [params, setParams] = useSearchParams()
  const raw = params.get('tab')
  const tab: TabId = isTab(raw) ? raw : 'overview'
  // Nhớ các tab đã từng mở: iframe chỉ tạo khi cần, rồi giữ lại (ẩn) để không mất bài đang làm khi đổi tab
  const [visited, setVisited] = useState<ReadonlySet<TabId>>(() => new Set([tab]))
  if (!visited.has(tab)) setVisited(new Set([...visited, tab]))
  const stats = useLinhLamStats()
  const vocabFrame = useRef<HTMLIFrameElement>(null)
  const ieltsFrame = useRef<HTMLIFrameElement>(null)
  const tabRefs = useRef<Partial<Record<TabId, HTMLButtonElement | null>>>({})

  const open = (next: TabId) => setParams(next === 'overview' ? {} : { tab: next }, { replace: true })

  // Phím ← → trên thanh tab (mẫu WAI-ARIA Tabs)
  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    const i = TABS.findIndex((t) => t.id === tab)
    const next = TABS[(i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length]
    if (!next) return
    open(next.id)
    tabRefs.current[next.id]?.focus()
  }

  const current = TABS.find((t) => t.id === tab) ?? TABS[0]
  const readSelection = () => selectionIn(tab === 'vocab' ? vocabFrame.current : tab === 'ielts' ? ieltsFrame.current : null)

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-end gap-x-6 gap-y-1 border-b border-border bg-card px-4 pt-4 sm:px-6">
        <h1 className="hand pb-2 text-[1.625rem] text-primary">Tiếng Anh</h1>
        <div role="tablist" aria-label="Khu học tiếng Anh" className="-mb-px flex gap-1 overflow-x-auto" onKeyDown={onTabKey}>
          {TABS.map((t) => (
            <button
              key={t.id}
              ref={(el) => {
                tabRefs.current[t.id] = el
              }}
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`panel-${t.id}`}
              tabIndex={tab === t.id ? 0 : -1}
              onClick={() => open(t.id)}
              className={cn(
                'min-h-11 whitespace-nowrap border-b-2 px-3 text-sm',
                tab === t.id ? 'border-primary font-bold text-primary' : 'border-transparent text-muted-foreground hover:text-foreground',
              )}
            >
              {t.label}
              {t.id === 'vocab' && stats && stats.dueNow > 0 && (
                <span className="ml-1.5 font-bold tabular-nums text-destructive" aria-label={`${stats.dueNow} từ phải ôn`}>{stats.dueNow > 99 ? '99+' : stats.dueNow}</span>
              )}
            </button>
          ))}
        </div>
      </header>

      <div id="panel-overview" role="tabpanel" aria-labelledby="tab-overview" hidden={tab !== 'overview'} className="paper min-h-0 flex-1 overflow-y-auto p-4 pb-24 sm:p-6 sm:pb-24">
        <EnglishOverview stats={stats} ieltsReady={ieltsAppUrl !== null} onOpen={open} />
      </div>

      <div id="panel-vocab" role="tabpanel" aria-labelledby="tab-vocab" hidden={tab !== 'vocab'} className="min-h-0 flex-1 flex-col data-[on=true]:flex" data-on={tab === 'vocab'}>
        {visited.has('vocab') && vocabAppUrl && <EmbeddedApp ref={vocabFrame} src={vocabAppUrl} title="Từ vựng LinhLamEnglish" />}
      </div>

      <div id="panel-ielts" role="tabpanel" aria-labelledby="tab-ielts" hidden={tab !== 'ielts'} className="min-h-0 flex-1 flex-col data-[on=true]:flex" data-on={tab === 'ielts'}>
        {visited.has('ielts') && (ieltsAppUrl ? <EmbeddedApp ref={ieltsFrame} src={ieltsAppUrl} title="Phòng luyện IELTS" /> : <IeltsNotHosted />)}
      </div>

      <AskClaudeBubble place={current.place} tab={tab} readSelection={readSelection} />
    </div>
  )
}

/** Phòng luyện IELTS hiện là artifact trên claude.ai: chưa nhúng được cho tới khi có bản host trên GitHub Pages. */
function IeltsNotHosted() {
  return (
    <div className="paper min-h-0 flex-1 p-4 sm:p-6">
      <Sheet className="mx-auto max-w-xl px-6 py-5">
        <h2 className="hand text-xl text-primary">Phòng luyện mở ở cửa sổ khác</h2>
        <p className="mt-2 text-sm">Phòng luyện IELTS đang đặt trên claude.ai, trang này không cho nhúng vào StudyOS. Bài đang làm dở vẫn được giữ bên đó.</p>
        <a href={IELTS_ARTIFACT_URL} target="_blank" rel="noreferrer" className={`${button.main} mt-4`}>Mở phòng luyện</a>
      </Sheet>
    </div>
  )
}
