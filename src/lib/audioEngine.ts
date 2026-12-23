/**
 * Web Audio DSP Engine — tổng hợp âm thanh tập trung bằng toán học, 0 file mp3.
 *
 * TẠI SAO là singleton ngoài React: AudioContext và các node phải sống độc lập với vòng đời
 * component. Chuyển trang, đổi chế độ Guest/Cloud hay remount AppShell đều không chạm tới
 * engine này -> âm thanh không bao giờ bị ngắt (Focus Dock "bất tử").
 *
 * Đồ thị:  [layer sources] -> layerGain -> master -> destination
 *  - binaural: 2 Oscillator sin, pan trái/phải, lệch nhau beatHz
 *  - brown/pink: AudioBuffer lặp liền mạch (makeSeamlessLoop)
 *  - rain: nhiễu trắng -> highpass 500Hz -> lowpass 7kHz, biên độ "thở" bởi LFO 0.15Hz
 */
import type { AudioMix } from '@/types/domain'
import { binauralFrequencies, brownNoise, makeSeamlessLoop, pinkNoise, whiteNoise } from './audio/noise'

/** Mọi thay đổi âm lượng đều ramp 80ms -> không bao giờ phát tiếng "tách" vào tai nghe. */
export const RAMP_SECONDS = 0.08
const BUFFER_SECONDS = 8
const LOOP_FADE_SECONDS = 0.25

type LayerId = 'binaural' | 'brown' | 'pink' | 'rain'

interface Layer {
  gain: GainNode
  sources: AudioScheduledSourceNode[]
  rightOsc?: OscillatorNode
}

function rampTo(param: AudioParam, target: number, ctx: AudioContext): void {
  const now = ctx.currentTime
  param.cancelScheduledValues(now)
  param.setValueAtTime(param.value, now)
  param.linearRampToValueAtTime(target, now + RAMP_SECONDS)
}

class AudioEngine {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private readonly layers = new Map<LayerId, Layer>()
  private masterVolume = 0.8

  get isSupported(): boolean {
    return typeof window !== 'undefined' && 'AudioContext' in window
  }

  /** Phải gọi từ một thao tác người dùng (click/phím) — chính sách autoplay của trình duyệt. */
  private async ensureContext(): Promise<AudioContext> {
    if (!this.ctx) {
      this.ctx = new AudioContext({ latencyHint: 'playback' })
      this.master = this.ctx.createGain()
      this.master.gain.value = 0
      this.master.connect(this.ctx.destination)
    }
    if (this.ctx.state === 'suspended') await this.ctx.resume()
    return this.ctx
  }

  /** Áp dụng cả bộ trộn: bật lớp nào có gain > 0, ramp mọi lớp tới mức mới. */
  async play(mix: AudioMix): Promise<void> {
    const ctx = await this.ensureContext()
    const targets: Record<LayerId, number> = {
      binaural: mix.binauralGain,
      brown: mix.brownNoiseGain,
      pink: mix.pinkNoiseGain,
      rain: mix.rainGain,
    }
    for (const [id, gain] of Object.entries(targets) as [LayerId, number][]) {
      if (gain > 0 && !this.layers.has(id)) this.layers.set(id, this.createLayer(id, ctx, mix.binauralHz))
      const layer = this.layers.get(id)
      if (layer) rampTo(layer.gain.gain, gain, ctx)
    }
    const right = this.layers.get('binaural')?.rightOsc
    if (right) rampTo(right.frequency, binauralFrequencies(mix.binauralHz).right, ctx)
    if (this.master) rampTo(this.master.gain, this.masterVolume, ctx)
  }

  setMasterVolume(volume: number): void {
    this.masterVolume = Math.min(1, Math.max(0, volume))
    if (this.ctx && this.master && this.ctx.state === 'running') {
      rampTo(this.master.gain, this.masterVolume, this.ctx)
    }
  }

  /** Fade out mượt rồi tạm dừng AudioContext (giải phóng CPU, giữ nguyên các node để bật lại nhanh). */
  async pause(): Promise<void> {
    const { ctx, master } = this
    if (!ctx || !master || ctx.state !== 'running') return
    rampTo(master.gain, 0, ctx)
    await new Promise((resolve) => setTimeout(resolve, RAMP_SECONDS * 1000 + 20))
    await ctx.suspend()
  }

  /**
   * Tiếng chuông báo hết phiên: 2 nốt sin (A5 -> E6) với envelope tắt dần, đi thẳng ra loa
   * (bỏ qua master) để vẫn nghe được khi tắt nhạc nền. Trình duyệt cho phép vì người dùng đã
   * tương tác với trang (bấm Start) trước đó.
   */
  chime(): void {
    if (!this.isSupported) return
    void this.ensureContext()
      .then((ctx) => {
        const t0 = ctx.currentTime
        ;[880, 1318.5].forEach((frequency, i) => {
          const start = t0 + i * 0.18
          const osc = new OscillatorNode(ctx, { type: 'sine', frequency })
          const env = new GainNode(ctx, { gain: 0 })
          env.gain.setValueAtTime(0, start)
          env.gain.linearRampToValueAtTime(0.25, start + 0.02)
          env.gain.exponentialRampToValueAtTime(0.0001, start + 1.2)
          osc.connect(env).connect(ctx.destination)
          osc.start(start)
          osc.stop(start + 1.25)
        })
      })
      .catch(() => {
        /* autoplay bị chặn: bỏ qua chuông, không ảnh hưởng việc ghi phiên */
      })
  }

  private createLayer(id: LayerId, ctx: AudioContext, beatHz: number): Layer {
    const gain = ctx.createGain()
    gain.gain.value = 0
    gain.connect(this.master ?? ctx.destination)

    if (id === 'binaural') return this.createBinaural(ctx, gain, beatHz)

    const length = Math.floor(ctx.sampleRate * BUFFER_SECONDS)
    const fade = Math.floor(ctx.sampleRate * LOOP_FADE_SECONDS)
    const raw = id === 'brown' ? brownNoise(length) : id === 'pink' ? pinkNoise(length) : whiteNoise(length)
    const source = ctx.createBufferSource()
    source.buffer = this.toBuffer(ctx, makeSeamlessLoop(raw, fade))
    source.loop = true

    if (id !== 'rain') {
      source.connect(gain)
      source.start()
      return { gain, sources: [source] }
    }

    // Mưa: cắt bass và treble của nhiễu trắng, thêm LFO chậm cho cảm giác mưa lúc nặng lúc nhẹ
    const highpass = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 500 })
    const lowpass = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 7000 })
    const swell = new GainNode(ctx, { gain: 0.85 })
    const lfo = new OscillatorNode(ctx, { frequency: 0.15 })
    const lfoDepth = new GainNode(ctx, { gain: 0.15 })
    lfo.connect(lfoDepth).connect(swell.gain)
    source.connect(highpass).connect(lowpass).connect(swell).connect(gain)
    source.start()
    lfo.start()
    return { gain, sources: [source, lfo] }
  }

  private createBinaural(ctx: AudioContext, gain: GainNode, beatHz: number): Layer {
    const { left, right } = binauralFrequencies(beatHz)
    const make = (frequency: number, pan: number) => {
      const osc = new OscillatorNode(ctx, { type: 'sine', frequency })
      osc.connect(new StereoPannerNode(ctx, { pan })).connect(gain)
      osc.start()
      return osc
    }
    const leftOsc = make(left, -1)
    const rightOsc = make(right, 1)
    return { gain, sources: [leftOsc, rightOsc], rightOsc }
  }

  private toBuffer(ctx: AudioContext, data: Float32Array): AudioBuffer {
    const buffer = ctx.createBuffer(2, data.length, ctx.sampleRate)
    // Cùng một buffer cho 2 kênh nghe "dính" giữa đầu; lệch pha kênh phải nửa buffer cho rộng hơn
    const half = Math.floor(data.length / 2)
    const shifted = new Float32Array(data.length)
    shifted.set(data.subarray(half))
    shifted.set(data.subarray(0, half), data.length - half)
    buffer.copyToChannel(data as Float32Array<ArrayBuffer>, 0)
    buffer.copyToChannel(shifted, 1)
    return buffer
  }
}

export const audioEngine = new AudioEngine()
