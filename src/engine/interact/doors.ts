import * as THREE from 'three'
import { batchStaticAssembly, humanDoorLeaf } from '../assemblies'
import { apartmentDoorLeaf, interiorDoorLeaf } from '../assemblies/apartment-door'
import { X } from '../ctx'
import { doorMesh } from '../models'
import { liftGateMesh } from '../models/props/lift-gate'
import { RAPIER } from '../physics'
import type { Spec } from '../sites'

import { registerDoorInteraction } from './door-parts/interaction'
import { poseDoor } from './door-parts/motion'
import { doorOpen } from './door-parts/state'
export { poseDoor, updateDoors } from './door-parts/motion'
export { doorOpen } from './door-parts/state'

export function spawnDoor(s: Spec, key: string) {
  const mesh =
    s.mode === 'hinge'
      ? s.variant === 'apartment'
        ? apartmentDoorLeaf(s.w, s.h, s.aptLabel)
        : s.variant === 'interior'
          ? interiorDoorLeaf(s.w, s.h)
          : humanDoorLeaf(s.w, s.h)
      : s.gate && s.mode === 'up'
        ? liftGateMesh(s.w, s.h)
        : doorMesh(s.w, s.h)
  if (s.mode === 'hinge') batchStaticAssembly(mesh)
  mesh.position.set(s.x, s.y, s.z)
  mesh.rotation.y = s.ry
  X.scene.add(mesh)
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.ry)
  const rb = X.phys.world.createRigidBody(
    RAPIER.RigidBodyDesc.kinematicPositionBased()
      .setTranslation(s.x, s.y + s.h / 2, s.z)
      .setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }),
  )
  const col = X.phys.world.createCollider(RAPIER.ColliderDesc.cuboid(s.w / 2, s.h / 2, s.mode === 'hinge' ? 0.045 : 0.22), rb)
  X.phys.owners.set(col.handle, { kind: 'door' })
  const d = { spec: s, mesh, body: rb, col, open: doorOpen(s) ? 1 : 0, key, id: s.id, sound: 0 }
  X.doors.push(d)
  poseDoor(d, true)
  registerDoorInteraction(s, key)
}
