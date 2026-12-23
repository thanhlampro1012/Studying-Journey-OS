/** Hook Google Drive (Cloud Mode): trạng thái kết nối, danh sách file, các hành động. */
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useAuth } from '@/app/session/AuthProvider'
import type { LocalDocument } from '@/features/reader/lib/localDocuments'
import { googleApiKey, googleClientId } from '@/lib/env'
import { pickDriveFile } from './lib/googlePicker'
import { peekSupabase } from '@/lib/supabaseClient'
import { buildDriveAuthUrl, createState, driveRedirectUri, STATE_KEY } from './lib/driveOAuth'
import { browseDrive, DriveError, driveApi, getDriveAccessToken, listDriveResources, pinDriveFile, type DriveResource } from './driveService'
import { locationKey, type BrowseLocation } from './lib/driveBrowse'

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

export function useDriveSession(): Session | null {
  const { userId } = useAuth()
  const client = peekSupabase()
  return googleClientId !== null && client !== null && userId !== null ? { client, userId } : null
}

/** Query/mutation chỉ chạy khi đã có phiên (enabled), nhưng TypeScript không biết -> kiểm tra tường minh. */
function need(session: Session | null): Session {
  if (!session) throw new DriveError('Đăng nhập tài khoản thì mới dùng được Google Drive.', false)
  return session
}

export function useDriveStatus() {
  const session = useDriveSession()
  return useQuery({
    queryKey: [...KEY, 'status'],
    queryFn: () => driveApi.status(need(session).client),
    enabled: session !== null,
    staleTime: 5 * 60_000,
    retry: false,
  })
}

export function useDriveFiles(enabled: boolean) {
  const session = useDriveSession()
  return useQuery({
    queryKey: [...KEY, 'files'],
    queryFn: () => listDriveResources(need(session).client),
    enabled: session !== null && enabled,
  })
}

/** Nội dung một vị trí trên Drive, đọc trực tiếp từ Google theo từng trang (nút "Xem thêm"). */
export function useDriveFolder(loc: BrowseLocation, enabled: boolean) {
  const session = useDriveSession()
  return useInfiniteQuery({
    queryKey: [...KEY, 'browse', locationKey(loc)],
    queryFn: ({ pageParam }) => {
      const s = need(session)
      return browseDrive(s.client, s.userId, loc, pageParam ?? undefined)
    },
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextPageToken,
    enabled: session !== null && enabled,
    staleTime: 60_000, // quay lại thư mục vừa xem: hiện ngay, không gọi lại Google
    retry: 1,
  })
}

export function useDriveActions() {
  const session = useDriveSession()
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
    /**
     * Chọn bằng Google Picker rồi mở như file trong danh sách. File đã đồng bộ thì giữ đúng môn (subjectId);
     * chưa đồng bộ thì vẫn mở được, chưa gắn môn. Đóng Picker -> null.
     */
    pick: useMutation({
      mutationFn: async (known: readonly DriveResource[]): Promise<LocalDocument | null> => {
        const s = need(session)
        if (!googleApiKey || !googleClientId) return null
        const picked = await pickDriveFile({ accessToken: await getDriveAccessToken(s.client, s.userId), apiKey: googleApiKey, clientId: googleClientId })
        if (!picked) return null
        const synced = known.find((r) => r.driveFileId === picked.id)
        return pinDriveFile(s.client, s.userId, synced ?? { id: picked.id, driveFileId: picked.id, name: picked.name, mimeType: picked.mimeType, sizeBytes: picked.sizeBytes, modifiedAt: null, subjectId: null })
      },
      onSuccess: () => queryClient.invalidateQueries({ queryKey: ['device', 'documents'] }),
    }),
  }
}

/** Có API key + Client ID thì mới hiện nút Picker. */
export const pickerAvailable = googleApiKey !== null && googleClientId !== null
