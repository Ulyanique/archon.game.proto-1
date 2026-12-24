import * as THREE from 'three'
import { boxGeo, type MatId } from '../materials'
import { loft, type LoftOptions, type Ring } from '../models/loft'
import type { LandmarkModel } from './types'

type Point = readonly [number, number, number]
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0)

/** Набор деталей ориентира: балка, плита, труба, протяжка. Детали складываются по материалам при сборке чанка. */
export class Kit implements LandmarkModel {
  parts: LandmarkModel['parts'] = []
  solids: LandmarkModel['solids'] = []
  stash?: Point
  add(mat: MatId, geometry: THREE.BufferGeometry) {
    this.parts.push({ mat, geometry })
    return this
  }
  box(mat: MatId, [sx, sy, sz]: Point, [x, y, z]: Point, [rx, ry, rz]: Point = [0, 0, 0], solid = false) {
    this.add(mat, boxGeo(sx, sy, sz).applyMatrix4(_m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _one)))
    return solid ? this.solid([sx, sy, sz], [x, y, z], [rx, ry, rz], mat) : this
  }
  /** Невидимое препятствие: форма столкновений проще видимой. */
  solid([sx, sy, sz]: Point, [x, y, z]: Point, [rx, ry, rz]: Point = [0, 0, 0], mat: MatId = 'concrete') {
    this.solids.push({ x, y, z, sx, sy, sz, rx, ry, rz, mat })
    return this
  }
  /** Балка от точки до точки: ферма, раскос, перекладина. */
  beam(mat: MatId, from: Point, to: Point, width: number, depth = width) {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), length = a.distanceTo(b), geometry = boxGeo(width, length, depth)
    _q.setFromUnitVectors(UP, b.clone().sub(a).normalize())
    return this.add(mat, geometry.applyMatrix4(_m.compose(a.add(b).multiplyScalar(0.5), _q, _one)))
  }
  pipe(mat: MatId, path: readonly Point[], radius: number, sides = 8, caps = true) {
    return this.add(mat, loft(path.map(([x, y, z]) => ({ x, y, z, a: radius })), { sides, capStart: caps, capEnd: caps }))
  }
  loft(mat: MatId, rings: readonly Ring[], options?: LoftOptions) { return this.add(mat, loft(rings, options)) }
}
