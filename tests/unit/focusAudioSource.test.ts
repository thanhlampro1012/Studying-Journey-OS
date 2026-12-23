import { beforeEach, describe, expect, it, vi } from 'vitest'
import { audioEngine } from '@/lib/audioEngine'
import { mergePersisted } from '@/features/focus-studio/focusPersistence'
import { STARTER_YOUTUBE } from '@/features/focus-studio/lib/youtube'
import { SOUND_SCENES, matchScene } from '@/features/focus-studio/presets'

const memory = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, v),
  removeItem: (k: string) => void memory.delete(k),
})

const { useFocusStore, activeYouTube } = await import('@/features/focus-studio/focusStore')
const item = (id: string) => ({ id, title: id, videoId: 'jfKfPfyJRdk', listId: null })

beforeEach(() => {
  vi.restoreAllMocks()
  vi.spyOn(audioEngine, 'play').mockResolvedValue()
  vi.spyOn(audioEngine, 'pause').mockResolvedValue()
  useFocusStore.setState({ audioOn: false, youtubeShown: false, audioSource: 'mix', youtubeList: STARTER_YOUTUBE, youtubeActiveId: null })
})

describe('Nguồn âm thanh: bộ trộn ↔ YouTube', () => {
  it('nguồn YouTube: bật tai nghe -> hiện trình phát, KHÔNG phát bộ trộn', () => {
    const s = useFocusStore.getState()
    s.addYouTube(item('a'))
    s.setAudioSource('youtube')
    s.setAudioOn(true)
    expect(useFocusStore.getState()).toMatchObject({ audioOn: true, youtubeShown: true })
    expect(audioEngine.play).not.toHaveBeenCalled()
  })

  it('tạm dừng giữ trình phát (phát tiếp đúng chỗ); nút X mới gỡ hẳn', () => {
    const s = useFocusStore.getState()
    s.addYouTube(item('a'))
    s.setAudioSource('youtube')
    s.setAudioOn(true)
    s.setAudioOn(false)
    expect(useFocusStore.getState()).toMatchObject({ audioOn: false, youtubeShown: true })
    s.closeYouTube()
    expect(useFocusStore.getState()).toMatchObject({ audioOn: false, youtubeShown: false })
  })

  it('đang phát mà đổi sang bộ trộn -> gỡ YouTube, phát mưa/sóng não; đổi lại -> dừng bộ trộn', () => {
    const s = useFocusStore.getState()
    s.addYouTube(item('a'))
    s.setAudioSource('youtube')
    s.setAudioOn(true)
    s.setAudioSource('mix')
    expect(useFocusStore.getState().youtubeShown).toBe(false)
    expect(audioEngine.play).toHaveBeenCalledTimes(1)
    s.setAudioSource('youtube')
    expect(useFocusStore.getState().youtubeShown).toBe(true)
    expect(audioEngine.pause).toHaveBeenCalled()
  })

  it('đổi bộ trộn khi đang nghe YouTube không làm bộ trộn kêu chồng lên', () => {
    const s = useFocusStore.getState()
    s.addYouTube(item('a'))
    s.setAudioSource('youtube')
    s.setAudioOn(true)
    s.setMix({ rainGain: 0.6 })
    expect(audioEngine.play).not.toHaveBeenCalled()
  })

  it('thêm -> chọn mục mới; xóa mục đang chọn -> chọn mục đầu; xóa hết khi đang phát -> về bộ trộn', () => {
    const s = useFocusStore.getState()
    s.addYouTube(item('a'))
    s.addYouTube(item('b'))
    expect(activeYouTube(useFocusStore.getState())?.id).toBe('b')
    s.removeYouTube('b')
    expect(activeYouTube(useFocusStore.getState())?.id).toBe('a')

    s.setAudioSource('youtube')
    s.setAudioOn(true)
    s.removeYouTube('a')
    expect(useFocusStore.getState()).toMatchObject({ youtubeList: [], audioOn: true, youtubeShown: false })
    expect(audioEngine.play).toHaveBeenCalledTimes(1)
  })

  it('chọn YouTube nhưng danh sách trống: tai nghe vẫn ra tiếng (bộ trộn); thêm mục đầu -> chuyển sang YouTube', () => {
    const s = useFocusStore.getState()
    s.setAudioSource('youtube')
    s.setAudioOn(true)
    expect(audioEngine.play).toHaveBeenCalledTimes(1)
    expect(useFocusStore.getState().youtubeShown).toBe(false)
    s.addYouTube(item('a'))
    expect(useFocusStore.getState().youtubeShown).toBe(true)
    expect(audioEngine.pause).toHaveBeenCalled()
  })
})

describe('Lưu trữ tương thích ngược', () => {
  const old = {
    timer: { status: 'idle' },
    config: { mode: 'pomodoro', focusMinutes: 50, breakMinutes: 10 },
    mix: { binauralHz: 16, binauralGain: 0, brownNoiseGain: 0.3, pinkNoiseGain: 0, rainGain: 0, cicadaGain: 0 },
    masterVolume: 0.5,
    activePresetId: null,
    activePresetName: null,
    subjectId: null,
    zenMode: false,
    pendingLog: null,
  }

  it('dữ liệu bản cũ (chưa có trường YouTube) vẫn đọc được, nhận mặc định', () => {
    const merged = mergePersisted(old, useFocusStore.getState())
    expect(merged).toMatchObject({ masterVolume: 0.5, audioSource: 'mix', youtubeList: STARTER_YOUTUBE })
  })

  it('danh sách YouTube hỏng chỉ reset danh sách, KHÔNG mất cấu hình đồng hồ', () => {
    const good = [item('keep')]
    expect(mergePersisted({ ...old, youtubeList: good }, useFocusStore.getState()).youtubeList).toEqual(good)
    const merged = mergePersisted({ ...old, audioSource: 'radio', youtubeList: [{ id: 'x', title: '', videoId: 'bad' }] }, useFocusStore.getState())
    expect(merged.config.focusMinutes).toBe(50)
    expect(merged.audioSource).toBe('mix')
    expect(merged.youtubeList).toEqual(STARTER_YOUTUBE)
  })
})

describe('Cảnh âm thanh chọn nhanh', () => {
  it('mỗi cảnh nhận ra chính nó; bộ trộn tự chỉnh thì không khớp cảnh nào', () => {
    for (const sc of SOUND_SCENES) expect(matchScene({ binauralHz: 10, ...sc.gains })).toBe(sc.id)
    expect(matchScene({ binauralHz: 10, binauralGain: 0.33, brownNoiseGain: 0, pinkNoiseGain: 0, rainGain: 0, cicadaGain: 0 })).toBeNull()
  })
})
