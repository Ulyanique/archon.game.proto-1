import { mineSign } from './signs'
import * as THREE from 'three'
import { mat } from '../materials'
import type { Chunk } from '../world/chunk'
import { MINE, mineSections } from './layout'
import { mineGeometry, type MineMaterial } from './geometry'

let materials: Record<MineMaterial, THREE.Material> | undefined
function mineMaterials() {
  if (materials) return materials
  const limestone = (mat('rock') as THREE.MeshStandardMaterial).clone()
  limestone.name = 'mine:limestone'
  limestone.color.set('#e5d6b8')
  limestone.vertexColors = true
  const ore = limestone.clone()
  ore.name = 'mine:zinc-face'
  ore.color.set('#555245')
  ore.metalness = 0.15
  materials = {
    limestone,
    ore,
    steel: new THREE.MeshStandardMaterial({
      color: '#6f6655',
      metalness: 0.65,
      roughness: 0.75,
    }),
    duct: new THREE.MeshStandardMaterial({ color: '#a39369', roughness: 0.86 }),
    cable: new THREE.MeshStandardMaterial({ color: '#211e1c', roughness: 0.9 }),
    lamp: new THREE.MeshStandardMaterial({
      color: '#fff1cc',
      emissive: '#ffdc99',
      emissiveIntensity: 2.1,
    }),
    wayfinding: new THREE.MeshStandardMaterial({
      color: '#7bbf85',
      emissive: '#56a96a',
      emissiveIntensity: 0.55,
      side: THREE.DoubleSide,
    }),
  }
  return materials
}
export function buildSubsurface(c: Chunk) {
  c.mineGeometry = mineGeometry(c.cx, c.cz)
  if (!c.mineGeometry.length) return
  const ox = c.cx * 64,
    oz = c.cz * 64
  for (const d of c.mineGeometry) {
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
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    g.translate(-ox, 0, -oz)
    g.computeVertexNormals()
    const mesh = new THREE.Mesh(g, mineMaterials()[d.material])
    mesh.name = `subsurface:${d.material}`
    mesh.receiveShadow = true
    // No shadow casters for the hidden stack of six levels. Local flash/work lights reveal the interior.
    mesh.userData.cast = false
    c.group.add(mesh)
    c.geos.push(g)
  }
  for (let i = 0; i < mineSections.length; i += 10) {
    const s = mineSections[i]
    if (s.distance < 40 || Math.floor(s.x / 64) !== c.cx || Math.floor(s.z / 64) !== c.cz) continue
    c.lamps.push({
      x: s.x + s.nx * s.half * 0.85,
      y: s.y + 2.5,
      z: s.z + s.nz * s.half * 0.85,
      indoor: true,
      source: 'task',
      kind: 'white',
      intensity: s.kind === 'cave' ? 42 : 28,
      distance: 15,
      color: 0xffdea6,
    })
  }
  for (const i of [30, 75, 175, 275, 375, 475, 575, 675]) {
    const s = mineSections[i]
    if (Math.floor(s.x / 64) !== c.cx || Math.floor(s.z / 64) !== c.cz) continue
    const sign = mineSign(s, ox, oz)
    c.group.add(sign)
    c.geos.push(sign.geometry)
  }
  // Entrance is deliberately open to daylight; no imaginary lights outside the rock.
  c.group.userData.subsurface = { entrance: [MINE.x, MINE.floor, MINE.z] }
}
