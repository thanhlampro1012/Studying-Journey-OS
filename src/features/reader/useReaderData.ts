/** Hook dữ liệu của Split Reader: tài liệu trên máy + ghi chú (qua Repository). */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRepository } from '@/app/RepositoryProvider'
import type { NewNote, Note, NotePatch } from '@/types/domain'
import { getLocalDocumentStore } from './lib/localDocuments'

/** Guest và Cloud dùng kho tài liệu trên máy, sổ cá nhân có kho riêng. */
const DOCS_KEY = ['device', 'documents'] as const

export function useDocumentStore() {
  return getLocalDocumentStore(useRepository().mode === 'personal')
}

export function useLocalDocuments() {
  const store = useDocumentStore()
  return useQuery({ queryKey: [...DOCS_KEY, useRepository().mode === 'personal' ? 'personal' : 'shared'], queryFn: () => store.list() })
}

export function useDocumentData(id: string | null) {
  const store = useDocumentStore()
  return useQuery({
    queryKey: ['device', 'document-data', useRepository().mode === 'personal' ? 'personal' : 'shared', id],
    queryFn: () => (id ? store.getData(id) : null),
    enabled: id !== null,
    staleTime: Number.POSITIVE_INFINITY, // nội dung file không đổi
    gcTime: 60_000, // không giữ file lớn trong RAM quá lâu sau khi rời trang
  })
}

export function useDocumentActions() {
  const queryClient = useQueryClient()
  const store = useDocumentStore()
  const refresh = () => queryClient.invalidateQueries({ queryKey: DOCS_KEY })
  return {
    add: useMutation({
      mutationFn: ({ file, subjectId }: { file: File; subjectId: string | null }) => store.add(file, subjectId),
      onSuccess: refresh,
    }),
    remove: useMutation({ mutationFn: (id: string) => store.remove(id), onSuccess: refresh }),
    setSubject: useMutation({
      mutationFn: ({ id, subjectId }: { id: string; subjectId: string | null }) => store.setSubject(id, subjectId),
      onSuccess: refresh,
    }),
    saveProgress: (id: string, page: number, total: number) => store.saveProgress(id, page, total).then(refresh),
  }
}

export function useNotes(subjectId?: string | null) {
  const repo = useRepository()
  return useQuery({
    queryKey: [repo.mode, 'notes', subjectId ?? 'all'],
    queryFn: () => repo.notes.list(subjectId ? { subjectId } : undefined),
  })
}

export function useNoteActions() {
  const repo = useRepository()
  const queryClient = useQueryClient()
  const prefix = [repo.mode, 'notes']
  const refresh = () => queryClient.invalidateQueries({ queryKey: prefix })
  return {
    create: useMutation({ mutationFn: (input: NewNote) => repo.notes.create(input), onSuccess: refresh }),
    update: useMutation({
      mutationFn: ({ id, patch }: { id: string; patch: NotePatch }) => repo.notes.update(id, patch),
      // Cập nhật ngay bản ghi trong mọi danh sách đang cache (autosave không làm nhảy danh sách)
      onSuccess: (saved: Note) => {
        queryClient.setQueriesData<Note[]>({ queryKey: prefix }, (list) =>
          list?.map((n) => (n.id === saved.id ? saved : n)),
        )
      },
    }),
    remove: useMutation({ mutationFn: (id: string) => repo.notes.remove(id), onSuccess: refresh }),
  }
}
