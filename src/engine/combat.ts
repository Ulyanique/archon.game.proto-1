// Боевая система: баллистика (честные снаряды с гравитацией), урон по частям тела, взрывы, импульсы
import * as THREE from 'three'
import { X, makeNoise, flashLight, sparks } from './ctx'
import type { Prop, Projectile } from './ctx'
import type { Actor } from './actors'
import { ITEMS } from '../game/data'
import { useGame, G } from '../game/store'
import { calcDamage, derived, type BodyPart } from '../game/rules'
import { bus, hasPerk, adjustRep, gainXp, adjustApproval, addItem, setFlag } from '../game/logic'
import { audio } from './audio'
import { RAPIER } from './physics'

const matCache = new Map<number, THREE.MeshBasicMaterial>()
const bm = (c: number) => { let m = matCache.get(c); if (!m) { m = new THREE.MeshBasicMaterial({ color: c, fog: false }); matCache.set(c, m) } return m }
const tracerGeo = new THREE.BoxGeometry(0.03, 0.03, 1.2)
const boltGeo = new THREE.SphereGeometry(0.13, 8, 6)
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _d = new THREE.Vector3()

export function fireProjectile(o: { pos: THREE.Vector3; dir: THREE.Vector3; speed: number; dmg: number; owner: Projectile['owner']; gravity: boolean; color: string; src?: Actor; weapon?: string; mass?: number; bolt?: boolean; aimedPart?: string }) {
  const color = new THREE.Color(o.color).getHex()
  const mesh = new THREE.Mesh(o.bolt ? boltGeo : tracerGeo, bm(color))
  mesh.position.copy(o.pos); mesh.frustumCulled = false
  const p: Projectile = {
    mesh, pos: o.pos.clone(), prev: o.pos.clone(), vel: o.dir.clone().normalize().multiplyScalar(o.speed), dmg: o.dmg, owner: o.owner, gravity: o.gravity,
    life: o.bolt ? 6 : 3, src: o.src, weapon: o.weapon, mass: o.mass ?? 0.01, partMul: 1, kind: o.bolt ? 'bolt' : 'bullet', aimedPart: o.aimedPart,
  }
  if (!o.bolt) mesh.lookAt(o.pos.clone().add(p.vel))
  X.scene.add(mesh); X.projectiles.push(p)
  return p
}

export function stepProjectiles(dt: number) {
  const P = X.phys
  for (let i = X.projectiles.length - 1; i >= 0; i--) {
    const p = X.projectiles[i]
    p.life -= dt
    p.prev.copy(p.pos)
    if (p.gravity) p.vel.y -= 9.81 * dt
    const step = p.vel.length() * dt
    _d.copy(p.vel).normalize()
    const excl = p.owner === 'player' ? X.player.body : undefined
    const hit = P.raycast(p.pos, _d, step, excl, (c) => {
      const o = P.owners.get(c.handle)
      if (!o) return true
      if (o.kind === 'actor') {
        const a = o.ref as Actor
        if (a === p.src) return false
        if (p.owner === 'enemy') return a.kind === 'companion' || (a.kind === 'npc' && !a.hostile)
        return a.kind !== 'companion'
      }
      if (o.kind === 'player') return p.owner === 'enemy'
      return true
    })
    if (hit) {
      p.pos.copy(hit.point)
      resolveHit(p, hit)
      killProjectile(i)
      continue
    }
    p.pos.addScaledVector(_d, step)
    p.mesh.position.copy(p.pos)
    if (p.kind === 'bullet') p.mesh.lookAt(_v.copy(p.pos).add(p.vel))
    if (p.life <= 0 || p.pos.y < -300) killProjectile(i)
  }
}
function killProjectile(i: number) { const p = X.projectiles[i]; X.scene.remove(p.mesh); X.projectiles.splice(i, 1) }

function partOf(a: Actor, point: THREE.Vector3): BodyPart {
  const h = (point.y - a.pos.y) / a.height
  const k = a.def?.kind
  if (k === 'drone') return point.y > a.pos.y + a.height * 0.5 ? 'weak' : 'torso'
  if (k === 'turret') return h > 0.7 ? 'weak' : 'torso'
  if (k === 'beast') return h > 0.78 ? 'head' : h < 0.35 ? 'legs' : 'torso'
  const machine = !!a.def?.machine || a.npc?.robot
  if (h > 0.84) return machine ? 'weak' : 'head'
  if (h < 0.45) return 'legs'
  const dx = point.x - a.pos.x, dz = point.z - a.pos.z
  const side = Math.abs(dx * Math.cos(a.yaw) - dz * Math.sin(a.yaw))
  return side > 0.3 * a.scale ? 'arms' : 'torso'
}

function resolveHit(p: Projectile, hit: NonNullable<ReturnType<typeof X.phys.raycast>>) {
  const o = hit.owner
  const dir = _w.copy(p.vel).normalize()
  if (o?.kind === 'actor') {
    const a = o.ref as Actor
    let part = partOf(a, hit.point)
    if (p.aimedPart && p.owner === 'player') part = p.aimedPart as BodyPart
    let dmg = p.dmg
    const s = G()
    let crit = false
    if (p.owner === 'player') {
      if (Math.random() < derived(s.character).critChance + (part === 'head' ? 0.12 : 0)) crit = true
      if (a.def?.machine && hasPerk('roboexpert')) dmg *= 1.5
      if (part === 'head' && hasPerk('sniper')) dmg *= 1.5
      if (a.unaware() && X.player.crouch) dmg *= hasPerk('ghost') ? 3 : 2
    }
    const dr = (a.def?.dr ?? 0) + (a.kind === 'companion' ? 3 : 0)
    const final = calcDamage(dmg, part, dr, crit)
    a.hit(final, part, hit.point, dir, p.owner, crit, p.mass * p.vel.length())
    if (p.owner === 'player') bus.emit('hitmarker', a.dead, crit)
    audio.impact(hit.point, 'flesh')
    sparks(hit.point, hit.normal, a.def?.machine ? 0xffb050 : 0xaa2020, 4, 3)
  } else if (o?.kind === 'player') {
    damagePlayer(p.dmg, p.pos)
  } else if (o?.kind === 'prop') {
    const pr = o.ref as Prop
    impulseProp(pr, dir, p.mass * p.vel.length() * 10, hit.point)
    pr.hp -= p.dmg
    if (pr.explosive && pr.hp <= 0 && !pr.dead) { pr.fuse = 0.05 }
    audio.impact(hit.point, 'wood'); sparks(hit.point, hit.normal, 0xffd080, 4, 3)
  } else {
    sparks(hit.point, hit.normal, 0xffc880, 6, 4); audio.impact(hit.point, 'stone')
    if (p.kind === 'bolt') flashLight(hit.point, new THREE.Color(p.mesh.material instanceof THREE.MeshBasicMaterial ? p.mesh.material.color : 0xffffff).getHex(), 2, 0.2)
  }
}

export function impulseProp(pr: Prop, dir: THREE.Vector3, momentum: number, point: THREE.Vector3) {
  const m = Math.min(momentum, pr.mass * 18)
  pr.body.applyImpulseAtPoint({ x: dir.x * m, y: dir.y * m, z: dir.z * m }, { x: point.x, y: point.y, z: point.z }, true)
  pr.moved = true
}

export function damagePlayer(dmg: number, from?: THREE.Vector3) {
  const P = X.player
  if (P.dead || P.invuln > 0) return
  const s = G()
  const armor = s.equipped.armor ? ITEMS[s.equipped.armor]?.dr ?? 0 : 0
  const final = Math.max(1, Math.round(dmg * (1 - Math.min(0.8, armor * 0.04))))
  let hp = s.hp - final
  P.lastHurt = X.now
  if (hp <= 0) {
    if (hasPerk('survivor') && X.now - (s.flags.survivor_t ?? -1000) > 600) {
      hp = Math.round(derived(s.character).hpMax * 0.25); setFlag('survivor_t', X.now); s.note('Выживший: вы устояли на ногах', 'good')
    } else {
      useGame.setState({ hp: 0, gameOver: true }); P.dead = true; bus.emit('death'); return
    }
  }
  const upd: any = { hp }
  if (final > 10 && Math.random() < 0.2 && s.settings.survival > 0) { upd.bleeding = true; if (!s.bleeding) s.note('Кровотечение!', 'bad') }
  useGame.setState(upd)
  bus.emit('hurt', final, from)
  audio.sfx('hurt')
}

export function explode(pos: THREE.Vector3, radius: number, dmg: number, by: 'player' | 'enemy' | 'prop') {
  const blast = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffa050, transparent: true, opacity: 0.6, fog: false, depthWrite: false }))
  blast.position.copy(pos); X.scene.add(blast); X.fxMeshes.push({ m: blast, t: 0, life: 0.4, vel: new THREE.Vector3(), kind: 'blast' })
  sparks(pos, new THREE.Vector3(0, 1, 0), 0xffa040, 26, 12)
  flashLight(pos.clone().add(new THREE.Vector3(0, 0.6, 0)), 0xffa050, 90, 0.45)
  audio.explosion(pos); makeNoise(pos, 140)
  const up = new THREE.Vector3(0, 0.5, 0)
  for (const a of [...X.actors]) {
    if (a.dead) continue
    const d = a.pos.distanceTo(pos); if (d > radius) continue
    if (!X.phys.los(pos.clone().add(up), a.pos.clone().add(up.clone().multiplyScalar(2)))) continue
    const f = 1 - d / radius
    const dir = a.pos.clone().sub(pos).setY(0.3).normalize()
    a.hit(Math.round(dmg * f * (a.def?.machine ? 0.9 : 1)), 'torso', a.pos.clone().add(new THREE.Vector3(0, 1, 0)), dir, by === 'player' ? 'player' : 'enemy', false, 300 * f)
    if (by === 'player') bus.emit('hitmarker', a.dead, false)
  }
  for (const pr of [...X.props]) {
    if (pr.dead && !pr.corpse) continue
    const t = pr.body.translation(); const pv = _v.set(t.x, t.y, t.z)
    const d = pv.distanceTo(pos); if (d > radius * 1.2) continue
    const f = Math.max(0, 1 - d / (radius * 1.2))
    const dir = _w.copy(pv).sub(pos); dir.y += 0.4; dir.normalize()
    pr.body.applyImpulse({ x: dir.x * pr.mass * 14 * f, y: dir.y * pr.mass * 14 * f, z: dir.z * pr.mass * 14 * f }, true)
    pr.moved = true
    if (pr.explosive && !pr.dead && pr.fuse === undefined && d > 0.5) pr.fuse = 0.12 + d * 0.05
  }
  const P = X.player
  const pd = P.pos.distanceTo(pos)
  if (pd < radius) {
    const f = 1 - pd / radius
    if (X.phys.los(pos.clone().add(up), P.pos)) damagePlayer(dmg * f * 0.6, pos)
    const dir = P.pos.clone().sub(pos).setY(0).normalize()
    P.vel.addScaledVector(dir, 9 * f); P.vel.y += 5 * f
    P.blind = Math.max(P.blind, f * 1.5)
  }
}

// ───── смерть актёра → физический труп ─────
export function makeCorpse(a: Actor, dir: THREE.Vector3, impulse: number) {
  const P = X.phys
  const h = a.height
  const desc = RAPIER.ColliderDesc.cuboid(0.28 * a.scale, h * 0.5, 0.2 * a.scale).setDensity(a.def?.kind === 'beast' ? 600 : 520).setFriction(0.9).setRestitution(0.05)
  const pos = a.pos.clone(); pos.y += h * 0.5 + 0.05
  const { rb, col } = P.dynamicBody(pos.x, pos.y, pos.z, desc, { kind: 'prop' }, { ld: 0.3, ad: 0.8, rot: a.yaw })
  const loot = a.rollLoot()
  const prop: Prop = {
    id: 'corpse:' + a.id, kind: 'corpse', mesh: a.group, body: rb, col, mass: rb.mass(), hp: 9999, born: X.now, home: [pos.x, pos.y, pos.z],
    prevP: pos.clone(), curP: pos.clone(), prevQ: new THREE.Quaternion(), curQ: new THREE.Quaternion(), corpse: { loot, name: a.name, looted: loot.length === 0, born: X.now },
  }
  P.owners.set(col.handle, { kind: 'prop', ref: prop })
  const q = rb.rotation(); prop.prevQ.set(q.x, q.y, q.z, q.w); prop.curQ.copy(prop.prevQ)
  const m = Math.min(impulse * 10, prop.mass * 8)
  rb.applyImpulse({ x: dir.x * m, y: Math.max(0.1, dir.y) * m * 0.6 + prop.mass * 1.5, z: dir.z * m }, true)
  a.group.rotation.set(0, 0, 0)
  // мёртвая поза: смещаем центр модели, чтобы он совпал с центром тела
  const holder = new THREE.Group(); holder.add(a.group); a.group.position.set(0, -h * 0.5 - 0.05, 0); prop.mesh = holder; X.scene.add(holder)
  holder.position.copy(pos)
  for (const l of a.model.legs) l.rotation.x = 0.1
  X.props.push(prop)
  const tmp = new THREE.Vector3()
  X.interactables.push({
    id: 'loot:' + prop.id, kind: 'corpse', radius: 1.1, pos: () => { const t = rb.translation(); return tmp.set(t.x, t.y, t.z) },
    prompt: () => (prop.corpse && !prop.corpse.looted ? `Обыскать: ${a.name}` : null),
    act: () => {
      if (!prop.corpse || prop.corpse.looted) return
      prop.corpse.looted = true
      const got: string[] = []
      for (const [i, n] of prop.corpse.loot) { addItem(i, n, true); got.push(`${ITEMS[i].name}${n > 1 ? ' ×' + n : ''}`) }
      G().note(got.length ? `Найдено: ${got.join(', ')}` : 'Пусто', got.length ? 'good' : 'info'); audio.sfx('pickup')
    },
  })
  return prop
}

export function onKill(a: Actor, by: string) {
  const s = G()
  if (a.id) setFlag('dead:' + a.id, true)
  if (by === 'explosion' || by === 'player' || by === 'companion') {
    useGame.setState({ stats: { ...s.stats, kills: s.stats.kills + 1 } })
  }
  if (by !== 'player' && by !== 'explosion') return
  if (a.def) {
    gainXp(a.def.xp, true); s.note(`Уничтожен: ${a.name} (+${a.def.xp} XP)`, 'xp')
    if (a.def.faction === 'raiders') adjustRep('raiders', -4)
    if (a.def.faction === 'machines') { adjustRep('machines', -3) }
  } else if (a.npc) {
    adjustRep(a.npc.faction === 'cult' ? 'cult' : 'settlers', -25); gainXp(0)
    s.note(`${a.name} убит. Мир запомнит это.`, 'bad')
    if (s.companion.active && a.npc.faction !== 'raiders') adjustApproval(-15)
    if (a.npcId === 'nails') { setFlag('nails_dead', true) }
  }
  if (a.npcId === 'kira') { useGame.setState({ companion: { ...G().companion, active: false, present: false } }) }
  if (a.npcId) setFlag('dead:' + a.npcId, true)
}

export function dropLoot(items: [string, number][]) { for (const [i, n] of items) addItem(i, n) }
