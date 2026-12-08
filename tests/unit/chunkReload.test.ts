import { describe, expect, it, vi } from 'vitest'
import { isChunkLoadError, reloadOnce } from '@/lib/chunkReload'

function memoryStorage() {
  const map = new Map<string, string>()
  return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v) }
}

describe('isChunkLoadError', () => {
  it('nhận ra lỗi tải module động của Chrome, Firefox, Safari và preload CSS', () => {
    expect(isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: https://x/assets/a-1.js'))).toBe(true)
    expect(isChunkLoadError(new TypeError('error loading dynamically imported module: https://x/a.js'))).toBe(true)
    expect(isChunkLoadError(new TypeError('Importing a module script failed.'))).toBe(true)
    expect(isChunkLoadError(new Error('Unable to preload CSS for /assets/a.css'))).toBe(true)
  })

  it('không nhầm lỗi thường là lỗi lệch phiên bản', () => {
    expect(isChunkLoadError(new Error('Cannot read properties of undefined'))).toBe(false)
    expect(isChunkLoadError(null)).toBe(false)
  })
})

describe('reloadOnce', () => {
  it('tải lại lần đầu, lần thứ hai trong 15 giây thì không (tránh vòng lặp)', () => {
    const storage = memoryStorage()
    const reload = vi.fn()
    let t = 1_000_000
    const deps = { storage, now: () => t, reload }
    expect(reloadOnce(deps)).toBe(true)
    t += 5_000
    expect(reloadOnce(deps)).toBe(false)
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('qua 15 giây (bản deploy mới tiếp theo) thì được tải lại tiếp', () => {
    const storage = memoryStorage()
    const reload = vi.fn()
    let t = 1_000_000
    const deps = { storage, now: () => t, reload }
    reloadOnce(deps)
    t += 20_000
    expect(reloadOnce(deps)).toBe(true)
    expect(reload).toHaveBeenCalledTimes(2)
  })

  it('sessionStorage bị chặn thì không tự tải lại', () => {
    const reload = vi.fn()
    const storage = { getItem: () => { throw new Error('blocked') }, setItem: () => undefined }
    expect(reloadOnce({ storage, now: () => 0, reload })).toBe(false)
    expect(reload).not.toHaveBeenCalled()
  })
})
