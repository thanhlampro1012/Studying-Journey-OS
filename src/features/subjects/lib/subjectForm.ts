/**
 * Validate form Môn học (dữ liệu thô từ <input> luôn là string) -> NewSubject.
 * Hàm thuần, trả về lỗi theo từng ô để hiển thị ngay dưới ô nhập.
 */
import { z } from 'zod'
import type { NewSubject } from '@/types/domain'
import { parseDriveFolderInput } from './driveFolder'

export interface SubjectFormValues {
  name: string
  code: string
  colorHex: string
  examDate: string
  targetChapters: string
  completedChapters: string
  /** Link hoặc ID folder Google Drive; rỗng = không gắn. */
  driveFolder: string
}

export type SubjectFormErrors = Partial<Record<keyof SubjectFormValues, string>>

/** Màu bìa vở. */
export const COVER_COLORS = [
  { hex: '#2F5D9B', name: 'xanh dương' },
  { hex: '#B23A48', name: 'đỏ gạch' },
  { hex: '#2E7D5B', name: 'xanh lá' },
  { hex: '#C98A1B', name: 'vàng nghệ' },
  { hex: '#7A4B94', name: 'tím' },
  { hex: '#C25B2E', name: 'cam đất' },
  { hex: '#1F7F86', name: 'xanh cổ vịt' },
  { hex: '#8A5A3C', name: 'nâu' },
] as const
export const SUBJECT_COLORS: readonly string[] = COVER_COLORS.map((c) => c.hex)

const intField = (label: string, min: number) =>
  z
    .string()
    .trim()
    .regex(/^\d+$/, `${label} phải là số nguyên`)
    .transform(Number)
    .pipe(z.number().min(min, `${label} tối thiểu là ${min}`).max(200, `${label} tối đa là 200`))

const SubjectFormSchema = z
  .object({
    name: z.string().trim().min(1, 'Nhập tên môn học').max(120, 'Tên quá dài (tối đa 120 ký tự)'),
    code: z
      .string()
      .trim()
      .max(20, 'Mã môn tối đa 20 ký tự')
      .transform((v) => (v === '' ? null : v.toUpperCase())),
    colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Màu không hợp lệ'),
    examDate: z.union([z.literal('').transform(() => null), z.iso.date('Ngày thi không hợp lệ')]),
    targetChapters: z.preprocess((v) => v === '' ? null : v, intField('Tổng số chương', 1).nullable()).transform((v) => v ?? 0),
    completedChapters: intField('Số chương đã học', 0),
    driveFolder: z.string().transform((v, ctx) => {
      const r = parseDriveFolderInput(v)
      if (r.ok) return r.id
      ctx.addIssue({ code: 'custom', message: r.message })
      return z.NEVER
    }),
  })
  .refine((v) => v.completedChapters <= v.targetChapters, {
    path: ['completedChapters'],
    message: 'Số chương đã học không được lớn hơn tổng số chương',
  })

export type SubjectFormResult = { ok: true; data: NewSubject } | { ok: false; errors: SubjectFormErrors }

export function parseSubjectForm(values: SubjectFormValues): SubjectFormResult {
  const parsed = SubjectFormSchema.safeParse(values)
  if (parsed.success) {
    const { driveFolder, ...rest } = parsed.data
    return { ok: true, data: { ...rest, driveFolderId: driveFolder } }
  }
  const errors: SubjectFormErrors = {}
  for (const issue of parsed.error.issues) {
    const field = issue.path[0] as keyof SubjectFormValues | undefined
    if (field && !errors[field]) errors[field] = issue.message
  }
  return { ok: false, errors }
}

export function emptySubjectForm(colorIndex = 0): SubjectFormValues {
  return {
    name: '',
    code: '',
    colorHex: SUBJECT_COLORS[colorIndex % SUBJECT_COLORS.length] ?? '#2F5D9B',
    examDate: '',
    targetChapters: '10',
    completedChapters: '0',
    driveFolder: '',
  }
}

export function subjectToForm(s: {
  name: string
  code: string | null
  colorHex: string
  examDate: string | null
  targetChapters: number
  completedChapters: number
  driveFolderId?: string | null
}): SubjectFormValues {
  return {
    name: s.name,
    code: s.code ?? '',
    colorHex: s.colorHex,
    examDate: s.examDate ?? '',
    targetChapters: s.targetChapters ? String(s.targetChapters) : '',
    completedChapters: String(s.completedChapters),
    driveFolder: s.driveFolderId ?? '',
  }
}
