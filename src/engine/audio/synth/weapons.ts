import { band, between, blast, body, burst, drive, finish, high, low, mix, silence, thump, type Random, type Wave } from './dsp'

interface Gun { /** Длина ударной волны, мс. */ wave: number; bright: number; dull: number; punch: readonly [number, number]; weight: number; tail: number; length: number; drive: number; /** Когда лязгает затвор и его тон. */ action: readonly [number, number] | null; crack: number }
const GUNS: Record<string, Gun> = {
  pistol: { wave: 0.45, bright: 8200, dull: 1100, punch: [210, 78], weight: 0.62, tail: 0.13, length: 0.62, drive: 2.4, action: [0.034, 2300], crack: 0.35 },
  auto: { wave: 0.42, bright: 9000, dull: 1300, punch: [190, 74], weight: 0.6, tail: 0.11, length: 0.55, drive: 2.6, action: [0.028, 1850], crack: 0.55 },
  shotgun: { wave: 1.3, bright: 6400, dull: 620, punch: [150, 44], weight: 1.05, tail: 0.26, length: 1.05, drive: 3.4, action: null, crack: 0.15 },
  rifle: { wave: 0.6, bright: 10500, dull: 1000, punch: [170, 56], weight: 0.85, tail: 0.24, length: 0.95, drive: 3, action: [0.044, 1500], crack: 1 },
  sniper: { wave: 0.85, bright: 11500, dull: 760, punch: [150, 42], weight: 1.05, tail: 0.42, length: 1.5, drive: 3.6, action: null, crack: 1.3 },
}
/** Затвор: два удара стали о сталь, второй ниже. */
function action(out: Wave, at: number, tone: number, gain: number, random: Random) {
  body(out, tone, [1, 1.47, 2.09, 2.71], 0.012, gain, random, at)
  body(out, tone * 0.72, [1, 1.62, 2.3], 0.017, gain * 0.8, random, at + between(random, 0.024, 0.034))
  mix(out, high(burst(0.03, 0.004, random), 2500), gain * 1.2, at)
}
/** Выстрел: волна, отражение от земли, раскалённый газ, толчок в грудь и гаснущий хвост. */
export function gunshot(type: string, random: Random): Wave {
  const gun = GUNS[type] ?? GUNS.pistol!, out = silence(gun.length), length = (gun.wave / 1000) * between(random, 0.92, 1.1)
  blast(out, length, 1.5)
  blast(out, length * 1.5, -0.55, between(random, 0.0028, 0.0046))
  // Сверхзвуковая пуля добавляет отдельный сухой треск.
  if (gun.crack) mix(out, high(burst(0.05, 0.0035, random), 3200), gun.crack * 0.9, 0.0006)
  mix(out, low(burst(gun.length, 0.02 + gun.tail * 0.12, random), gun.bright, gun.dull, 0.03), 1.25)
  mix(out, low(burst(gun.length, gun.tail * 0.42, random, 0.004), gun.dull * 1.5, gun.dull * 0.45, 0.12), 0.95 * gun.weight)
  thump(out, gun.punch[0], gun.punch[1], 0.028, 0.05 + gun.tail * 0.24, 0.95 * gun.weight)
  drive(out, gun.drive)
  // Дальние склоны возвращают хвост неровно.
  const tail = low(burst(gun.length, gun.tail, random, 0.03), gun.dull * 0.9, 260, 0.2)
  for (let i = 0; i < tail.length; i++) tail[i]! *= 0.6 + 0.4 * Math.sin(i / 1300 + random() * 0.02)
  mix(out, tail, 0.42 * gun.weight, 0.012)
  if (gun.action) action(out, gun.action[0], gun.action[1], 0.085, random)
  return finish(out, 0.95, 0.06)
}
/** Энергетический разряд: треск пробоя, падающий тон и шипение озона. */
export function discharge(random: Random): Wave {
  const out = silence(0.6)
  let phase = 0
  for (let i = 0; i < out.length; i++) { const t = i / 32000; phase += (2 * Math.PI * (160 + 1500 * Math.exp(-t / 0.045))) / 32000; out[i] = (Math.sin(phase + 2.4 * Math.sin(phase * 1.41)) * 0.7 + Math.sign(Math.sin(phase * 0.5)) * 0.15) * Math.exp(-t / 0.11) }
  mix(out, high(burst(0.3, 0.012, random), 3000), 1.1)
  mix(out, band(burst(0.6, 0.16, random, 0.02), 5200, 1.2), 0.5)
  thump(out, 180, 55, 0.03, 0.09, 0.6)
  return finish(drive(out, 1.8), 0.9)
}
export function droneShot(random: Random): Wave {
  const out = silence(0.32)
  blast(out, 0.00035, 1.1)
  mix(out, high(burst(0.1, 0.008, random), 2400), 1)
  body(out, between(random, 900, 1050), [1, 1.5, 2.67, 3.9], 0.045, 0.5, random)
  thump(out, 260, 90, 0.02, 0.05, 0.5)
  return finish(drive(out, 2), 0.85)
}
/** Замах: воздух свистит всё выше к середине дуги. */
export function swing(random: Random): Wave {
  const length = between(random, 0.26, 0.34), out = band(burst(length, 10, random), (t) => 420 + 1500 * Math.sin(Math.min(1, t / length) * Math.PI) ** 2, 1.5)
  for (let i = 0; i < out.length; i++) out[i]! *= Math.sin((i / out.length) * Math.PI) ** 3
  return finish(out, 0.7)
}
/** Пуля мимо уха: щелчок и короткий уходящий свист. */
export function flyby(random: Random): Wave {
  const out = silence(0.34), top = between(random, 2600, 3600)
  blast(out, 0.0002, 0.9, 0.012)
  mix(out, high(burst(0.03, 0.002, random), 4000), 1.1, 0.012)
  mix(out, band(burst(0.32, 0.07, random, 0.014), (t) => 900 + (top - 900) * Math.exp(-t / 0.07), 5), 2.2, 0.006)
  return finish(out, 0.85)
}
/** Перезарядка: защёлка, магазин выходит, новый садится на место, затвор вперёд. */
export function reload(random: Random): Wave {
  const out = silence(1.05), slide = (at: number, length: number, gain: number) => mix(out, band(burst(length, length * 0.6, random, length * 0.3), 2600, 1.4), gain, at)
  action(out, 0.02, 2700, 0.35, random)
  slide(0.06, 0.16, 0.35)
  thump(out, 240, 130, 0.02, 0.03, 0.3, 0.36)
  slide(0.4, 0.12, 0.3)
  action(out, 0.5, 1700, 0.75, random)
  thump(out, 190, 95, 0.02, 0.035, 0.6, 0.5)
  slide(0.72, 0.09, 0.4)
  action(out, 0.82, 1450, 1, random)
  return finish(out, 0.7)
}
/** Осечка: боёк бьёт в пустоту. */
export function dryFire(random: Random): Wave {
  const out = silence(0.16)
  action(out, 0.002, 3100, 0.8, random)
  thump(out, 320, 180, 0.01, 0.015, 0.3)
  return finish(out, 0.5)
}
