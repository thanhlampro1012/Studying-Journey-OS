/**
 * Kéo file từ máy thả vào BẤT KỲ đâu trong app -> lưu vào kho trên máy và mở ở panel bên phải.
 * Alt + O: mở/đóng panel ở mọi trang. Chỉ phản ứng khi thứ được kéo là FILE (kéo chữ/ảnh trong trang thì bỏ qua).
 */
import { useEffect, useRef, useState } from 'react'
import { useAddFiles } from './useAddFiles'
import { useViewerStore } from './viewerStore'

const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files')

export function FileDropZone() {
  const [dragging, setDragging] = useState(false)
  const depth = useRef(0)
  const { addFiles, errors, clearErrors } = useAddFiles()
  const addRef = useRef(addFiles)
  useEffect(() => {
    addRef.current = addFiles
  })

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && (e.code === 'KeyO' || e.key.toLowerCase() === 'o')) {
        e.preventDefault()
        useViewerStore.getState().toggle()
      }
    }
    const enter = (e: DragEvent) => {
      if (!hasFiles(e)) return
      depth.current++
      setDragging(true)
    }
    const over = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault() // bắt buộc để trình duyệt cho phép thả
    }
    const leave = (e: DragEvent) => {
      if (!hasFiles(e)) return
      depth.current = Math.max(0, depth.current - 1)
      if (depth.current === 0) setDragging(false)
    }
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault() // không để trình duyệt mở file thay cho app
      depth.current = 0
      setDragging(false)
      const files = Array.from(e.dataTransfer?.files ?? [])
      if (!files.length) return
      void addRef.current(files).then((id) => {
        if (id) useViewerStore.getState().show(id)
      })
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('dragenter', enter)
    window.addEventListener('dragover', over)
    window.addEventListener('dragleave', leave)
    window.addEventListener('drop', drop)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('dragenter', enter)
      window.removeEventListener('dragover', over)
      window.removeEventListener('dragleave', leave)
      window.removeEventListener('drop', drop)
    }
  }, [])

  useEffect(() => {
    if (!errors.length) return
    const t = window.setTimeout(clearErrors, 5000)
    return () => window.clearTimeout(t)
  }, [errors, clearErrors])

  return (
    <>
      {dragging && (
        <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center bg-background/80 print:hidden" aria-hidden>
          <p className="hand -rotate-2 border border-border bg-card px-10 py-6 text-2xl text-primary shadow-soft">Thả tệp vào đây</p>
        </div>
      )}
      {errors.length > 0 && (
        <div role="alert" className="fixed bottom-20 left-1/2 z-50 max-w-md -translate-x-1/2 rounded-md bg-destructive px-4 py-2 text-sm text-card shadow-soft print:hidden">
          {errors.join('. ')}
        </div>
      )}
    </>
  )
}
