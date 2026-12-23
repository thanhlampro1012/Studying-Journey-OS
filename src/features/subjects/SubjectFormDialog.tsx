/** Hộp thoại thêm / sửa môn học. `subject` có giá trị = chế độ sửa. Bìa vở bên cạnh đổi ngay theo chữ đang gõ. */
import { useState, type FormEvent } from 'react'
import { Dialog, Field, field } from '@/components/Dialog'
import { button } from '@/components/paper'
import { cn } from '@/lib/cn'
import type { Subject } from '@/types/domain'
import { COVER_COLORS, emptySubjectForm, parseSubjectForm, subjectToForm, type SubjectFormErrors, type SubjectFormValues } from './lib/subjectForm'
import { NotebookCover } from './NotebookCover'
import { useCreateSubject, useUpdateSubject } from './useSubjects'

interface Props {
  subject: Subject | null
  colorIndex: number
  onClose: () => void
}

export function SubjectFormDialog({ subject, colorIndex, onClose }: Props) {
  const [values, setValues] = useState<SubjectFormValues>(() => (subject ? subjectToForm(subject) : emptySubjectForm(colorIndex)))
  const [errors, setErrors] = useState<SubjectFormErrors>({})
  const create = useCreateSubject()
  const update = useUpdateSubject()
  const saving = create.isPending || update.isPending
  const serverError = create.error ?? update.error
  // Môn cũ có thể mang màu ngoài bảng tám màu; giữ lại để người dùng không bị mất màu
  const covers = COVER_COLORS.some((c) => c.hex.toUpperCase() === values.colorHex.toUpperCase()) || !subject
    ? COVER_COLORS
    : [{ hex: subject.colorHex, name: 'đang dùng' }, ...COVER_COLORS]

  const set = (name: keyof SubjectFormValues) => (value: string) => {
    setValues((v) => ({ ...v, [name]: value }))
    setErrors((e) => ({ ...e, [name]: undefined }))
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
    <Dialog title={subject ? 'Sửa môn học' : 'Thêm môn học'} onClose={onClose} className="max-w-2xl">
      <form onSubmit={(e) => void onSubmit(e)} noValidate className="grid grid-cols-1 gap-x-7 gap-y-5 sm:grid-cols-[8rem_1fr]">
        <div className="flex gap-5 sm:block">
          <NotebookCover subject={{ id: subject?.id ?? 'vo-moi', name: values.name.trim() || 'Tên môn', code: values.code.trim().toUpperCase() || null, colorHex: values.colorHex }} className="sm:w-full" />
          <fieldset className="sm:mt-4">
            <legend className="text-sm font-medium">Màu bìa</legend>
            <div className="mt-1.5 grid grid-cols-4 gap-1 sm:gap-0">
              {covers.map((c) => (
                <label key={c.hex} className="grid size-9 cursor-pointer place-items-center rounded-md has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring sm:size-8">
                  <input type="radio" name="cover" className="sr-only" checked={values.colorHex.toUpperCase() === c.hex.toUpperCase()} onChange={() => set('colorHex')(c.hex)} />
                  <span className={cn('size-6 rounded-[3px] ring-offset-2 ring-offset-card', values.colorHex.toUpperCase() === c.hex.toUpperCase() && 'ring-2 ring-foreground')} style={{ backgroundColor: c.hex }} aria-hidden />
                  <span className="sr-only">Bìa {c.name}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_8rem]">
            <Field label="Tên môn học" error={errors.name}>
              <input autoFocus value={values.name} onChange={(e) => set('name')(e.target.value)} placeholder="Kinh tế vi mô" className={field} />
            </Field>
            <Field label="Mã môn" error={errors.code}>
              <input value={values.code} onChange={(e) => set('code')(e.target.value)} placeholder="ECO101" className={cn(field, 'uppercase placeholder:normal-case')} />
            </Field>
          </div>
          <Field label="Ngày thi" error={errors.examDate} hint="Chưa có lịch thi thì để trống.">
            <input type="date" value={values.examDate} onChange={(e) => set('examDate')(e.target.value)} className={field} />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Tổng số chương" error={errors.targetChapters} hint="Đồ án, thực tập thì để trống.">
              <input inputMode="numeric" value={values.targetChapters} onChange={(e) => setValues((v) => ({ ...v, targetChapters: e.target.value, completedChapters: e.target.value ? v.completedChapters : '0' }))} className={field} />
            </Field>
            <Field label="Đã học" error={errors.completedChapters}>
              <input inputMode="numeric" disabled={!values.targetChapters} value={values.completedChapters} onChange={(e) => set('completedChapters')(e.target.value)} className={field} />
            </Field>
          </div>
          <details open={!!values.driveFolder || !!errors.driveFolder}>
            <summary className="cursor-pointer py-1 text-sm font-medium text-primary">Nối với thư mục Google Drive</summary>
            <Field label="Đường dẫn thư mục" error={errors.driveFolder} hint="Đăng nhập và nối Drive xong, tệp PDF trong thư mục này (cả thư mục con) tự vào môn." className="mt-2">
              <input value={values.driveFolder} onChange={(e) => set('driveFolder')(e.target.value)} placeholder="https://drive.google.com/drive/folders/…" inputMode="url" spellCheck={false} className={field} />
            </Field>
          </details>

          {serverError && <p role="alert" className="text-sm text-destructive">Chưa lưu được: {serverError.message}</p>}
          <footer className="flex flex-wrap items-center gap-2 pt-1">
            {subject && <button type="button" onClick={archive} className={cn(button.quiet, 'mr-auto -ml-2.5')}>Cất vở vào tủ</button>}
            <button type="submit" disabled={saving} className={cn(button.main, !subject && 'ml-auto')}>{saving ? 'Đang lưu…' : subject ? 'Lưu thay đổi' : 'Thêm môn'}</button>
          </footer>
        </div>
      </form>
    </Dialog>
  )
}
