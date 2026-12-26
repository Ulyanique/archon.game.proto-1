import { fbm, hash2, noise2, ridged, smooth } from '../noise'
import type { Land } from './types'

/** Форма рельефа одного ландшафта: `base` — прежняя высота, ответ — новая. */
type Form = (x: number, z: number, base: number) => number

/** Ступень с крутым уступом: `sharp` — доля высоты, которую занимает сам обрыв. */
const terrace = (value: number, sharp: number) => {
  const step = Math.floor(value), t = value - step
  return step + smooth(1 - sharp, 1, t) + t * 0.12 * (1 - smooth(1 - sharp, 1, t))
}

/** Столовые горы: плоские вершины, три яруса обрывов, осыпь у подножия и промоины по краю. */
const mesa: Form = (x, z, base) => {
  const bend = fbm(x * 0.009 + 3, z * 0.009 - 8, 3), field = fbm(x * 0.0034 + 21, z * 0.0034 - 13, 3) + bend * 0.14
  // Промоина режет только край стола: в середине плато и на равнине поле далеко от порога.
  const gully = (1 - Math.abs(noise2(x * 0.021, z * 0.021))) ** 6 * 0.09, up = smooth(0.02, 0.3, field - gully)
  const talus = smooth(-0.13, 0.05, field - gully) * (1 - up) * 5
  return base * (0.35 + 0.3 * (1 - up)) + terrace(up * 3, 0.36) * 13 + talus + fbm(x * 0.05, z * 0.05, 2) * 0.7
}

/** Дюны: длинные гряды поперёк ветра. Пологая сторона наветренная, крутая — в тени гребня. */
const dunes: Form = (x, z, base) => {
  const along = x * 0.82 + z * 0.57, across = -x * 0.57 + z * 0.82
  const phase = along / 74 + fbm(along * 0.004, across * 0.009 + 40, 2) * 1.7, t = phase - Math.floor(phase)
  const crest = t < 0.72 ? smooth(0, 0.72, t) : 1 - smooth(0.72, 1, t)
  const second = noise2(along * 0.031 + 9, across * 0.017 - 5), size = 0.45 + 0.55 * smooth(-0.35, 0.45, fbm(x * 0.0031 - 7, z * 0.0031 + 4, 2))
  return base * 0.55 + crest * 11.5 * size + second * 1.3
}

/** Воронки трёх размеров: вал, чаша и оплывший центр. Крупные редки, мелкие бьют внахлёст. */
const CRATERS = [{ cell: 178, r: 46, depth: 13, chance: 0.6, seed: 71 }, { cell: 74, r: 17, depth: 5, chance: 0.62, seed: 72 }, { cell: 29, r: 6.5, depth: 1.8, chance: 0.5, seed: 73 }]
const craters: Form = (x, z, base) => {
  let h = base * 0.6 + fbm(x * 0.03 + 2, z * 0.03, 3) * 1.4
  for (const { cell, r, depth, chance, seed } of CRATERS) {
    const ci = Math.floor(x / cell), cj = Math.floor(z / cell)
    for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
      if (hash2(i, j, seed) > chance) continue
      const size = r * (0.6 + hash2(i, j, seed + 10) * 0.45), reach = size * 1.75
      const dx = x - (i + 0.2 + hash2(i, j, seed + 20) * 0.6) * cell, dz = z - (j + 0.2 + hash2(i, j, seed + 30) * 0.6) * cell, d2 = dx * dx + dz * dz
      if (d2 > reach * reach) continue
      const d = Math.sqrt(d2) / size, scale = depth * (size / r)
      h += d < 1 ? scale * (0.3 - 1.3 * (1 - d * d) ** 0.8) : scale * 0.3 * (1 - smooth(1, 1.75, d))
    }
  }
  return h
}

/** Солончак: дно высохшего моря, ровное как стол, с редкими грядами по краю впадин. */
const salt: Form = (x, z, base) => {
  const shore = smooth(0.18, 0.42, fbm(x * 0.0029 + 31, z * 0.0029 + 17, 3))
  return base * 0.14 - 2 + shore * (5 + ridged(x * 0.011, z * 0.011, 2) * 3) + fbm(x * 0.006, z * 0.006, 2) * 0.5
}

/** Лес на увалах: овраги с пологими бортами, кочки у корней. */
const deadwood: Form = (x, z, base) => {
  const gully = 1 - Math.abs(fbm(x * 0.0052 - 40, z * 0.0052 + 11, 3))
  return base * 0.8 + fbm(x * 0.011 + 60, z * 0.011, 3) * 7 - smooth(0.8, 1, gully) * 7.5 + noise2(x * 0.11, z * 0.11) * 0.35
}

export const FORMS: Record<Land, Form | null> = { steppe: null, mesa, dunes, craters, salt, deadwood }
