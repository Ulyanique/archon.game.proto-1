import * as THREE from 'three'
import type { MatId } from '../materials'
import { loft, type Ring } from '../models/loft'
import { hashStr, mulberry } from '../noise'

export const FLORA = ['snag', 'stump', 'log', 'charred', 'saxaul'] as const
export type FloraKind = (typeof FLORA)[number]
export const FLORA_VARIANTS = 4
export interface FloraModel { parts: { mat: MatId; geometry: THREE.BufferGeometry }[]; /** Ствол для столкновений: полуширина и высота; лежачий — вдоль X. */ trunk: { half: number; height: number; length?: number } }

type Random = () => number
/** Сук: дуга с изломом, на котором растут сучья помельче. Глубина считает поколения. */
function limb(out: THREE.BufferGeometry[], from: THREE.Vector3, direction: THREE.Vector3, length: number, radius: number, depth: number, random: Random, tips: THREE.Vector3[], droop: number, coarse: boolean) {
  const STEPS = coarse ? 2 : depth > 1 ? 4 : 3, rings: Ring[] = [], point = from.clone(), aim = direction.clone().normalize(), knots: { at: THREE.Vector3; aim: THREE.Vector3; r: number }[] = []
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS, r = radius * (1 - t * 0.78)
    rings.push({ x: point.x, y: point.y, z: point.z, a: r })
    if (i > 0) knots.push({ at: point.clone(), aim: aim.clone(), r })
    aim.add(new THREE.Vector3((random() - 0.5) * 0.55, (random() - 0.5) * 0.3 - droop * t, (random() - 0.5) * 0.55)).normalize()
    point.addScaledVector(aim, length / STEPS)
  }
  out.push(loft(rings, { sides: coarse ? 3 : depth > 1 ? 5 : 3, capStart: false, capEnd: !coarse && depth > 1 }))
  tips.push(knots.at(-1)!.at)
  if (depth <= 1) return
  const count = 2 + Math.floor(random() * 2)
  for (let i = 0; i < count; i++) {
    const knot = knots[Math.min(knots.length - 1, 1 + Math.floor(random() * (knots.length - 1)))]!, turn = random() * Math.PI * 2
    const away = new THREE.Vector3(Math.cos(turn), 0.15 + random() * 0.5, Math.sin(turn)).addScaledVector(knot.aim, 0.9)
    limb(out, knot.at, away, length * (0.42 + random() * 0.25), knot.r * 0.72, depth - 1, random, tips, droop, coarse)
  }
}
const roots = (seed: number, spread: number) => (angle: number) => 1 + spread * (0.5 + 0.5 * Math.sin(angle * 5 + seed)) ** 2

const own = (random: Random) => mulberry(Math.floor(random() * 1e9))

function standing(random: Random, burnt: boolean, coarse: boolean): FloraModel {
  const height = (burnt ? 3.6 : 6.4) + random() * (burnt ? 3 : 4.4), radius = 0.18 + random() * 0.13, seed = random() * 9, rings: Ring[] = [], LEVELS = coarse ? 4 : 8, bend = (random() - 0.5) * 0.5, twist = random() * 6
  const line = (t: number) => new THREE.Vector3(Math.sin(t * 2.6 + twist) * bend * t, t * height, Math.cos(t * 2.1 + twist) * bend * t)
  for (let i = 0; i <= LEVELS; i++) {
    const t = i / LEVELS, { x, y, z } = line(t), flare = 1 + 1.1 * Math.max(0, 1 - t * 7), r = radius * (1 - t * 0.72) * flare
    rings.push({ x, y: y - (i ? 0 : 0.5), z, a: r, shape: t < 0.16 ? roots(seed, 0.45 * (1 - t * 6)) : (a) => 1 + 0.07 * Math.sin(a * 3 + seed + t * 9) })
  }
  const wood = [loft(rings, { sides: coarse ? 5 : 9, capStart: false, capEnd: !coarse })], tips: THREE.Vector3[] = [], count = burnt ? 4 + Math.floor(random() * 3) : 8 + Math.floor(random() * 4)
  for (let i = 0; i < count; i++) {
    const mine = own(random), t = 0.34 + 0.6 * (i / count) + mine() * 0.05, turn = i * 2.4 + mine(), rise = burnt ? 0.5 : 0.1 + mine() * 0.5
    limb(wood, line(t), new THREE.Vector3(Math.cos(turn), rise, Math.sin(turn)), (burnt ? 1.25 : 2.1) * (1.25 - t * 0.6) * (0.7 + mine() * 0.6), radius * (1 - t * 0.72) * 0.6, burnt || coarse ? 1 : 2, mine, tips, burnt ? 0 : 0.12, coarse)
  }
  return { parts: wood.map((geometry) => ({ mat: burnt ? 'charred' : 'bark', geometry })), trunk: { half: radius * 0.9, height: Math.min(3.4, height) } }
}
const MAKERS: Record<FloraKind, (random: Random, coarse: boolean) => FloraModel> = {
  snag: (random, coarse) => standing(random, false, coarse),
  charred: (random, coarse) => standing(random, true, coarse),
  stump(random, coarse) {
    const r = 0.22 + random() * 0.18, h = 0.35 + random() * 0.6, seed = random() * 9
    // Рваный слом: край пня поднимается щепой.
    const top: Ring = { x: 0.03, y: h, z: 0, a: r, shape: (a) => 1 + 0.12 * Math.sin(a * 7 + seed) }
    return { parts: [{ mat: 'bark', geometry: loft([{ x: 0, y: -0.4, z: 0, a: r * 1.8, shape: roots(seed, 0.5) }, { x: 0, y: 0.1, z: 0, a: r * 1.25, shape: roots(seed, 0.2) }, { x: 0.02, y: h * 0.7, z: 0, a: r * 1.02 }, top, { x: 0.05, y: h + 0.22, z: 0.04, a: r * 0.3 }], { sides: coarse ? 5 : 11 }) }], trunk: { half: r, height: h } }
  },
  log(random, coarse) {
    const length = 3.4 + random() * 3, r = 0.2 + random() * 0.12, seed = random() * 9, rings: Ring[] = []
    const LEVELS = coarse ? 2 : 6
    for (let i = 0; i <= LEVELS; i++) { const t = i / LEVELS; rings.push({ x: (t - 0.5) * length, y: r * 0.62 + Math.sin(t * 4 + seed) * 0.05, z: Math.sin(t * 3 + seed) * 0.14, a: r * (1.1 - t * 0.45), shape: i ? undefined : roots(seed, 0.4) }) }
    const wood = [loft(rings, { sides: coarse ? 5 : 9, side: new THREE.Vector3(0, 1, 0) })], tips: THREE.Vector3[] = []
    for (let i = 0; i < 3; i++) limb(wood, new THREE.Vector3((0.1 + i * 0.13) * length, r, 0), new THREE.Vector3(0.5, 0.8, i % 2 ? 0.9 : -0.9), 0.7 + random() * 0.5, r * 0.3, 1, own(random), tips, 0, coarse)
    return { parts: wood.map((geometry) => ({ mat: 'bark', geometry })), trunk: { half: r, height: r * 1.5, length } }
  },
  /** Живое дерево пустыни: кривые стволы из одного корня и метёлки тонкой зелени. */
  saxaul(random, coarse) {
    const wood: THREE.BufferGeometry[] = [], tips: THREE.Vector3[] = [], count = 3 + Math.floor(random() * 2)
    for (let i = 0; i < count; i++) { const mine = own(random), turn = (i / count) * Math.PI * 2 + mine(); limb(wood, new THREE.Vector3(Math.cos(turn) * 0.1, -0.15, Math.sin(turn) * 0.1), new THREE.Vector3(Math.cos(turn) * 0.7, 1, Math.sin(turn) * 0.7), 2.1 + mine() * 0.8, 0.1 + mine() * 0.05, 3, mine, tips, -0.08, coarse) }
    const parts: FloraModel['parts'] = wood.map((geometry) => ({ mat: 'bark', geometry }))
    for (const [i, tip] of tips.entries()) if (tip.y > 1 && !(coarse && i % 2)) for (let k = 0; k < (coarse ? 1 : 2); k++) {
      const size = (0.75 + random() * 0.45) * (coarse ? 1.5 : 1), plane = new THREE.PlaneGeometry(size, size * 0.95)
      plane.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((random() - 0.5) * 0.8, k * 1.57 + random(), (random() - 0.5) * 0.6)).setPosition(tip.x, tip.y + size * 0.2, tip.z))
      parts.push({ mat: 'saxaul', geometry: plane })
    }
    return { parts, trunk: { half: 0.22, height: 1.5 } }
  },
}

const models = new Map<string, FloraModel>()
/** Четыре варианта каждого вида на всю игру; `coarse` — тот же силуэт для дали, раз в десять легче. */
export function floraModel(kind: FloraKind, variant: number, coarse = false): FloraModel {
  const key = `${kind}:${variant}:${coarse}`, known = models.get(key)
  if (known) return known
  const model = MAKERS[kind](mulberry(hashStr(`flora:${kind}:${variant}`)), coarse)
  models.set(key, model)
  return model
}
