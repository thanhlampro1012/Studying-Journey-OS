/**
 * Xuất sao lưu JSON từ Cloud Mode (`IRepository`) và nhập dữ liệu từ Sổ học cá nhân (hoặc file JSON) sang Cloud.
 * Nhập vào Cloud luôn theo cơ chế GỘP AN TOÀN (không xóa dữ liệu Cloud hiện có, tự map lại khóa ngoại
 * subjectId / bankId / attemptId và bỏ qua các bản ghi trùng).
 */
import type { IRepository } from '@/repositories/IRepository'
import { BackupDataSchema, type BackupData } from './backupFormat'

/** Xuất toàn bộ dữ liệu từ bất kỳ IRepository nào (bao gồm Cloud Mode / OfflineRepository). */
export async function exportRepositoryData(repo: IRepository): Promise<BackupData> {
  const [profile, subjects, tasks, timetableSlots, notes, mistakes, algoProblems, focusSessions, cards, examBanks, examAttempts] =
    await Promise.all([
      repo.profile.get(),
      repo.subjects.list(),
      repo.tasks.list(),
      repo.timetable.list(),
      repo.notes.list(),
      repo.mistakes.list(),
      repo.algoProblems.list(),
      repo.focusSessions.listSince('2000-01-01T00:00:00.000Z'),
      repo.cards.list(),
      repo.exams.listBanks(),
      repo.exams.listAttempts(),
    ])

  const bankIds = new Set(examBanks.map((b) => b.id))
  const safeAttempts = examAttempts.map((a) => (a.bankId && !bankIds.has(a.bankId) ? { ...a, bankId: null } : a))

  return BackupDataSchema.parse({
    profile,
    tasks,
    timetableSlots,
    subjects,
    notes,
    mistakes,
    algoProblems,
    focusSessions,
    cards,
    examBanks,
    examAttempts: safeAttempts,
  })
}

export interface CloudImportSummary {
  imported: number
  skipped: number
  bySection: {
    subjects: number
    tasks: number
    timetableSlots: number
    notes: number
    cards: number
    examBanks: number
    examAttempts: number
    mistakes: number
    algoProblems: number
    focusSessions: number
  }
}

const norm = (s: string | null | undefined) => (s ?? '').trim().toLowerCase()

/**
 * Nhập dữ liệu từ Sổ cá nhân (Personal) hoặc file `.json` vào Cloud Repository.
 * Không xóa dữ liệu Cloud cũ; tự ánh xạ `subjectId`, `bankId`, `sourceAttemptId` sang ID thật trên Cloud.
 */
export async function importBackupToCloud(source: BackupData, target: IRepository): Promise<CloudImportSummary> {
  const data = BackupDataSchema.parse(source)
  const existing = await exportRepositoryData(target)

  const bySection = {
    subjects: 0,
    tasks: 0,
    timetableSlots: 0,
    notes: 0,
    cards: 0,
    examBanks: 0,
    examAttempts: 0,
    mistakes: 0,
    algoProblems: 0,
    focusSessions: 0,
  }
  let skipped = 0

  // 1. Subjects (ánh xạ oldId -> cloudId, bao gồm cả môn đã lưu trữ để giữ trọn task/note/card liên kết)
  const subjectIdMap = new Map<string, string>()
  const existingSubjects = new Map(existing.subjects.map((s) => [`${norm(s.code)}|${norm(s.name)}`, s.id]))
  for (const s of data.subjects) {
    const key = `${norm(s.code)}|${norm(s.name)}`
    const foundId = existingSubjects.get(key)
    if (foundId) {
      subjectIdMap.set(s.id, foundId)
      skipped++
      continue
    }
    const created = await target.subjects.create({
      code: s.code,
      name: s.name,
      colorHex: s.colorHex,
      examDate: s.examDate,
      targetChapters: s.targetChapters,
      completedChapters: s.completedChapters,
      ...(s.driveFolderId !== undefined ? { driveFolderId: s.driveFolderId } : {}),
    })
    if (s.isArchived) {
      await target.subjects.update(created.id, { isArchived: true })
    }
    subjectIdMap.set(s.id, created.id)
    existingSubjects.set(key, created.id)
    bySection.subjects++
  }

  const mapSubject = (id: string | null) => (id ? (subjectIdMap.get(id) ?? null) : null)

  // 2. Tasks
  const existingTasks = new Set((existing.tasks ?? []).map((t) => `${t.subjectId}|${norm(t.title)}|${t.dueDate}`))
  for (const t of data.tasks ?? []) {
    const mappedSubject = mapSubject(t.subjectId)
    if (!mappedSubject) {
      skipped++
      continue
    }
    const key = `${mappedSubject}|${norm(t.title)}|${t.dueDate}`
    if (existingTasks.has(key)) {
      skipped++
      continue
    }
    await target.tasks.save({ ...t, id: crypto.randomUUID(), subjectId: mappedSubject }, true)
    existingTasks.add(key)
    bySection.tasks++
  }

  // 3. Timetable slots
  const existingSlots = new Set((existing.timetableSlots ?? []).map((s) => `${s.dayOfWeek}|${s.startTime}|${s.endTime}|${norm(s.title)}`))
  const newSlots = []
  for (const slot of data.timetableSlots ?? []) {
    const key = `${slot.dayOfWeek}|${slot.startTime}|${slot.endTime}|${norm(slot.title)}`
    if (existingSlots.has(key)) {
      skipped++
      continue
    }
    newSlots.push({ ...slot, id: crypto.randomUUID(), subjectId: mapSubject(slot.subjectId) })
    existingSlots.add(key)
  }
  if (newSlots.length > 0) {
    await target.timetable.saveMany(newSlots)
    bySection.timetableSlots += newSlots.length
  }

  // 4. Notes
  const noteIdMap = new Map<string, string>()
  const existingNotes = new Map(existing.notes.map((n) => [`${n.subjectId ?? ''}|${norm(n.title)}|${n.contentMd}`, n.id]))
  for (const n of data.notes) {
    const subjectId = mapSubject(n.subjectId)
    const key = `${subjectId ?? ''}|${norm(n.title)}|${n.contentMd}`
    const foundId = existingNotes.get(key)
    if (foundId) {
      noteIdMap.set(n.id, foundId)
      skipped++
      continue
    }
    const created = await target.notes.create({ subjectId, title: n.title, contentMd: n.contentMd, tags: n.tags })
    noteIdMap.set(n.id, created.id)
    existingNotes.set(key, created.id)
    bySection.notes++
  }

  // 5. Exam banks (trước Mistakes và Cards để remap bankId/attemptId/mistakeId/sourceRefId chính xác)
  const bankIdMap = new Map<string, string>()
  const existingBanks = new Map(existing.examBanks.map((b) => [`${b.subjectId ?? ''}|${norm(b.title)}|${b.questions.length}`, b.id]))
  for (const b of data.examBanks) {
    const subjectId = mapSubject(b.subjectId)
    const key = `${subjectId ?? ''}|${norm(b.title)}|${b.questions.length}`
    const foundId = existingBanks.get(key)
    if (foundId) {
      bankIdMap.set(b.id, foundId)
      skipped++
      continue
    }
    const created = await target.exams.createBank({
      subjectId,
      title: b.title,
      description: b.description,
      timeLimitMinutes: b.timeLimitMinutes,
      sourceType: b.sourceType,
      questions: b.questions,
    })
    bankIdMap.set(b.id, created.id)
    existingBanks.set(key, created.id)
    bySection.examBanks++
  }

  // 7. Exam attempts
  const attemptIdMap = new Map<string, string>()
  const existingAttempts = new Map(existing.examAttempts.map((a) => [`${a.completedAt}|${a.totalQuestions}|${a.scorePct}`, a.id]))
  for (const a of data.examAttempts) {
    const key = `${a.completedAt}|${a.totalQuestions}|${a.scorePct}`
    const foundId = existingAttempts.get(key)
    if (foundId) {
      attemptIdMap.set(a.id, foundId)
      skipped++
      continue
    }
    const created = await target.exams.saveAttempt({
      bankId: a.bankId ? (bankIdMap.get(a.bankId) ?? null) : null,
      subjectId: mapSubject(a.subjectId),
      mode: a.mode,
      scorePct: a.scorePct,
      correctCount: a.correctCount,
      totalQuestions: a.totalQuestions,
      durationSeconds: a.durationSeconds,
      tabSwitchWarnings: a.tabSwitchWarnings,
      snapshot: a.snapshot,
      completedAt: a.completedAt,
    })
    attemptIdMap.set(a.id, created.id)
    existingAttempts.set(key, created.id)
    bySection.examAttempts++
  }

  // 8. Mistakes
  const mistakeIdMap = new Map<string, string>()
  const existingMistakes = new Map(existing.mistakes.map((m) => [`${m.subjectId ?? ''}|${norm(m.title)}|${m.problemMd}`, m.id]))
  for (const m of data.mistakes) {
    const subjectId = mapSubject(m.subjectId)
    const key = `${subjectId ?? ''}|${norm(m.title)}|${m.problemMd}`
    const foundId = existingMistakes.get(key)
    if (foundId) {
      mistakeIdMap.set(m.id, foundId)
      skipped++
      continue
    }
    const created = await target.mistakes.create({
      subjectId,
      sourceAttemptId: m.sourceAttemptId ? (attemptIdMap.get(m.sourceAttemptId) ?? null) : null,
      chapterTag: m.chapterTag,
      title: m.title,
      problemMd: m.problemMd,
      wrongApproachMd: m.wrongApproachMd,
      correctSolutionMd: m.correctSolutionMd,
      rootCause: m.rootCause,
      ...(m.sourceDocId !== undefined ? { sourceDocId: m.sourceDocId } : {}),
      ...(m.sourcePage !== undefined ? { sourcePage: m.sourcePage } : {}),
    })
    if (m.mastered) await target.mistakes.update(created.id, { mastered: true })
    mistakeIdMap.set(m.id, created.id)
    existingMistakes.set(key, created.id)
    bySection.mistakes++
  }

  // 8b. Algo problems (trước Cards để remap sourceRefId khi sourceType === 'algo_problem')
  const algoIdMap = new Map<string, string>()
  const existingAlgo = new Map(
    existing.algoProblems.map((p) => [p.externalId ? `${p.platform}:${p.externalId}` : `${p.platform}|${norm(p.title)}`, p.id]),
  )
  for (const p of data.algoProblems) {
    const key = p.externalId ? `${p.platform}:${p.externalId}` : `${p.platform}|${norm(p.title)}`
    const foundId = existingAlgo.get(key)
    if (foundId) {
      algoIdMap.set(p.id, foundId)
      skipped++
      continue
    }
    const created = await target.algoProblems.create({
      platform: p.platform,
      externalId: p.externalId,
      title: p.title,
      url: p.url,
      rating: p.rating,
      status: p.status,
      tags: p.tags,
      timeComplexity: p.timeComplexity,
      spaceComplexity: p.spaceComplexity,
      snippetCode: p.snippetCode,
      notesMd: p.notesMd,
      wrongAttempts: p.wrongAttempts,
      solvedAt: p.solvedAt,
    })
    algoIdMap.set(p.id, created.id)
    existingAlgo.set(key, created.id)
    bySection.algoProblems++
  }

  // 9. Cards (SM-2) — remap sourceRefId sau khi đã có mistakeIdMap & algoIdMap
  const existingCards = new Set(existing.cards.map((c) => `${c.subjectId ?? ''}|${c.frontMd}|${c.backMd}`))
  for (const c of data.cards) {
    const subjectId = mapSubject(c.subjectId)
    const key = `${subjectId ?? ''}|${c.frontMd}|${c.backMd}`
    if (existingCards.has(key)) {
      skipped++
      continue
    }
    let remappedSourceRefId = c.sourceRefId
    if (c.sourceRefId) {
      if (c.sourceType === 'mistake') remappedSourceRefId = mistakeIdMap.get(c.sourceRefId) ?? null
      else if (c.sourceType === 'algo_problem') remappedSourceRefId = algoIdMap.get(c.sourceRefId) ?? null
    }
    const created = await target.cards.create({
      subjectId,
      sourceType: c.sourceType,
      sourceRefId: remappedSourceRefId,
      sourcePage: c.sourcePage,
      frontMd: c.frontMd,
      backMd: c.backMd,
    })
    if (c.lastReviewedAt !== null || c.repetitions > 0) {
      await target.cards.saveReview(created.id, {
        easeFactor: c.easeFactor,
        intervalDays: c.intervalDays,
        repetitions: c.repetitions,
        nextReviewAt: c.nextReviewAt,
        lastReviewedAt: c.lastReviewedAt ?? new Date().toISOString(),
      })
    }
    existingCards.add(key)
    bySection.cards++
  }

  // 10. Focus sessions
  const existingSessions = new Set(existing.focusSessions.map((s) => `${s.startedAt}|${s.actualMinutes}`))
  for (const s of data.focusSessions) {
    const key = `${s.startedAt}|${s.actualMinutes}`
    if (existingSessions.has(key)) {
      skipped++
      continue
    }
    await target.focusSessions.create({
      subjectId: mapSubject(s.subjectId),
      mode: s.mode,
      presetName: s.presetName,
      plannedMinutes: s.plannedMinutes,
      actualMinutes: s.actualMinutes,
      audioMix: s.audioMix,
      microLogDone: s.microLogDone,
      microLogNext: s.microLogNext,
      startedAt: s.startedAt,
      endedAt: s.endedAt,
    })
    existingSessions.add(key)
    bySection.focusSessions++
  }

  const imported = Object.values(bySection).reduce((sum, n) => sum + n, 0)
  return { imported, skipped, bySection }
}
