import { band, burst, low, mix, RATE, seeded, silence, type Wave } from './dsp'

/** Где звучит: от этого зависит отзвук выстрела и шага. */
export const SPACES = ['open', 'canyon', 'room', 'hall', 'tunnel'] as const
export type Space = (typeof SPACES)[number]
interface Shape { length: number; decay: number; tone: number; /** Отдельные отражения: секунда, сила. */ echoes: readonly (readonly [number, number])[]; wet: number }
const SHAPES: Record<Space, Shape> = {
  // В степи нет стен: возвращаются только слабые глухие отклики дальних холмов.
  open: { length: 1.7, decay: 0.34, tone: 1100, echoes: [[0.19, 0.5], [0.41, 0.34], [0.73, 0.22], [1.12, 0.12]], wet: 0.2 },
  canyon: { length: 2.8, decay: 0.55, tone: 2100, echoes: [[0.24, 0.9], [0.52, 0.62], [0.91, 0.46], [1.4, 0.3], [2.05, 0.18]], wet: 0.42 },
  room: { length: 0.55, decay: 0.1, tone: 5200, echoes: [[0.007, 0.9], [0.013, 0.7], [0.021, 0.55], [0.034, 0.4]], wet: 0.34 },
  hall: { length: 1.9, decay: 0.42, tone: 3400, echoes: [[0.018, 0.8], [0.037, 0.7], [0.061, 0.5], [0.098, 0.4]], wet: 0.46 },
  tunnel: { length: 3.1, decay: 0.78, tone: 1900, echoes: [[0.026, 0.9], [0.052, 0.8], [0.079, 0.7], [0.105, 0.6], [0.158, 0.4]], wet: 0.62 },
}
export const spaceWet = (space: Space) => SHAPES[space].wet

/** Переводит звук на частоту устройства. */
function resample(wave: Wave, rate: number): Wave {
  if (rate === RATE) return wave
  const out = new Float32Array(Math.floor((wave.length * rate) / RATE)), step = RATE / rate
  for (let i = 0; i < out.length; i++) { const at = i * step, k = Math.floor(at), a = wave[k]!; out[i] = a + ((wave[k + 1] ?? a) - a) * (at - k) }
  return out
}

/**
 * Отклик места, левый и правый каналы: стороны слышат разные отражения, поэтому есть ширина.
 * Свёртка принимает отклик только на частоте звуковой карты, поэтому `rate` задаёт устройство.
 */
export function impulse(space: Space, rate = RATE): [Wave, Wave] {
  const { length, decay, tone, echoes } = SHAPES[space]
  const side = (channel: number) => {
    const random = seeded(7100 + channel * 37 + SPACES.indexOf(space)), open = space === 'open' || space === 'canyon'
    const raw = low(burst(length, decay, random, open ? 0.12 : 0.004), tone, tone * 0.35, decay)
    if (open) for (let i = 0; i < raw.length; i++) raw[i]! *= 0.35
    for (const [at, gain] of echoes) mix(raw, low(burst(open ? 0.16 : 0.006, open ? 0.03 : 0.0012, random), tone * 1.4), gain * (open ? 1.6 : 1), at * (1 + (random() - 0.5) * 0.14))
    if (space === 'tunnel') mix(raw, band(burst(length, decay * 0.8, random), 310, 7), 0.7)
    const out = resample(raw, rate)
    let energy = 0
    for (const value of out) energy += value * value
    // Энергия у всех мест одинаковая: громкость отзвука задаёт только `wet`.
    const gain = 1 / Math.sqrt(Math.max(1e-9, energy))
    for (let i = 0; i < out.length; i++) out[i]! *= gain
    return out
  }
  return [side(0), side(1)]
}
export const impulseSeconds = (space: Space) => silence(SHAPES[space].length).length / RATE
