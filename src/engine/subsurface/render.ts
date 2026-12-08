import { mineSign } from './signs'
import * as THREE from 'three'
import { MINE_SURVEY } from '../../game/data/mine-survey'
import { minePower } from '../../game/logic/mine-survey'
import { mineMaterials, updateMineLampMaterial } from './materials'
import type { Chunk } from '../world/chunk'
import { MINE, mineSections } from './layout'
import { mineGeometry } from './geometry'

const rendered = new WeakMap<Chunk, { nextMesh: number; finished: boolean }>()

function buildMineMesh(c: Chunk, d: ReturnType<typeof mineGeometry>[number], ox: number, oz: number) {
  const g = new THREE.BufferGeometry()
    .setAttribute('position', new THREE.BufferAttribute(d.vertices.slice(), 3))
    .setAttribute('color', new THREE.BufferAttribute(d.colors, 3))
    .setIndex(new THREE.BufferAttribute(d.indices, 1))
  const uv = new Float32Array((d.vertices.length / 3) * 2)
  // Dominant-plane UVs: using world y for the floor stretches rock into long stripes.
  for (let i = 0; i < d.vertices.length; i += 9) {
    const v = d.vertices
    const a = new THREE.Vector3(v[i + 3] - v[i], v[i + 4] - v[i + 1], v[i + 5] - v[i + 2])
    const b = new THREE.Vector3(v[i + 6] - v[i], v[i + 7] - v[i + 1], v[i + 8] - v[i + 2])
    const n = a.cross(b)
    const axis = Math.abs(n.y) >= Math.max(Math.abs(n.x), Math.abs(n.z)) ? 1 : Math.abs(n.x) > Math.abs(n.z) ? 0 : 2
    for (let k = 0; k < 3; k++) {
      const j = i + k * 3,
        t = (j / 3) * 2
      uv[t] = v[j + (axis === 0 ? 2 : 0)] / 3
      uv[t + 1] = v[j + (axis === 1 ? 2 : 1)] / 3
    }
  }
  if (d.material === 'floor')
    for (let i = 0; i < d.vertices.length; i += 3) {
      uv[(i / 3) * 2] = d.vertices[i] / 9
      uv[(i / 3) * 2 + 1] = d.vertices[i + 2] / 9
    }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  g.translate(-ox, 0, -oz)
  g.computeVertexNormals()
  const mesh = new THREE.Mesh(g, mineMaterials()[d.material])
  mesh.name = `subsurface:${d.material}`
  mesh.receiveShadow = true
  mesh.userData.cast = false
  c.group.add(mesh)
  c.geos.push(g)
}

function addMineDetails(c: Chunk) {
  for (let i = 0; i < mineSections.length; i += 10) {
    const s = mineSections[i]
    if (!MINE_SURVEY.faceLampSections.includes(i) || Math.floor(s.x / 64) !== c.cx || Math.floor(s.z / 64) !== c.cz) continue
    c.lamps.push({
      x: s.x + s.nx * s.half * 0.85,
      y: s.y + 2.5,
      z: s.z + s.nz * s.half * 0.85,
      indoor: true,
      source: 'task',
      circuit: MINE_SURVEY.circuit,
      kind: 'white',
      intensity: 28,
      distance: 15,
      color: 0xffdea6,
    })
  }
  for (const i of [30, 75, 175, 275, 375, 475, 575, 675]) {
    const s = mineSections[i]
    if (Math.floor(s.x / 64) !== c.cx || Math.floor(s.z / 64) !== c.cz) continue
    const sign = mineSign(s, c.cx * 64, c.cz * 64)
    c.group.add(sign)
    c.geos.push(sign.geometry)
  }
  // Entrance is deliberately open to daylight; no imaginary lights outside the rock.
  c.group.userData.subsurface = { entrance: [MINE.x, MINE.floor, MINE.z] }
}

/** Generate/attach one mine mesh per budget unit. Physical mine geometry is shared
 * with the chunk collision stage; this function only prepares its visual buffers. */
export function buildSubsurface(c: Chunk, render = true, meshBudget = Infinity): boolean {
  if (!c.mineGeometryReady) {
    c.mineGeometry = mineGeometry(c.cx, c.cz)
    c.mineGeometryReady = true
  }
  if (!render) return true
  let state = rendered.get(c)
  if (state?.finished) return true
  if (!state) {
    state = { nextMesh: 0, finished: false }
    rendered.set(c, state)
    updateMineLampMaterial(minePower().enabled)
  }
  const end = Math.min(c.mineGeometry.length, state.nextMesh + meshBudget)
  for (; state.nextMesh < end; state.nextMesh++) buildMineMesh(c, c.mineGeometry[state.nextMesh], c.cx * 64, c.cz * 64)
  if (state.nextMesh < c.mineGeometry.length) return false
  if (c.mineGeometry.length) addMineDetails(c)
  state.finished = true
  return true
}
