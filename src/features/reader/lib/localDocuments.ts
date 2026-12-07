/**
 * Kho tài liệu trên MÁY NÀY (IndexedDB riêng `studyos-files`), dùng chung cho Guest và Cloud.
 * Nhận mọi loại file (PDF, ảnh, văn bản/code, Office, audio/video...) — loại được nhận diện lúc mở (viewer/lib/fileKind).
 * Đây là nguồn tài liệu tạm trước khi nối Google Drive; về sau cũng là chỗ "ghim offline" file Drive.
 *
 * Metadata và nội dung nhị phân nằm ở 2 bảng riêng: liệt kê danh sách chỉ đọc vài trăm byte/tài liệu,
 * không kéo hàng chục MB PDF lên RAM. Nhị phân lưu dạng ArrayBuffer (structured clone ổn định hơn Blob).
 */
import Dexie, { type EntityTable } from 'dexie'
import { z } from 'zod'
import { checkFile, detectKind } from '@/features/viewer/lib/fileKind'
import { checkPdf, clampPage, displayNameFromFile } from './pdfFile'

export const LocalDocumentSchema = z.object({
  id: z.uuid(),
  name: z.string().min(1),
  fileName: z.string(),
  sizeBytes: z.number().int().nonnegative(),
  subjectId: z.string().nullable(),
  totalPages: z.number().int().positive().nullable(),
  lastPage: z.number().int().positive(),
  addedAt: z.iso.datetime(),
  lastOpenedAt: z.iso.datetime().nullable(),
  /** Bản ghim offline của một file Google Drive (không có = file người dùng tự thêm từ máy). */
  driveFileId: z.string().min(1).optional(),
  /** MIME lúc thêm (bản ghi cũ trước 0.15.0 không có = PDF). */
  mimeType: z.string().optional(),
})
export type LocalDocument = z.infer<typeof LocalDocumentSchema>

interface DocumentBlob {
  id: string
  data: ArrayBuffer
}

export class LocalFilesDb extends Dexie {
  documents!: EntityTable<LocalDocument, 'id'>
  blobs!: EntityTable<DocumentBlob, 'id'>

  constructor(name = 'studyos-files') {
    super(name)
    this.version(1).stores({ documents: 'id, subjectId, lastOpenedAt', blobs: 'id' })
  }
}

export class LocalDocumentStore {
  constructor(
    private readonly db: LocalFilesDb,
    private readonly now: () => Date = () => new Date(),
    private readonly generateId: () => string = () => crypto.randomUUID(),
  ) {}

  /** Mở gần đây trước, chưa mở lần nào xếp theo ngày thêm. */
  async list(filter?: { subjectId?: string }): Promise<LocalDocument[]> {
    const docs = filter?.subjectId
      ? await this.db.documents.where('subjectId').equals(filter.subjectId).toArray()
      : await this.db.documents.toArray()
    return docs.sort((a, b) => (b.lastOpenedAt ?? b.addedAt).localeCompare(a.lastOpenedAt ?? a.addedAt))
  }

  get(id: string): Promise<LocalDocument | undefined> {
    return this.db.documents.get(id)
  }

  /** Bản ghim của file Drive này (nếu đã tải về trước đó) -> mở lại không tải lại. */
  async findByDriveFileId(driveFileId: string): Promise<LocalDocument | undefined> {
    return (await this.db.documents.toArray()).find((d) => d.driveFileId === driveFileId)
  }

  /**
   * Validate rồi lưu metadata + nhị phân trong MỘT transaction. File đuôi .pdf / MIME PDF phải có chữ ký %PDF
   * (chặn file đổi đuôi); loại khác chỉ kiểm tra rỗng / quá 150 MB.
   */
  async add(
    file: { name: string; size: number; type?: string; arrayBuffer: () => Promise<ArrayBuffer> },
    subjectId: string | null,
    origin: { driveFileId?: string } = {},
  ): Promise<LocalDocument> {
    const data = await file.arrayBuffer()
    const head = new Uint8Array(data, 0, Math.min(data.byteLength, 4096))
    const claimsPdf = /\.pdf$/i.test(file.name) || file.type === 'application/pdf'
    const check = claimsPdf || detectKind(file.name, file.type, head) === 'pdf' ? checkPdf(file.name, file.size, head) : checkFile(file.name, file.size)
    if (!check.ok) throw new Error(check.reason)
    const doc = LocalDocumentSchema.parse({
      id: this.generateId(),
      name: displayNameFromFile(file.name),
      fileName: file.name,
      sizeBytes: file.size,
      subjectId,
      totalPages: null,
      lastPage: 1,
      addedAt: this.now().toISOString(),
      lastOpenedAt: null,
      ...(origin.driveFileId ? { driveFileId: origin.driveFileId } : {}),
      ...(file.type ? { mimeType: file.type } : {}),
    })
    await this.db.transaction('rw', this.db.documents, this.db.blobs, async () => {
      await this.db.documents.add(doc)
      await this.db.blobs.add({ id: doc.id, data })
    })
    return doc
  }

  async getData(id: string): Promise<ArrayBuffer | null> {
    return (await this.db.blobs.get(id))?.data ?? null
  }

  /** Ghi nhớ trang đang đọc (gọi khi lật trang) — mở lại sẽ quay về đúng chỗ. */
  async saveProgress(id: string, page: number, totalPages: number): Promise<void> {
    await this.db.documents.update(id, {
      lastPage: clampPage(page, totalPages),
      totalPages,
      lastOpenedAt: this.now().toISOString(),
    })
  }

  /** File không có số trang (ảnh, Word...): chỉ ghi "mở gần đây" để xếp lên đầu danh sách. */
  async markOpened(id: string): Promise<void> {
    await this.db.documents.update(id, { lastOpenedAt: this.now().toISOString() })
  }

  async setSubject(id: string, subjectId: string | null): Promise<void> {
    await this.db.documents.update(id, { subjectId })
  }

  async remove(id: string): Promise<void> {
    await this.db.transaction('rw', this.db.documents, this.db.blobs, async () => {
      await this.db.documents.delete(id)
      await this.db.blobs.delete(id)
    })
  }

  /** Tổng dung lượng đang dùng (hiển thị cho người dùng quyết định dọn). */
  async totalBytes(): Promise<number> {
    let total = 0
    await this.db.documents.each((d) => {
      total += d.sizeBytes
    })
    return total
  }
}

let store: LocalDocumentStore | null = null
let personalStore: LocalDocumentStore | null = null
export function getLocalDocumentStore(personal = false): LocalDocumentStore {
  if (personal) {
    personalStore ??= new LocalDocumentStore(new LocalFilesDb('studyos-personal-files'))
    return personalStore
  }
  store ??= new LocalDocumentStore(new LocalFilesDb())
  return store
}
