import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import rawSeed from '@contracts/demo_seed_data.json'
import { attemptToMistakes, mistakesToMiniExam } from '@/features/exam/lib/examLinks'
import { buildReaderPageUrl, formatPageAnchorLabel } from '@/features/reader/lib/pageAnchor'
import { exportRepositoryData, importBackupToCloud } from '@/lib/backup/cloudBackup'
import { StudyOSGuestDb } from '@/lib/dexieDb'
import { LocalGuestRepository } from '@/repositories/LocalGuestRepository'
import type { Mistake } from '@/types/domain'
import type { ExamQuestion } from '@/types/exam'
import { parseDemoSeed } from '@/types/seed'

describe('PDF Page Anchor — liên kết trang bài giảng cho MistakeVault & ExamQuestions', () => {
  it('tạo đường dẫn /reader đúng tài liệu, môn và số trang', () => {
    expect(buildReaderPageUrl({ docId: 'doc_1', page: 14 })).toBe('/reader?doc=doc_1&page=14')
    expect(buildReaderPageUrl({ docId: null, subjectId: 'sub_1', page: 7 })).toBe('/reader?subject=sub_1&page=7')
    expect(buildReaderPageUrl({ page: 5 })).toBe('/reader?page=5')
    expect(buildReaderPageUrl({ docId: null, page: null })).toBeNull()
    expect(buildReaderPageUrl({ page: 0 })).toBeNull()

    expect(formatPageAnchorLabel(14)).toBe('Trang 14')
    expect(formatPageAnchorLabel(14, 'Slide C3')).toBe('Slide C3 · tr. 14')
    expect(formatPageAnchorLabel(null)).toBeNull()
  })

  it('giữ nguyên sourceDocId & sourcePage khi chuyển câu sai -> MistakeVault và Mistake -> đề mini', () => {
    const q: ExamQuestion = {
      id: 'q1',
      chapterTag: 'Chương 2',
      questionType: 'short_answer',
      promptMd: 'TCP là giao thức tầng nào?',
      options: [],
      correctAnswer: 'Transport',
      explanationMd: 'Tầng giao vận (Layer 4).',
      difficulty: 2,
      sourceDocId: 'doc_net',
      sourcePage: 19,
    }
    const mistakes = attemptToMistakes({
      attemptId: 'att_1',
      subjectId: 'sub_net',
      questions: [q],
      results: [{ questionId: 'q1', answer: 'Network', correct: false, flagged: false, seconds: 20 }],
    })
    expect(mistakes).toHaveLength(1)
    expect(mistakes[0]).toMatchObject({ sourceDocId: 'doc_net', sourcePage: 19 })

    const savedMistake: Mistake = {
      id: 'm1',
      subjectId: 'sub_net',
      sourceAttemptId: 'att_1',
      chapterTag: 'Chương 2',
      title: 'TCP là giao thức tầng nào?',
      problemMd: q.promptMd,
      wrongApproachMd: 'Network',
      correctSolutionMd: 'Transport',
      rootCause: 'concept_gap',
      mastered: false,
      createdAt: '2026-12-10T10:00:00.000Z',
      sourceDocId: 'doc_net',
      sourcePage: 19,
    }
    const mini = mistakesToMiniExam([savedMistake], 'sub_net')
    expect(mini?.questions[0]).toMatchObject({ sourceDocId: 'doc_net', sourcePage: 19 })
  })
})

describe('Cloud Backup/Export JSON & Import từ Sổ cá nhân (Personal) -> Cloud', () => {
  let personalDb: StudyOSGuestDb
  let cloudDb: StudyOSGuestDb
  let seq = 0

  beforeEach(() => {
    personalDb = new StudyOSGuestDb(`test-personal-${++seq}`)
    cloudDb = new StudyOSGuestDb(`test-cloud-${seq}`)
  })

  afterEach(async () => {
    await personalDb.delete()
    await cloudDb.delete()
  })

  it('xuất JSON từ Cloud và chuyển dữ liệu từ Sổ cá nhân sang Cloud không trùng lặp, giữ đúng khóa ngoại', async () => {
    const loadSeed = vi.fn(async () => parseDemoSeed(rawSeed))
    const personal = new LocalGuestRepository({ db: personalDb, mode: 'personal', loadSeed })
    const cloudTarget = new LocalGuestRepository({ db: cloudDb, mode: 'personal', loadSeed })

    // Tạo dữ liệu học trong Sổ cá nhân
    const subj = await personal.subjects.create({
      code: 'CS301',
      name: 'Hệ điều hành',
      colorHex: '#0969DA',
      examDate: '2026-12-20',
      targetChapters: 8,
      completedChapters: 3,
    })
    await personal.timetable.save(
      {
        id: crypto.randomUUID(),
        subjectId: subj.id,
        title: 'Hệ điều hành',
        dayOfWeek: 2,
        startTime: '07:30',
        endTime: '09:30',
        room: 'B2-301',
        note: null,
      },
      true,
    )
    await personal.notes.create({ subjectId: subj.id, title: 'Deadlock', contentMd: '4 điều kiện Coffman', tags: ['os'] })
    await personal.mistakes.create({
      subjectId: subj.id,
      chapterTag: 'Deadlock',
      title: 'Nhầm điều kiện giữ và chờ',
      problemMd: 'Liệt kê 4 điều kiện deadlock',
      correctSolutionMd: 'Mutual exclusion, Hold and wait, No preemption, Circular wait',
      sourceDocId: 'doc_os',
      sourcePage: 42,
    })
    const bank = await personal.exams.createBank({
      subjectId: subj.id,
      title: 'Ôn tập OS',
      description: null,
      timeLimitMinutes: 15,
      sourceType: 'manual',
      questions: [
        {
          id: crypto.randomUUID(),
          chapterTag: 'Deadlock',
          questionType: 'short_answer',
          promptMd: 'Có mấy điều kiện Coffman?',
          options: [],
          correctAnswer: '4',
          explanationMd: null,
          difficulty: 2,
          sourceDocId: 'doc_os',
          sourcePage: 42,
        },
      ],
    })
    await personal.exams.saveAttempt({
      bankId: bank.id,
      subjectId: subj.id,
      mode: 'normal',
      scorePct: 100,
      correctCount: 1,
      totalQuestions: 1,
      durationSeconds: 30,
      tabSwitchWarnings: 0,
      snapshot: {
        bankTitle: bank.title,
        questions: bank.questions,
        results: [{ questionId: bank.questions[0]?.id ?? 'q1', answer: '4', correct: true, flagged: false, seconds: 30 }],
      },
      completedAt: '2026-12-10T10:00:00.000Z',
    })

    // Nhập từ Sổ cá nhân -> Cloud
    const personalBackup = await personal.exportData()
    const firstImport = await importBackupToCloud(personalBackup, cloudTarget)
    expect(firstImport.imported).toBe(6) // 1 subject, 1 slot, 1 note, 1 mistake, 1 bank, 1 attempt
    expect(firstImport.skipped).toBe(0)

    // Xuất JSON từ Cloud và kiểm tra toàn vẹn khóa ngoại + neo trang bài giảng
    const cloudExport = await exportRepositoryData(cloudTarget)
    expect(cloudExport.subjects).toHaveLength(1)
    const cloudSubjId = cloudExport.subjects[0]?.id
    expect(cloudExport.timetableSlots?.[0]?.subjectId).toBe(cloudSubjId)
    expect(cloudExport.notes[0]?.subjectId).toBe(cloudSubjId)
    expect(cloudExport.mistakes[0]).toMatchObject({ subjectId: cloudSubjId, sourceDocId: 'doc_os', sourcePage: 42 })
    expect(cloudExport.examAttempts[0]?.bankId).toBe(cloudExport.examBanks[0]?.id)

    // Nhập lại lần 2 -> idempotent, bỏ qua toàn bộ mục đã có
    const secondImport = await importBackupToCloud(personalBackup, cloudTarget)
    expect(secondImport.imported).toBe(0)
    expect(secondImport.skipped).toBe(6)
  })
})
