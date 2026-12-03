import { describe, expect, it } from 'vitest'
import { nextPreference, parseThemePreference, resolveTheme } from '@/lib/theme'

describe('theme', () => {
  it('chỉ nhận 3 giá trị hợp lệ; còn lại (sửa tay, rỗng) -> theo hệ thống', () => {
    expect(parseThemePreference('dark')).toBe('dark')
    expect(parseThemePreference('light')).toBe('light')
    expect(parseThemePreference('system')).toBe('system')
    expect(parseThemePreference(null)).toBe('system')
    expect(parseThemePreference('"dark"')).toBe('system')
    expect(parseThemePreference('blue')).toBe('system')
  })

  it('"Theo hệ thống" dùng cài đặt của hệ điều hành; lựa chọn cụ thể thì bỏ qua hệ điều hành', () => {
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
  })

  it('nút chuyển nhanh xoay vòng Sáng -> Tối -> Hệ thống -> Sáng', () => {
    expect(nextPreference('light')).toBe('dark')
    expect(nextPreference('dark')).toBe('system')
    expect(nextPreference('system')).toBe('light')
  })
})
