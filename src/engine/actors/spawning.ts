import * as THREE from 'three'
import { ENEMIES } from '../../game/data'
import { bus, openDialogue, setFlag } from '../../game/logic'
import { G } from '../../game/store'
import { NPCS } from '../../game/story'
import { X } from '../ctx'
import { drone, hound, humanoid, swarmBeast, turret, type ActorModel } from '../models'
import { RAPIER } from '../physics'
import type { Spec } from '../sites'
import { Actor } from './actor'
import { scaleEnemy } from './difficulty'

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
  counter++
  return a
}

export function spawnEnemy(spec: Spec, chunk: string): Actor | null {
  const f = G().flags
  if (f['dead:' + spec.id]) return null
  const base = ENEMIES[spec.type]
  if (!base) return null
  if (spec.guard === 'archive' && f.archive_dead) return null
  const { def, tier, dmgMul } = scaleEnemy(base, spec)
  const model =
    def.kind === 'beast'
      ? def.build === 'swarm'
        ? swarmBeast(def.color, def.accent, def.scale ?? 1)
        : hound(def.color, def.accent, def.scale ?? 1)
      : def.kind === 'drone'
        ? drone(def.color, def.accent)
        : def.kind === 'turret'
          ? turret(def.color, def.accent)
          : humanoid({
              color: def.color,
              accent: def.accent,
              skin: '#b89878',
              scale: def.scale ?? 1,
              robot: def.machine,
              heavy: def.build === 'heavy' || def.id === 'walker' || def.id === 'raider_heavy',
            })
  const y = spec.y + (spec.pad ? 1.2 : 0.15) + (def.kind === 'drone' ? 2.4 : 0)
  const a = makeActor('enemy', spec.id, def.name, model, def.scale ?? 1, spec.x, y, spec.z, def.hp)
  a.def = def
  a.chunk = chunk
  a.tier = tier
  a.dmgMul = dmgMul
  a.guard = spec.guard
  a.raid = !!spec.raid
  a.alertSpec = !!spec.alert
  a.wander = !!spec.wander
  a.hover = def.hover ?? 0
  if (def.kind === 'drone') a.hover = 2.5
  if (spec.patrol) a.patrol = spec.patrol as [number, number][]
  a.idleT = Math.random() * 3
  return a
}

export function spawnNpc(spec: Spec, chunk: string): Actor | null {
  const f = G().flags
  const npcId = spec.npc as string
  if (f['dead:' + npcId] && !spec.generic) return null
  if (f['dead:' + spec.id]) return null
  const def = NPCS[npcId]
  if (!def) return null
  if (npcId === 'kira' && G().companion.active) return null
  const model = humanoid({ color: def.color, accent: shade(def.color), skin: def.skin, scale: def.scale ?? 1, robot: def.robot })
  const a = makeActor('npc', spec.id, spec.name ?? def.name, model, def.scale ?? 1, spec.x, spec.y + 0.15, spec.z, def.hp)
  a.npc = def
  a.npcId = npcId
  a.chunk = chunk
  if (spec.generic) {
    a.npc = { ...def, post: [spec.x, spec.z], home: [spec.x, spec.z], social: undefined }
    a.name = spec.name
  }
  if (f['hostile:' + npcId]) a.hostile = true
  X.interactables.push({
    id: 'talk:' + spec.id,
    kind: 'npc',
    chunk,
    radius: 0.9,
    pos: () => _tp.set(a.pos.x, a.pos.y + 1.4, a.pos.z),
    prompt: () => (a.dead || a.hostile ? null : `Говорить: ${a.name}`),
    act: () => {
      if (a.hostile) return
      a.talking = true
      openDialogue(spec.generic ? npcId : npcId)
    },
  })
  return a
}

export const _tp = new THREE.Vector3()

export const shade = (c: string) => '#' + new THREE.Color(c).multiplyScalar(1.5).getHexString()

export function spawnCompanion(): Actor | null {
  if (X.actors.some((a) => a.kind === 'companion')) return null
  const def = NPCS.kira
  const P = X.player
  const model = humanoid({ color: def.color, accent: '#b090d0', skin: def.skin })
  const a = makeActor('companion', 'kira', def.name, model, 1, P.pos.x + 2, P.pos.y, P.pos.z + 2, 120)
  a.npc = def
  a.npcId = 'kira'
  X.interactables.push({
    id: 'talk:kira_c',
    kind: 'npc',
    radius: 0.9,
    pos: () => _tp.set(a.pos.x, a.pos.y + 1.4, a.pos.z),
    prompt: () => (G().companion.active ? 'Говорить: Кира' : null),
    act: () => {
      a.talking = true
      openDialogue('kira')
    },
  })
  return a
}

export function removeCompanion() {
  for (const a of [...X.actors])
    if (a.kind === 'companion') {
      a.dispose()
      X.actors.splice(X.actors.indexOf(a), 1)
    }
  X.interactables = X.interactables.filter((i) => i.id !== 'talk:kira_c')
}

export function removeActorsOfChunk(key: string) {
  for (const a of [...X.actors])
    if (a.chunk === key) {
      a.dispose()
      X.actors.splice(X.actors.indexOf(a), 1)
    }
}

bus.on('hostile', (npc: string) => {
  setFlag('hostile:' + npc, true)
  for (const a of X.actors) if (a.npcId === npc) a.provoke()
})

bus.on('dialogueClose', () => {
  for (const a of X.actors) a.talking = false
})
