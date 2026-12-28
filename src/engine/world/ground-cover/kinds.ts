import * as THREE from 'three'
import type { Land } from '../../lands'
import { mulberry } from '../../noise'

export const COVER_KINDS = ['grass', 'stone', 'scrub', 'twig'] as const
export type CoverKind = (typeof COVER_KINDS)[number]
/** Сторона клетки покрова и наибольшее число предметов каждого вида в ней. */
export const PATCH = 16
export const CAPACITY: Record<CoverKind, number> = { grass: 100, stone: 48, scrub: 8, twig: 20 }

/** Сколько предметов приходится на клетку 16 × 16 м. */
export const DENSITY: Record<Land, Record<CoverKind, number>> = {
  steppe: { grass: 84, stone: 20, scrub: 2.2, twig: 0.8 },
  mesa: { grass: 20, stone: 46, scrub: 3, twig: 1 },
  dunes: { grass: 9, stone: 1.4, scrub: 0.6, twig: 0.4 },
  craters: { grass: 0, stone: 36, scrub: 0.3, twig: 5 },
  salt: { grass: 0, stone: 5, scrub: 0.15, twig: 0.5 },
  deadwood: { grass: 74, stone: 10, scrub: 5, twig: 20 },
}
/** Цвет камня и травы своего ландшафта: покров вырастает из земли, а не лежит чужим пятном. */
export const STONE_INK: Record<Land, readonly [number, number, number]> = {
  steppe: [0.3, 0.225, 0.155], mesa: [0.36, 0.17, 0.095], dunes: [0.4, 0.29, 0.18], craters: [0.085, 0.076, 0.07], salt: [0.6, 0.56, 0.5], deadwood: [0.2, 0.17, 0.13],
}
export const GRASS_INK: Record<Land, readonly [number, number, number]> = {
  steppe: [0.66, 0.5, 0.25], mesa: [0.66, 0.44, 0.2], dunes: [0.78, 0.6, 0.31], craters: [0.24, 0.2, 0.15], salt: [0.66, 0.58, 0.42], deadwood: [0.42, 0.37, 0.15],
}

interface Mesh { position: number[]; normal: number[]; color: number[]; sway: number[]; index: number[] }
const empty = (): Mesh => ({ position: [], normal: [], color: [], sway: [], index: [] })
function finish({ position, normal, color, sway, index }: Mesh) {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3))
  geometry.setAttribute('sway', new THREE.Float32BufferAttribute(sway, 1))
  geometry.setIndex(index)
  return geometry
}

/** Пучок из изогнутых травинок: тёмные у корня, светлые на концах, без прозрачной картинки. */
function grass(coarse: boolean) {
  // Вдали пучок держат семь травинок пошире: силуэт тот же, треугольников в семь раз меньше.
  const mesh = empty(), random = mulberry(9001), LEVELS = coarse ? 1 : 2, BLADES = coarse ? 7 : 17, wide = coarse ? 2.3 : 1
  for (let blade = 0; blade < BLADES; blade++) {
    const turn = blade * 2.4 + random() * 0.6, root = 0.02 + Math.sqrt(random()) * 0.2, height = 0.13 + random() ** 1.6 * 0.36, lean = 0.05 + random() * 0.2, width = 0.0065 + random() * 0.007
    const dx = Math.cos(turn), dz = Math.sin(turn), start = mesh.position.length / 3, tone = 0.8 + random() * 0.4
    for (let level = 0; level <= LEVELS; level++) {
      const t = level / LEVELS, out = root + lean * t * t, half = width * wide * (1 - t) * (1 - t * 0.2), shade = tone * (0.5 + 0.6 * t)
      for (const side of level === LEVELS ? [0] : [-1, 1]) {
        mesh.position.push(dx * out - dz * half * side, height * t, dz * out + dx * half * side)
        // Нормаль почти вверх: трава освещена как земля под ней, а не как стена.
        mesh.normal.push(dx * 0.35 - dz * side * 0.25, 0.9, dz * 0.35 + dx * side * 0.25)
        mesh.color.push(shade, shade, shade * 0.95)
        mesh.sway.push(t * t)
      }
    }
    for (let level = 0; level < LEVELS - 1; level++) { const a = start + level * 2; mesh.index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
    const last = start + (LEVELS - 1) * 2
    mesh.index.push(last, last + 1, last + 2)
  }
  return finish(mesh)
}

/** Сколотый камень: икосаэдр, срезанный несколькими плоскостями. */
function stone(coarse: boolean) {
  const source = new THREE.IcosahedronGeometry(1, coarse ? 0 : 1), at = source.getAttribute('position'), random = mulberry(9002)
  const cuts = Array.from({ length: 7 }, () => ({ n: new THREE.Vector3(random() - 0.5, random() - 0.35, random() - 0.5).normalize(), d: 0.52 + random() * 0.32 }))
  const point = new THREE.Vector3(), colors: number[] = []
  for (let i = 0; i < at.count; i++) {
    point.fromBufferAttribute(at, i)
    for (const { n, d } of cuts) { const over = point.dot(n) - d; if (over > 0) point.addScaledVector(n, -over) }
    at.setXYZ(i, point.x, point.y * 0.7, point.z)
    const shade = 0.55 + 0.5 * Math.min(1, Math.max(0, point.y + 0.45))
    colors.push(shade, shade, shade)
  }
  source.deleteAttribute('uv')
  source.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  source.setAttribute('sway', new THREE.Float32BufferAttribute(new Float32Array(at.count), 1))
  source.computeVertexNormals()
  return source
}

/** Прут треугольного сечения от точки к точке. */
function rod(mesh: Mesh, from: THREE.Vector3, to: THREE.Vector3, r0: number, r1: number, shade: number, sway0: number, sway1: number) {
  const axis = to.clone().sub(from).normalize(), side = new THREE.Vector3(0.3, 1, 0.2).cross(axis).normalize(), up = axis.clone().cross(side), start = mesh.position.length / 3
  for (const [point, r, sway] of [[from, r0, sway0], [to, r1, sway1]] as const) for (let k = 0; k < 3; k++) {
    const angle = (k / 3) * Math.PI * 2, nx = side.clone().multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle))
    mesh.position.push(point.x + nx.x * r, point.y + nx.y * r, point.z + nx.z * r)
    mesh.normal.push(nx.x, nx.y * 0.7 + 0.3, nx.z)
    mesh.color.push(shade, shade * 0.96, shade * 0.9)
    mesh.sway.push(sway)
  }
  for (let k = 0; k < 3; k++) { const n = (k + 1) % 3, a = start + k, b = start + n; mesh.index.push(a, a + 3, b, b, a + 3, b + 3) }
}

/** Прут издали: один треугольник вместо шести, чуть толще, чтобы не рябил. */
function blade(mesh: Mesh, from: THREE.Vector3, to: THREE.Vector3, r0: number, _r1: number, shade: number, sway0: number, sway1: number) {
  const axis = to.clone().sub(from).normalize(), side = new THREE.Vector3(0.3, 1, 0.2).cross(axis).normalize().multiplyScalar(r0 * 2), start = mesh.position.length / 3
  for (const [point, k, sway] of [[from, 1, sway0], [from, -1, sway0], [to, 0, sway1]] as const) {
    mesh.position.push(point.x + side.x * k, point.y + side.y * k, point.z + side.z * k)
    mesh.normal.push(0, 1, 0)
    mesh.color.push(shade, shade * 0.96, shade * 0.9)
    mesh.sway.push(sway)
  }
  mesh.index.push(start, start + 1, start + 2)
}

/** Сухая колючка: ветки расходятся из корня и загибаются внутрь шаром. */
function scrub(coarse: boolean) {
  const mesh = empty(), random = mulberry(9003), draw = coarse ? blade : rod
  for (let i = 0; i < 15; i++) {
    const turn = i * 2.4 + random(), tilt = 0.35 + random() * 1.0, length = 0.36 + random() * 0.3
    const mid = new THREE.Vector3(Math.cos(turn) * Math.sin(tilt), Math.cos(tilt), Math.sin(turn) * Math.sin(tilt)).multiplyScalar(length)
    const tip = mid.clone().multiplyScalar(1.35).add(new THREE.Vector3((random() - 0.5) * 0.3, 0.1 + random() * 0.12, (random() - 0.5) * 0.3))
    const shade = 0.6 + random() * 0.5
    draw(mesh, new THREE.Vector3(), mid, 0.011, 0.007, shade * 0.6, 0, 0.35)
    draw(mesh, mid, tip, 0.007, 0.002, shade, 0.35, 0.9)
    if (!coarse) rod(mesh, mid, tip.clone().add(new THREE.Vector3((random() - 0.5) * 0.35, (random() - 0.5) * 0.2, (random() - 0.5) * 0.35)), 0.005, 0.0015, shade, 0.35, 0.9)
  }
  return finish(mesh)
}

/** Опавшие сучья: кривая ветка с двумя отростками, лежащая на земле. */
function twig(coarse: boolean) {
  const mesh = empty(), random = mulberry(9004), draw = coarse ? blade : rod
  const bend = [new THREE.Vector3(-0.42, 0.025, 0), new THREE.Vector3(-0.08, 0.05, 0.07), new THREE.Vector3(0.25, 0.03, 0.02), new THREE.Vector3(0.52, 0.02, -0.08)]
  for (let i = 0; i < 3; i++) draw(mesh, bend[i]!, bend[i + 1]!, 0.021 - i * 0.005, 0.016 - i * 0.005, 0.8 + random() * 0.2, 0, 0)
  draw(mesh, bend[1]!, new THREE.Vector3(0.09, 0.07, 0.34), 0.011, 0.004, 0.9, 0, 0)
  draw(mesh, bend[2]!, new THREE.Vector3(0.4, 0.09, 0.22), 0.009, 0.003, 0.9, 0, 0)
  return finish(mesh)
}

const MAKERS: Record<CoverKind, (coarse: boolean) => THREE.BufferGeometry> = { grass, stone, scrub, twig }
/** `coarse` — вид для дальних клеток. */
export const coverGeometry = (kind: CoverKind, coarse = false) => MAKERS[kind](coarse)
