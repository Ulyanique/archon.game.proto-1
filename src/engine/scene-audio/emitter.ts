import type { SoundKind, SoundShape, Vec3 } from '../scene/types'

export const SOUND_NAMES: Record<SoundKind, string> = { fire: 'Костёр', generator: 'Генератор', drip: 'Капли', wind: 'Сквозняк', radio: 'Радиопомехи', water: 'Вода', insects: 'Цикады', hum: 'Гул ламп', machine: 'Вентиляция' }

/** Источник звука в мире: синтез слоёв и бинауральное положение. */
export class SoundEmitter {
  private readonly panner: PannerNode
  private readonly gain: GainNode
  private readonly bus: GainNode
  private readonly sources: AudioScheduledSourceNode[] = []
  private timer: ReturnType<typeof setTimeout> | null = null
  private enabled = true

  constructor(private readonly context: AudioContext, destination: AudioNode, private readonly noise: AudioBuffer, private readonly shape: SoundShape) {
    this.panner = context.createPanner()
    this.panner.panningModel = 'HRTF'
    this.panner.distanceModel = 'inverse'
    this.panner.refDistance = Math.max(0.5, shape.radius * 0.12)
    this.panner.maxDistance = shape.radius
    this.panner.rolloffFactor = 1.4
    this.gain = context.createGain()
    this.gain.gain.value = 0
    this.bus = context.createGain()
    this.bus.connect(this.gain).connect(this.panner).connect(destination)
    this.build(shape.type)
    this.setEnabled(shape.enabled)
  }
  move([x, y, z]: Vec3) { const t = this.context.currentTime; this.panner.positionX.setTargetAtTime(x, t, 0.03); this.panner.positionY.setTargetAtTime(y, t, 0.03); this.panner.positionZ.setTargetAtTime(z, t, 0.03) }
  setEnabled(on: boolean) { this.enabled = on; this.gain.gain.setTargetAtTime(on ? this.shape.volume : 0, this.context.currentTime, 0.25) }

  private band(type: BiquadFilterType, frequency: number, q: number, level: number, sway?: [rate: number, depth: number]) {
    const c = this.context, source = c.createBufferSource(), filter = c.createBiquadFilter(), gain = c.createGain()
    source.buffer = this.noise; source.loop = true; source.playbackRate.value = 0.9 + Math.random() * 0.2
    filter.type = type; filter.frequency.value = frequency; filter.Q.value = q; gain.gain.value = level
    source.connect(filter).connect(gain).connect(this.bus); source.start(0, Math.random() * this.noise.duration); this.sources.push(source)
    if (sway) { const lfo = c.createOscillator(), depth = c.createGain(); lfo.frequency.value = sway[0]; depth.gain.value = sway[1]; lfo.connect(depth).connect(filter.frequency); lfo.start(); this.sources.push(lfo) }
  }
  private hum(frequency: number, level: number, type: OscillatorType = 'sine', cutoff = 2000) {
    const c = this.context, oscillator = c.createOscillator(), filter = c.createBiquadFilter(), gain = c.createGain()
    oscillator.type = type; oscillator.frequency.value = frequency; oscillator.detune.value = Math.random() * 8 - 4
    filter.type = 'lowpass'; filter.frequency.value = cutoff; gain.gain.value = level
    oscillator.connect(filter).connect(gain).connect(this.bus); oscillator.start(); this.sources.push(oscillator)
  }
  private burst(frequency: number, end: number, duration: number, level: number, tonal: boolean) {
    const c = this.context, t = c.currentTime + 0.01, gain = c.createGain()
    gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(level, t + 0.003); gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    gain.connect(this.bus)
    if (tonal) { const o = c.createOscillator(); o.frequency.setValueAtTime(frequency, t); o.frequency.exponentialRampToValueAtTime(end, t + duration); o.connect(gain); o.start(t); o.stop(t + duration + 0.02) }
    else { const s = c.createBufferSource(), f = c.createBiquadFilter(); s.buffer = this.noise; f.type = 'bandpass'; f.frequency.value = frequency; f.Q.value = 3; s.connect(f).connect(gain); s.start(t, Math.random() * 3, duration + 0.02) }
  }
  private repeat(min: number, max: number, act: () => void) {
    const next = () => { this.timer = setTimeout(() => { if (this.enabled && this.context.state === 'running') act(); next() }, (min + Math.random() * (max - min)) * 1000) }
    next()
  }
  private build(type: SoundKind) {
    switch (type) {
      case 'fire': this.band('lowpass', 210, 0.4, 0.7, [0.7, 60]); this.band('bandpass', 900, 0.5, 0.18, [1.9, 300]); this.repeat(0.03, 0.4, () => this.burst(1400 + Math.random() * 3200, 900, 0.015 + Math.random() * 0.03, 0.25 + Math.random() * 0.8, false)); break
      case 'generator': this.hum(49, 0.32, 'sawtooth', 260); this.hum(98.6, 0.16, 'square', 420); this.hum(24.6, 0.4); this.band('bandpass', 620, 0.8, 0.2, [12.3, 180]); break
      case 'drip': this.band('lowpass', 160, 0.4, 0.08); this.repeat(0.8, 4.2, () => { const f = 900 + Math.random() * 900; this.burst(f, f * 1.7, 0.09, 0.55, true); this.burst(2600, 2000, 0.02, 0.2, false) }); break
      case 'wind': this.band('bandpass', 340, 1.1, 0.75, [0.13, 170]); this.band('bandpass', 780, 5, 0.12, [0.21, 260]); break
      case 'radio': this.band('bandpass', 1900, 0.9, 0.22, [0.37, 700]); this.hum(1210, 0.012); this.repeat(0.5, 3, () => this.burst(500 + Math.random() * 1500, 400 + Math.random() * 900, 0.12 + Math.random() * 0.2, 0.05, true)); break
      case 'water': this.band('lowpass', 480, 0.4, 0.4, [0.23, 120]); this.band('bandpass', 1700, 0.6, 0.25, [0.9, 500]); this.repeat(0.05, 0.3, () => { const f = 380 + Math.random() * 700; this.burst(f, f * 1.5, 0.05, 0.09, true) }); break
      case 'insects': this.band('bandpass', 4700, 14, 0.12); this.repeat(0.25, 1.5, () => { for (let i = 0; i < 3; i++) setTimeout(() => this.burst(4300 + Math.random() * 160, 4300, 0.04, 0.12, true), i * 55) }); break
      case 'hum': this.hum(100, 0.2, 'sawtooth', 320); this.hum(200.4, 0.09); this.hum(300.7, 0.05); break
      case 'machine': this.band('lowpass', 260, 0.7, 0.6, [0.31, 24]); this.hum(58, 0.24); this.hum(117.3, 0.09, 'triangle'); this.band('bandpass', 1200, 0.7, 0.07); break
    }
  }
  dispose() {
    if (this.timer) clearTimeout(this.timer)
    for (const source of this.sources) source.stop()
    this.panner.disconnect()
  }
}
