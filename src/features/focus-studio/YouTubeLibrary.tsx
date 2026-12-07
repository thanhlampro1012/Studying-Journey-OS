/**
 * Danh sách nhạc YouTube của người dùng (lưu trên máy cùng cấu hình Focus Dock).
 * Dán link video / playlist -> thêm; bấm một mục để phát; nút thùng rác để xóa.
 */
import { useId, useState, type FormEvent } from 'react'
import { ListMusic, Music, Play, Plus, Trash2 } from 'lucide-react'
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
  const [error, setError] = useState<string | null>(null)
  const ids = useId()
  const full = list.length >= MAX_YOUTUBE_ITEMS

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const parsed = parseYouTubeInput(link)
    if (!parsed) {
      setError('Không đọc được link. Dán link video (youtube.com/watch?v=…, youtu.be/…) hoặc playlist (…?list=…).')
      return
    }
    addYouTube({ id: crypto.randomUUID(), title: title.trim().slice(0, 80) || defaultTitle(parsed), ...parsed })
    setLink('')
    setTitle('')
    setError(null)
  }

  const play = (id: string) => {
    selectYouTube(id)
    if (!audioOn) setAudioOn(true) // bấm là thao tác người dùng -> trình duyệt cho phát tiếng
  }

  return (
    <div className="space-y-4">
      <form onSubmit={submit} className="space-y-2" aria-describedby={error ? `${ids}-err` : undefined}>
        <label htmlFor={`${ids}-link`} className="text-sm">
          Thêm video / playlist
        </label>
        <input
          id={`${ids}-link`}
          value={link}
          onChange={(e) => setLink(e.target.value)}
          placeholder="https://www.youtube.com/playlist?list=…"
          inputMode="url"
          className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
        />
        <div className="flex gap-2">
          <input
            aria-label="Tên hiển thị (không bắt buộc)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Tên (không bắt buộc)"
            maxLength={80}
            className="min-w-0 flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={!link.trim() || full}
            className="flex items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground disabled:opacity-50"
          >
            <Plus className="size-4" aria-hidden /> Thêm
          </button>
        </div>
        {error && (
          <p id={`${ids}-err`} role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}
        {full && <p className="text-xs text-muted-foreground">Tối đa {MAX_YOUTUBE_ITEMS} mục — xóa bớt để thêm.</p>}
      </form>

      {list.length === 0 ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <ListMusic className="size-4" aria-hidden /> Chưa có mục nào. Dán link YouTube ở trên.
        </p>
      ) : (
        <ul className="space-y-1.5" aria-label="Danh sách nhạc YouTube">
          {list.map((item) => {
            const selected = active?.id === item.id
            return (
              <li key={item.id} className={cn('flex items-center gap-1 rounded-lg border', selected ? 'border-primary bg-primary/10' : 'border-border')}>
                <button
                  type="button"
                  onClick={() => play(item.id)}
                  aria-current={selected ? 'true' : undefined}
                  className="flex min-w-0 flex-1 items-center gap-2 px-3 py-2 text-left text-sm"
                >
                  {selected && audioOn ? (
                    <Play className="size-4 shrink-0 text-primary" aria-hidden />
                  ) : (
                    <Music className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  )}
                  <span className="truncate">{item.title}</span>
                  <span className="ml-auto shrink-0 text-[11px] text-muted-foreground">{item.listId ? 'Playlist' : 'Video'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => removeYouTube(item.id)}
                  aria-label={`Xóa ${item.title}`}
                  className="grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-destructive"
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <p className="text-[11px] text-muted-foreground">
        Phát qua trình nhúng của YouTube (chế độ hạn chế cookie). Có video chủ kênh không cho nhúng — khi đó app báo để bạn chọn bài khác.
      </p>
    </div>
  )
}
