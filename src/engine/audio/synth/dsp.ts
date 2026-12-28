import { mulberry } from '../../noise'

/** Частота просчитанных звуков: выше 16 кГц у выстрела и шага нет ничего важного. */
export const RATE = 32000
export type Wave = Float32Array<ArrayBuffer>
export type Random = () => number
export const seeded = (seed: number): Random => mulberry(seed)
export const silence = (seconds: number): Wave => new Float32Array(Math.ceil(seconds * RATE))
export const between = (random: Random, low: number, high: number) => low + random() * (high - low)

/** Белый шум, который гаснет по показательной кривой; `attack` — время нарастания. */
export function burst(seconds: number, decay: number, random: Random, attack = 0): Wave {
  const out = silence(seconds)
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE
    out[i] = (random() * 2 - 1) * Math.exp(-t / decay) * (attack ? Math.min(1, t / attack) : 1)
  }
  return out
}
/** Срез верхов; `from` → `to` за `sweep` секунд — так звук глохнет, пока летит. */
export function low(wave: Wave, from: number, to = from, sweep = 0.1): Wave {
  let y = 0
  for (let i = 0; i < wave.length; i++) {
    const hz = to + (from - to) * Math.exp(-i / RATE / sweep), k = 1 - Math.exp((-2 * Math.PI * hz) / RATE)
    wave[i] = y += (wave[i]! - y) * k
  }
  return wave
}
export function high(wave: Wave, hz: number): Wave {
  const k = 1 - Math.exp((-2 * Math.PI * hz) / RATE)
  let y = 0
  for (let i = 0; i < wave.length; i++) { y += (wave[i]! - y) * k; wave[i]! -= y }
  return wave
}
/** Полосовой фильтр; частота может плыть — это формант голоса или свист ветра. */
export function band(wave: Wave, hz: number | ((t: number) => number), q: number): Wave {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, b = 0, a1 = 0, a2 = 0
  for (let i = 0; i < wave.length; i++) {
    if (i === 0 || (typeof hz === 'function' && i % 32 === 0)) {
      const w = (2 * Math.PI * Math.min(RATE * 0.45, typeof hz === 'function' ? hz(i / RATE) : hz)) / RATE, alpha = Math.sin(w) / (2 * q), a0 = 1 + alpha
      b = alpha / a0; a1 = (-2 * Math.cos(w)) / a0; a2 = (1 - alpha) / a0
    }
    const x = wave[i]!, y = b * (x - x2) - a1 * y1 - a2 * y2
    x2 = x1; x1 = x; y2 = y1; y1 = y
    wave[i] = y
  }
  return wave
}
export function mix(out: Wave, layer: Wave, gain = 1, at = 0): Wave {
  const start = Math.round(at * RATE), end = Math.min(out.length, start + layer.length)
  for (let i = Math.max(0, start); i < end; i++) out[i]! += layer[i - start]! * gain
  return out
}
/** Затухающий резонанс: один тон доски, трубы или гильзы. */
export function ring(out: Wave, hz: number, decay: number, gain: number, at = 0, phase = 0): Wave {
  const start = Math.round(at * RATE), end = Math.min(out.length, start + Math.ceil(decay * 7 * RATE)), step = (2 * Math.PI * hz) / RATE, fall = Math.exp(-1 / (decay * RATE))
  let level = gain
  for (let i = start; i < end; i++) { out[i]! += Math.sin(phase + step * (i - start)) * level; level *= fall }
  return out
}
/** Набор резонансов тела: чем выше тон, тем быстрее он гаснет. */
export function body(out: Wave, base: number, ratios: readonly number[], decay: number, gain: number, random: Random, at = 0): Wave {
  ratios.forEach((ratio, i) => ring(out, base * ratio * between(random, 0.98, 1.02), decay / (1 + i * 0.55), (gain / (1 + i * 0.45)) * between(random, 0.6, 1), at, random() * 6.28))
  return out
}
/** Скольжение тона вниз: удар воздуха, который чувствуется телом. */
export function thump(out: Wave, from: number, to: number, slide: number, decay: number, gain: number, at = 0): Wave {
  const start = Math.round(at * RATE)
  let phase = 0
  for (let i = start; i < out.length; i++) {
    const t = (i - start) / RATE
    phase += (2 * Math.PI * (to + (from - to) * Math.exp(-t / slide))) / RATE
    out[i]! += Math.sin(phase) * Math.exp(-t / decay) * gain * Math.min(1, t * 900)
  }
  return out
}
/** Ударная волна: резкий скачок давления и спад ниже нуля. */
export function blast(out: Wave, length: number, gain: number, at = 0): Wave {
  const start = Math.round(at * RATE), end = Math.min(out.length, start + Math.ceil(length * 6 * RATE))
  for (let i = start; i < end; i++) { const t = (i - start) / RATE / length; out[i]! += (1 - t) * Math.exp(-1.3 * t) * gain }
  return out
}
/** Осыпь: сотни мелких столкновений вместо ровного шипения. `spread` задаёт, когда они падают. */
export function grains(out: Wave, count: number, spread: (random: Random) => number, hz: readonly [number, number], length: readonly [number, number], gain: number, random: Random): Wave {
  for (let k = 0; k < count; k++) {
    const at = spread(random), size = between(random, length[0], length[1]), loud = gain * random() ** 2.2, tone = between(random, hz[0], hz[1])
    const grain = band(burst(size * 5, size, random), tone, 1.6)
    mix(out, grain, loud * 3, at)
  }
  return out
}
/** Мягкое насыщение: громкий звук уплотняется, а не режется. */
export function drive(wave: Wave, amount: number): Wave {
  const top = Math.tanh(amount)
  let peak = 1e-9
  for (const value of wave) peak = Math.max(peak, Math.abs(value))
  for (let i = 0; i < wave.length; i++) wave[i] = Math.tanh((wave[i]! / peak) * amount) / top
  return wave
}
/** Готовый звук: без постоянной составляющей и щелчка в конце, с заданным пиком. */
export function finish(wave: Wave, peak = 0.95, fade = 0.012): Wave {
  high(wave, 18)
  const tail = Math.min(wave.length, Math.round(fade * RATE))
  for (let i = 0; i < tail; i++) wave[wave.length - 1 - i]! *= i / tail
  return level(wave, peak)
}
function level(wave: Wave, peak: number): Wave {
  let top = 1e-9
  for (const value of wave) top = Math.max(top, Math.abs(value))
  for (let i = 0; i < wave.length; i++) wave[i]! *= peak / top
  return wave
}
/** Готовая петля. Постоянная составляющая снимается до замыкания: разгон фильтра после него дал бы щелчок на каждом круге. */
export const finishLoop = (wave: Wave, peak: number): Wave => level(loop(high(wave, 18)), peak)
/** Замыкает петлю: конец плавно переходит в начало, шва не слышно. */
export function loop(wave: Wave, blend = 0.4): Wave {
  const over = Math.round(blend * RATE), length = wave.length - over, out = new Float32Array(length)
  out.set(wave.subarray(0, length))
  for (let i = 0; i < over; i++) { const k = i / over; out[i] = wave[i]! * Math.sqrt(k) + wave[length + i]! * Math.sqrt(1 - k) }
  return out
}
