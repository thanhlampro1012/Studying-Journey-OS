import { describe, expect, it } from 'vitest'
import {
  INITIAL_TOUR,
  applySignal,
  currentStep,
  dismissTour,
  parseTourState,
  restartTour,
  startTour,
  stepForSignal,
  tourDurationSeconds,
  type TourSignal,
} from '@/features/demo-tour/lib/tour'

const T0 = 1_000_000

describe('Recruiter Tour — tín hiệu', () => {
  it('gõ tìm kiếm >= 3 ký tự (bỏ dấu, bỏ khoảng trắng) mới tính là đã thử', () => {
    expect(stepForSignal({ type: 'search', query: 'mang may tinh' })).toBe('search')
    expect(stepForSignal({ type: 'search', query: 'mmt' })).toBe('search')
    expect(stepForSignal({ type: 'search', query: ' m  ' })).toBeNull()
    expect(stepForSignal({ type: 'search', query: '' })).toBeNull()
  })

  it('bật âm thanh HOẶC chạy đồng hồ đều hoàn thành bước Focus Dock; tắt thì không', () => {
    expect(stepForSignal({ type: 'audio', on: true })).toBe('audio')
    expect(stepForSignal({ type: 'timer', running: true })).toBe('audio')
    expect(stepForSignal({ type: 'audio', on: false })).toBeNull()
    expect(stepForSignal({ type: 'timer', running: false })).toBeNull()
  })

  it('đường dẫn: /reader -> reader; /graph hoặc /analytics -> graph; trang khác -> không gì', () => {
    expect(stepForSignal({ type: 'route', path: '/reader' })).toBe('reader')
    expect(stepForSignal({ type: 'route', path: '/graph' })).toBe('graph')
    expect(stepForSignal({ type: 'route', path: '/analytics' })).toBe('graph')
    expect(stepForSignal({ type: 'route', path: '/' })).toBeNull()
    expect(stepForSignal({ type: 'route', path: '/exam' })).toBeNull()
  })
})

describe('Recruiter Tour — tiến trình', () => {
  it('làm theo thứ tự bất kỳ; bước hiện tại luôn là bước đầu tiên chưa xong', () => {
    let s = startTour(INITIAL_TOUR, T0)
    expect(currentStep(s)?.id).toBe('search')
    s = applySignal(s, { type: 'route', path: '/graph' }, T0 + 1000)
    expect(s.done).toEqual(['graph'])
    expect(currentStep(s)?.id).toBe('search')
    s = applySignal(s, { type: 'search', query: 'mang may tinh' }, T0 + 2000)
    expect(currentStep(s)?.id).toBe('audio')
    // `done` luôn giữ thứ tự chuẩn của các bước, không theo thứ tự làm
    expect(s.done).toEqual(['search', 'graph'])
  })

  it('tín hiệu không đổi gì -> trả về CHÍNH object cũ (để store khỏi ghi localStorage mỗi phím)', () => {
    const s = applySignal(startTour(INITIAL_TOUR, T0), { type: 'search', query: 'mang' }, T0)
    expect(applySignal(s, { type: 'search', query: 'mang may' }, T0 + 1)).toBe(s)
    expect(applySignal(s, { type: 'route', path: '/' }, T0 + 1)).toBe(s)
  })

  it('xong cả 4 bước -> finished, đo đúng thời gian từ lúc thẻ hiện ra', () => {
    const signals: TourSignal[] = [
      { type: 'search', query: 'mang may tinh' },
      { type: 'timer', running: true },
      { type: 'route', path: '/reader' },
      { type: 'route', path: '/analytics' },
    ]
    let s = startTour(INITIAL_TOUR, T0)
    signals.forEach((sig, i) => (s = applySignal(s, sig, T0 + (i + 1) * 7_000)))
    expect(s.status).toBe('finished')
    expect(currentStep(s)).toBeNull()
    expect(tourDurationSeconds(s)).toBe(28)
  })

  it('đã tắt hoặc đã xong thì bỏ qua mọi tín hiệu; mở lại tour thì làm lại từ đầu', () => {
    const dismissed = dismissTour(startTour(INITIAL_TOUR, T0))
    expect(applySignal(dismissed, { type: 'route', path: '/graph' }, T0)).toBe(dismissed)
    const again = restartTour(T0 + 5)
    expect(again).toEqual({ status: 'active', done: [], startedAt: T0 + 5, finishedAt: null })
    // startTour không ghi đè mốc bắt đầu đã có
    expect(startTour(again, T0 + 99)).toBe(again)
  })

  it('localStorage hỏng / sửa tay / sai kiểu -> quay về tour mới', () => {
    expect(parseTourState(null)).toEqual(INITIAL_TOUR)
    expect(parseTourState('{not json')).toEqual(INITIAL_TOUR)
    expect(parseTourState(JSON.stringify({ status: 'active', done: ['hack'], startedAt: null, finishedAt: null }))).toEqual(INITIAL_TOUR)
    const valid = { status: 'dismissed', done: ['search'], startedAt: 1, finishedAt: null }
    expect(parseTourState(JSON.stringify(valid))).toEqual(valid)
  })
})
