/** Hộp thoại thêm / sửa môn học. `subject` có giá trị = chế độ sửa. */
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Archive, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import type { Subject } from '@/types/domain'
import {
  SUBJECT_COLORS,
  emptySubjectForm,
  parseSubjectForm,
  subjectToForm,
  type SubjectFormErrors,
  type SubjectFormValues,
} from './lib/subjectForm'
import { useCreateSubject, useUpdateSubject } from './useSubjects'

interface Props {
  subject: Subject | null
  colorIndex: number
  onClose: () => void
}

const inputClass =
  'mt-1.5 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary'

export function SubjectFormDialog({ subject, colorIndex, onClose }: Props) {
  const [values, setValues] = useState<SubjectFormValues>(() =>
    subject ? subjectToForm(subject) : emptySubjectForm(colorIndex),
  )
  const [errors, setErrors] = useState<SubjectFormErrors>({})
  const nameRef = useRef<HTMLInputElement>(null)
  const create = useCreateSubject()
  const update = useUpdateSubject()
  const saving = create.isPending || update.isPending
  const serverError = create.error ?? update.error

  useEffect(() => nameRef.current?.focus(), [])

  const set = (field: keyof SubjectFormValues) => (value: string) => {
    setValues((v) => ({ ...v, [field]: value }))
    setErrors((e) => ({ ...e, [field]: undefined }))
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const result = parseSubjectForm(values)
    if (!result.ok) {
      setErrors(result.errors)
      return
    }
    const ok = subject
      ? await update.mutateAsync({ id: subject.id, patch: { ...result.data, completedChapters: result.data.completedChapters ?? 0 } }).catch(() => null)
      : await create.mutateAsync(result.data).catch(() => null)
    if (ok) onClose()
  }

  const archive = () => {
    if (!subject) return
    update.mutate({ id: subject.id, patch: { isArchived: true } })
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center scrim p-4 "
      onMouseDown={onClose}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="subject-form-title"
        onSubmit={(e) => void onSubmit(e)}
        onMouseDown={(e) => e.stopPropagation()}
        noValidate
        className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-xl border border-border bg-card p-6 shadow-soft"
      >
        <header className="flex items-center justify-between">
          <h2 id="subject-form-title" className="text-lg font-semibold">
            {subject ? 'Sửa môn học' : 'Thêm môn học'}
          </h2>
          <button type="button" onClick={onClose} aria-label="Đóng" className="rounded-md p-1 hover:bg-secondary">
            <X className="size-5" />
          </button>
        </header>

        <div className="mt-5 grid gap-4 sm:grid-cols-[1fr_8rem]">
          <Field label="Tên môn học" error={errors.name}>
            <input ref={nameRef} value={values.name} onChange={(e) => set('name')(e.target.value)} placeholder="VD: Kinh tế vi mô" className={inputClass} />
          </Field>
          <Field label="Mã môn" error={errors.code}>
            <input value={values.code} onChange={(e) => set('code')(e.target.value)} placeholder="VD: ECO101" className={cn(inputClass, 'font-mono uppercase')} />
          </Field>
        </div>

        <p className="mt-4 text-xs text-muted-foreground">Với đồ án, thực tập hoặc môn thực hành, bạn có thể bỏ trống tổng số chương và theo dõi từng đầu việc.</p>
        <div className="mt-2 grid gap-4 sm:grid-cols-3">
          <Field label="Ngày thi" error={errors.examDate}>
            <input type="date" value={values.examDate} onChange={(e) => set('examDate')(e.target.value)} className={cn(inputClass, '[color-scheme:dark]')} />
          </Field>
          <Field label="Tổng số chương" error={errors.targetChapters}>
            <input inputMode="numeric" placeholder="Bỏ trống nếu học theo dự án" value={values.targetChapters} onChange={(e) => setValues((v) => ({ ...v, targetChapters: e.target.value, completedChapters: e.target.value ? v.completedChapters : '0' }))} className={inputClass} />
          </Field>
          <Field label="Đã học" error={errors.completedChapters}>
            <input inputMode="numeric" disabled={!values.targetChapters} value={values.completedChapters} onChange={(e) => set('completedChapters')(e.target.value)} className={inputClass} />
          </Field>
        </div>

        <div className="mt-4">
          <Field label="Folder Google Drive (không bắt buộc)" error={errors.driveFolder}>
            <input
              value={values.driveFolder}
              onChange={(e) => set('driveFolder')(e.target.value)}
              placeholder="Dán link folder, VD: https://drive.google.com/drive/folders/…"
              aria-describedby="drive-folder-hint"
              inputMode="url"
              spellCheck={false}
              className={inputClass}
            />
          </Field>
          <p id="drive-folder-hint" className="mt-1 text-xs text-muted-foreground">
            Khi đồng bộ Google Drive (Cloud Mode), mọi PDF trong folder này, kể cả folder con, sẽ tự gắn vào môn.
          </p>
        </div>

        <fieldset className="mt-4">
          <legend className="text-sm font-medium">Màu</legend>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {SUBJECT_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => set('colorHex')(color)}
                aria-label={`Màu ${color}`}
                aria-pressed={values.colorHex.toUpperCase() === color}
                className={cn('size-7 rounded-full ring-offset-2 ring-offset-card transition', values.colorHex.toUpperCase() === color && 'ring-2 ring-foreground')}
                style={{ backgroundColor: color }}
              />
            ))}
          </div>
        </fieldset>

        {serverError && (
          <p role="alert" className="mt-4 text-sm text-destructive">
            Không lưu được: {serverError.message}
          </p>
        )}

        <footer className="mt-6 flex items-center gap-2">
          {subject && (
            <button type="button" onClick={archive} className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground">
              <Archive className="size-4" aria-hidden /> Lưu trữ môn
            </button>
          )}
          <button type="button" onClick={onClose} className="ml-auto rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-secondary">
            Hủy
          </button>
          <button type="submit" disabled={saving} className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60">
            {saving ? 'Đang lưu…' : subject ? 'Lưu thay đổi' : 'Thêm môn'}
          </button>
        </footer>
      </form>
    </div>
  )
}

function Field({ label, error, children }: { label: string; error: string | undefined; children: ReactNode }) {
  return (
    <label className="block text-sm font-medium">
      {label}
      {children}
      {error && <span className="mt-1 block text-xs font-normal text-destructive">{error}</span>}
    </label>
  )
}
