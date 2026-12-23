/** Tủ sách cũ: vở các môn đã cất, dựng gáy ra ngoài. Bấm một gáy là vở trở lại bàn học. */
import { useArchivedSubjects, useUpdateSubject } from './useSubjects'

export function OldShelf() {
  const old = useArchivedSubjects()
  const update = useUpdateSubject()
  if (!old.data?.length) return null
  return (
    <section className="mt-14" aria-labelledby="old-shelf">
      <h2 id="old-shelf" className="hand text-2xl text-primary">Tủ sách cũ</h2>
      <p className="mt-1 text-sm text-muted-foreground">Vở đã cất, ghi chú và thẻ ôn bên trong vẫn còn nguyên. Bấm vào gáy vở để lấy ra học tiếp.</p>
      <ul className="mt-4 flex items-end gap-1 overflow-x-auto border-b-[10px] border-[#a9743c] px-3 pt-2 shadow-[inset_0_-1px_0_#7b5126]">
        {old.data.map((s, i) => (
          <li key={s.id} className="shrink-0">
            <button
              type="button"
              onClick={() => update.mutate({ id: s.id, patch: { isArchived: false } })}
              title={`Lấy vở ${s.name} ra bàn học`}
              className="flex w-11 items-center justify-center rounded-t-[3px] py-3 text-sm font-semibold text-white shadow-[inset_4px_0_0_rgb(255_255_255/0.18),inset_-4px_0_0_rgb(0_0_0/0.18)] transition-transform hover:-translate-y-2 focus-visible:-translate-y-2 motion-reduce:transition-none"
              style={{ backgroundColor: `color-mix(in oklab, ${s.colorHex} 74%, #1d1a3c)`, height: `${11 + (i % 3)}rem` }}
            >
              <span className="line-clamp-1 max-h-full [writing-mode:vertical-rl]">{s.name}</span>
              <span className="sr-only">, lấy ra bàn học</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
