/** Tạo nhiều môn một lượt: "Giải tích, Triết học, Vật lý đại cương". */
import { useState, type FormEvent } from 'react'
import { button } from '@/components/paper'
import { NotebookCover } from './NotebookCover'
import { SUBJECT_COLORS } from './lib/subjectForm'
import { useCreateSubject } from './useSubjects'

const readNames = (text: string) => [...new Set(text.split(/[,;\n]+/).map((s) => s.trim().slice(0, 120)).filter(Boolean))].slice(0, 12)

export function QuickSubjects() {
  const [text, setText] = useState('')
  const create = useCreateSubject()
  const names = readNames(text)
  const color = (i: number) => SUBJECT_COLORS[i % SUBJECT_COLORS.length] ?? '#2F5D9B'

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    for (const [i, name] of names.entries()) {
      const ok = await create.mutateAsync({ name, code: null, colorHex: color(i), examDate: null, targetChapters: 0, driveFolderId: null }).catch(() => null)
      if (!ok) return
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)}>
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label="Các môn học kỳ này"
        placeholder="Giải tích, Triết học, Vật lý đại cương"
        className="hand h-9 w-full bg-transparent text-lg text-primary outline-none"
      />
      {names.length > 0 && (
        <div className="mt-4 flex flex-wrap items-end gap-4 leading-normal">
          {names.map((name, i) => <NotebookCover key={name} className="stamp-in w-20" subject={{ id: name, name, code: null, colorHex: color(i) }} />)}
          <button type="submit" disabled={create.isPending} className={button.main}>Đóng {names.length} quyển vở</button>
        </div>
      )}
      {create.isError && <p role="alert" className="text-destructive">Chưa tạo được: {create.error.message}</p>}
    </form>
  )
}
