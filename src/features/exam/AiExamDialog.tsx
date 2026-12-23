/**
 * Nhờ Claude ra đề: tả đề cần có (bằng lời hoặc chọn đề mẫu) + chọn tài liệu -> Claude đối chiếu.
 * Thiếu tài liệu cho phần nào -> báo lại, người dùng chọn bổ sung hoặc "tạo với phần đang có".
 * Đủ -> tạo đề, kiểm tra bằng Zod, lưu, rồi mở trình sửa đề để xem lại trước khi thi.
 *
 * Đường API (Cloud + server có key) và đường chép dán qua claude.ai dùng chung một bộ xử lý kết quả (`handleResult`).
 */
import { useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Dialog, Field, field } from '@/components/Dialog'
import { button } from '@/components/paper'
import { useAuth } from '@/app/session/AuthProvider'
import { useRepository } from '@/app/RepositoryProvider'
import { useDocumentActions, useDocumentStore, useLocalDocuments } from '@/features/reader/useReaderData'
import { cn } from '@/lib/cn'
import { parseOfficeInWorker } from '@/features/viewer/lib/officeClient'
import { peekSupabase } from '@/lib/supabaseClient'
import type { Subject } from '@/types/domain'
import { AiExamManual } from './AiExamManual'
import { aiExamApi, AiExamError } from './aiExamService'
import { AiExamResultSchema, aiExamToBank, buildExamPrompt, describeRequest, MAX_AI_QUESTIONS, parseAiExamText, type AiExamResult, type ExamRequest } from './lib/aiExam'
import { prepareDocuments } from './lib/aiExamDocs'
import { useExamActions } from './useExams'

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
    queryFn: () => (client ? aiExamApi.status(client) : Promise.reject(new Error('Cần đăng nhập'))),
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
  const problem = !allDocs.length
    ? 'Claude chỉ ra đề từ bài của bạn, nên thêm ít nhất một tệp: slide, giáo trình hoặc đề cương.'
    : !format.trim() && !formatDoc ? 'Tả đề bạn cần, hoặc chọn một đề mẫu.' : studyDocs.length === 0 ? 'Chọn ít nhất một tài liệu để ra đề.' : null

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
      setMissing(result.missing.length ? result.missing : [{ requirement: 'Tài liệu chưa đủ để ra đề này', detail: result.notes }])
      return
    }
    const bank = aiExamToBank(result, { subjectId: subjectId || null, fallbackTitle: subject ? `Đề ${subject.name}` : 'Đề Claude ra', timeLimitMinutes: minutes })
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
    if (!parsed.success) throw new Error('Kết quả của Claude không đúng định dạng đề. Thử lại lần nữa nhé.')
    setMissing(null)
    await handleResult(parsed.data, force)
  }, 'Claude đang đọc tài liệu và ra đề, thường mất một đến hai phút.')

  const submitPasted = (text: string) => run(async () => {
    const parsed = parseAiExamText(text)
    if (!parsed.ok) throw new Error(parsed.error)
    setMissing(null)
    await handleResult(parsed.result, forced)
  }, 'Đang kiểm tra và lưu đề…')

  /** Đồng ý tạo với phần đang có: đường API gọi lại ngay; đường chép dán đổi prompt để chép lại. */
  const acceptPartial = () => {
    setForced(true)
    if (!showManual) void generate(true)
    else setMissing(null)
  }

  return (
    <Dialog title="Nhờ Claude ra đề" onClose={() => !busy && onClose()} className="max-w-2xl">
      <div className="space-y-5">
        <Field label="Đề cần có những gì?">
          <textarea autoFocus value={format} onChange={(e) => setFormat(e.target.value)} rows={4} className={cn(field, 'resize-y')} placeholder="Đề cuối kỳ 60 phút, 40 câu: 30 câu trắc nghiệm chương 1 đến 4, 8 câu điền đáp án về chia mạng con, 2 câu tự luận về TCP." />
        </Field>
        {allDocs.length > 0 && (
          <Field label="Theo một đề mẫu" hint="Không bắt buộc.">
            <select value={formatDocId} onChange={(e) => setFormatDocId(e.target.value)} className={field}>
              <option value="">Không dùng đề mẫu</option>
              {allDocs.map((d) => <option key={d.id} value={d.id}>{d.fileName}</option>)}
            </select>
          </Field>
        )}

        <fieldset className="text-sm">
          <legend className="font-medium">Ra đề từ tài liệu nào?</legend>
          {allDocs.length > 0 ? (
            <ul className="mt-1 max-h-48 overflow-y-auto border-y border-border">
              {allDocs.filter((d) => d.id !== formatDocId).map((d) => (
                <li key={d.id} className="border-b border-border last:border-0">
                  <label className="flex min-h-11 cursor-pointer items-center gap-3 hover:bg-secondary">
                    <input type="checkbox" checked={picked.has(d.id)} onChange={() => toggle(d.id)} className="ml-1 size-4 accent-primary" />
                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{d.fileName}</span>
                    {d.subjectId && d.subjectId === subjectId && <span className="pr-2 text-muted-foreground">môn này</span>}
                  </label>
                </li>
              ))}
            </ul>
          ) : <p className="mt-1 text-muted-foreground">Trên máy chưa có tài liệu nào.</p>}
          <button type="button" onClick={() => fileInput.current?.click()} disabled={add.isPending} className={cn(button.plain, 'mt-2')}>Thêm tệp từ máy</button>
          <input ref={fileInput} type="file" multiple hidden aria-label="Thêm tài liệu từ máy" onChange={(e) => void addFromDevice(e.target.files)} />
        </fieldset>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-[1fr_7rem_7rem]">
          <Field label="Môn" className="col-span-2 sm:col-span-1">
            <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className={field}>
              <option value="">Không gắn môn</option>
              {subjects.filter((s) => !s.isArchived).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
          <Field label="Số câu"><input type="number" min={1} max={MAX_AI_QUESTIONS} value={count} onChange={(e) => setCount(Math.min(MAX_AI_QUESTIONS, Math.max(1, Number(e.target.value) || 1)))} className={field} /></Field>
          <Field label="Số phút"><input type="number" min={1} max={240} value={minutes} onChange={(e) => setMinutes(Math.min(240, Math.max(1, Number(e.target.value) || 1)))} className={field} /></Field>
        </div>

        {missing && (
          <section role="alert" aria-label="Tài liệu còn thiếu" className="border-l-4 border-warning bg-warning/10 px-4 py-3 text-sm">
            <p className="font-bold">Tài liệu chưa đủ để ra đề này</p>
            <ul className="mt-1 list-disc space-y-1 pl-5">
              {missing.map((m) => <li key={m.requirement}><strong>{m.requirement}</strong>{m.detail ? `: ${m.detail}` : ''}</li>)}
            </ul>
            <p className="mt-2">Thêm tài liệu còn thiếu rồi làm lại, hoặc chỉ ra đề từ phần đang có{showManual ? ' (chép lại lời nhờ và gửi Claude lần nữa)' : ''}.</p>
            <button type="button" disabled={!!busy} onClick={acceptPartial} className={cn(button.plain, 'mt-2')}>Vẫn ra đề từ phần đang có</button>
          </section>
        )}

        {problem && <p className="text-sm text-muted-foreground">{problem}</p>}
        {!showManual ? (
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" disabled={!!problem || !!busy} onClick={() => void generate(false)} className={button.main}>Ra đề</button>
            <span className="text-sm text-muted-foreground">Hôm nay còn {status.data?.remaining} lượt</span>
            <button type="button" onClick={() => setManual(true)} className={cn(button.quiet, 'ml-auto')}>Tự làm trên claude.ai</button>
          </div>
        ) : (
          <>
            {!problem && <AiExamManual prompt={buildExamPrompt(request(forced))} files={[...(formatDoc ? [formatDoc] : []), ...studyDocs]} getData={(id) => store.getData(id)} busy={!!busy} onSubmit={(t) => void submitPasted(t)} />}
            {status.data?.remaining === 0 && status.data.enabled && <p className="text-sm text-muted-foreground">Hôm nay đã hết lượt ra đề tự động.</p>}
            {apiReady && <button type="button" onClick={() => setManual(false)} className={cn(button.quiet, '-ml-2.5')}>Quay lại ra đề tự động</button>}
          </>
        )}

        {busy && <p role="status" className="text-sm font-semibold text-primary">{busy}</p>}
        {errors.length > 0 && <div role="alert" className="space-y-1 text-sm text-destructive">{errors.map((e) => <p key={e}>{e}</p>)}</div>}
      </div>
    </Dialog>
  )
}
