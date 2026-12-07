/**
 * Google Picker: hộp chọn tệp "chính chủ" của Google (tìm kiếm, xem trước, duyệt folder, "Gần đây"...).
 *
 * Bổ sung cho danh sách tài liệu qua Edge Function, không thay thế: Delta Sync vẫn cần quyền `drive.readonly`
 * để thấy thay đổi của MỌI tệp, còn Picker chỉ là giao diện chọn nhanh một tệp.
 * Picker dùng chính access token (trong RAM) mà app đã có -> không xin thêm quyền nào.
 *
 * Không thêm thư viện npm: nạp script `apis.google.com/js/api.js` khi bấm nút lần đầu (không làm nặng
 * lần tải trang), và tự khai báo đúng phần kiểu dữ liệu đang dùng.
 */
import { z } from 'zod'

const SCRIPT_URL = 'https://apis.google.com/js/api.js'
export const PDF_MIME = 'application/pdf'

/** Phần API Picker đang dùng (tham khảo developers.google.com/drive/picker/reference). */
interface PickerBuilder {
  addView(view: unknown): PickerBuilder
  setOAuthToken(token: string): PickerBuilder
  setDeveloperKey(key: string): PickerBuilder
  setAppId(appId: string): PickerBuilder
  setLocale(locale: string): PickerBuilder
  setTitle(title: string): PickerBuilder
  setCallback(cb: (data: unknown) => void): PickerBuilder
  build(): { setVisible(visible: boolean): void }
}
interface PickerNamespace {
  PickerBuilder: new () => PickerBuilder
  DocsView: new (viewId?: string) => { setMimeTypes(m: string): unknown; setIncludeFolders(b: boolean): unknown; setMode(m: string): unknown }
  ViewId: { DOCS: string }
  DocsViewMode: { LIST: string }
}
interface GapiWindow {
  gapi?: { load(name: string, options: { callback: () => void; onerror: () => void }): void }
  google?: { picker?: PickerNamespace }
}

let loading: Promise<PickerNamespace> | null = null

/** Nạp script + module picker đúng một lần; lỗi mạng thì lần sau thử lại. */
export function loadPicker(): Promise<PickerNamespace> {
  const w = window as unknown as GapiWindow
  if (w.google?.picker) return Promise.resolve(w.google.picker)
  loading ??= new Promise<PickerNamespace>((resolve, reject) => {
    const onGapi = () =>
      w.gapi?.load('picker', {
        callback: () => (w.google?.picker ? resolve(w.google.picker) : reject(new Error('Không nạp được Google Picker'))),
        onerror: () => reject(new Error('Không nạp được Google Picker')),
      })
    if (w.gapi) return onGapi()
    const script = document.createElement('script')
    script.src = SCRIPT_URL
    script.async = true
    script.onload = onGapi
    script.onerror = () => reject(new Error('Không tải được thư viện Google (kiểm tra mạng hoặc trình chặn quảng cáo).'))
    document.head.append(script)
  }).catch((e: unknown) => {
    loading = null
    throw e
  })
  return loading
}

/** Số dự án Google = phần số đầu Client ID (`123456-abc.apps.googleusercontent.com` -> `123456`). */
export function appIdFromClientId(clientId: string): string | null {
  const m = /^(\d+)-/.exec(clientId)
  return m?.[1] ?? null
}

const PickedSchema = z.object({
  action: z.string(),
  docs: z
    .array(z.object({ id: z.string().min(1), name: z.string().default('tai-lieu.pdf'), mimeType: z.string().optional(), sizeBytes: z.number().optional() }))
    .optional(),
})

export interface PickedFile {
  id: string
  name: string
  mimeType: string
  sizeBytes: number | null
}

const FOLDER_MIME = 'application/vnd.google-apps.folder'

/** Kết quả callback -> tệp đã chọn (mọi loại trừ folder; trình xem tự xử lý loại chưa hỗ trợ); Hủy -> null. Hàm thuần. */
export function parsePickerResult(data: unknown): PickedFile | null {
  const r = PickedSchema.safeParse(data)
  if (!r.success || r.data.action !== 'picked') return null
  const doc = r.data.docs?.[0]
  if (!doc || doc.mimeType === FOLDER_MIME) return null
  return { id: doc.id, name: doc.name, mimeType: doc.mimeType ?? PDF_MIME, sizeBytes: doc.sizeBytes ?? null }
}

/** Mở Picker hiện mọi tệp (duyệt được folder); trả tệp đã chọn hoặc null nếu người dùng đóng. */
export async function pickDriveFile(opts: { accessToken: string; apiKey: string; clientId: string }): Promise<PickedFile | null> {
  const picker = await loadPicker()
  return new Promise((resolve) => {
    const view = new picker.DocsView(picker.ViewId.DOCS)
    view.setIncludeFolders(true)
    view.setMode(picker.DocsViewMode.LIST)
    let builder = new picker.PickerBuilder()
      .addView(view)
      .setOAuthToken(opts.accessToken)
      .setDeveloperKey(opts.apiKey)
      .setLocale('vi')
      .setTitle('Chọn tài liệu')
      .setCallback((data) => {
        const action = z.object({ action: z.string() }).safeParse(data)
        if (!action.success || (action.data.action !== 'picked' && action.data.action !== 'cancel')) return // 'loaded'...
        resolve(parsePickerResult(data))
      })
    const appId = appIdFromClientId(opts.clientId)
    if (appId) builder = builder.setAppId(appId)
    builder.build().setVisible(true)
  })
}
