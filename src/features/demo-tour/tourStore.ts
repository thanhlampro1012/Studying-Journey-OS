/** Store của Recruiter Tour (Zustand): giữ trạng thái + ghi localStorage mỗi khi thật sự thay đổi. */
import { create } from 'zustand'
import {
  TOUR_STORAGE_KEY,
  applySignal,
  dismissTour,
  parseTourState,
  restartTour,
  startTour,
  type TourSignal,
  type TourState,
} from './lib/tour'

function load(): TourState {
  try {
    return parseTourState(localStorage.getItem(TOUR_STORAGE_KEY))
  } catch {
    return parseTourState(null) // localStorage bị chặn
  }
}

function save(state: TourState) {
  try {
    localStorage.setItem(TOUR_STORAGE_KEY, JSON.stringify(state))
  } catch {
    /* vẫn chạy được trong phiên hiện tại */
  }
}

interface TourStore {
  tour: TourState
  signal: (s: TourSignal) => void
  start: () => void
  restart: () => void
  dismiss: () => void
}

export const useTourStore = create<TourStore>((set, get) => {
  const update = (next: TourState) => {
    if (next === get().tour) return // không đổi -> không ghi, không re-render
    save(next)
    set({ tour: next })
  }
  return {
    tour: load(),
    signal: (s) => update(applySignal(get().tour, s, Date.now())),
    start: () => update(startTour(get().tour, Date.now())),
    restart: () => update(restartTour(Date.now())),
    dismiss: () => update(dismissTour(get().tour)),
  }
})
