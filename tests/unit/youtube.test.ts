import { describe, expect, it } from 'vitest'
import {
  YOUTUBE_ORIGIN,
  embedUrl,
  parsePlayerMessage,
  parseYouTubeInput,
  playerCommand,
  playerErrorText,
  toYouTubeVolume,
} from '@/features/focus-studio/lib/youtube'

const V = 'jfKfPfyJRdk'
const L = 'PLOzDu-MXXLliO9fBNZOQTBDddoA3FzZUo'

describe('parseYouTubeInput', () => {
  it.each([
    [`https://www.youtube.com/watch?v=${V}`, { videoId: V, listId: null }],
    [`https://youtu.be/${V}?si=abc`, { videoId: V, listId: null }],
    [`youtube.com/shorts/${V}`, { videoId: V, listId: null }],
    [`https://m.youtube.com/live/${V}`, { videoId: V, listId: null }],
    [`https://www.youtube.com/embed/${V}`, { videoId: V, listId: null }],
    [`https://www.youtube.com/playlist?list=${L}`, { videoId: null, listId: L }],
    [`https://music.youtube.com/watch?v=${V}&list=${L}`, { videoId: V, listId: L }],
    [V, { videoId: V, listId: null }],
    [L, { videoId: null, listId: L }],
  ])('%s', (input, expected) => {
    expect(parseYouTubeInput(input)).toEqual(expected)
  })

  it.each(['', 'hello world', 'https://vimeo.com/123', `https://evil.com/watch?v=${V}`, 'https://www.youtube.com/@channel', 'javascript:alert(1)', 'https://www.youtube.com/watch?v=short'])(
    'từ chối: %s',
    (input) => {
      expect(parseYouTubeInput(input)).toBeNull()
    },
  )
})

describe('embedUrl', () => {
  const origin = 'https://app.example'

  it('video lẻ: nocookie, bật JS API, lặp lại bằng playlist=<chính video>', () => {
    const url = new URL(embedUrl({ videoId: V, listId: null }, origin, true))
    expect(url.origin).toBe(YOUTUBE_ORIGIN)
    expect(url.pathname).toBe(`/embed/${V}`)
    expect(Object.fromEntries(url.searchParams)).toMatchObject({ enablejsapi: '1', origin, autoplay: '1', loop: '1', playlist: V })
  })

  it('playlist: /embed/videoseries?list=…, không tự phát khi đang tắt tiếng', () => {
    const url = new URL(embedUrl({ videoId: null, listId: L }, origin, false))
    expect(url.pathname).toBe('/embed/videoseries')
    expect(url.searchParams.get('list')).toBe(L)
    expect(url.searchParams.get('autoplay')).toBe('0')
    expect(url.searchParams.has('loop')).toBe(false)
  })
})

describe('giao tiếp với player', () => {
  it('lệnh đúng giao thức widget', () => {
    expect(JSON.parse(playerCommand('setVolume', [40]))).toEqual({ event: 'command', func: 'setVolume', args: [40], channel: 'widget' })
  })

  it('đọc onReady / onError, bỏ qua dữ liệu lạ', () => {
    expect(parsePlayerMessage(JSON.stringify({ event: 'onReady' }))).toEqual({ kind: 'ready' })
    expect(parsePlayerMessage(JSON.stringify({ event: 'onError', info: 150 }))).toEqual({ kind: 'error', code: 150 })
    expect(parsePlayerMessage(JSON.stringify({ event: 'infoDelivery', info: {} }))).toBeNull()
    expect(parsePlayerMessage('not json')).toBeNull()
    expect(parsePlayerMessage({ event: 'onReady' })).toBeNull() // YouTube luôn gửi chuỗi
  })

  it('mã lỗi dễ hiểu + âm lượng 0–100', () => {
    expect(playerErrorText(150)).toContain('không cho phát video này ở trang khác')
    expect(toYouTubeVolume(0.456)).toBe(46)
    expect(toYouTubeVolume(2)).toBe(100)
  })
})
