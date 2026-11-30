import { waterAt } from '../../water/column'
import type { VehicleCameraMode } from './camera'
import * as THREE from 'three'
import { X } from '../../ctx'
import { heightAt } from '../../terrain'
import { BUGGY, BUGGY_LAYOUT as L, WHEELS } from './config'
import { buggyModel } from './model'
import { buggyPhysics } from './physics'

import { type BuggySave } from './save'
export type { BuggySave } from './save'
import { saveVehicleMotion, restoreVehicleMotion } from '../motion'
export class Buggy {
  readonly model = buggyModel()
  readonly physics
  cameraMode: VehicleCameraMode = 'cockpit'
  headlights = false
  occupied = false
  dormant = false
  suspended = false
  idle = 0
  wasSleeping = false
  readonly prev = new THREE.Vector3()
  readonly current = new THREE.Vector3()
  readonly prevQ = new THREE.Quaternion()
  readonly currentQ = new THREE.Quaternion()
  heading = 0
  constructor(save?: BuggySave) {
    this.headlights = save?.headlights ?? false
    this.cameraMode = save?.cameraMode === 'chase' ? 'chase' : 'cockpit'
    const p = save?.pos ?? [BUGGY.spawn.x, heightAt(BUGGY.spawn.x, BUGGY.spawn.z) + 0.8, BUGGY.spawn.z]
    this.physics = buggyPhysics(X.phys, p[0], p[1], p[2], BUGGY.spawn.yaw, save)
    if (save) this.physics.body.setRotation({ x: save.rotation[0], y: save.rotation[1], z: save.rotation[2], w: save.rotation[3] }, true)
    if (save) restoreVehicleMotion(this.physics.body, save)
    for (let i = 0; i < this.physics.body.numColliders(); i++) {
      const owner = X.phys.owners.get(this.physics.body.collider(i).handle)
      if (owner) owner.ref = this
    }
    this.current.copy(this.physics.body.translation())
    this.prev.copy(this.current)
    this.currentQ.copy(this.physics.body.rotation())
    this.prevQ.copy(this.currentQ)
    this.heading = this.yaw()
    X.scene.add(this.model.group)
  }
  yaw() {
    const f = new THREE.Vector3(0, 0, 1).applyQuaternion(this.currentQ)
    return Math.atan2(f.x, f.z)
  }
  local(x: number, y: number, z: number) {
    return new THREE.Vector3(x, y, z).applyQuaternion(this.currentQ).add(this.current)
  }
  lightsPowered() {
    const lamp = this.local(...L.lamp),
      water = waterAt(lamp.x, lamp.z)
    return !this.dormant && !(water && water.level > lamp.y)
  }
  save(): BuggySave {
    return {
      pos: this.current.toArray() as BuggySave['pos'],
      rotation: this.currentQ.toArray() as BuggySave['rotation'],
      occupied: this.occupied,
      headlights: this.headlights,
      cameraMode: this.cameraMode,
      ...saveVehicleMotion(this.physics.body),
      steering: this.physics.steering,
      wheels: [0, 1, 2, 3].map((i) => this.physics.wheelState(i)),
    }
  }
  render(alpha: number) {
    const { group, wheels, links } = this.model,
      c = this.physics.controller
    group.position.lerpVectors(this.prev, this.current, alpha)
    group.quaternion.slerpQuaternions(this.prevQ, this.currentQ, alpha)
    this.model.lighting.update({
      powered: this.lightsPowered(),
      headlights: this.headlights,
      braking: this.occupied && !this.suspended && this.physics.signals.braking,
      reverse: this.occupied && !this.suspended && this.physics.signals.reverse,
    })
    this.model.steeringWheel.rotation.z = -this.physics.steering * 1.8
    const speed = Math.min(120, new THREE.Vector3().copy(this.physics.body.linvel()).length() * 3.6)
    this.model.speedNeedle.rotation.z = ((135 - (speed / 120) * 270) * Math.PI) / 180
    for (let i = 0; i < 4; i++) {
      const [x, y, z] = WHEELS[i],
        state = this.physics.wheelState(i),
        length = state.length
      wheels[i].steer.position.set(x, y - length, z)
      wheels[i].steer.rotation.y = c.wheelSteering(i) ?? 0
      wheels[i].spin.rotation.x = -state.rotation
      const setLink = (mesh: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3) => {
        const d = b.clone().sub(a)
        mesh.position.copy(a).add(b).multiplyScalar(0.5)
        mesh.scale.y = d.length()
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())
      }
      setLink(links[i].arm, new THREE.Vector3(Math.sign(x) * 0.4, -0.11, z), new THREE.Vector3(x, -length, z))
      setLink(links[i].upper, new THREE.Vector3(Math.sign(x) * 0.42, 0.12, z), new THREE.Vector3(x, -length + 0.13, z))
      setLink(links[i].shock, new THREE.Vector3(Math.sign(x) * 0.46, 0.36, z), new THREE.Vector3(x, -length, z))
    }
  }
  dispose() {
    X.scene.remove(this.model.group)
    this.model.dispose()
    this.physics.dispose()
  }
}
