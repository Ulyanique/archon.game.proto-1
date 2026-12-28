import * as THREE from 'three'
import { loft, type Ring } from '../loft'
import { tinted, tone } from '../sculpt'
import { batchWeaponParts } from './batching'
import { held } from './held'

// ───── рука от первого лица ─────
// Кисть, пальцы и рукав — протяжки по суставам. Цвета лежат в вершинах, поэтому вся рука стоит двух вызовов:
// ткань (рукав, манжета, перчатка) и кожа (фаланги, ногти).
type Point = readonly [number, number, number]
const SLEEVE = tone('#6a6549'), CUFF = tone('#57523c'), GLOVE = tone('#3b362d'), STRAP = tone('#26241f'), PAD = tone('#4d463a')
const SKIN = tone('#8a6a56'), NAIL = tone('#a58a78')

const curve = (points: readonly Point[]) => new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, 'centripetal')
/** Кольца по кривой: радиус ведёт функция от доли пути, `flat` — насколько сечение сплюснуто. */
function rings(path: THREE.CatmullRomCurve3, from: number, to: number, steps: number, radius: (t: number) => number, flat = 1): Ring[] {
  return Array.from({ length: steps + 1 }, (_, i) => { const t = from + ((to - from) * i) / steps, { x, y, z } = path.getPoint(t), a = radius(t); return { x, y, z, a, b: a * flat } })
}

interface Digit { points: readonly Point[]; radius: number; /** Где кончается перчатка, 0–1. */ glove: number; nail: Point }
function digit(group: THREE.Group, cloth: THREE.Material, skin: THREE.Material, { points, radius, glove, nail }: Digit) {
  const path = curve(points), joints = points.length - 1
  // Сустав шире фаланги, к кончику палец сужается и закругляется.
  const girth = (t: number) => radius * (1.04 - t * 0.2) * (1 + 0.07 * Math.cos(t * joints * Math.PI * 2)) * (t > 0.93 ? Math.sqrt(Math.max(0.05, 1 - ((t - 0.93) / 0.07) ** 2 * 0.92)) : 1)
  group.add(new THREE.Mesh(tinted(loft(rings(path, 0, glove, 6, (t) => girth(t) * 1.1), { sides: 8 }), GLOVE), cloth))
  // Обрез перчатки — валик, из которого выходит палец.
  group.add(new THREE.Mesh(tinted(loft(rings(path, glove - 0.045, glove + 0.012, 2, (t) => girth(t) * 1.2), { sides: 8 }), STRAP), cloth))
  group.add(new THREE.Mesh(tinted(loft(rings(path, glove - 0.03, 1, 9, girth), { sides: 8, capStart: false }), SKIN), skin))
  const tip = path.getPoint(0.93), along = path.getTangent(0.93), out = new THREE.Vector3(...nail).normalize(), plate = new THREE.SphereGeometry(1, 7, 5).scale(radius * 0.52, radius * 0.16, radius * 0.72)
  const turn = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(out, along).normalize(), out, along)
  plate.applyMatrix4(turn).translate(tip.x + out.x * radius * 0.72, tip.y + out.y * radius * 0.72, tip.z + out.z * radius * 0.72)
  group.add(new THREE.Mesh(tinted(plate, NAIL), skin))
}

interface Pose { palm: readonly (readonly [Point, across: number, deep: number])[]; side: Point; digits: readonly Digit[]; elbow: Point; pads: readonly Point[] }
/** Правая на пистолетной рукояти: ладонь справа и сзади, средний–мизинец обходят её спереди, указательный на спуске. */
const GRIP: Pose = {
  palm: [[[0.004, -0.018, 0.112], 0.0265, 0.0215], [[0.001, -0.01, 0.088], 0.029, 0.021], [[-0.002, 0.002, 0.058], 0.037, 0.0205], [[0, 0.011, 0.022], 0.044, 0.0175], [[0.001, 0.014, -0.012], 0.0445, 0.015], [[-0.001, 0.013, -0.036], 0.041, 0.0115]],
  side: [0, 1, 0],
  digits: [
    { points: [[0.002, 0.049, -0.02], [0.004, 0.052, -0.05], [-0.003, 0.054, -0.076], [-0.021, 0.053, -0.0945], [-0.043, 0.051, -0.0935]], radius: 0.0094, glove: 0.42, nail: [0.1, 0.25, -1] },
    { points: [[0.002, 0.03, -0.026], [-0.003, 0.03, -0.05], [-0.03, 0.028, -0.057], [-0.062, 0.027, -0.051], [-0.0735, 0.027, -0.02]], radius: 0.0102, glove: 0.5, nail: [-1, 0.1, -0.1] },
    { points: [[0.001, 0.0085, -0.024], [-0.004, 0.0085, -0.046], [-0.03, 0.0065, -0.0535], [-0.062, 0.0055, -0.0475], [-0.0735, 0.0055, -0.014]], radius: 0.0099, glove: 0.5, nail: [-1, 0.1, -0.1] },
    { points: [[0, -0.012, -0.02], [-0.005, -0.0125, -0.04], [-0.03, -0.0145, -0.0485], [-0.06, -0.0155, -0.043], [-0.072, -0.0155, -0.015]], radius: 0.0088, glove: 0.5, nail: [-1, 0.1, -0.1] },
    { points: [[-0.006, 0.022, 0.066], [-0.026, 0.047, 0.056], [-0.052, 0.054, 0.036], [-0.0755, 0.052, 0.008], [-0.079, 0.0505, -0.03]], radius: 0.0126, glove: 0.52, nail: [-1, 0.45, 0] },
  ],
  elbow: [0.075, -0.235, 0.43],
  pads: [[0.0135, 0.047, -0.022], [0.0145, 0.028, -0.026], [0.0135, 0.0075, -0.024], [0.0115, -0.012, -0.02]],
}
/** Кулак вокруг черенка: указательный лежит рядом с остальными, а не тянется к спуску. */
const FIST: Pose = { ...GRIP, digits: [{ points: [[0.002, 0.0505, -0.022], [-0.003, 0.0515, -0.048], [-0.03, 0.05, -0.0555], [-0.061, 0.049, -0.05], [-0.0725, 0.049, -0.022]], radius: 0.0097, glove: 0.5, nail: [-1, 0.1, -0.1] }, ...GRIP.digits.slice(1)] }
/** Левая под цевьём: ладонь снизу, пальцы поднимаются по правой щеке, большой лежит вдоль левой. Начало координат — середина низа цевья. */
const SUPPORT: Pose = {
  palm: [[[-0.074, -0.062, 0.076], 0.0265, 0.0215], [[-0.06, -0.05, 0.058], 0.0295, 0.021], [[-0.036, -0.032, 0.032], 0.0385, 0.0195], [[-0.01, -0.0205, 0.008], 0.0445, 0.017], [[0.012, -0.0165, -0.006], 0.0445, 0.0145], [[0.028, -0.0135, -0.014], 0.04, 0.011]],
  side: [0.45, 0, -0.9],
  digits: [
    { points: [[0.018, -0.0145, -0.043], [0.036, -0.0065, -0.054], [0.0425, 0.018, -0.057], [0.0395, 0.042, -0.056], [0.034, 0.057, -0.054]], radius: 0.0094, glove: 0.5, nail: [1, 0.2, 0] },
    { points: [[0.022, -0.0145, -0.021], [0.039, -0.0065, -0.031], [0.0435, 0.019, -0.035], [0.0405, 0.045, -0.034], [0.034, 0.062, -0.032]], radius: 0.0102, glove: 0.5, nail: [1, 0.2, 0] },
    { points: [[0.021, -0.0145, 0.001], [0.038, -0.0065, -0.008], [0.0435, 0.018, -0.012], [0.0405, 0.042, -0.011], [0.034, 0.058, -0.009]], radius: 0.0099, glove: 0.5, nail: [1, 0.2, 0] },
    { points: [[0.017, -0.0145, 0.022], [0.035, -0.0075, 0.014], [0.0415, 0.013, 0.01], [0.0395, 0.033, 0.011], [0.034, 0.046, 0.013]], radius: 0.0088, glove: 0.5, nail: [1, 0.2, 0] },
    { points: [[-0.042, -0.024, 0.02], [-0.049, -0.003, 0.004], [-0.0465, 0.018, -0.016], [-0.0435, 0.032, -0.036], [-0.0415, 0.04, -0.055]], radius: 0.0124, glove: 0.52, nail: [-1, 0.25, 0] },
  ],
  elbow: [-0.17, -0.34, 0.5],
  pads: [],
}

/** Рукав в складках: сборка у манжеты, гладкий к локтю, тёмный ремешок перчатки поверх запястья. */
function forearm(group: THREE.Group, cloth: THREE.Material, wrist: THREE.Vector3, hold: THREE.Vector3, elbow: THREE.Vector3) {
  const path = new THREE.CatmullRomCurve3([hold, wrist, wrist.clone().lerp(elbow, 0.5).add(new THREE.Vector3(0, 0.012, 0)), elbow]), side = new THREE.Vector3(0, 1, 0)
  const start = 0.3, wrinkle = (t: number) => Math.sin(t * 46) * 0.0021 * (1.15 - t) + Math.sin(t * 83 + 1) * 0.0008
  group.add(new THREE.Mesh(tinted(loft(rings(path, 0.02, start + 0.12, 5, (t) => 0.0262 + t * 0.008), { sides: 12, side }), GLOVE), cloth))
  group.add(new THREE.Mesh(tinted(loft(rings(path, 0.13, 0.215, 3, (t) => 0.0292 + t * 0.006), { sides: 14, side }), STRAP), cloth))
  const fold = (seed: number) => (angle: number) => 1 + Math.sin(angle * 3 + seed) * 0.026 + Math.sin(angle * 5 - seed * 1.7) * 0.014
  const sleeve = rings(path, start, 1, 24, (t) => 0.0395 + (t - start) * 0.03 + wrinkle(t)).map((ring, i) => ({ ...ring, shape: fold(i * 0.85) }))
  // Внутренний край рукава уходит в глубину: виден проём, а не заглушка.
  group.add(new THREE.Mesh(tinted(loft([{ ...sleeve[1]!, a: 0.031, b: 0.031 }, { ...sleeve[0]!, a: 0.0335, b: 0.0335 }, ...sleeve], { sides: 18, side, capStart: false }), SLEEVE), cloth))
  group.add(new THREE.Mesh(tinted(loft(rings(path, start - 0.012, start + 0.085, 4, (t) => 0.0422 + Math.sin(((t - start + 0.012) / 0.097) * Math.PI) * 0.0014), { sides: 18, side }), CUFF), cloth))
}

const POSES = { grip: GRIP, fist: FIST, support: SUPPORT } as const
export function hand(pose: keyof typeof POSES) {
  const g = new THREE.Group(), { palm, side, digits, elbow, pads } = POSES[pose]
  const cloth = held('cloth', '#ffffff', 0.94, 0, true), skin = held('skin', '#ffffff', 0.62, 0, true)
  // Ладонь: скруглённый прямоугольник, а не эллипс — у кисти есть плоская тыльная сторона.
  const slab = (angle: number) => 1 / Math.pow(Math.abs(Math.cos(angle)) ** 3 + Math.abs(Math.sin(angle)) ** 3, 1 / 3)
  g.add(new THREE.Mesh(tinted(loft(palm.map(([[x, y, z], a, b]) => ({ x, y, z, a: a * 0.94, b, shape: slab })), { sides: 18, side: new THREE.Vector3(...side) }), GLOVE), cloth))
  for (const one of digits) digit(g, cloth, skin, one)
  for (const [x, y, z] of pads) g.add(new THREE.Mesh(tinted(new THREE.SphereGeometry(1, 9, 6).scale(0.0052, 0.0098, 0.0125).translate(x, y, z), PAD), cloth))
  const wrist = new THREE.Vector3(...palm[0]![0]), hold = new THREE.Vector3(...palm[1]![0])
  forearm(g, cloth, wrist, hold, new THREE.Vector3(...elbow))
  batchWeaponParts(g)
  return g
}
