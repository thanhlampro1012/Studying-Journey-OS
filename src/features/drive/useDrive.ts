/** Hook Google Drive (Cloud Mode): trạng thái kết nối, danh sách file, các hành động. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useAuth } from '@/app/session/AuthProvider'
import { googleClientId } from '@/lib/env'
import { peekSupabase } from '@/lib/supabaseClient'
import { buildDriveAuthUrl, createState, driveRedirectUri, STATE_KEY } from './lib/driveOAuth'
import { DriveError, driveApi, listDriveResources, pinDriveFile, type DriveResource } from './driveService'

const KEY = ['cloud', 'drive'] as const

export const driveRedirect = () => driveRedirectUri(window.location.origin, import.meta.env.BASE_URL)

/** Chuyển sang trang đồng ý của Google; Google trả về /drive-callback (DriveCallbackPage). */
export function startDriveConnect(): void {
  if (!googleClientId) return
  const pending = createState((n) => crypto.getRandomValues(new Uint8Array(n)), Date.now())
  sessionStorage.setItem(STATE_KEY, JSON.stringify(pending))
  window.location.assign(buildDriveAuthUrl({ clientId: googleClientId, redirectUri: driveRedirect(), state: pending.state }))
}

interface Session {
  client: SupabaseClient
  userId: string
}

function useSession(): Session | null {
  const { userId } = useAuth()
  const client = peekSupabase()
  return googleClientId !== null && client !== null && userId !== null ? { client, userId } : null
}

/** Query/mutation chỉ chạy khi đã có phiên (enabled), nhưng TypeScript không biết -> kiểm tra tường minh. */
function need(session: Session | null): Session {
  if (!session) throw new DriveError('Cần đăng nhập Cloud Mode để dùng Google Drive.', false)
  return session
}

export function useDriveStatus() {
  const session = useSession()
  return useQuery({
    queryKey: [...KEY, 'status'],
    queryFn: () => driveApi.status(need(session).client),
    enabled: session !== null,
    staleTime: 5 * 60_000,
    retry: false,
  })
}

export function useDriveFiles(enabled: boolean) {
  const session = useSession()
  return useQuery({
    queryKey: [...KEY, 'files'],
    queryFn: () => listDriveResources(need(session).client),
    enabled: session !== null && enabled,
  })
}

export function useDriveActions() {
  const session = useSession()
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: KEY })
  return {
    sync: useMutation({ mutationFn: (full: boolean) => driveApi.sync(need(session).client, full), onSuccess: refresh }),
    disconnect: useMutation({ mutationFn: () => driveApi.disconnect(need(session).client), onSuccess: refresh }),
    open: useMutation({
      mutationFn: (r: DriveResource) => {
        const s = need(session)
        return pinDriveFile(s.client, s.userId, r)
      },
      onSuccess: () => queryClient.invalidateQueries({ queryKey: ['device', 'documents'] }),
    }),
  }
}
