/** Bài tập thuật toán trên PostgreSQL (`algo_problems`, UNIQUE (user_id, platform, external_id)). */
import type { SupabaseClient } from '@supabase/supabase-js'
import { mergeSyncFields, syncKey } from '@/lib/algo/mergeSync'
import { AlgoProblemPatchSchema, NewAlgoProblemSchema, type AlgoProblem } from '@/types/domain'
import { EntityNotFoundError, type AlgoProblemRepository } from '../IRepository'
import { AlgoProblemRowSchema } from './mappers'
import { readPages } from './readPages'
import { unwrap } from './unwrap'

const COLUMNS =
  'id, platform, external_id, title, url, rating, status, tags, time_complexity, space_complexity, snippet_code, notes_md, wrong_attempts, solved_at, created_at'

const FIELD_TO_COLUMN = {
  platform: 'platform',
  externalId: 'external_id',
  title: 'title',
  url: 'url',
  rating: 'rating',
  status: 'status',
  tags: 'tags',
  timeComplexity: 'time_complexity',
  spaceComplexity: 'space_complexity',
  snippetCode: 'snippet_code',
  notesMd: 'notes_md',
  wrongAttempts: 'wrong_attempts',
  solvedAt: 'solved_at',
} as const

function toRow(data: Partial<Record<keyof typeof FIELD_TO_COLUMN, unknown>>): Record<string, unknown> {
  const row: Record<string, unknown> = {}
  for (const [field, column] of Object.entries(FIELD_TO_COLUMN)) {
    const value = data[field as keyof typeof FIELD_TO_COLUMN]
    if (value !== undefined) row[column] = value
  }
  return row
}

export function createSupabaseAlgo(client: SupabaseClient, requireUserId: () => Promise<string>): AlgoProblemRepository {
  const list = async (): Promise<AlgoProblem[]> => {
    return readPages(AlgoProblemRowSchema, (from, to, options) =>
      client.from('algo_problems').select(COLUMNS, options).order('created_at', { ascending: false }).order('id').range(from, to),
    )
  }

  return {
    list,

    async create(input) {
      const userId = await requireUserId()
      const row: unknown = unwrap(
        await client.from('algo_problems').insert({ user_id: userId, ...toRow(NewAlgoProblemSchema.parse(input)) }).select(COLUMNS).single(),
      )
      return AlgoProblemRowSchema.parse(row)
    },

    async update(id, patch) {
      const row: unknown = unwrap(
        await client.from('algo_problems').update(toRow(AlgoProblemPatchSchema.parse(patch))).eq('id', id).select(COLUMNS).maybeSingle(),
      )
      if (row === null) throw new EntityNotFoundError('AlgoProblem', id)
      return AlgoProblemRowSchema.parse(row)
    },

    async remove(id) {
      unwrap(await client.from('algo_problems').delete().eq('id', id))
    },

    /** Đọc bài đã có -> gộp theo quy tắc mergeSyncFields -> upsert MỘT lần theo khóa UNIQUE. */
    async upsertMany(inputs, codeforces) {
      const userId = await requireUserId()
      const existing = new Map((await list()).map((p) => [syncKey(p), p]))
      let added = 0
      const rows = inputs.map((raw) => {
        const input = NewAlgoProblemSchema.parse(raw)
        const found = existing.get(syncKey(input))
        if (!found) added++
        return { user_id: userId, ...toRow(found ? { ...input, ...mergeSyncFields(found, input), snippetCode: found.snippetCode, notesMd: found.notesMd, timeComplexity: found.timeComplexity, spaceComplexity: found.spaceComplexity } : input) }
      })
      if (rows.length) unwrap(await client.from('algo_problems').upsert(rows, { onConflict: 'user_id,platform,external_id' }))
      // Nếu lưu bài thất bại, thiết bị khác vẫn có thể tải lại ngay. Retry dùng cùng khóa UNIQUE.
      if (codeforces) {
        unwrap(await client.from('sync_checkpoints').upsert({
          user_id: userId,
          source_key: `codeforces:${codeforces.handle.toLowerCase()}`,
          last_synced_at: codeforces.syncedAt,
          metadata_json: { submissions: codeforces.submissions },
        }, { onConflict: 'user_id,source_key' }))
      }
      return { added, updated: rows.length - added }
    },
  }
}
