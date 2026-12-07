import { describe, expect, it } from 'vitest'
import { appIdFromClientId, parsePickerResult } from '@/features/drive/lib/googlePicker'
import { readGoogleApiKey } from '@/lib/env'

describe('Google Picker — phần thuần', () => {
  it('chọn một tệp (mọi loại) -> trả id, tên, MIME, dung lượng', () => {
    const data = { action: 'picked', docs: [{ id: 'f1', name: 'Chuong3.pdf', mimeType: 'application/pdf', sizeBytes: 2048 }] }
    expect(parsePickerResult(data)).toEqual({ id: 'f1', name: 'Chuong3.pdf', mimeType: 'application/pdf', sizeBytes: 2048 })
    const slides = { action: 'picked', docs: [{ id: 'g', name: 'Bài giảng', mimeType: 'application/vnd.google-apps.presentation' }] }
    expect(parsePickerResult(slides)).toMatchObject({ id: 'g', mimeType: 'application/vnd.google-apps.presentation', sizeBytes: null })
  })

  it('bấm Hủy / chọn folder / dữ liệu lạ -> null', () => {
    expect(parsePickerResult({ action: 'cancel' })).toBeNull()
    expect(parsePickerResult({ action: 'picked', docs: [{ id: 'd', name: 'CP14', mimeType: 'application/vnd.google-apps.folder' }] })).toBeNull()
    expect(parsePickerResult({ action: 'picked', docs: [] })).toBeNull()
    expect(parsePickerResult('rác')).toBeNull()
  })

  it('appId = số dự án ở đầu Client ID', () => {
    expect(appIdFromClientId('123456789012-abc.apps.googleusercontent.com')).toBe('123456789012')
    expect(appIdFromClientId('abc.apps.googleusercontent.com')).toBeNull()
  })

  it('API key: chỉ nhận đúng định dạng AIza..., còn lại tắt nút', () => {
    expect(readGoogleApiKey({ VITE_GOOGLE_API_KEY: `AIza${'x'.repeat(35)}` })).toBe(`AIza${'x'.repeat(35)}`)
    expect(readGoogleApiKey({ VITE_GOOGLE_API_KEY: '' })).toBeNull()
    expect(readGoogleApiKey({})).toBeNull()
  })
})
