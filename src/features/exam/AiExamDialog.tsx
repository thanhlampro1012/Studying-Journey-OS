/**
 * Tạo đề bằng AI: mô tả form đề (bằng lời hoặc chọn file) + chọn tài liệu -> Claude đối chiếu.
 * Thiếu tài liệu cho phần nào trong form đề -> báo lại, người dùng chọn bổ sung hoặc "tạo với phần đang có".
 * Đủ -> tạo đề, kiểm tra bằng Zod, lưu, rồi mở trình sửa đề để xem lại trước khi thi.
 *
 * Đường API (Cloud + server có key) và đường chép–dán claude.ai dùng chung một bộ xử lý kết quả (`handleResult`).
 */
import { useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, FilePlus2, Sparkles, X } from 'lucide-react'
import { useAuth } from '@/app/session/AuthProvider'
import { useRepository } from '@/app/RepositoryProvider'
import { useDocumentActions, useDocumentStore, useLocalDocuments } from '@/features/reader/useReaderData'
import { parseOfficeInWorker } from '@/features/viewer/lib/officeClient'
import { peekSupabase } from '@/lib/supabaseClient'
import type { Subject } from '@/types/domain'
import { AiExamManual } from './AiExamManual'
import { aiExamApi, AiExamError } from './aiExamService'
import { AiExamResultSchema, aiExamToBank, buildExamPrompt, describeRequest, MAX_AI_QUESTIONS, parseAiExamText, type AiExamResult, type ExamRequest } from './lib/aiExam'
import { prepareDocuments } from './lib/aiExamDocs'
import { useExamActions } from './useExams'

const field = 'mt-1 block w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/40'

interface Props {
  subjects: Subject[]
  onClose: () => void
  /** Đã lưu đề: mở trình sửa để xem lại, kèm cảnh báo (câu bị bỏ, ghi chú của Claude). */
  onSaved: (bankId: string, warnings: string[]) => void
}

export function AiExamDialog({ subjects, onClose, onSaved }: Props) {
  const { mode } = useRepository()
  const { userId } = useAuth()
  const docs = useLocalDocuments()
  const store = useDocumentStore()
  const { add } = useDocumentActions()
  const { createBank } = useExamActions()
  const fileInput = useRef<HTMLInputElement>(null)

  const [subjectId, setSubjectId] = useState('')
  const [format, setFormat] = useState('')
  const [formatDocId, setFormatDocId] = useState('')
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [count, setCount] = useState(20)
  const [minutes, setMinutes] = useState(30)
  const [manual, setManual] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [errors, setErrors] = useState<string[]>([])
  const [missing, setMissing] = useState<AiExamResult['missing'] | null>(null)
  /** Người dùng đã bấm "Vẫn tạo với phần đang có". */
  const [forced, setForced] = useState(false)

  const client = mode === 'cloud' ? peekSupabase() : null
  const status = useQuery({
    queryKey: ['cloud', 'ai-exam', 'status', userId],
    queryFn: () => (client ? aiExamApi.status(client) : Promise.reject(new Error('Cần Cloud Mode'))),
    enabled: client !== null,
    staleTime: 60_000,
    retry: false,
  })
  const apiReady = status.data?.enabled === true && status.data.remaining > 0
  const showManual = manual || !apiReady

  const allDocs = useMemo(() => {
    const list = docs.data ?? []
    // Tài liệu của môn đang chọn lên đầu
    return subjectId ? [...list.filter((d) => d.subjectId === subjectId), ...list.filter((d) => d.subjectId !== subjectId)] : list
  }, [docs.data, subjectId])
  const formatDoc = allDocs.find((d) => d.id === formatDocId) ?? null
  const studyDocs = allDocs.filter((d) => picked.has(d.id) && d.id !== formatDocId)
  const subject = subjects.find((s) => s.id === subjectId)

  const request = (force: boolean): ExamRequest => ({
    format, formatFileName: formatDoc?.fileName ?? null, documentNames: studyDocs.map((d) => d.fileName),
    questionCount: count, timeLimitMinutes: minutes, force,
  })
  const problem = !format.trim() && !formatDoc ? 'Hãy mô tả form đề hoặc chọn file form đề.' : studyDocs.length === 0 ? 'Hãy chọn ít nhất một tài liệu để ra đề.' : null

  const toggle = (id: string) => setPicked((s) => {
    const next = new Set(s)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    return next
  })

  const addFromDevice = async (list: FileList | null) => {
    // FileList "sống": chép ra mảng TRƯỚC khi xóa value của input (xóa xong danh sách thành rỗng)
    const files = [...(list ?? [])]
    if (fileInput.current) fileInput.current.value = ''
    const failed: string[] = []
    for (const file of files) {
      try {
        const doc = await add.mutateAsync({ file, subjectId: subjectId || null })
        setPicked((s) => new Set(s).add(doc.id))
      } catch (e) {
        failed.push(e instanceof Error ? e.message : `Không thêm được "${file.name}"`)
      }
    }
    setErrors(failed)
  }

  const handleResult = async (result: AiExamResult, force: boolean) => {
    if (result.status === 'missing' && !force) {
      setMissing(result.missing.length ? result.missing : [{ requirement: 'Tài liệu chưa đủ cho form đề', detail: result.notes }])
      return
    }
    const bank = aiExamToBank(result, { subjectId: subjectId || null, fallbackTitle: subject ? `Đề AI · ${subject.name}` : 'Đề tạo bằng AI', timeLimitMinutes: minutes })
    if (!bank.ok) return setErrors(bank.errors)
    const saved = await createBank.mutateAsync(bank.bank)
    onSaved(saved.id, bank.warnings)
  }

  const run = async (task: () => Promise<void>, label: string) => {
    if (busy) return
    setBusy(label)
    setErrors([])
    try {
      await task()
    } catch (e) {
      if (e instanceof AiExamError && e.fallback) setManual(true)
      setErrors([e instanceof Error ? e.message : 'Có lỗi xảy ra.'])
    } finally {
      setBusy(null)
    }
  }

  const generate = (force: boolean) => run(async () => {
    if (!client) return
    const prepared = await prepareDocuments([...(formatDoc ? [formatDoc] : []), ...studyDocs], { getData: (id) => store.getData(id), parseOffice: parseOfficeInWorker })
    if (prepared.skipped.length) setErrors(prepared.skipped)
    if (prepared.docs.length === 0) throw new Error('Không có tài liệu nào gửi được cho Claude.')
    const res = await aiExamApi.generate(client, describeRequest(request(force)), prepared.docs)
    void status.refetch()
    const parsed = AiExamResultSchema.safeParse(res.result)
    if (!parsed.success) throw new Error('Kết quả của Claude không đúng định dạng đề. Hãy thử lại.')
    setMissing(null)
    await handleResult(parsed.data, force)
  }, 'Claude đang đọc tài liệu và ra đề… thường mất 1–2 phút.')

  const submitPasted = (text: string) => run(async () => {
    const parsed = parseAiExamText(text)
    if (!parsed.ok) throw new Error(parsed.error)
    setMissing(null)
    await handleResult(parsed.result, forced)
  }, 'Đang kiểm tra và lưu đề…')

  /** Đồng ý tạo với phần đang có: đường API gọi lại ngay; đường chép–dán đổi prompt để chép lại. */
  const acceptPartial = () => {
    setForced(true)
    if (!showManual) void generate(true)
    else setMissing(null)
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto scrim p-4" onMouseDown={() => !busy && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="ai-exam-title" onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === 'Escape' && !busy && onClose()}
        className="animate-dialog-in flex max-h-[90vh] w-full max-w-2xl flex-col gap-4 overflow-y-auto rounded-xl border border-border bg-card p-5 shadow-soft">
        <div className="flex items-center justify-between">
          <h2 id="ai-exam-title" className="flex items-center gap-2 font-semibold"><Sparkles className="size-4 text-primary" aria-hidden /> Tạo đề bằng AI</h2>
          <button type="button" onClick={onClose} disabled={!!busy} className="press-icon rounded-md p-1 text-muted-foreground hover:bg-secondary" aria-label="Đóng" autoFocus><X className="size-4" /></button>
        </div>

        <label className="block text-sm">
          <span className="font-medium">Mô tả form đề</span>
          <textarea value={format} onChange={(e) => setFormat(e.target.value)} rows={4} className={field}
            placeholder={'VD: Đề cuối kỳ 60 phút, 40 câu: 30 trắc nghiệm (chương 1–4), 8 điền đáp án ngắn về chia mạng con, 2 câu tự luận về TCP.'} />
        </label>
        <label className="block text-sm">
          <span className="text-muted-foreground">Hoặc chọn file form đề / đề mẫu (tuỳ chọn)</span>
          <select value={formatDocId} onChange={(e) => setFormatDocId(e.target.value)} className={field}>
            <option value="">— Không dùng file —</option>
            {allDocs.map((d) => <option key={d.id} value={d.id}>{d.fileName}</option>)}
          </select>
        </label>

        <fieldset className="text-sm">
          <legend className="font-medium">Tài liệu để ra đề</legend>
          <ul className="mt-1 max-h-44 space-y-0.5 overflow-y-auto rounded-md border border-border p-1">
            {allDocs.filter((d) => d.id !== formatDocId).map((d) => (
              <li key={d.id}>
                <label className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 hover:bg-secondary">
                  <input type="checkbox" checked={picked.has(d.id)} onChange={() => toggle(d.id)} className="size-4 accent-primary" />
                  <span className="min-w-0 flex-1 truncate">{d.fileName}</span>
                  {d.subjectId && d.subjectId === subjectId && <span className="text-xs text-muted-foreground">môn này</span>}
                </label>
              </li>
            ))}
            {allDocs.length === 0 && <li className="px-2 py-3 text-center text-muted-foreground">Chưa có tài liệu nào trong kho. Thêm file từ máy bên dưới.</li>}
          </ul>
          <button type="button" onClick={() => fileInput.current?.click()} disabled={add.isPending} className="pressable mt-2 flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 hover:bg-secondary disabled:opacity-60">
            <FilePlus2 className="size-4" aria-hidden /> Thêm file từ máy
          </button>
          <input ref={fileInput} type="file" multiple hidden aria-label="Thêm tài liệu từ máy" onChange={(e) => void addFromDevice(e.target.files)} />
        </fieldset>

        <div className="grid gap-3 text-sm sm:grid-cols-3">
          <label>Môn
            <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className={field}>
              <option value="">Không gắn môn</option>
              {subjects.filter((s) => !s.isArchived).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <label>Số câu
            <input type="number" min={1} max={MAX_AI_QUESTIONS} value={count} onChange={(e) => setCount(Math.min(MAX_AI_QUESTIONS, Math.max(1, Number(e.target.value) || 1)))} className={field} />
          </label>
          <label>Thời gian (phút)
            <input type="number" min={1} max={240} value={minutes} onChange={(e) => setMinutes(Math.min(240, Math.max(1, Number(e.target.value) || 1)))} className={field} />
          </label>
        </div>

        {missing && (
          <section role="alert" aria-label="Tài liệu còn thiếu" className="space-y-2 rounded-lg border border-warning/50 bg-warning/10 p-3 text-sm">
            <p className="flex items-center gap-2 font-medium"><AlertTriangle className="size-4 text-warning" aria-hidden /> Tài liệu chưa đủ cho form đề</p>
            <ul className="list-disc space-y-1 pl-5">
              {missing.map((m) => <li key={m.requirement}><strong>{m.requirement}</strong>{m.detail ? ` — ${m.detail}` : ''}</li>)}
            </ul>
            <p className="text-muted-foreground">
              Thêm tài liệu còn thiếu rồi tạo lại, hoặc tạo đề chỉ với phần đang có{showManual ? ' (prompt sẽ được soạn lại, hãy chép và gửi lại cho Claude)' : ''}.
            </p>
            <button type="button" disabled={!!busy} onClick={acceptPartial} className="pressable rounded-md border border-border px-3 py-1.5 hover:bg-secondary disabled:opacity-60">
              Vẫn tạo với phần đang có
            </button>
          </section>
        )}

        {problem && <p className="text-sm text-muted-foreground">{problem}</p>}
        {!showManual ? (
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={!!problem || !!busy} onClick={() => void generate(false)} className="pressable flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50">
              <Sparkles className="size-4" aria-hidden /> Tạo đề bằng Claude
            </button>
            <span className="text-xs text-muted-foreground">Còn {status.data?.remaining} lượt hôm nay</span>
            <button type="button" onClick={() => setManual(true)} className="ml-auto text-sm text-primary hover:underline">Dùng claude.ai (miễn phí)</button>
          </div>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              {status.data && !status.data.enabled ? 'Server chưa bật tạo đề tự động. ' : status.data?.remaining === 0 ? 'Đã hết lượt tạo tự động hôm nay. ' : mode !== 'cloud' ? 'Ở chế độ này app không gọi Claude trực tiếp. ' : ''}
              Dùng claude.ai với tài khoản của bạn:
            </p>
            {!problem && <AiExamManual prompt={buildExamPrompt(request(forced))} files={[...(formatDoc ? [formatDoc] : []), ...studyDocs]} getData={(id) => store.getData(id)} busy={!!busy} onSubmit={(t) => void submitPasted(t)} />}
            {apiReady && <button type="button" onClick={() => setManual(false)} className="self-start text-sm text-primary hover:underline">Quay lại tạo tự động</button>}
          </>
        )}

        {busy && <p role="status" className="text-sm text-primary">{busy}</p>}
        {errors.length > 0 && (
          <div role="alert" className="space-y-0.5 text-sm text-destructive">
            {errors.map((e) => <p key={e}>{e}</p>)}
          </div>
        )}
      </div>
    </div>
  )
}
