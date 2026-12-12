import * as THREE from 'three'
import { Parts, batchStaticAssembly } from '../../assemblies'
import { bedStitch, bedTextile, linen } from '../../assemblies/resources'
import { createBedQuilt } from '../cloth-simulation'
import { mat } from '../../materials'

/** A padded, closed volume with a crowned top and tapered side wall (dimensions in metres). */
function paddedVolume(width: number, depth: number, height: number, crown: number, nx: number, nz: number) {
  const count = (nx + 1) * (nz + 1)
  const positions = new Float32Array(count * 6)
  const uvs = new Float32Array(count * 4)
  const indices: number[] = []
  const at = (x: number, z: number) => z * (nx + 1) + x

  for (let z = 0; z <= nz; z++) for (let x = 0; x <= nx; x++) {
    const i = at(x, z)
    const u = x / nx * 2 - 1
    const v = z / nz * 2 - 1
    const top = height + crown * Math.pow(Math.max(0, 1 - u * u), 1.35) * Math.pow(Math.max(0, 1 - v * v), 1.35)
    const px = u * width / 2
    const pz = v * depth / 2
    positions.set([px, top, pz], i * 3)
    positions.set([px * 0.96, 0.006, pz * 0.96], (i + count) * 3)
    uvs.set([x / nx, z / nz], i * 2)
    uvs.set([x / nx, z / nz], (i + count) * 2)
    if (x < nx && z < nz) {
      const a = i, b = at(x + 1, z), c = at(x, z + 1), d = at(x + 1, z + 1)
      indices.push(a, c, b, b, c, d)
      indices.push(a + count, b + count, c + count, b + count, d + count, c + count)
    }
  }

  const quad = (a: number, b: number, c: number, d: number) => indices.push(a, b, c, a, c, d)
  for (let z = 0; z < nz; z++) {
    const leftA = at(0, z), leftB = at(0, z + 1)
    const rightA = at(nx, z), rightB = at(nx, z + 1)
    quad(rightA, rightB, rightB + count, rightA + count)
    quad(leftA, leftA + count, leftB + count, leftB)
  }
  for (let x = 0; x < nx; x++) {
    const frontA = at(x, 0), frontB = at(x + 1, 0)
    const backA = at(x, nz), backB = at(x + 1, nz)
    quad(frontA, frontB, frontB + count, frontA + count)
    quad(backA, backA + count, backB + count, backB)
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  geometry.userData.ownedAssemblyGeometry = true
  return geometry
}

/** Обжитая кровать игрока: несущий каркас, матрас, пара объёмных подушек и неподвижное одеяло. */
export function buildBedDetails() {
  const p = new Parts()
  const wood = mat('wood')
  const dark = mat('dark')

  // Деревянное изголовье (-Z) и изножье (+Z) с угловыми стойками
  p.round('headboard-panel', wood, [0.94, 0.56, 0.042], [0, 0.76, -0.99], 0.014)
  p.box('headboard-cap', dark, [0.98, 0.036, 0.056], [0, 1.05, -0.99])
  for (const sx of [-0.45, 0.45]) {
    p.round('headboard-post', wood, [0.065, 1.06, 0.065], [sx, 0.53, -0.99], 0.018, 3)
    p.round('footboard-post', wood, [0.062, 0.68, 0.062], [sx, 0.34, 0.99], 0.016, 3)
  }
  // A real support structure: two side rails lock into the end posts, with closely spaced slats under the mattress.
  for (const sx of [-0.425, 0.425]) {
    p.round('bed-side-rail', wood, [0.075, 0.16, 1.94], [sx, 0.49, 0], 0.012, 3)
  }
  for (const z of [-0.72, -0.36, 0, 0.36, 0.72]) {
    p.box('bed-slat', wood, [0.78, 0.03, 0.055], [0, 0.585, z])
  }
  p.round('footboard-panel', wood, [0.92, 0.26, 0.036], [0, 0.52, 0.99], 0.025, 4)

  // Upholstered mattress shell with rounded corners and a visible tailored welt at the side.
  p.add('mattress-shell', paddedVolume(0.88, 1.84, 0.18, 0.002, 16, 28), linen, [1, 1, 1], [0, 0.59, 0.04])
  for (const x of [-0.443, 0.443]) {
    p.beam('mattress-side-welt', bedStitch, [x, 0.666, -0.78], [x, 0.666, 0.86], 0.003)
  }
  for (const z of [-0.88, 0.96]) {
    p.beam('mattress-end-welt', bedStitch, [-0.36, 0.666, z], [0.36, 0.666, z], 0.003)
  }

  // Soft headboard upholstery and rounded pillows provide a cushioned silhouette rather than a bare board.
  p.round('headboard-upholstery', linen, [0.78, 0.34, 0.035], [0, 0.77, -0.946], 0.055, 4)
  p.add('pillow-left', paddedVolume(0.42, 0.36, 0.095, 0.045, 12, 12), linen, [1, 1, 1], [-0.215, 0.766, -0.67])
  p.add('pillow-right', paddedVolume(0.42, 0.36, 0.095, 0.045, 12, 12), linen, [1, 1, 1], [0.215, 0.766, -0.67])

  // A finely sampled cloth surface has a soft, pre-settled drape; no ambient force animates it.
  const quiltMesh = createBedQuilt(bedTextile)
  p.g.add(quiltMesh)
  // Отстрочка наволочки и декоративные накладки изголовья с латунными креплениями.
  for (const x of [-0.31, -0.1, 0.1, 0.31]) {
    p.beam('headboard-upholstery-seam', bedStitch, [x, 0.62, -0.925], [x, 0.92, -0.925], 0.0025)
    p.cylinder('headboard-brass-pin', mat('orange'), 0.01, 0.008, [x, 0.91, -0.92], [Math.PI / 2, 0, 0])
  }

  // Домашние тапочки у северного края кровати
  for (const tz of [-0.14, 0.04]) {
    p.round('bed-slipper-sole', mat('cloth'), [0.21, 0.022, 0.086], [0.58, 0.012, tz], 0.008)
    p.round('bed-slipper-top', mat('orange'), [0.1, 0.03, 0.082], [0.55, 0.028, tz], 0.01)
  }

  batchStaticAssembly(p.g, new Set([quiltMesh]))
  ;(p.g.userData.parts as string[]).push(quiltMesh.name)
  return p.g
}
