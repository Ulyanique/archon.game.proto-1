import * as THREE from 'three'
import { X } from '../../ctx'
import { saveVehicleMotion, restoreVehicleMotion } from '../motion'
import { BOAT } from './config'
import { boatModel } from './model'
import { waterSurfaceAt } from '../../water/column'
import { boatPhysics } from './physics'
import type { BoatSave } from './save'

export const initialBoatSave = (): BoatSave => ({
  pos: [BOAT.spawn.x, BOAT.spawn.y, BOAT.spawn.z],
  rotation: [0, Math.sin(Math.PI / 4), 0, Math.cos(Math.PI / 4)],
  occupied: false,
  moored: true,
  port: 0,
  cameraMode: 'chase',
})

export class Boat {
  physics
  model = boatModel()
  current = new THREE.Vector3()
  prev = new THREE.Vector3()
  currentQ = new THREE.Quaternion()
  prevQ = new THREE.Quaternion()
  occupied = false
  moored = true
  port = 0
  cameraMode: 'cockpit' | 'chase' = 'chase'
  heading = 0
  suspended = false

  constructor(s: BoatSave) {
    this.physics = boatPhysics(X.phys, ...s.pos, 0, waterSurfaceAt)
    this.physics.body.setRotation({ x: s.rotation[0], y: s.rotation[1], z: s.rotation[2], w: s.rotation[3] }, true)
    restoreVehicleMotion(this.physics.body, s)
    this.current.fromArray(s.pos)
    this.prev.copy(this.current)
    this.currentQ.fromArray(s.rotation)
    this.prevQ.copy(this.currentQ)
    this.occupied = s.occupied
    this.moored = s.moored
    this.port = s.port
    this.cameraMode = s.cameraMode
    this.heading = this.yaw()
    X.scene.add(this.model.group, this.model.ropes)
    for (let i = 0; i < this.physics.body.numColliders(); i++) X.phys.owners.get(this.physics.body.collider(i).handle)!.ref = this
  }

  yaw() {
    const f = new THREE.Vector3(0, 0, 1).applyQuaternion(this.currentQ)
    return Math.atan2(f.x, f.z)
  }

  local(x: number, y: number, z: number) {
    return new THREE.Vector3(x, y, z).applyQuaternion(this.currentQ).add(this.current)
  }

  save(): BoatSave {
    return {
      pos: this.current.toArray() as BoatSave['pos'],
      rotation: this.currentQ.toArray() as BoatSave['rotation'],
      occupied: this.occupied,
      moored: this.moored,
      port: this.port,
      cameraMode: this.cameraMode,
      ...saveVehicleMotion(this.physics.body),
    }
  }

  dispose() {
    X.scene.remove(this.model.group, this.model.ropes)
    this.model.dispose()
    this.physics.dispose()
  }
}
