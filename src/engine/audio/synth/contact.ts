import { band, between, blast, body, burst, drive, finish, grains, high, low, mix, silence, thump, type Random, type Wave } from './dsp'

const PLATE = [1, 1.58, 2.24, 2.92, 3.71, 4.53, 5.41] as const, PLANK = [1, 2.31, 3.86, 5.72] as const
const soon = (scale: number) => (random: Random) => -Math.log(1 - random() * 0.98) * scale

export const IMPACTS = ['stone', 'metal', 'wood', 'flesh', 'dust'] as const
export type ImpactKind = (typeof IMPACTS)[number]
/** Попадание: звук рождает не пуля, а то, во что она вошла. */
export function impact(kind: ImpactKind, random: Random): Wave {
  if (kind === 'metal') {
    const out = silence(0.9)
    mix(out, high(burst(0.03, 0.003, random), 2600), 1.4)
    body(out, between(random, 340, 720), PLATE, between(random, 0.12, 0.24), 0.8, random)
    thump(out, 300, 120, 0.02, 0.03, 0.5)
    return finish(drive(out, 1.6), 0.9)
  }
  if (kind === 'wood') {
    const out = silence(0.42)
    mix(out, high(burst(0.02, 0.003, random), 1500), 0.9)
    body(out, between(random, 170, 260), PLANK, 0.045, 1, random)
    grains(out, 16, soon(0.05), [900, 3800], [0.001, 0.004], 0.9, random)
    return finish(drive(out, 1.5), 0.85)
  }
  if (kind === 'flesh') {
    const out = silence(0.3)
    mix(out, low(burst(0.2, 0.03, random), 900, 260, 0.04), 2.4)
    thump(out, 150, 62, 0.02, 0.045, 1)
    mix(out, band(burst(0.14, 0.03, random, 0.012), (t) => 1300 - 5200 * Math.min(0.16, t), 3), 1.1, 0.016)
    return finish(drive(out, 1.7), 0.85)
  }
  if (kind === 'dust') {
    const out = silence(0.5)
    mix(out, low(burst(0.4, 0.05, random, 0.002), 2600, 420, 0.05), 1.7)
    thump(out, 120, 52, 0.02, 0.05, 0.9)
    grains(out, 60, (r) => 0.02 + soon(0.1)(r), [1200, 5200], [0.0006, 0.002], 0.35, random)
    return finish(out, 0.75)
  }
  const out = silence(0.7)
  blast(out, 0.0004, 0.9)
  mix(out, high(burst(0.04, 0.005, random), 1800), 1.3)
  body(out, between(random, 700, 1300), [1, 1.7, 2.6, 3.4], 0.012, 0.6, random)
  thump(out, 190, 80, 0.015, 0.03, 0.6)
  // Крошка сыплется вниз и ещё несколько раз подпрыгивает.
  grains(out, 26, (r) => 0.05 + soon(0.12)(r), [1700, 6200], [0.0008, 0.003], 0.6, random)
  return finish(drive(out, 1.5), 0.85)
}

export const STEPS = ['dust', 'sand', 'salt', 'litter', 'ash', 'concrete', 'metal', 'wood'] as const
export type StepGround = (typeof STEPS)[number]
/** Шаг: пятка, перекат и носок. Сыпучая земля звучит столкновениями зёрен, твёрдая — собой. */
export function step(ground: StepGround, random: Random): Wave {
  const toe = between(random, 0.075, 0.115), out = silence(0.42)
  const crunch = (count: number, hz: readonly [number, number], size: readonly [number, number], gain: number, press = 0.035) => {
    grains(out, count, (r) => 0.004 + press * (r() + r()) * 0.6, hz, size, gain, random)
    grains(out, Math.round(count * 0.7), (r) => toe + press * 1.4 * (r() + r()) * 0.6, hz, size, gain * 0.7, random)
  }
  const weight = (from: number, to: number, gain: number) => { thump(out, from, to, 0.012, 0.028, gain); thump(out, from * 0.86, to, 0.012, 0.022, gain * 0.55, toe) }
  const hiss = (hz: number, gain: number, length = 0.13) => mix(out, band(burst(length, length * 0.4, random, 0.018), hz, 0.8), gain, 0.012)
  switch (ground) {
    case 'sand': weight(82, 44, 0.75); hiss(1500, 1.5, 0.24); crunch(70, [1400, 4200], [0.0005, 0.0014], 0.16, 0.07); break
    case 'salt': weight(120, 60, 0.6); crunch(46, [1900, 6200], [0.001, 0.0042], 0.85, 0.04); break
    case 'litter': weight(88, 46, 0.7); hiss(2600, 0.5); crunch(58, [1500, 7000], [0.0006, 0.003], 0.5, 0.075); if (random() < 0.4) body(out, between(random, 900, 1500), PLANK, 0.008, 0.5, random, between(random, 0.02, 0.09)); break
    case 'ash': weight(74, 40, 0.95); hiss(900, 1.3, 0.2); crunch(30, [2200, 5200], [0.0005, 0.0016], 0.2, 0.05); break
    case 'concrete':
      weight(170, 72, 0.6)
      mix(out, band(burst(0.05, 0.006, random), between(random, 1500, 2300), 1), 1.5); mix(out, band(burst(0.05, 0.007, random), 1300, 1), 0.8, toe)
      crunch(14, [2200, 6000], [0.0006, 0.0018], 0.3)
      break
    case 'metal':
      weight(150, 80, 0.5)
      body(out, between(random, 210, 300), PLATE, 0.075, 0.6, random); body(out, between(random, 250, 340), PLATE, 0.05, 0.35, random, toe)
      mix(out, high(burst(0.03, 0.004, random), 2200), 0.6)
      break
    case 'wood':
      weight(130, 66, 0.6)
      body(out, between(random, 105, 160), PLANK, 0.04, 0.9, random); body(out, between(random, 120, 180), PLANK, 0.03, 0.5, random, toe)
      mix(out, band(burst(0.04, 0.007, random), 900, 1), 0.7)
      if (random() < 0.35) mix(out, creakVoice(0.2, between(random, 150, 230), random), 0.22, 0.08)
      break
    default: weight(96, 48, 0.75); hiss(1300, 0.7); crunch(52, [1300, 5200], [0.0006, 0.0024], 0.42)
  }
  return finish(out, 0.8)
}
/** Скрип: дерево или железо срывается с места десятки раз в секунду. */
export function creakVoice(length: number, base: number, random: Random): Wave {
  const out = silence(length)
  let t = 0
  while (t < length - 0.02) {
    const k = t / length, rate = base * (0.55 + 0.6 * Math.sin(k * Math.PI)) * between(random, 0.93, 1.07)
    body(out, between(random, 480, 520) * (1 + k * 0.25), [1, 2.1, 3.4], 0.004, Math.sin(k * Math.PI), random, t)
    t += 1 / rate
  }
  return finish(out, 0.9)
}
/** Взрыв: волна, провал слуха, гул земли и дождь обломков. */
export function explosion(random: Random): Wave {
  const out = silence(3.4)
  blast(out, 0.0065, 1.7)
  blast(out, 0.009, -0.7, 0.011)
  mix(out, low(burst(3.2, 0.13, random), 7600, 420, 0.07), 1.7)
  mix(out, low(burst(3.4, 0.6, random, 0.02), 520, 90, 0.5), 3.2)
  thump(out, 92, 24, 0.12, 0.62, 1.5)
  drive(out, 3.2)
  grains(out, 120, (r) => 0.35 + soon(0.6)(r), [700, 4800], [0.001, 0.006], 0.3, random)
  for (let i = 0; i < 4; i++) body(out, between(random, 260, 700), PLATE, 0.06, 0.09, random, 0.6 + random() * 1.6)
  return finish(out, 0.97, 0.3)
}
