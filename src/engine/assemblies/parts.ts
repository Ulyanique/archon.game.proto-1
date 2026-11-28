import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { box, cyl, geo, ring } from './resources'

export class Parts {
  g = new THREE.Group()
  add(name: string, geometry: THREE.BufferGeometry, material: THREE.Material, scale: number[], pos: number[], rot: number[] = []) {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.name = name
    mesh.scale.set(scale[0], scale[1], scale[2])
    mesh.position.set(pos[0], pos[1], pos[2])
    mesh.rotation.set(rot[0] ?? 0, rot[1] ?? 0, rot[2] ?? 0)
    mesh.castShadow = true
    mesh.receiveShadow = true
    this.g.add(mesh)
    return mesh
  }
  box(name: string, m: THREE.Material, size: number[], pos: number[], rot: number[] = []) {
    return this.add(name, box, m, size, pos, rot)
  }
  round(name: string, m: THREE.Material, size: number[], pos: number[], radius = 0.025, segments = 2) {
    const key = `round:${size}:${radius}:${segments}`
    return this.add(
      name,
      geo(key, () => new RoundedBoxGeometry(size[0], size[1], size[2], segments, radius)),
      m,
      [1, 1, 1],
      pos,
    )
  }
  cylinder(name: string, m: THREE.Material, r: number, h: number, pos: number[], rot: number[] = []) {
    return this.add(name, cyl, m, [r, h, r], pos, rot)
  }
  beam(name: string, m: THREE.Material, a: number[], b: number[], radius: number, taper = 1) {
    const from = new THREE.Vector3(...a),
      to = new THREE.Vector3(...b),
      dir = to.clone().sub(from)
    const gg = geo(`taper:${taper}`, () => new THREE.CylinderGeometry(taper, 1, 1, 10))
    const mesh = this.add(name, gg, m, [radius, dir.length(), radius], from.add(to).multiplyScalar(0.5).toArray())
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
    return mesh
  }
  ring(name: string, m: THREE.Material, radius: number, pos: number[], rot: number[] = []) {
    return this.add(name, ring, m, [radius, radius, radius], pos, rot)
  }
}
