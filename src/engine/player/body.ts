import { MAX_AIR } from '../water/config'
import * as THREE from 'three'
import { X } from '../ctx'
import { RAPIER } from '../physics'

export const STAND_H = 0.55,
  CROUCH_H = 0.25

export function createPlayer(x: number, y: number, z: number, yaw = 0) {
  const rb = X.phys.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y, z))
  const col = X.phys.world.createCollider(RAPIER.ColliderDesc.capsule(STAND_H, 0.35).setFriction(0), rb)
  X.phys.owners.set(col.handle, { kind: 'player' })
  X.player = {
    pos: new THREE.Vector3(x, y, z),
    prev: new THREE.Vector3(x, y, z),
    vel: new THREE.Vector3(),
    yaw,
    pitch: 0,
    grounded: false,
    lean: 0,
    crouch: false,
    sprint: false,
    body: rb,
    col,
    aiming: false,
    fireCd: 0,
    reload: 0,
    reloadTotal: 1,
    jam: false,
    held: null,
    dead: false,
    speedMul: 1,
    recoil: 0,
    lastHurt: -99,
    swap: 0,
    swing: 0,
    breath: false,
    moving: false,
    stepDist: 0,
    legT: 0,
    armT: 0,
    regenT: 0,
    invuln: 1.5,
    fallV: 0,
    jumpCoyoteTime: 0,
    jumpBufferTime: 0,
    swimming: false,
    air: MAX_AIR,
    drownT: 0,
    lift: null,
    flash: false,
    blind: 0,
  }
}

export const eyeOffset = () => (X.player.crouch ? 0.45 : 0.7)

export function camForward(out = new THREE.Vector3()) {
  return out.set(
    -Math.sin(X.player.yaw) * Math.cos(X.player.pitch),
    Math.sin(X.player.pitch),
    -Math.cos(X.player.yaw) * Math.cos(X.player.pitch),
  )
}
