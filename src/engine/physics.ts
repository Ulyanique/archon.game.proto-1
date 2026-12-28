import RAPIER from '@dimforge/rapier3d-compat'
import * as THREE from 'three'

export { RAPIER }
import type { FootstepSurface } from './surfaces'
export interface Owner { kind: 'terrain' | 'static' | 'vehicle' | 'prop' | 'actor' | 'player' | 'door' | 'lift'; ref?: any; part?: string; surface?: FootstepSurface }

export const STEP = 1 / 60

export class Physics {
  world: RAPIER.World
  owners = new Map<number, Owner>()
  private ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 })

  static async create() {
    // В сборке этот пакет подменяется на @dimforge/rapier3d (alias в vite.config):
    // WASM уходит отдельным файлом вместо base64 в бандле, −4 МБ к первой загрузке.
    // У -compat нужен явный init(), у лёгкого пакета его нет — читаем динамически без ворнинга Rollup.
    const maybeInit = Reflect.get(RAPIER as object, 'init')
    if (typeof maybeInit === 'function') await maybeInit.call(RAPIER)
    return new Physics()
  }
  constructor() {
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
    this.world.timestep = STEP
    this.world.integrationParameters.numSolverIterations = 6
  }
  step() { this.world.step() }

  own(c: RAPIER.Collider, o: Owner) { this.owners.set(c.handle, o); return c }
  removeCollider(c: RAPIER.Collider) { this.owners.delete(c.handle); this.world.removeCollider(c, true) }
  removeBody(b: RAPIER.RigidBody) {
    for (let i = 0; i < b.numColliders(); i++) this.owners.delete(b.collider(i).handle)
    this.world.removeRigidBody(b)
  }

  staticTrimesh(verts: Float32Array, idx: Uint32Array, o: Owner, flags?: RAPIER.TriMeshFlags) {
    const d = RAPIER.ColliderDesc.trimesh(verts, idx, flags).setFriction(0.9)
    return this.own(this.world.createCollider(d), o)
  }
  staticBox(x: number, y: number, z: number, hx: number, hy: number, hz: number, ry: number, o: Owner, tilt?: THREE.Quaternion) {
    const q = tilt ?? new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry)
    const d = RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }).setFriction(0.8)
    return this.own(this.world.createCollider(d), o)
  }
  staticBall(x: number, y: number, z: number, r: number, o: Owner) {
    return this.own(this.world.createCollider(RAPIER.ColliderDesc.ball(r).setTranslation(x, y, z).setFriction(0.9)), o)
  }
  dynamicBody(x: number, y: number, z: number, desc: RAPIER.ColliderDesc, o: Owner, opts: { ld?: number; ad?: number; ccd?: boolean; rot?: number } = {}) {
    const rb = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z).setLinearDamping(opts.ld ?? 0.05).setAngularDamping(opts.ad ?? 0.4).setCcdEnabled(opts.ccd ?? false)
        .setRotation(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), opts.rot ?? 0)),
    )
    const col = this.world.createCollider(desc, rb)
    this.owners.set(col.handle, o)
    return { rb, col }
  }
  kinematicBody(x: number, y: number, z: number, desc: RAPIER.ColliderDesc, o: Owner) {
    const rb = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y, z))
    const col = this.world.createCollider(desc, rb)
    this.owners.set(col.handle, o)
    return { rb, col }
  }

  raycast(origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number, excludeBody?: RAPIER.RigidBody, predicate?: (c: RAPIER.Collider) => boolean) {
    this.ray.origin = { x: origin.x, y: origin.y, z: origin.z }
    this.ray.dir = { x: dir.x, y: dir.y, z: dir.z }
    const hit = this.world.castRayAndGetNormal(this.ray, maxDist, true, undefined, undefined, undefined, excludeBody, predicate)
    if (!hit) return null
    return {
      dist: hit.timeOfImpact,
      point: new THREE.Vector3(origin.x + dir.x * hit.timeOfImpact, origin.y + dir.y * hit.timeOfImpact, origin.z + dir.z * hit.timeOfImpact),
      normal: new THREE.Vector3(hit.normal.x, hit.normal.y, hit.normal.z),
      collider: hit.collider,
      owner: this.owners.get(hit.collider.handle),
      /** Луч вышел через изнанку треугольной сетки: начало луча внутри тела или под рельефом. */
      backface: hit.collider.shapeType() === RAPIER.ShapeType.TriMesh && hit.featureId === 1,
    }
  }
  /** есть ли прямая видимость между точками (игнорируя акторов) */
  los(a: THREE.Vector3, b: THREE.Vector3, excludeBody?: RAPIER.RigidBody): boolean {
    const d = b.clone().sub(a); const len = d.length(); if (len < 0.01) return true
    d.divideScalar(len)
    const h = this.raycast(a, d, len - 0.1, excludeBody, (c) => { const o = this.owners.get(c.handle); return !o || (o.kind !== 'actor' && o.kind !== 'player') })
    return !h
  }
}
