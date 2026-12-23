/**
 * Danh sách nhạc YouTube của người dùng (lưu trên máy).
 * Dán link video / playlist -> thêm; bấm một mục để phát; nút Xóa để bỏ.
 */
import { useState, type FormEvent } from 'react'
import { Field, field } from '@/components/Dialog'
import { button } from '@/components/paper'
import { cn } from '@/lib/cn'
import { activeYouTube, useFocusStore } from './focusStore'
import { MAX_YOUTUBE_ITEMS, defaultTitle, parseYouTubeInput } from './lib/youtube'

export function YouTubeLibrary() {
  const list = useFocusStore((s) => s.youtubeList)
  const active = useFocusStore(activeYouTube)
  const audioOn = useFocusStore((s) => s.audioOn)
  const { addYouTube, removeYouTube, selectYouTube, setAudioOn } = useFocusStore.getState()
  const [link, setLink] = useState('')
  const [title, setTitle] = useState('')
  const [error, setError] = useState<string>()
  const full = list.length >= MAX_YOUTUBE_ITEMS

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const parsed = parseYouTubeInput(link)
    if (!parsed) {
      setError('Đường dẫn này không phải của YouTube. Mở video, bấm Chia sẻ rồi chép đường dẫn vào đây.')
      return
    }
    addYouTube({ id: crypto.randomUUID(), title: title.trim().slice(0, 80) || defaultTitle(parsed), ...parsed })
    setLink('')
    setTitle('')
    setError(undefined)
  }

  const play = (id: string) => {
    selectYouTube(id)
    if (!audioOn) setAudioOn(true) // bấm là thao tác người dùng -> trình duyệt cho phát tiếng
  }

  return (
    <div className="space-y-5">
      <form onSubmit={submit} className="space-y-3">
        <Field label="Đường dẫn YouTube" error={error} hint="Một video hoặc cả danh sách phát đều được.">
          <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" inputMode="url" className={field} />
        </Field>
        <div className="flex items-end gap-2">
          <Field label="Đặt tên" className="min-w-0 flex-1">
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Để trống cũng được" maxLength={80} className={field} />
          </Field>
          <button type="submit" disabled={!link.trim() || full} className={cn(button.main, 'min-h-10')}>Thêm</button>
        </div>
        {full && <p className="text-sm text-muted-foreground">Danh sách đã đủ {MAX_YOUTUBE_ITEMS} mục. Xóa bớt thì thêm được nữa.</p>}
      </form>

      {list.length > 0 && (
        <ul className="border-t border-foreground/50" aria-label="Danh sách nhạc YouTube">
          {list.map((item) => {
            const selected = active?.id === item.id
            return (
              <li key={item.id} className="flex items-center gap-2 border-b border-border">
                <button type="button" onClick={() => play(item.id)} aria-current={selected ? 'true' : undefined} className={cn('min-w-0 flex-1 py-2.5 text-left text-sm hover:underline', selected && 'font-bold text-primary')}>
                  <span className="line-clamp-2">{item.title}</span>
                  <span className="font-normal text-muted-foreground">{selected && audioOn ? 'Đang phát' : item.listId ? 'Danh sách phát' : 'Một video'}</span>
                </button>
                <button type="button" onClick={() => removeYouTube(item.id)} aria-label={`Xóa ${item.title}`} className={cn(button.quiet, 'text-muted-foreground hover:text-destructive')}>Xóa</button>
              </li>
            )
          })}
        </ul>
      )}
      <p className="text-sm text-muted-foreground">Vài video bị chủ kênh chặn phát ở trang khác. Gặp bài như vậy thì chọn bài khác.</p>
    </div>
  )
}
