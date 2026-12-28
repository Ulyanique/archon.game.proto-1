import type { Ring } from '../../models/loft'
import type { Kit } from '../kit'
import type { LandmarkRecipe } from '../types'

/** Твёрдые пласты выступают, мягкие выветриваются: отсюда талия и ступени столба. */
const bed = (y: number, seed: number) => 1 + 0.13 * Math.sin(y * 2.3 + seed) + 0.07 * Math.sin(y * 5.9 + seed * 2.7)
const lump = (y: number, seed: number) => (angle: number) => 1 + 0.12 * Math.sin(angle * 2 + seed + y * 0.35) + 0.07 * Math.sin(angle * 3 - seed * 1.7 + y * 0.9) + 0.035 * Math.sin(angle * 7 + y * 3.1)

function pillar(kit: Kit, x: number, z: number, height: number, radius: number, seed: number) {
  const rings: Ring[] = [], LEVELS = 22, leanX = Math.sin(seed * 5) * 0.05, leanZ = Math.cos(seed * 3) * 0.05
  for (let i = 0; i <= LEVELS; i++) {
    const t = i / LEVELS, y = -1.2 + t * (height + 1.2), foot = 1.55 - 0.85 * Math.min(1, t * 2.2), cap = t > 0.8 ? 1 + 0.75 * Math.sin(Math.min(1, (t - 0.8) / 0.14) * Math.PI * 0.5) : 1, top = t > 0.95 ? 1 - (t - 0.95) * 9 : 1
    const a = radius * foot * cap * top * bed(y, seed)
    rings.push({ x: x + leanX * y, y, z: z + leanZ * y, a, b: a * 0.88, shape: lump(y, seed) })
  }
  kit.loft('strata', rings, { sides: 14, capStart: false })
  kit.solid([radius * 1.5, height, radius * 1.4], [x, height / 2, z], [0, seed, 0])
}

/** Каменный лес: столбы с шапками разной высоты. */
export const hoodoos: LandmarkRecipe = {
  lands: ['mesa'], radius: 11, stash: 'Тайник под шапкой', slope: 0.5,
  build(kit, random) {
    const count = 4 + Math.floor(random() * 3)
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + random() * 0.8, out = i ? 3.5 + random() * 5.5 : 0
      pillar(kit, Math.cos(angle) * out, Math.sin(angle) * out, i ? 3.5 + random() * 5 : 8.5 + random() * 3, 0.75 + random() * 0.7, random() * 20)
    }
    kit.stash = [1.9, 0, 1.6]
  },
}

/** Природная арка: мост из породы, под которым можно пройти и проехать. */
export const arch: LandmarkRecipe = {
  lands: ['mesa'], radius: 13, stash: 'Схрон у арки', slope: 0.45,
  build(kit, random) {
    const span = 8 + random() * 2.5, height = 7.5 + random() * 2.5, seed = random() * 20, rings: Ring[] = [], LEVELS = 34
    for (let i = 0; i <= LEVELS; i++) {
      const t = i / LEVELS, angle = Math.PI * t, x = -Math.cos(angle) * span, y = Math.sin(angle) ** 0.72 * height - 1.4, thin = Math.sin(angle)
      const a = (2.7 - 1.35 * thin) * (1 + 0.12 * Math.sin(t * 19 + seed) + 0.06 * Math.sin(t * 43 + seed))
      rings.push({ x, y, z: Math.sin(t * 5 + seed) * 0.6, a, b: a * (0.82 + 0.15 * thin), shape: lump(t * 9, seed) })
    }
    kit.loft('strata', rings, { sides: 16 })
    for (const side of [-1, 1]) {
      kit.solid([3.2, height * 0.8, 3.4], [side * span * 0.96, height * 0.3, 0])
      kit.solid([2.2, height * 0.5, 2.6], [side * span * 0.72, height * 0.78, 0], [0, 0, side * 0.75])
    }
    kit.solid([span * 1.1, 1.8, 2.2], [0, height - 1.4, 0])
    kit.stash = [span - 3.4, 0, 1.4]
  },
}
