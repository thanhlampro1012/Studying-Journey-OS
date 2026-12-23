/** Gợi ý một bài để giải tiếp, có lý do. Không ưng thì bốc bài khác. */
import { useState } from 'react'
import { Sheet, button } from '@/components/paper'
import type { AlgoProblem } from '@/types/domain'
import { nextProblems, whyNext } from './lib/algoStats'

export function NextProblem({ problems }: { problems: AlgoProblem[] }) {
  const [turn, setTurn] = useState(0)
  const queue = nextProblems(problems)
  const pick = queue[turn % Math.max(1, queue.length)]
  if (!pick) return null
  return (
    <Sheet aria-labelledby="next-problem" className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 px-5 py-4">
      <div className="min-w-0">
        <h2 id="next-problem" className="text-sm font-semibold text-muted-foreground">Giải tiếp bài này</h2>
        <p className="mt-0.5 text-xl font-bold [overflow-wrap:anywhere]">{pick.title}</p>
        <p className="mt-0.5 text-sm">
          {[pick.externalId, pick.rating && `độ khó ${pick.rating}`].filter(Boolean).join(', ')}{(pick.externalId || pick.rating) && '. '}
          {whyNext(pick)}
        </p>
      </div>
      <div className="flex gap-2">
        {queue.length > 1 && <button type="button" onClick={() => setTurn((n) => n + 1)} className={button.plain}>Bài khác</button>}
        {pick.url && <a href={pick.url} target="_blank" rel="noreferrer noopener" className={button.main}>Mở đề</a>}
      </div>
    </Sheet>
  )
}
