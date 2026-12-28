import type { ScoreMood } from '../scene/types'
import { pinkNoise, roomImpulse } from './space'

interface Mood { root: number; chords: number[][]; scale: number[]; pad: number; pluck: number; low: number; bright: number; bar: number; tension: number }
/**
 * Собственные гармонии ARCHON: открытые квинты, секунды и медленный бас.
 * Ноты каждый раз складываются заново, поэтому дорожка не повторяется.
 */
export const MOODS: Record<Exclude<ScoreMood, 'none'>, Mood> = {
  wasteland: { root: 38, chords: [[0, 7, 14, 17], [-4, 3, 10, 19], [-2, 5, 12, 21], [-7, 0, 12, 16]], scale: [0, 2, 3, 7, 10, 12, 14], pad: 0.5, pluck: 0.34, low: 0.4, bright: 900, bar: 11, tension: 0 },
  shelter: { root: 41, chords: [[0, 7, 11, 16], [-3, 4, 7, 14], [-5, 2, 9, 16], [2, 5, 9, 14]], scale: [0, 2, 4, 7, 9, 11, 14], pad: 0.42, pluck: 0.5, low: 0.24, bright: 1300, bar: 9, tension: 0 },
  ruins: { root: 36, chords: [[0, 7, 13, 19], [-1, 6, 11, 18], [-5, 2, 8, 15], [-4, 3, 8, 14]], scale: [0, 1, 5, 7, 8, 12, 13], pad: 0.46, pluck: 0.22, low: 0.55, bright: 620, bar: 13, tension: 0.35 },
  threat: { root: 34, chords: [[0, 6, 7, 13], [1, 7, 8, 14], [0, 6, 11, 12], [-2, 5, 6, 13]], scale: [0, 1, 6, 7, 12, 13], pad: 0.4, pluck: 0.18, low: 0.75, bright: 780, bar: 6, tension: 1 },
}
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12)

/** Генеративный эмбиент. Работает от часов AudioContext, кадры игры на ритм не влияют. */
export class ScoreEngine {
  readonly output: GainNode
  private readonly tape: BiquadFilterNode
  private readonly wobble: DelayNode
  private readonly send: GainNode
  private readonly hiss: AudioBufferSourceNode
  private readonly hissGain: GainNode
  private readonly lfo: OscillatorNode[] = []
  private readonly voices = new Set<AudioScheduledSourceNode>()
  private timer: ReturnType<typeof setInterval> | null = null
  private mood: ScoreMood = 'none'
  private nextBar = 0
  private bar = 0
  private disposed = false

  constructor(private readonly context: BaseAudioContext, destination: AudioNode, private readonly random: () => number = Math.random) {
    const c = context
    this.output = c.createGain()
    this.output.gain.value = 0
    this.tape = c.createBiquadFilter()
    this.tape.type = 'lowpass'; this.tape.frequency.value = 4200; this.tape.Q.value = 0.3
    // «Плёнка»: общая едва заметная детонация делает синтез живым.
    this.wobble = c.createDelay(0.1)
    this.wobble.delayTime.value = 0.02
    for (const [frequency, depth] of [[0.31, 0.0011], [4.7, 0.00007]]) {
      const lfo = c.createOscillator(), amount = c.createGain()
      lfo.frequency.value = frequency; amount.gain.value = depth
      lfo.connect(amount).connect(this.wobble.delayTime); lfo.start(); this.lfo.push(lfo)
    }
    const reverb = c.createConvolver()
    reverb.buffer = roomImpulse(c, 6.5, 0.5, 3)
    this.send = c.createGain()
    this.send.gain.value = 0.9
    const wet = c.createGain(); wet.gain.value = 1.5
    this.send.connect(reverb).connect(wet).connect(this.tape)
    this.tape.connect(this.wobble).connect(this.output).connect(destination)
    this.hiss = c.createBufferSource()
    this.hiss.buffer = pinkNoise(c, 4); this.hiss.loop = true
    this.hissGain = c.createGain(); this.hissGain.gain.value = 0.006
    this.hiss.connect(this.hissGain).connect(this.output); this.hiss.start()
  }

  play(mood: ScoreMood, level = 1) {
    if (this.disposed) return
    const t = this.context.currentTime
    this.output.gain.cancelScheduledValues(t)
    this.output.gain.setTargetAtTime(mood === 'none' ? 0 : level * 0.55, t, mood === 'none' ? 0.8 : 2.2)
    if (mood === this.mood) return
    this.mood = mood
    this.bar = 0
    this.nextBar = t + 0.15
    if (mood === 'none') { if (this.timer) clearInterval(this.timer); this.timer = null; return }
    this.pump()
    this.timer ??= setInterval(() => this.pump(), 500)
  }
  get current() { return this.mood }
  /** Планирует такты с запасом: свёрнутая вкладка не рвёт звук. Доступно тестам и офлайн-рендеру. */
  pump(horizon = 4) {
    if (this.mood === 'none') return
    if (this.nextBar < this.context.currentTime - 1) this.nextBar = this.context.currentTime + 0.1
    while (this.nextBar < this.context.currentTime + horizon) { const mood = MOODS[this.mood]; this.scheduleBar(mood, this.nextBar); this.nextBar += mood.bar; this.bar++ }
  }

  private pick<T>(items: readonly T[]): T { return items[Math.min(items.length - 1, Math.floor(this.random() * items.length))] }
  private track(source: AudioScheduledSourceNode) { this.voices.add(source); source.onended = () => this.voices.delete(source) }

  private scheduleBar(mood: Mood, time: number) {
    const chord = mood.chords[this.bar % mood.chords.length]
    const hold = mood.bar + 4
    chord.forEach((note, index) => this.pad(hz(mood.root + 12 + note), time + index * 0.35, hold, (mood.pad * 0.085) / (1 + index * 0.25), mood.bright, index / 3 - 0.5))
    this.bass(hz(mood.root + chord[0]), time, hold, mood.low * 0.2)
    // Паузы — часть музыки: не каждый такт получает мелодию.
    if (this.random() < 0.72) {
      let note = this.pick(mood.scale)
      let at = time + 1 + this.random() * 2
      for (let i = 0, count = 2 + Math.floor(this.random() * 4); i < count && at < time + mood.bar - 0.5; i++) {
        this.pluck(hz(mood.root + 24 + note), at, mood.pluck * (0.1 + this.random() * 0.07), this.random() * 1.2 - 0.6)
        const place = mood.scale.indexOf(note) + (this.random() < 0.5 ? -1 : 1) * (this.random() < 0.8 ? 1 : 2)
        note = mood.scale[Math.max(0, Math.min(mood.scale.length - 1, place))]
        at += this.pick([0.75, 1.1, 1.5, 2.2])
      }
    }
    if (mood.tension > 0) for (let beat = 0; beat < mood.bar; beat += mood.tension > 0.8 ? 1.5 : 4.5) this.thump(time + beat, 0.24 * mood.tension)
  }
  private envelope(time: number, attack: number, hold: number, release: number, level: number) {
    const gain = this.context.createGain()
    gain.gain.setValueAtTime(0, time)
    gain.gain.linearRampToValueAtTime(level, time + attack)
    gain.gain.setValueAtTime(level, time + Math.max(attack, hold - release))
    gain.gain.exponentialRampToValueAtTime(0.0001, time + hold)
    return gain
  }
  private pad(frequency: number, time: number, hold: number, level: number, bright: number, pan: number) {
    const c = this.context
    const gain = this.envelope(time, 3.4, hold, 4, level)
    const filter = c.createBiquadFilter()
    filter.type = 'lowpass'; filter.Q.value = 0.8
    filter.frequency.setValueAtTime(bright * 0.45, time)
    filter.frequency.linearRampToValueAtTime(bright, time + hold * 0.5)
    filter.frequency.linearRampToValueAtTime(bright * 0.4, time + hold)
    const panner = c.createStereoPanner(); panner.pan.value = pan * 0.8
    for (const [type, detune] of [['sawtooth', -7], ['sawtooth', 6], ['triangle', 1202]] as const) {
      const oscillator = c.createOscillator()
      oscillator.type = type; oscillator.frequency.value = frequency; oscillator.detune.value = detune + this.random() * 3
      oscillator.connect(filter); oscillator.start(time); oscillator.stop(time + hold + 0.1); this.track(oscillator)
    }
    filter.connect(gain).connect(panner)
    panner.connect(this.tape); panner.connect(this.send)
  }
  private bass(frequency: number, time: number, hold: number, level: number) {
    const gain = this.envelope(time, 2.2, hold, 3.5, level)
    for (const [ratio, amount] of [[1, 1], [2.003, 0.22]]) {
      const oscillator = this.context.createOscillator(), mix = this.context.createGain()
      oscillator.frequency.value = frequency * ratio; mix.gain.value = amount
      oscillator.connect(mix).connect(gain); oscillator.start(time); oscillator.stop(time + hold + 0.1); this.track(oscillator)
    }
    gain.connect(this.tape)
  }
  /** Войлочное пианино: неточные обертоны гаснут каждый со своей скоростью, удар слышен глухим шорохом. */
  private pluck(frequency: number, time: number, level: number, pan: number) {
    const c = this.context
    const panner = c.createStereoPanner(); panner.pan.value = pan
    for (const [index, ratio] of [1, 2.001, 3.006, 4.016, 5.03].entries()) {
      const oscillator = c.createOscillator(), gain = c.createGain(), decay = 4.2 / (1 + index * 0.9)
      oscillator.frequency.value = frequency * ratio
      gain.gain.setValueAtTime(0, time)
      gain.gain.linearRampToValueAtTime(level / (1 + index * index * 1.6), time + 0.012)
      gain.gain.exponentialRampToValueAtTime(0.00008, time + decay)
      oscillator.connect(gain).connect(panner); oscillator.start(time); oscillator.stop(time + decay + 0.05); this.track(oscillator)
    }
    const felt = c.createBufferSource(), tone = c.createBiquadFilter(), touch = c.createGain()
    felt.buffer = this.hiss.buffer; tone.type = 'lowpass'; tone.frequency.value = 520
    touch.gain.setValueAtTime(level * 1.4, time); touch.gain.exponentialRampToValueAtTime(0.0001, time + 0.07)
    felt.connect(tone).connect(touch).connect(panner); felt.start(time, this.random() * 2, 0.1); this.track(felt)
    panner.connect(this.tape); panner.connect(this.send)
  }
  private thump(time: number, level: number) {
    const oscillator = this.context.createOscillator(), gain = this.context.createGain()
    oscillator.frequency.setValueAtTime(72, time); oscillator.frequency.exponentialRampToValueAtTime(34, time + 0.25)
    gain.gain.setValueAtTime(0, time); gain.gain.linearRampToValueAtTime(level, time + 0.008); gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.9)
    oscillator.connect(gain); gain.connect(this.tape); gain.connect(this.send)
    oscillator.start(time); oscillator.stop(time + 1); this.track(oscillator)
  }
  dispose() {
    if (this.disposed) return
    this.disposed = true
    if (this.timer) clearInterval(this.timer)
    this.timer = null
    for (const voice of this.voices) { try { voice.stop() } catch { /* голос уже завершён */ } }
    this.voices.clear()
    for (const lfo of this.lfo) lfo.stop()
    this.hiss.stop()
    this.output.disconnect()
  }
}
