import { X } from '../../ctx'
import { invalidateActorSpatialIndex } from '../spatial-index'
import { type ActorModel } from '../../models'
import { RAPIER } from '../../physics'
import { Actor } from '../actor'

export const dims = (k: string, s: number) =>
  k === 'beast'
    ? { hh: 0.2, r: 0.4 }
    : k === 'drone'
      ? { hh: 0.05, r: 0.35 }
      : k === 'turret'
        ? { hh: 0.35, r: 0.4 }
        : { hh: 0.55 * s, r: 0.35 * s }

export let counter = 0

export function makeActor(
  kind: 'npc' | 'enemy' | 'companion',
  id: string,
  name: string,
  model: ActorModel,
  scale: number,
  x: number,
  y: number,
  z: number,
  hp: number,
): Actor {
  const a = new Actor()
  a.id = id
  a.kind = kind
  a.name = name
  a.model = model
  a.group = model.group
  a.scale = scale
  a.height = model.height
  a.hp = a.maxHp = hp
  const dm = dims(model.kind === 'beast' ? 'beast' : model.kind === 'drone' ? 'drone' : model.kind === 'turret' ? 'turret' : 'human', scale)
  a.cOff = dm.hh + dm.r
  a.pos.set(x, y, z)
  a.prev.copy(a.pos)
  a.home.copy(a.pos)
  const rb = X.phys.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y + a.cOff, z))
  const col = X.phys.world.createCollider(RAPIER.ColliderDesc.capsule(dm.hh, dm.r).setFriction(0.2), rb)
  X.phys.owners.set(col.handle, { kind: 'actor', ref: a })
  a.body = rb
  a.col = col
  X.scene.add(a.group)
  X.actors.push(a)
  invalidateActorSpatialIndex()
  counter++
  return a
}
