import { band, between, body, burst, finish, finishLoop, grains, low, mix, RATE, ring, silence, thump, type Random, type Wave } from './dsp'
import { creakVoice, impact } from './contact'

export const CALLS = ['raven', 'owl', 'howl', 'rockfall', 'groan', 'creak', 'snap', 'saltping', 'dunesong', 'debris'] as const
export type CallKind = (typeof CALLS)[number]

/** Хриплый голос: зубчатая волна с дрожью через два форманта. */
function caw(length: number, pitch: number, random: Random): Wave {
  const out = silence(length)
  let phase = 0
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE, k = t / length
    phase += (pitch * (1 + 0.16 * Math.sin(k * Math.PI) - 0.2 * k)) / RATE
    // Каждый третий период проседает — отсюда хрип.
    const rough = 0.62 + 0.38 * Math.sin(phase * 2 * Math.PI * 0.34)
    out[i] = ((phase % 1) * 2 - 1) * rough * Math.min(1, t * 45) * Math.min(1, (1 - k) * 5)
  }
  const nasal = band(out.slice(), 1250, 3.2), throat = band(out.slice(), 2300, 4)
  mix(nasal, throat, 0.8)
  return mix(nasal, band(burst(length, length, random), 1900, 1.4), 0.25)
}
const MAKERS: Record<CallKind, (random: Random) => Wave> = {
  raven(random) {
    const out = silence(1.7), count = 2 + Math.floor(random() * 2), pitch = between(random, 340, 400)
    for (let i = 0; i < count; i++) mix(out, caw(between(random, 0.26, 0.36), pitch * between(random, 0.95, 1.04), random), 1, i * between(random, 0.44, 0.52))
    return finish(out, 0.8)
  },
  owl(random) {
    const out = silence(2.4), pitch = between(random, 330, 380)
    for (const [at, length] of [[0, 0.24], [0.42, 0.16], [0.68, 0.7]] as const) {
      let phase = 0
      for (let i = 0; i < length * RATE; i++) { const k = i / (length * RATE); phase += (2 * Math.PI * pitch * (1 + 0.05 * Math.sin(k * Math.PI) + 0.012 * Math.sin(k * 40))) / RATE; out[Math.round(at * RATE) + i]! += (Math.sin(phase) + 0.12 * Math.sin(phase * 2)) * Math.sin(k * Math.PI) ** 0.7 }
    }
    return finish(mix(out, band(burst(1.6, 0.9, random), pitch * 1.1, 3), 0.18), 0.7)
  },
  howl(random) {
    const length = between(random, 2.4, 3.2), out = silence(length + 0.2), base = between(random, 300, 380)
    let phase = 0
    for (let i = 0; i < length * RATE; i++) {
      const t = i / RATE, k = t / length, rise = Math.min(1, k * 4), fall = Math.max(0, (k - 0.72) / 0.28)
      phase += (base * (1 + 0.62 * Math.sin((rise * Math.PI) / 2) - 0.5 * fall * fall + 0.012 * Math.sin(t * 33))) / RATE
      const saw = (phase % 1) * 2 - 1
      out[i] = (Math.sin(phase * 2 * Math.PI) + saw * 0.35) * Math.min(1, t * 7) * Math.min(1, (1 - k) * 4)
    }
    return finish(low(out, 1500), 0.75)
  },
  rockfall(random) {
    const out = silence(2.6), count = 9 + Math.floor(random() * 7)
    for (let i = 0; i < count; i++) mix(out, low(impact('stone', random), between(random, 1400, 3600)), between(random, 0.2, 1) * (1 - i / (count + 4)), (i / count) ** 0.8 * 1.7 + random() * 0.12)
    grains(out, 110, (r) => 0.1 + r() * 2, [900, 4200], [0.0008, 0.003], 0.35, random)
    return finish(out, 0.75)
  },
  groan(random) {
    const out = creakVoice(between(random, 1.5, 2.3), between(random, 26, 40), random)
    body(out, between(random, 88, 130), [1, 1.51, 2.37, 3.2], 0.8, 0.5, random, 0.25)
    return finish(low(out, 1700), 0.75, 0.2)
  },
  creak: (random) => finish(low(creakVoice(between(random, 0.8, 1.5), between(random, 55, 95), random), 2600), 0.7),
  snap(random) {
    const out = silence(0.6)
    mix(out, impact('wood', random), 1)
    grains(out, 22, (r) => 0.03 + r() * 0.24, [900, 3600], [0.001, 0.004], 0.6, random)
    return finish(out, 0.7)
  },
  /** Корка соли лопается от жары: тонкий звон уходит по пластине. */
  saltping(random) {
    const out = silence(1.1), from = between(random, 2400, 3200)
    let phase = 0
    for (let i = 0; i < out.length; i++) { const t = i / RATE; phase += (2 * Math.PI * (420 + from * Math.exp(-t / 0.05))) / RATE; out[i] = Math.sin(phase) * Math.exp(-t / 0.16) }
    mix(out, burst(0.02, 0.002, random), 0.8)
    return finish(out, 0.6)
  },
  /** Поющий песок: осыпь на гребне гудит одной низкой нотой. */
  dunesong(random) {
    const length = 5.2, out = silence(length), base = between(random, 82, 104)
    for (const [ratio, gain] of [[1, 1], [2, 0.42], [3, 0.2], [4, 0.08]] as const) {
      let phase = random() * 6
      for (let i = 0; i < out.length; i++) { const t = i / RATE; phase += (2 * Math.PI * base * ratio * (1 + 0.008 * Math.sin(t * 2.1 + ratio))) / RATE; out[i]! += Math.sin(phase) * gain * (0.75 + 0.25 * Math.sin(t * 5.3 + ratio * 2)) }
    }
    mix(out, band(burst(length, 20, random), 900, 0.7), 0.35)
    for (let i = 0; i < out.length; i++) out[i]! *= Math.sin((i / out.length) * Math.PI) ** 1.6
    return finish(out, 0.75)
  },
  debris(random) {
    const out = silence(1.3)
    for (let i = 0; i < 4; i++) mix(out, impact('metal', random), between(random, 0.25, 0.9), i * between(random, 0.12, 0.24))
    return finish(low(out, 3800), 0.7)
  },
}
export const call = (kind: CallKind, random: Random) => MAKERS[kind](random)

export const BEDS = ['crickets', 'heat', 'whistle', 'hiss', 'rumble'] as const
export type BedKind = (typeof BEDS)[number]
/** Бесшовные петли окружения: их громкости меняются с местом, временем и погодой. */
export function bed(kind: BedKind, random: Random): Wave {
  if (kind === 'crickets') {
    const length = 6, out = silence(length)
    for (let voice = 0; voice < 7; voice++) {
      const pitch = between(random, 3900, 4900), beats = 7 + Math.floor(random() * 6), loud = random() ** 1.5 * 0.9 + 0.1, offset = random() * 0.4
      for (let b = 0; b < beats; b++) for (let pulse = 0; pulse < 3; pulse++) {
        const at = ((b + offset) / beats) * length + pulse * 0.031, start = Math.round(at * RATE)
        for (let i = 0; i < 0.02 * RATE && start + i < out.length; i++) out[start + i]! += Math.sin((2 * Math.PI * pitch * i) / RATE) * Math.sin((i / (0.02 * RATE)) * Math.PI) * loud
      }
    }
    return finish(out, 0.7)
  }
  const length = kind === 'heat' ? 5 : 8, source = burst(length + 0.4, 1e6, random)
  if (kind === 'heat') {
    // Кобылки в жару: сухой стрёкот, который то нарастает, то пропадает.
    const out = band(source, 5600, 2.4)
    for (let i = 0; i < out.length; i++) { const t = i / RATE; out[i]! *= (0.5 + 0.5 * Math.sign(Math.sin(t * 2 * Math.PI * 41))) * (0.25 + 0.75 * Math.sin((t * Math.PI * 2) / 2.5) ** 2) }
    return finishLoop(out, 0.6)
  }
  if (kind === 'whistle') {
    const out = band(source, (t) => 780 + 190 * Math.sin((t * 2 * Math.PI) / 4) + 90 * Math.sin((t * 2 * Math.PI) / 1.6), 16)
    for (let i = 0; i < out.length; i++) out[i]! *= 0.35 + 0.65 * Math.sin(((i / RATE) * Math.PI) / 4) ** 2
    return finishLoop(out, 0.7)
  }
  if (kind === 'hiss') {
    const out = band(source, (t) => 4600 + 900 * Math.sin((t * 2 * Math.PI) / 4), 0.7)
    for (let i = 0; i < out.length; i++) out[i]! *= 0.4 + 0.6 * Math.sin(((i / RATE) * Math.PI) / 2.667) ** 2
    return finishLoop(out, 0.6)
  }
  const out = low(low(source, 90), 70)
  for (const hz of [38, 38.25, 57]) ring(out, hz, 1e5, 0.012)
  thump(out, 40, 40, 1, 1e5, 0.01)
  return finishLoop(out, 0.8)
}
