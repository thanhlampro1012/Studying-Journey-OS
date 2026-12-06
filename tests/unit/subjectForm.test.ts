import { describe, expect, it } from 'vitest'
import { emptySubjectForm, parseSubjectForm, subjectToForm } from '@/features/subjects/lib/subjectForm'

const valid = {
  name: '  Hệ điều hành ',
  code: 'cs300',
  colorHex: '#EF4444',
  examDate: '2027-01-20',
  targetChapters: '9',
  completedChapters: '2',
  driveFolder: '',
}

describe('parseSubjectForm', () => {
  it('chuẩn hóa dữ liệu hợp lệ: trim tên, mã môn viết hoa, số nguyên', () => {
    expect(parseSubjectForm(valid)).toEqual({
      ok: true,
      data: { name: 'Hệ điều hành', code: 'CS300', colorHex: '#EF4444', examDate: '2027-01-20', targetChapters: 9, completedChapters: 2, driveFolderId: null },
    })
  })

  it('ô trống tùy chọn -> null', () => {
    const r = parseSubjectForm({ ...valid, code: ' ', examDate: '' })
    expect(r.ok && r.data).toMatchObject({ code: null, examDate: null })
  })

  it('báo lỗi theo từng ô', () => {
    const r = parseSubjectForm({ ...valid, name: '', targetChapters: '0', examDate: '2027-13-40' })
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(r.errors.name).toBe('Nhập tên môn học')
    expect(r.errors.targetChapters).toBe('Tổng số chương tối thiểu là 1')
    expect(r.errors.examDate).toBeDefined()
  })

  it('từ chối số lẻ/chữ và đã học > tổng số chương', () => {
    expect(parseSubjectForm({ ...valid, targetChapters: '2.5' })).toMatchObject({ ok: false, errors: { targetChapters: 'Tổng số chương phải là số nguyên' } })
    expect(parseSubjectForm({ ...valid, completedChapters: '12' })).toMatchObject({
      ok: false,
      errors: { completedChapters: 'Số chương đã học không được lớn hơn tổng số chương' },
    })
  })

  it('form rỗng mặc định thiếu tên; subjectToForm <-> parse là khứ hồi', () => {
    expect(parseSubjectForm(emptySubjectForm())).toMatchObject({ ok: false, errors: { name: 'Nhập tên môn học' } })
    const subject = { name: 'OS', code: null, colorHex: '#000000', examDate: null, targetChapters: 5, completedChapters: 1, driveFolderId: '18OfRyCX0hmV3njg42MFKk9JX2hzH1RuB' }
    expect(parseSubjectForm(subjectToForm(subject))).toEqual({ ok: true, data: subject })
  })
})
