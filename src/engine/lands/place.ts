import { FLORA_VARIANTS, floraModel, type FloraKind } from '../flora/trunk'
import { LANDMARK_VARIANTS, LANDMARKS, landmarkModel, type LandmarkKind } from '../landmarks/catalog'
import { hash2, mulberry, noise2 } from '../noise'
import type { ScatterContext } from '../sites/chunk-parts/context'
import type { Spec } from '../sites/types'
import { CHUNK } from '../terrain/config'
import { heightAt } from '../terrain/height'
import { landAt, landReach, landWeights } from './map'
import { LANDS, type Land } from './types'

/** Сколько деревьев на чанк и каких: первое число — среднее количество, дальше доли видов. */
const FLORA_MIX: Record<Land, { count: number; kinds: readonly (readonly [FloraKind, number])[] }> = {
  steppe: { count: 1.3, kinds: [['saxaul', 0.62], ['stump', 0.16], ['log', 0.22]] },
  mesa: { count: 1.1, kinds: [['saxaul', 0.8], ['log', 0.2]] },
  dunes: { count: 0.7, kinds: [['saxaul', 0.9], ['snag', 0.1]] },
  craters: { count: 2.6, kinds: [['charred', 0.78], ['stump', 0.22]] },
  salt: { count: 0.12, kinds: [['log', 1]] },
  deadwood: { count: 24, kinds: [['snag', 0.68], ['stump', 0.12], ['log', 0.14], ['saxaul', 0.06]] },
}
/** Шаг сетки ориентиров: до следующего — пара минут пешком, и его видно от предыдущего. */
export const LANDMARK_CELL = 236
const LOOT = [['c_scrap', 3], ['c_circuit', 1], ['f_ration', 1], ['d_water', 1], ['m_bandage', 2], ['c_chem', 2], ['e_battery', 1], ['t_lockpick', 2], ['a_9mm', 14], ['a_762', 10], ['a_12g', 6], ['m_stim', 1]] as const

/** Невидимая коробка под моделью: физика и поиск пути видят обычный твёрдый ящик. */
function solid(id: string, base: { x: number; y: number; z: number; ry: number }, x: number, y: number, z: number, size: readonly [number, number, number], turn: readonly [number, number, number], mat: string): Spec {
  const c = Math.cos(base.ry), s = Math.sin(base.ry)
  return { id, k: 'box', hidden: true, solid: true, x: base.x + x * c + z * s, y: base.y + y, z: base.z - x * s + z * c, sx: size[0], sy: size[1], sz: size[2], rx: turn[0], ry: base.ry + turn[1], rz: turn[2], mat }
}

/** Деревья: куртинами, у каждого места своя последовательность случайных чисел. */
export function scatterFlora({ out, cx, cz, x0, z0, nearSite }: ScatterContext) {
  const random = mulberry(Math.floor(hash2(cx, cz, 6203) * 1e9)), middle = landWeights(x0 + CHUNK / 2, z0 + CHUNK / 2)
  let average = 0
  for (const land of LANDS) average += middle[land] * FLORA_MIX[land].count
  const tries = Math.ceil(average * 1.7)
  for (let i = 0; i < tries; i++) {
    const x = x0 + random() * CHUNK, z = z0 + random() * CHUNK, chance = random(), roll = random(), variant = Math.floor(random() * FLORA_VARIANTS), size = 0.8 + random() * 0.5, ry = random() * Math.PI * 2
    if (landReach(x, z) < 0.35 && Math.hypot(x, z) < 180) continue
    if (chance * 1.7 > 0.75 + noise2(x * 0.021 + 3, z * 0.021) * 1.5 + 0.25 || nearSite(x, z, 9)) continue
    const mix = FLORA_MIX[landAt(x, z)].kinds
    let kind = mix[0]![0], sum = 0
    for (const [one, share] of mix) { sum += share; if (roll < sum) { kind = one; break } }
    const y = heightAt(x, z), id = `fl${cx}_${cz}_${i}`, { trunk } = floraModel(kind, variant)
    if (Math.abs(heightAt(x + 1.2, z) - y) + Math.abs(heightAt(x, z + 1.2) - y) > 1.4) continue
    out.push({ id, k: 'flora', kind, variant, x, y, z, ry, size })
    const base = { x, y, z, ry }
    if (trunk.length) out.push(solid(`${id}:s`, base, 0, trunk.height * size * 0.5, 0, [trunk.length * size, trunk.height * size, trunk.half * 2 * size], [0, 0, 0], 'wood'))
    else out.push(solid(`${id}:s`, base, 0, trunk.height * size * 0.5, 0, [trunk.half * 2 * size, trunk.height * size, trunk.half * 2 * size], [0, 0, 0], 'wood'))
  }
}

const byLand = Object.fromEntries(LANDS.map((land) => [land, (Object.keys(LANDMARKS) as LandmarkKind[]).filter((kind) => (LANDMARKS[kind].lands as readonly Land[]).includes(land))])) as Record<Land, LandmarkKind[]>

export interface LandmarkSpot { id: string; kind: LandmarkKind; variant: number; x: number; y: number; z: number; ry: number }
const spots = new Map<string, LandmarkSpot | null>()
/** Ориентир ячейки или пустое место: крутой склон и чужой участок его не принимают. */
export function landmarkFor(i: number, j: number, nearSite: ScatterContext['nearSite']): LandmarkSpot | null {
  const key = `${i},${j}`, known = spots.get(key)
  if (known !== undefined) return known
  const random = mulberry(Math.floor(hash2(i, j, 6301) * 1e9))
  let spot: LandmarkSpot | null = null
  if (random() < 0.72) {
    const list = Array.from({ length: 4 }, () => [(i + 0.12 + random() * 0.76) * LANDMARK_CELL, (j + 0.12 + random() * 0.76) * LANDMARK_CELL] as const), pick = random(), variant = Math.floor(random() * LANDMARK_VARIANTS), ry = random() * Math.PI * 2
    for (const [x, z] of list) {
      if (landReach(x, z) < 0.9) continue
      const kinds = byLand[landAt(x, z)], kind = kinds[Math.floor(pick * kinds.length)]!, { radius, slope = 0.35, sink = 0.2 } = LANDMARKS[kind] as import('../landmarks/types').LandmarkRecipe
      if (nearSite(x, z, radius + 22)) continue
      let low = heightAt(x, z), high = low
      for (let k = 0; k < 8; k++) { const h = heightAt(x + Math.cos(k * 0.785) * radius * 0.7, z + Math.sin(k * 0.785) * radius * 0.7); low = Math.min(low, h); high = Math.max(high, h) }
      if (high - low > radius * slope) continue
      spot = { id: `lm${i}_${j}`, kind, variant, x, y: low + (high - low) * 0.35 - sink, z, ry }
      break
    }
  }
  spots.set(key, spot)
  return spot
}

export function scatterLandmarks({ out, x0, z0, nearSite, danger }: ScatterContext) {
  const reach = (v: number) => Math.floor(v / LANDMARK_CELL)
  for (let j = reach(z0); j <= reach(z0 + CHUNK - 0.01); j++) for (let i = reach(x0); i <= reach(x0 + CHUNK - 0.01); i++) {
    const spot = landmarkFor(i, j, nearSite)
    if (!spot || spot.x < x0 || spot.x >= x0 + CHUNK || spot.z < z0 || spot.z >= z0 + CHUNK) continue
    const { id, kind, variant, x, y, z, ry } = spot, { solids, stash } = landmarkModel(kind, variant), random = mulberry(Math.floor(hash2(i, j, 6302) * 1e9)), c = Math.cos(ry), s = Math.sin(ry)
    // Рассыпанные раньше камни не должны торчать сквозь борт и крышу.
    const { radius } = LANDMARKS[kind]
    for (let k = out.length - 1; k >= 0; k--) if ((out[k]!.k === 'rock' || out[k]!.k === 'flora' || out[k]!.id.startsWith('fl')) && Math.hypot(out[k]!.x - x, out[k]!.z - z) < radius * 0.8) out.splice(k, 1)
    out.push({ id, k: 'landmark', kind, variant, x, y, z, ry })
    solids.forEach((one, k) => out.push(solid(`${id}:s${k}`, spot, one.x, one.y, one.z, [one.sx, one.sy, one.sz], [one.rx, one.ry, one.rz], one.mat)))
    if (stash) {
      const wx = x + stash[0] * c + stash[2] * s, wz = z - stash[0] * s + stash[2] * c, pick = () => LOOT[Math.floor(random() * LOOT.length)]!, count = 2 + Math.floor(random() * 2)
      out.push({ id: `${id}:c`, k: 'container', x: wx, y: Math.max(heightAt(wx, wz), y + stash[1]), z: wz, ry: ry + random(), name: LANDMARKS[kind].stash, loot: Array.from({ length: count }, () => { const [item, most] = pick(); return [item, 1 + Math.floor(random() * most)] }) })
    }
    if (random() < 0.22 + danger * 0.2) {
      const type = random() < 0.55 ? 'raider' : 'hound', turn = random() * 6.28, ex = x + Math.cos(turn) * (radius + 5), ez = z + Math.sin(turn) * (radius + 5)
      out.push({ id: `${id}:e`, k: 'enemy', type, x: ex, y: heightAt(ex, ez), z: ez, wander: true })
    }
  }
}
