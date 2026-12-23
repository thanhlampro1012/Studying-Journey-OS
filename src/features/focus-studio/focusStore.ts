/**
 * Focus Dock state (Zustand) — module-level, sống ngoài cây React nên không bao giờ bị
 * reset khi chuyển trang. Mỗi không gian có bản lưu riêng. Logic thời gian nằm ở `lib/timer.ts`
 * (hàm thuần); store chỉ điều phối: gọi hàm thuần + phát hiệu ứng phụ (âm thanh).
 *
 * Realtime Pomodoro (Cloud Mode): thao tác của người dùng được phát qua `broadcaster` (do
 * `realtime/focusRealtime.ts` gắn vào); trạng thái từ thiết bị khác vào qua `applyRemote`.
 * Guest Mode không gắn broadcaster -> mọi thứ chạy như cũ.
 */
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { audioEngine } from '@/lib/audioEngine'
import { getDeviceId } from '@/lib/deviceId'
import type { AudioMix, StudyPreset } from '@/types/domain'
import {
  IDLE,
  finishTimer,
  focusedMinutes,
  pauseTimer,
  resumeTimer,
  startTimer,
  tickTimer,
  type TimerState,
} from './lib/timer'
import { localizeTimer, nextRev, shouldApply, type FocusSyncMessage } from './lib/focusSync'
import { mergeFocusTab, mergePersisted, type FinishedSession, type FocusConfig, type PersistedFocus } from './focusPersistence'
import { MAX_YOUTUBE_ITEMS, STARTER_YOUTUBE, type YouTubeItem } from './lib/youtube'
import { SILENT_MIX } from './presets'

export interface FocusState extends PersistedFocus {
  /** Âm thanh đang phát — không lưu lại vì trình duyệt yêu cầu thao tác người dùng để phát tiếng. */
  audioOn: boolean
  /** Trình phát YouTube đang hiện (giữ lại khi tạm dừng để phát tiếp đúng chỗ; nút X mới gỡ hẳn). */
  youtubeShown: boolean
  start: () => void
  pause: () => void
  resume: () => void
  /** Kết thúc phiên focus sớm (hoặc chốt Flowtime) -> mở Micro-Log. */
  finish: () => void
  /** Hủy phiên, không ghi nhật ký. */
  cancel: () => void
  startBreak: () => void
  tick: (now: number) => void
  applyPreset: (preset: StudyPreset) => void
  setConfig: (patch: Partial<FocusConfig>) => void
  setMix: (patch: Partial<AudioMix>) => void
  setAudioOn: (on: boolean) => void
  setMasterVolume: (volume: number) => void
  setAudioSource: (source: AudioSource) => void
  addYouTube: (item: YouTubeItem) => void
  removeYouTube: (id: string) => void
  selectYouTube: (id: string) => void
  closeYouTube: () => void
  setSubject: (subjectId: string | null) => void
  setZenMode: (on: boolean) => void
  clearPendingLog: () => void
  /** Nhận trạng thái đồng hồ từ thiết bị khác (đã validate Zod ở tầng Realtime). */
  applyRemote: (msg: FocusSyncMessage, receivedAt: number) => void
}

const DEFAULTS: PersistedFocus = {
  timer: IDLE,
  config: { mode: 'pomodoro', focusMinutes: 25, breakMinutes: 5 },
  mix: SILENT_MIX,
  masterVolume: 0.8,
  activePresetId: null,
  activePresetName: null,
  subjectId: null,
  zenMode: false,
  pendingLog: null,
  owner: null,
  rev: 0,
  audioSource: 'mix',
  youtubeList: STARTER_YOUTUBE,
  youtubeActiveId: null,
}

export type AudioSource = PersistedFocus['audioSource']

/** Mục YouTube đang chọn (id không còn trong danh sách -> mục đầu tiên). */
export function activeYouTube(s: Pick<PersistedFocus, 'youtubeList' | 'youtubeActiveId'>): YouTubeItem | null {
  return s.youtubeList.find((x) => x.id === s.youtubeActiveId) ?? s.youtubeList[0] ?? null
}

/** YouTube chỉ "có hiệu lực" khi có ít nhất 1 mục; danh sách trống -> dùng bộ trộn, để nút tai nghe luôn ra tiếng. */
export const usesYouTube = (s: Pick<PersistedFocus, 'audioSource' | 'youtubeList'>) => s.audioSource === 'youtube' && s.youtubeList.length > 0

/** Phiên focus ngắn hơn 1 phút không đáng ghi nhật ký (bấm nhầm, thử nút). */
export const MIN_LOGGED_MINUTES = 1

type Broadcaster = (msg: FocusSyncMessage) => void
let broadcaster: Broadcaster | null = null

/** Realtime gắn (hoặc gỡ, khi đăng xuất / về Guest) hàm phát trạng thái. */
export function setFocusBroadcaster(fn: Broadcaster | null): void {
  broadcaster = fn
}

/** Trạng thái hiện tại dạng tin nhắn, KHÔNG tăng rev (trả lời máy mới vào hỏi "đang chạy gì?"). */
export function focusSnapshot(state: PersistedFocus, now: number): FocusSyncMessage {
  return {
    deviceId: getDeviceId(),
    owner: state.owner,
    rev: state.rev,
    sentAt: now,
    timer: state.timer,
    config: state.config,
    subjectId: state.subjectId,
    presetName: state.activePresetName,
  }
}

/** Phiên do máy này bấm Start (hoặc dữ liệu cũ chưa có owner) -> máy này ghi nhật ký. */
const ownedHere = (owner: string | null) => owner === null || owner === getDeviceId()

// rehydrate đọc localStorage đồng bộ và không ghi ngược lại, tránh hai tab phát sự kiện qua lại.
let syncingTab = false
export function syncFocusTab(): void {
  if (!useFocusStore.persist) return
  syncingTab = true
  try {
    void useFocusStore.persist.rehydrate()
  } finally {
    syncingTab = false
  }
}

export const useFocusStore = create<FocusState>()(
  persist(
    (set, get) => {
      /** Sau một thao tác của NGƯỜI DÙNG: tăng rev rồi báo các thiết bị khác. */
      const publish = () => {
        const now = Date.now()
        set({ rev: nextRev(get().rev, now) })
        broadcaster?.(focusSnapshot(get(), now))
      }

      /** Chuyển sang trạng thái kết thúc + xử lý theo pha (focus -> Micro-Log, break -> về idle). */
      const settle = (finished: TimerState, now: number) => {
        if (finished.status !== 'finished') return
        audioEngine.chime(finished.phase)
        const s = get()
        // Nghỉ xong, hoặc phiên của thiết bị khác: chỉ về idle. Máy bấm Start mới ghi nhật ký -> không ghi trùng.
        if (finished.phase === 'break' || !ownedHere(s.owner)) {
          set({ timer: IDLE })
          return
        }
        const actualMinutes = focusedMinutes(finished, now)
        const pendingLog: FinishedSession | null =
          actualMinutes < MIN_LOGGED_MINUTES
            ? null
            : {
                sessionId: finished.sessionId,
                mode: finished.mode,
                presetName: s.activePresetName,
                subjectId: s.subjectId,
                plannedMinutes: Math.round(finished.plannedMs / 60_000),
                actualMinutes,
                audioMix: s.audioOn && !usesYouTube(s) ? s.mix : null,
                startedAt: finished.startedAt,
                endedAt: finished.endedAt,
              }
        set({ timer: pendingLog ? finished : IDLE, pendingLog })
      }

      return {
        ...DEFAULTS,
        audioOn: false,
        youtubeShown: false,

        start: () => {
          const { config, audioOn, mix } = get()
          const timer = startTimer({ mode: config.mode, minutes: config.focusMinutes, sessionId: crypto.randomUUID() }, Date.now())
          set({ timer, pendingLog: null, owner: getDeviceId() })
          if (audioOn && !usesYouTube(get())) void audioEngine.play(mix)
          publish()
        },
        pause: () => {
          set({ timer: pauseTimer(get().timer, Date.now()) })
          publish()
        },
        resume: () => {
          set({ timer: resumeTimer(get().timer, Date.now()) })
          publish()
        },
        finish: () => {
          const now = Date.now()
          const finished = finishTimer(get().timer, now)
          // Báo trạng thái "xong" trước khi settle đổi timer (máy chủ phiên ở nơi khác sẽ mở Micro-Log)
          set({ timer: finished })
          publish()
          settle(finished, now)
        },
        cancel: () => {
          set({ timer: IDLE, pendingLog: null })
          publish()
        },
        startBreak: () => {
          const { breakMinutes } = get().config
          set({ timer: startTimer({ mode: 'pomodoro', phase: 'break', minutes: breakMinutes }, Date.now()), owner: getDeviceId() })
          publish()
        },
        // Hết giờ tự nhiên: mỗi máy tự tính từ endTimestamp, không cần phát
        tick: (now) => {
          const { timer } = get()
          const next = tickTimer(timer, now)
          if (next === timer) return
          // Tab ngủ có thể thức dậy trước sự kiện storage báo đã hủy hoặc đã lưu ở tab khác.
          syncFocusTab()
          if (get().timer === timer) settle(next, now)
        },

        applyPreset: (preset) => {
          set({
            activePresetId: preset.id,
            activePresetName: preset.name,
            config: { mode: 'pomodoro', focusMinutes: preset.pomodoroMinutes, breakMinutes: preset.breakMinutes },
            mix: preset.audioMix,
            zenMode: preset.zenMode,
          })
          // Bấm preset là một thao tác người dùng -> được phép bật âm thanh luôn
          get().setAudioOn(true)
        },
        setConfig: (patch) => set({ config: { ...get().config, ...patch }, activePresetId: null, activePresetName: null }),
        setMix: (patch) => {
          const mix = { ...get().mix, ...patch }
          set({ mix })
          if (get().audioOn && !usesYouTube(get())) void audioEngine.play(mix)
        },
        // YouTube tự phát / dừng theo `audioOn` (xem YouTubePlayer); bộ trộn thì điều khiển audioEngine
        setAudioOn: (on) => {
          const youtube = usesYouTube(get())
          set(on && youtube ? { audioOn: on, youtubeShown: true } : { audioOn: on })
          if (on && !youtube) void audioEngine.play(get().mix)
          else void audioEngine.pause()
        },
        setAudioSource: (audioSource) => {
          set({ audioSource })
          const youtube = usesYouTube(get())
          set({ youtubeShown: youtube && get().audioOn })
          if (!get().audioOn) return
          if (youtube) void audioEngine.pause()
          else void audioEngine.play(get().mix)
        },
        addYouTube: (item) => {
          const list = get().youtubeList
          if (list.length >= MAX_YOUTUBE_ITEMS) return
          const wasYouTube = usesYouTube(get())
          set({ youtubeList: [...list, item], youtubeActiveId: item.id })
          // Mục đầu tiên khi đang chọn nguồn YouTube + đang phát bộ trộn dự phòng -> chuyển sang YouTube
          if (!wasYouTube && usesYouTube(get()) && get().audioOn) {
            set({ youtubeShown: true })
            void audioEngine.pause()
          }
        },
        removeYouTube: (id) => {
          const youtubeList = get().youtubeList.filter((x) => x.id !== id)
          const youtubeActiveId = get().youtubeActiveId === id ? (youtubeList[0]?.id ?? null) : get().youtubeActiveId
          const wasYouTube = usesYouTube(get())
          set({ youtubeList, youtubeActiveId })
          // Xóa hết nhạc khi đang nghe YouTube -> quay về bộ trộn (nút tai nghe vẫn "đang phát" thì phải có tiếng)
          if (wasYouTube && !usesYouTube(get())) {
            set({ youtubeShown: false })
            if (get().audioOn) void audioEngine.play(get().mix)
          }
        },
        selectYouTube: (youtubeActiveId) => set({ youtubeActiveId }),
        closeYouTube: () => set({ youtubeShown: false, audioOn: false }),
        setMasterVolume: (volume) => {
          set({ masterVolume: volume })
          audioEngine.setMasterVolume(volume)
        },
        setSubject: (subjectId) => set({ subjectId }),
        setZenMode: (zenMode) => set({ zenMode }),
        // Không phát: máy khác đã về idle; phát ở đây có thể hủy nhầm phiên mới vừa bắt đầu ở máy khác
        // Chỉ dọn đồng hồ nếu vẫn là phiên vừa xong (trong lúc điền Micro-Log, máy khác có thể đã bắt đầu phiên mới)
        clearPendingLog: () => set((s) => ({ pendingLog: null, timer: s.timer.status === 'finished' ? IDLE : s.timer })),

        applyRemote: (msg, receivedAt) => {
          const s = get()
          if (!shouldApply({ rev: s.rev, deviceId: getDeviceId() }, msg)) return
          const timer = localizeTimer(msg, receivedAt)
          set({
            rev: msg.rev,
            owner: msg.owner,
            config: msg.config,
            subjectId: msg.subjectId,
            activePresetName: msg.presetName,
            activePresetId: msg.presetName === s.activePresetName ? s.activePresetId : null,
          })
          // Âm thanh KHÔNG đổi theo máy khác: trình duyệt cần thao tác người dùng, và mỗi máy một loa
          if (timer.status === 'finished') settle(timer, receivedAt)
          else set({ timer })
        },
      }
    },
    {
      // Chờ xác định đúng không gian trước khi đọc phiên, kể cả lúc vừa tải lại trang.
      name: 'studyos.focusDock:welcome',
      skipHydration: true,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s): PersistedFocus => ({
        timer: s.timer,
        config: s.config,
        mix: s.mix,
        masterVolume: s.masterVolume,
        activePresetId: s.activePresetId,
        activePresetName: s.activePresetName,
        subjectId: s.subjectId,
        zenMode: s.zenMode,
        pendingLog: s.pendingLog,
        owner: s.owner,
        rev: s.rev,
        audioSource: s.audioSource,
        youtubeList: s.youtubeList,
        youtubeActiveId: s.youtubeActiveId,
      }),
      merge: (persisted, current) => syncingTab
        ? mergeFocusTab(persisted, current)
        : mergePersisted(persisted, { ...current, ...DEFAULTS, audioOn: false, youtubeShown: false }),
      onRehydrateStorage: () => (state, error) => {
        if (syncingTab) return
        if (error) useFocusStore.setState(useFocusStore.getInitialState())
        audioEngine.setMasterVolume(state?.masterVolume ?? DEFAULTS.masterVolume)
      },
    },
  ),
)

/** localStorage đọc đồng bộ. Chuyển key trước khi khôi phục để giữ nguyên phiên của tài khoản cũ. */
export function openFocusWorkspace(workspace: string) {
  const name = `studyos.focusDock:${workspace}`
  const storage = useFocusStore.persist
  if (storage?.getOptions().name === name) return
  if (useFocusStore.getState().audioOn) void audioEngine.pause()
  if (!storage) {
    useFocusStore.setState(useFocusStore.getInitialState())
    return
  }
  storage.setOptions({ name })
  void storage.rehydrate()
}
