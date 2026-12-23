/** Ô chọn môn để lọc, dùng ở trang ôn thẻ và sổ lỗi sai. */
import { useSubjects } from '@/features/subjects/useSubjects'

export function SubjectFilter({ value, onChange }: { value: string | null; onChange: (id: string | null) => void }) {
  const subjects = useSubjects()
  return (
    <select value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} aria-label="Lọc theo môn" className="min-h-9 max-w-full rounded-md border bg-card px-2 text-sm">
      <option value="">Tất cả môn</option>
      {subjects.data?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
    </select>
  )
}
