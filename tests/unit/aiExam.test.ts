import { describe, expect, it } from 'vitest'
import { aiExamToBank, aiQuestionToExam, AiExamResultSchema, buildExamPrompt, describeRequest, parseAiExamText, type ExamRequest } from '@/features/exam/lib/aiExam'
import { flattenOffice, prepareDocuments, toBase64 } from '@/features/exam/lib/aiExamDocs'
import type { LocalDocument } from '@/features/reader/lib/localDocuments'

const q = (over: Record<string, unknown>) => AiExamResultSchema.parse({ status: 'ok', questions: [{ chapterTag: 'C1', questionType: 'single_choice', promptMd: 'Hỏi?', options: ['a', 'b', 'c', 'd'], correctIndexes: [1], ...over }] }).questions[0]!

describe('aiQuestionToExam', () => {
  it('trắc nghiệm 1 đáp án lấy số đầu, nhiều đáp án bỏ trùng và sắp xếp', () => {
    expect(aiQuestionToExam(q({}), 'x')).toMatchObject({ ok: true, question: { questionType: 'single_choice', correctAnswer: 1 } })
    const multi = aiQuestionToExam(q({ questionType: 'multi_choice', correctIndexes: [3, 0, 3] }), 'x')
    expect(multi).toMatchObject({ ok: true, question: { correctAnswer: [0, 3] } })
  })

  it('đáp án ngắn: 1 cách viết -> chuỗi, nhiều cách -> mảng; tự luận ghép đáp án mẫu', () => {
    expect(aiQuestionToExam(q({ questionType: 'short_answer', options: [], correctIndexes: [], correctTexts: ['TCP'] }), 'x'))
      .toMatchObject({ ok: true, question: { correctAnswer: 'TCP', options: [] } })
    expect(aiQuestionToExam(q({ questionType: 'short_answer', options: [], correctIndexes: [], correctTexts: ['255.255.255.0', '/24'] }), 'x'))
      .toMatchObject({ ok: true, question: { correctAnswer: ['255.255.255.0', '/24'] } })
    expect(aiQuestionToExam(q({ questionType: 'essay', options: [], correctIndexes: [], correctTexts: ['Ý 1'] }), 'x'))
      .toMatchObject({ ok: true, question: { questionType: 'essay', correctAnswer: 'Ý 1' } })
  })

  it('đáp án trỏ ra ngoài phương án hoặc thiếu đáp án -> lỗi, không lưu câu sai', () => {
    expect(aiQuestionToExam(q({ correctIndexes: [7] }), 'x').ok).toBe(false)
    expect(aiQuestionToExam(q({ correctIndexes: [] }), 'x').ok).toBe(false)
    expect(aiQuestionToExam(q({ questionType: 'short_answer', options: [], correctTexts: [] }), 'x').ok).toBe(false)
  })
})

describe('aiExamToBank', () => {
  const opts = { subjectId: 's1', fallbackTitle: 'Đề AI', timeLimitMinutes: 30 }

  it('bỏ câu lỗi kèm cảnh báo, giữ câu đúng, đề lưu dạng imported_deck', () => {
    const result = AiExamResultSchema.parse({
      status: 'ok', title: '', notes: 'Bỏ chương 5 vì thiếu tài liệu',
      questions: [
        { chapterTag: 'C1', questionType: 'single_choice', promptMd: 'A?', options: ['x', 'y'], correctIndexes: [0] },
        { chapterTag: 'C1', questionType: 'single_choice', promptMd: 'B?', options: ['x', 'y'], correctIndexes: [5] },
      ],
    })
    const r = aiExamToBank(result, opts)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.bank).toMatchObject({ title: 'Đề AI', subjectId: 's1', timeLimitMinutes: 30, sourceType: 'imported_deck' })
    expect(r.bank.questions).toHaveLength(1)
    expect(r.warnings[0]).toContain('Bỏ chương 5')
    expect(r.warnings[1]).toContain('Bỏ câu 2')
  })

  it('không còn câu hợp lệ nào -> lỗi', () => {
    expect(aiExamToBank(AiExamResultSchema.parse({ status: 'ok', questions: [] }), opts).ok).toBe(false)
  })
})

describe('parseAiExamText', () => {
  it('đọc được JSON bọc trong ```json và có lời dẫn', () => {
    const text = 'Đây là đề:\n```json\n{"status":"missing","missing":[{"requirement":"Chương 5","detail":"Thiếu slide"}]}\n```\nChúc bạn học tốt'
    const r = parseAiExamText(text)
    expect(r).toMatchObject({ ok: true, result: { status: 'missing', missing: [{ requirement: 'Chương 5' }] } })
  })

  it('báo lỗi dễ hiểu khi không có JSON / JSON hỏng / sai cấu trúc', () => {
    expect(parseAiExamText('xin chào')).toMatchObject({ ok: false })
    expect(parseAiExamText('{"status": "ok",')).toMatchObject({ ok: false })
    expect(parseAiExamText('{"status":"done"}')).toMatchObject({ ok: false, error: expect.stringContaining('status') })
  })
})

describe('buildExamPrompt', () => {
  const req: ExamRequest = { format: '30 câu, 70% trắc nghiệm', formatFileName: 'form.docx', documentNames: ['slide.pdf'], questionCount: 30, timeLimitMinutes: 45, force: false }

  it('nêu form đề, tài liệu cần đính kèm và cấu trúc JSON', () => {
    const p = buildExamPrompt(req)
    expect(p).toContain('30 câu, 70% trắc nghiệm')
    expect(p).toContain('form.docx, slide.pdf')
    expect(p).toContain('"correctIndexes"')
    expect(p).not.toContain('TẠO ĐỀ VỚI PHẦN ĐANG CÓ')
  })

  it('force -> dặn Claude không trả "missing"', () => {
    expect(describeRequest({ ...req, force: true })).toContain('TẠO ĐỀ VỚI PHẦN ĐANG CÓ')
  })
})

describe('aiExamDocs', () => {
  it('flattenOffice giữ tiêu đề, danh sách, bảng và slide', () => {
    expect(flattenOffice({ kind: 'docx', images: [], blocks: [
      { type: 'heading', level: 2, runs: [{ text: 'Chương 1' }] },
      { type: 'paragraph', list: true, runs: [{ text: 'TCP' }, { text: '/IP' }] },
      { type: 'table', rows: [['a', 'b']] },
    ] })).toBe('## Chương 1\n\n- TCP/IP\n\n| a | b |')
    expect(flattenOffice({ kind: 'pptx', images: [], slides: [{ title: 'OSI', paragraphs: ['7 tầng'], images: [], notes: '' }] })).toBe('## Slide 1: OSI\n7 tầng')
  })

  it('toBase64 đúng với file lớn hơn một khối', () => {
    const bytes = new Uint8Array(70_000).map((_, i) => i % 256)
    expect(Buffer.from(toBase64(bytes.buffer), 'base64').equals(Buffer.from(bytes))).toBe(true)
  })

  it('prepareDocuments: PDF gửi base64, Markdown gửi chữ, video bị bỏ qua kèm lý do', async () => {
    const doc = (id: string, fileName: string): LocalDocument => ({ id, name: fileName, fileName, sizeBytes: 10, subjectId: null, totalPages: null, lastPage: 1, addedAt: '2026-12-08T00:00:00.000Z', lastOpenedAt: null })
    const data: Record<string, ArrayBuffer> = {
      a: new TextEncoder().encode('%PDF-1.7 test').buffer as ArrayBuffer,
      b: new TextEncoder().encode('# Ghi chú').buffer as ArrayBuffer,
      c: new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70]).buffer,
    }
    const r = await prepareDocuments([doc('a', 'de.pdf'), doc('b', 'note.md'), doc('c', 'clip.mp4'), doc('d', 'gone.pdf')], {
      getData: async (id) => data[id] ?? null,
      parseOffice: async () => { throw new Error('không gọi') },
    })
    expect(r.docs.map((d) => [d.name, d.kind])).toEqual([['de.pdf', 'pdf'], ['note.md', 'text']])
    expect(r.docs[1]?.data).toBe('# Ghi chú')
    expect(r.skipped).toHaveLength(2)
  })
})
