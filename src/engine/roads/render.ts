import * as THREE from 'three'
import type { Chunk } from '../world/chunk'
import { roadMaterials } from './materials'
import { roadGeometry } from './geometry'
import { roadsNear, roadJunctions } from './network'

export function buildRoads(c: Chunk, render = true) {
  const ox = c.cx * 64,
    oz = c.cz * 64
  // Each segment belongs to ONE chunk. Neighbour physics must load with a 1-chunk margin.
  const segments = roadsNear(ox + 32, oz + 32).filter(
    (s) => Math.floor((s.a.x + s.b.x) / 2 / 64) === c.cx && Math.floor((s.a.z + s.b.z) / 2 / 64) === c.cz,
  )
  // All neighbours' junctions trim ribbons, even across a chunk boundary. Only the
  // owning chunk emits the shared patch: no overlapping disks or double colliders.
  if (!c.roadGeometryReady) {
    c.roadGeometry = roadGeometry(
      segments,
      undefined,
      roadJunctions(),
      (j) => Math.floor(j.x / 64) === c.cx && Math.floor(j.z / 64) === c.cz,
    )
    c.roadGeometryReady = true
  }
  if (!render) return
  for (const d of c.roadGeometry) {
    const g = new THREE.BufferGeometry()
      .setAttribute('position', new THREE.BufferAttribute(d.vertices.slice(), 3))
      .setIndex(new THREE.BufferAttribute(d.indices, 1))
    const uv = new Float32Array((d.vertices.length / 3) * 2)
    for (let i = 0; i < uv.length / 2; i++) {
      uv[i * 2] = d.vertices[i * 3]
      uv[i * 2 + 1] = d.vertices[i * 3 + 2]
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    g.translate(-ox, 0, -oz)
    g.computeVertexNormals()
    const mesh = new THREE.Mesh(g, roadMaterials()[d.material])
    mesh.receiveShadow = true
    mesh.userData.cast = d.material === 'concrete' || d.material === 'steel'
    mesh.castShadow = mesh.userData.cast
    c.group.add(mesh)
    c.geos.push(g)
  }
}
