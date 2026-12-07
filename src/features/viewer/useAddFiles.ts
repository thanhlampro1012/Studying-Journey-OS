/** Thêm file từ máy (nút chọn file hoặc kéo-thả) vào kho tài liệu trên máy, trả id + lỗi từng file. */
import { useState } from 'react'
import { useDocumentActions } from '@/features/reader/useReaderData'

export function useAddFiles() {
  const { add } = useDocumentActions()
  const [errors, setErrors] = useState<string[]>([])

  const addFiles = async (files: Iterable<File>, subjectId: string | null = null): Promise<string | null> => {
    const failed: string[] = []
    let lastId: string | null = null
    for (const file of files) {
      try {
        lastId = (await add.mutateAsync({ file, subjectId })).id
      } catch (e) {
        failed.push(e instanceof Error ? e.message : `Không thêm được "${file.name}"`)
      }
    }
    setErrors(failed)
    return lastId
  }

  return { addFiles, errors, clearErrors: () => setErrors([]), pending: add.isPending }
}
