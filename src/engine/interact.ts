// Мир объектов: динамические тела (честная физика), контейнеры, двери, устройства, лифты, секреты
import * as THREE from 'three'
import { humanDoorLeaf, batchStaticAssembly, disposeAssembly } from './assemblies'
import { X, makeNoise } from './ctx'
import type { Prop } from './ctx'
import { RAPIER } from './physics'
import { crateMesh, barrelMesh, pickupMesh, lockerMesh, terminalMesh, doorMesh, deviceMesh, std } from './models'
import { mat, boxGeo } from './materials'
import type { Spec } from './sites'
import { spawnEnemy, spawnNpc, removeActorsOfChunk } from './actors'
import { explode } from './combat'
import { audio } from './audio'
import { ITEMS } from '../game/data'
import { G, useGame } from '../game/store'
import { addItem, applyEffects, advanceQuest, bus, extraSkill, flag, gainXp, hasItem, openDialogue, setFlag, removeItem, hasPerk } from '../game/logic'
import { rollCheck, SKILLS, derived, type SkillId } from '../game/rules'
import { hash2 } from './noise'

const chunkObjs = new Map<string, { meshes: THREE.Object3D[]; cols: RAPIER.Collider[]; bodies: RAPIER.RigidBody[] }>()
const objs = (k: string) => { let o = chunkObjs.get(k); if (!o) { o = { meshes: [], cols: [], bodies: [] }; chunkObjs.set(k, o) } return o }
const SECRET_LOOT: Record<string, [string, number][]> = { relay_cache: [['art_shunt', 1], ['w_sniper', 1], ['a_50', 10], ['m_radaway', 2]] }

function check(skill: SkillId, diff: number) {
  const r = rollCheck(G().character, skill, diff, extraSkill(skill))
  const sk = SKILLS.find((k) => k.id === skill)!.name
  G().note(`${sk} (${diff}): ${r.total} — ${r.result === 'success' ? 'успех' : r.result === 'partial' ? 'частично' : 'провал'}`, r.result === 'success' ? 'good' : r.result === 'partial' ? 'warn' : 'bad')
  return r.result
}
const addInteract = (key: string, it: any) => { X.interactables.push({ ...it, chunk: key }) }

// ───────────── динамические объекты ─────────────
export function spawnProp(id: string, type: string, kind: string, x: number, y: number, z: number, size: number, key?: string, opts: any = {}): Prop | null {
  const mod = X.propMods[id]
  if (mod) { if (mod[1] < -5000) return null; x = mod[0]; y = mod[1]; z = mod[2] }
  let desc: RAPIER.ColliderDesc, mesh: THREE.Object3D, explosive = false, hp = 9999
  if (type === 'crate') { desc = RAPIER.ColliderDesc.cuboid(0.5 * size, 0.5 * size, 0.5 * size).setDensity(110); mesh = crateMesh(size, kind) }
  else if (type === 'barrel') {
    explosive = kind === 'fuel' || (kind !== 'rad' && hash2(Math.floor(x), Math.floor(z), 3) < 0.28)
    const k = explosive ? 'fuel' : kind
    desc = RAPIER.ColliderDesc.cylinder(0.45, 0.3).setDensity(220); mesh = barrelMesh(k); if (explosive) hp = 45
  } else if (type === 'grenade') { desc = RAPIER.ColliderDesc.ball(0.07).setDensity(5000).setRestitution(0.45); mesh = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), std('#3b4a2c', { m: 0.5 })) }
  else if (type === 'item') { desc = RAPIER.ColliderDesc.cuboid(0.15, 0.1, 0.11).setDensity(300).setRestitution(0.1); mesh = pickupMesh(opts.cat ?? 'component') }
  else return null
  desc.setFriction(0.75).setRestitution(type === 'grenade' ? 0.45 : 0.12)
  const { rb, col } = X.phys.dynamicBody(x, y, z, desc, { kind: 'prop' }, { ccd: type === 'grenade', ld: 0.05, ad: 0.5 })
  mesh.position.set(x, y, z); X.scene.add(mesh)
  const p: Prop = { id, kind: type === 'barrel' && explosive ? 'barrel_fuel' : type, mesh, body: rb, col, mass: rb.mass(), hp, chunk: key, explosive, born: X.now, home: [x, y, z], prevP: new THREE.Vector3(x, y, z), curP: new THREE.Vector3(x, y, z), prevQ: new THREE.Quaternion(), curQ: new THREE.Quaternion() }
  X.phys.owners.set(col.handle, { kind: 'prop', ref: p })
  X.props.push(p)
  return p
}

export function spawnDrop(item: string, n: number, pos: THREE.Vector3, vel?: THREE.Vector3) {
  const id = 'drop:' + Math.floor(Math.random() * 1e9)
  const p = spawnProp(id, 'item', 'item', pos.x, pos.y, pos.z, 1, undefined, { cat: ITEMS[item].cat })
  if (!p) return
  p.pickup = { item, n }
  if (vel) p.body.setLinvel({ x: vel.x, y: vel.y, z: vel.z }, true)
  registerPickup(p, undefined)
}
function registerPickup(p: Prop, key?: string) {
  const it = p.pickup!
  X.interactables.push({
    id: 'pk:' + p.id, kind: 'pickup', chunk: key, radius: 0.6,
    pos: () => { const t = p.body.translation(); return _p.set(t.x, t.y, t.z) },
    prompt: () => (p.dead ? null : `Взять: ${ITEMS[it.item].name}${it.n > 1 ? ' ×' + it.n : ''}`),
    act: () => {
      if (p.dead) return
      addItem(it.item, it.n); audio.sfx('pickup')
      if (!p.id.startsWith('drop:')) setFlag('picked:' + p.id, true)
      if (it.quest) advanceQuest(it.quest, 'go')
      removeProp(p)
    },
  })
}
const _p = new THREE.Vector3()
export function removeProp(p: Prop) {
  if (p.dead) return
  p.dead = true
  if (X.player && X.player.held === p) X.player.held = null
  X.scene.remove(p.mesh); X.phys.removeBody(p.body)
  const i = X.props.indexOf(p); if (i >= 0) X.props.splice(i, 1)
  X.interactables = X.interactables.filter((q) => q.id !== 'pk:' + p.id && q.id !== 'loot:' + p.id)
}

export function syncProps() {
  for (const p of X.props) {
    if (p.held || !p.body.isSleeping()) {
      p.prevP.copy(p.curP); p.prevQ.copy(p.curQ)
      const t = p.body.translation(), r = p.body.rotation()
      p.curP.set(t.x, t.y, t.z); p.curQ.set(r.x, r.y, r.z, r.w)
    } else { p.prevP.copy(p.curP); p.prevQ.copy(p.curQ) }
  }
}
export function renderProps(alpha: number) {
  for (const p of X.props) { p.mesh.position.lerpVectors(p.prevP, p.curP, alpha); p.mesh.quaternion.slerpQuaternions(p.prevQ, p.curQ, alpha) }
}
export function stepPropLogic(dt: number) {
  for (const p of [...X.props]) {
    if (p.dead) continue
    if (p.fuse !== undefined) {
      p.fuse -= dt
      if (p.fuse <= 0) {
        const t = p.body.translation(); const pos = new THREE.Vector3(t.x, t.y + 0.1, t.z)
        const grenade = p.kind === 'grenade'
        removeProp(p); X.propMods[p.id] = [0, -9999, 0]
        explode(pos, grenade ? 8 : 7, grenade ? 130 : 100, grenade ? 'player' : 'prop')
        continue
      }
    }
    if ((p.kind === 'item' && X.now - p.born > 900) || (p.kind === 'corpse' && X.now - p.born > 240)) { removeProp(p); continue }
    const t = p.body.translation(); if (t.y < -400) removeProp(p)
  }
}

// ───────────── спавн по спецификации ─────────────
export function spawnSpec(s: Spec, key: string) {
  const O = objs(key)
  switch (s.k) {
    case 'prop': {
      spawnProp(s.id, s.type, s.kind ?? 'rust', s.x, s.y, s.z, s.size ?? 1, key)
      break
    }
    case 'pickup': {
      if (flag('picked:' + s.id)) break
      if (s.questItem && G().quests[s.questItem]?.status === 'done') break
      const p = spawnProp(s.id, 'item', 'item', s.x, s.y, s.z, 1, key, { cat: ITEMS[s.item].cat }); if (!p) break
      p.pickup = { item: s.item, n: s.n, quest: s.questItem }; registerPickup(p, key); break
    }
    case 'container': spawnContainer(s, key, O); break
    case 'terminal': {
      const { g, screen, light } = terminalMesh(); g.position.set(s.x, s.y, s.z); g.rotation.y = s.ry; X.scene.add(g); O.meshes.push(g)
      // Корпус и CRT совпадают с реальной сборкой; лучи не проходят сквозь экран.
      for (const [y, z, hx, hy, hz] of [[.48, -.05, .3, .48, .24], [1.18, -.04, .4, .3, .3], [.92, .29, .4, .04, .2]]) {
        O.cols.push(X.phys.staticBox(s.x + Math.sin(s.ry) * z, s.y + y, s.z + Math.cos(s.ry) * z, hx, hy, hz, s.ry, { kind: 'static', surface: 'metal' }))
      }
      terminals.push({ screen, light, key })
      addInteract(key, { id: s.id, kind: 'terminal', radius: 0.8, pos: () => _p.set(s.x, s.y + 0.9, s.z), prompt: () => 'Использовать терминал', act: () => { audio.sfx('term'); useGame.setState({ terminal: { id: s.term } }) } })
      break
    }
    case 'door': spawnDoor(s, key); break
    case 'device': spawnDevice(s, key, O); break
    case 'secret': spawnSecret(s, key); break
    case 'lift': spawnLift(s, key); break
    case 'enemy': spawnEnemy(s, key); break
    case 'npc': spawnNpc(s, key); break
  }
}
const terminals: { screen: THREE.Mesh; light: THREE.PointLight; key: string }[] = []

export function despawnChunk(key: string) {
  const O = chunkObjs.get(key)
  for (const p of [...X.props]) {
    if (p.chunk !== key) continue
    const t = p.body.translation()
    if (p.kind !== 'corpse' && p.kind !== 'item') {
      const moved = Math.hypot(t.x - p.home[0], t.y - p.home[1], t.z - p.home[2]) > 0.4
      if (moved && p.id.length > 0) X.propMods[p.id] = [t.x, t.y, t.z]
    }
    removeProp(p)
  }
  X.interactables = X.interactables.filter((i) => i.chunk !== key)
  X.doors = X.doors.filter((d) => { if (d.key === key) { X.scene.remove(d.mesh); disposeAssembly(d.mesh); X.phys.removeBody(d.body); return false } return true })
  X.lifts = X.lifts.filter((d) => { if (d.key === key) { X.scene.remove(d.mesh); X.phys.removeBody(d.body); return false } return true })
  for (let i = terminals.length - 1; i >= 0; i--) if (terminals[i].key === key) terminals.splice(i, 1)
  secrets.splice(0, secrets.length, ...secrets.filter((d) => { if (d.key === key) { X.scene.remove(d.mesh); X.phys.removeBody(d.body); return false } return true }))
  if (O) { O.meshes.forEach((m) => { X.scene.remove(m); disposeAssembly(m) }); O.cols.forEach((c) => { try { X.phys.removeCollider(c) } catch { /* уже удалён */ } }); chunkObjs.delete(key) }
  removeActorsOfChunk(key)
}

// ───────────── контейнеры ─────────────
function spawnContainer(s: Spec, key: string, O: ReturnType<typeof objs>) {
  if (s.hidden) return
  const g = lockerMesh(); g.position.set(s.x, s.y, s.z); g.rotation.y = s.ry; X.scene.add(g); O.meshes.push(g)
  O.cols.push(X.phys.staticBox(s.x, s.y + 0.6, s.z, 0.45, 0.6, 0.3, s.ry, { kind: 'static' }))
  const id = s.id
  addInteract(key, {
    id: 'c:' + id, kind: 'container', radius: 0.9, pos: () => _p.set(s.x, s.y + 0.7, s.z), secret: !!s.secret,
    prompt: () => { if (flag('opened:' + id)) return null; const lk = s.lock && !flag('unlocked:' + id); return lk ? `Открыть ${s.name} (замок ${s.lock})` : `Обыскать: ${s.name}` },
    act: () => {
      if (s.needFlag && !flag(s.needFlag)) { G().note(s.lockedMsg ?? 'Заперто', 'warn'); audio.sfx('bad'); return }
      if (s.lock && !flag('unlocked:' + id)) {
        if (flag('jam:' + id)) {
          if (G().character.special.S >= 7 && hasItem('w_crowbar')) { G().note('Вы выламываете замок монтировкой', 'warn'); makeNoise(_p.set(s.x, s.y, s.z), 40); setFlag('unlocked:' + id, true) } else { G().note('Замок заклинило. Нужна грубая сила (Сила 7 + монтировка).', 'bad'); return }
        } else {
          const r = check('lockpick', s.lock)
          if (r === 'success') { setFlag('unlocked:' + id, true); gainXp(25, true) } else if (r === 'partial') { G().note('Отмычка соскальзывает… попробуйте ещё раз', 'warn'); return } else { setFlag('jam:' + id, true); return }
        }
      }
      setFlag('opened:' + id, true)
      const got: string[] = []
      for (const [item, n] of s.loot as [string, number][]) { addItem(item, n, true); got.push(`${ITEMS[item].name}${n > 1 ? ' ×' + n : ''}`) }
      G().note(`${s.name}: ${got.join(', ')}`, 'good'); audio.sfx('pickup')
      if (s.secret) { applyEffects([{ t: 'secret' }]); G().note('Вы нашли секрет!', 'good') }
    },
  })
}

// ───────────── двери ─────────────
function doorOpen(s: Spec) { return !!(G().flags['door:' + s.id] ?? s.defaultOpen) || !!(s.openFlag && flag(s.openFlag)) || !!(s.lock?.power && flag('archive_breaker_off')) }
function spawnDoor(s: Spec, key: string) {
  const mesh = s.mode === 'hinge' ? humanDoorLeaf(s.w, s.h) : doorMesh(s.w, s.h)
  if (s.mode === 'hinge') batchStaticAssembly(mesh)
  mesh.position.set(s.x, s.y, s.z); mesh.rotation.y = s.ry; X.scene.add(mesh)
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.ry)
  const rb = X.phys.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(s.x, s.y + s.h / 2, s.z).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }))
  const col = X.phys.world.createCollider(RAPIER.ColliderDesc.cuboid(s.w / 2, s.h / 2, s.mode === 'hinge' ? .045 : .22), rb)
  X.phys.owners.set(col.handle, { kind: 'door' })
  const d = { spec: s, mesh, body: rb, col, open: doorOpen(s) ? 1 : 0, key, id: s.id, sound: 0 }
  X.doors.push(d)
  poseDoor(d, true)
  const isOpen = () => doorOpen(s)
  addInteract(key, {
    id: 'd:' + s.id, kind: 'door', radius: Math.max(1.2, s.w * 0.4), pos: () => _p.set(s.x, s.y + 1.2, s.z),
    prompt: () => {
      if (isOpen()) return s.gate || s.lock ? null : 'Закрыть'
      if (s.gate) return 'Ворота (закрыты)'
      return s.lock ? `${s.name} — заперто` : `Открыть: ${s.name}`
    },
    act: () => {
      if (isOpen()) { if (!s.lock && !s.gate && !s.openFlag) setFlag('door:' + s.id, false); return }
      if (s.gate) { G().note('Ворота закрыты. Допуск выдаёт Боллард — или найдите «технологический проём».', 'warn'); audio.sfx('bad'); return }
      const lk = s.lock
      if (!lk) { setFlag('door:' + s.id, true); return }
      if (lk.key && hasItem(lk.key)) { G().note('Карта допуска принята', 'good'); setFlag('door:' + s.id, true); if (s.openFlag) { setFlag(s.openFlag, true); advanceQuest('main_power', 'inside') } return }
      if (flag('jam:' + s.id)) {
        if (G().character.special.S >= 7 && hasItem('w_crowbar') && !lk.key) { G().note('Вы взламываете дверь монтировкой', 'warn'); makeNoise(_p.set(s.x, s.y, s.z), 60); setFlag('door:' + s.id, true); return }
        G().note(lk.hack ? 'Замок заклинило. Рядом есть терминал или другой путь.' : 'Замок заклинило.', 'bad'); return
      }
      const r = check('lockpick', lk.pick)
      if (r === 'success') { setFlag('door:' + s.id, true); gainXp(40, true); if (s.openFlag) { setFlag(s.openFlag, true); advanceQuest('main_power', 'inside') } }
      else if (r === 'partial') G().note('Отмычка скользит… попробуйте ещё раз', 'warn')
      else setFlag('jam:' + s.id, true)
    },
  })
}
function poseDoor(d: typeof X.doors[number], immediate = false) {
  const s = d.spec
  let yaw = s.ry, x = s.x, y = s.y, z = s.z
  if (s.mode === 'hinge') {
    yaw += d.open * 1.45 * (s.swing ?? 1)
    x += (Math.cos(yaw) - Math.cos(s.ry)) * s.w / 2
    z -= (Math.sin(yaw) - Math.sin(s.ry)) * s.w / 2
  } else {
    const off = d.open * (s.mode === 'up' ? s.h - .1 : s.w - .2)
    x += s.mode === 'up' ? 0 : Math.cos(s.ry) * off; z -= s.mode === 'up' ? 0 : Math.sin(s.ry) * off; y += s.mode === 'up' ? off : 0
  }
  d.mesh.position.set(x, y, z); d.mesh.rotation.y = yaw
  const rot = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw)
  if (immediate) { d.body.setTranslation({ x, y: y + s.h / 2, z }, true); d.body.setRotation(rot, true) }
  else { d.body.setNextKinematicTranslation({ x, y: y + s.h / 2, z }); d.body.setNextKinematicRotation(rot) }
}
export function updateDoors(dt: number) {
  for (const d of X.doors) {
    const target = doorOpen(d.spec) ? 1 : 0, prev = d.open
    d.open += Math.sign(target - d.open) * Math.min(Math.abs(target - d.open), dt * (d.spec.mode === 'up' ? .5 : .8))
    if (Math.abs(d.open - prev) > 0 && (prev === 0 || prev === 1)) audio.sfx('door')
    poseDoor(d)
  }
}

// ───────────── секреты ─────────────
const secrets: { s: Spec; mesh: THREE.Mesh; body: RAPIER.RigidBody; key: string; open: number }[] = []
function spawnSecret(s: Spec, key: string) {
  const m = new THREE.MeshStandardMaterial({ color: s.floor ? '#8a8a82' : '#a4837a', roughness: 0.95, emissive: '#ffcc66', emissiveIntensity: 0 })
  const mesh = new THREE.Mesh(s.floor ? new THREE.BoxGeometry(s.w, 0.06, s.w) : boxGeo(s.w, s.h, 0.32), m)
  mesh.position.set(s.x, s.y + (s.floor ? 0.03 : s.h / 2), s.z); mesh.rotation.y = s.ry; mesh.receiveShadow = true; X.scene.add(mesh)
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.ry)
  const rb = X.phys.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(s.x, s.y + (s.floor ? 0.03 : s.h / 2), s.z).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }))
  const col = X.phys.world.createCollider(s.floor ? RAPIER.ColliderDesc.cuboid(s.w / 2, 0.03, s.w / 2) : RAPIER.ColliderDesc.cuboid(s.w / 2, s.h / 2, 0.16), rb)
  X.phys.owners.set(col.handle, { kind: 'door' })
  const rec = { s, mesh, body: rb, key, open: flag('sec:' + s.id) ? 1 : 0 }; secrets.push(rec)
  addInteract(key, {
    id: 's:' + s.id, kind: 'secret', radius: 0.9, secret: true, pos: () => _p.set(s.x, s.y + (s.floor ? 0.2 : 1.2), s.z),
    prompt: () => (flag('sec:' + s.id) ? null : s.floor ? 'Осмотреть странную плиту' : 'Осмотреть стену'),
    act: () => {
      if (flag('sec:' + s.id)) return
      const diff = 30
      const r = hasPerk('observer') ? 'success' : check('perception', diff)
      if (r === 'fail') { G().note('Обычная поверхность. Возможно, вы что-то упускаете…', 'warn'); return }
      setFlag('sec:' + s.id, true); G().note('Скрытый механизм сработал!', 'good'); audio.sfx('door')
      if (s.floor) { for (const [i, n] of SECRET_LOOT[s.loot] ?? []) addItem(i, n); applyEffects([{ t: 'secret' }]) } else applyEffects([{ t: 'secret' }])
    },
  })
}
export function updateSecrets(dt: number) {
  const P = X.player
  for (const r of secrets) {
    const s = r.s
    const opened = !!flag('sec:' + s.id)
    r.open += Math.sign((opened ? 1 : 0) - r.open) * Math.min(Math.abs((opened ? 1 : 0) - r.open), dt * 0.6)
    const y = s.y + (s.floor ? 0.03 : s.h / 2) + (s.floor ? -r.open * 0.3 : r.open * (s.h - 0.1))
    r.mesh.position.y = y; r.body.setNextKinematicTranslation({ x: s.x, y, z: s.z })
    const m = r.mesh.material as THREE.MeshStandardMaterial
    m.emissiveIntensity = hasPerk('observer') && !opened && r.mesh.position.distanceTo(P.pos) < 8 ? 0.25 + Math.sin(X.now * 4) * 0.2 : 0
  }
}

// ───────────── лифты ─────────────
function spawnLift(s: Spec, key: string) {
  const sz = s.size
  const g = new THREE.Group()
  const top = new THREE.Mesh(boxGeo(sz, 0.3, sz), mat('metal')); g.add(top)
  const hz = new THREE.Mesh(boxGeo(sz + 0.02, 0.1, 0.25), mat('hazard')); hz.position.set(0, 0.12, sz / 2 - 0.12); g.add(hz)
  const hz2 = hz.clone(); hz2.position.z = -sz / 2 + 0.12; g.add(hz2)
  g.position.set(s.x, s.y + 0.15, s.z); X.scene.add(g)
  const rb = X.phys.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(s.x, s.y + 0.15, s.z))
  const col = X.phys.world.createCollider(RAPIER.ColliderDesc.cuboid(sz / 2, 0.15, sz / 2).setFriction(1), rb)
  X.phys.owners.set(col.handle, { kind: 'lift' })
  const L = { key, mesh: g, body: rb, y: s.y + 0.15, y0: s.y + 0.15, y1: s.y1 - 0.15, target: s.y + 0.15, x: s.x, z: s.z, size: sz, dy: 0 }
  X.lifts.push(L)
  addInteract(key, {
    id: 'l:' + s.id, kind: 'lift', radius: 2.2, pos: () => _p.set(s.x, L.y + 1.2, s.z),
    prompt: () => (Math.abs(L.y - L.target) > 0.05 ? null : L.y < (L.y0 + L.y1) / 2 ? 'Грузовой подъёмник: вверх' : 'Грузовой подъёмник: вниз'),
    act: () => { L.target = L.y < (L.y0 + L.y1) / 2 ? L.y1 : L.y0; audio.sfx('door') },
  })
}
export function updateLifts(dt: number) {
  const P = X.player
  for (const L of X.lifts) {
    const d = Math.sign(L.target - L.y) * Math.min(Math.abs(L.target - L.y), dt * 1.8)
    L.dy = d
    if (d !== 0) {
      const on = Math.abs(P.pos.x - L.x) < L.size / 2 && Math.abs(P.pos.z - L.z) < L.size / 2 && Math.abs(P.pos.y - (L.y + 1.05)) < 0.65
      if (on) { P.pos.y += d; P.vel.y = Math.max(P.vel.y, 0) }
      for (const pr of X.props) { const t = pr.body.translation(); if (Math.abs(t.x - L.x) < L.size / 2 && Math.abs(t.z - L.z) < L.size / 2 && t.y > L.y && t.y < L.y + 1.5 && !pr.held) pr.body.setTranslation({ x: t.x, y: t.y + d, z: t.z }, true) }
    }
    L.y += d
    L.mesh.position.y = L.y; L.body.setNextKinematicTranslation({ x: L.x, y: L.y, z: L.z })
  }
}

// ───────────── устройства ─────────────
function spawnDevice(s: Spec, key: string, O: ReturnType<typeof objs>) {
  const { g, size } = deviceMesh(s.dev); g.position.set(s.x, s.y, s.z); g.rotation.y = s.ry; X.scene.add(g); O.meshes.push(g)
  O.cols.push(X.phys.staticBox(s.x, s.y + size[1] / 2, s.z, size[0] / 2, size[1] / 2, size[2] / 2, s.ry, { kind: 'static' }))
  const st = G
  const confirm = { t: 0 }
  const need2 = (msg: string) => { if (X.now - confirm.t > 5) { confirm.t = X.now; st().note(msg, 'warn'); return false } return true }
  const def: Record<string, { prompt: () => string | null; act: () => void }> = {
    generator: {
      prompt: () => 'Осмотреть генератор',
      act: () => {
        const pw = Math.round(((flag('power') ?? 0.35) as number) * 100)
        if (!flag('gen_checked')) {
          setFlag('gen_checked', true)
          const r = check('science', 55)
          if (r !== 'fail') { st().note('Анализ линии: часть мощности уходит на восток — в Объект К.', 'good'); applyEffects([{ t: 'flag', k: 'knows_archive' }, { t: 'quest', id: 'main_power', stage: 'found' }, { t: 'xp', n: r === 'success' ? 120 : 50 }]) }
          else st().note('Показания противоречивы. Генератор ворчит.', 'warn')
        } else st().note(`ТГ-9: мощность ${pw}%. ${flag('power_fixed') ? 'Реле стабилизировано.' : ''}`)
      },
    },
    jobs: {
      prompt: () => 'Доска работ',
      act: () => { useGame.setState({ jobsOpen: true }); audio.sfx('term') },
    },
    vending: {
      prompt: () => ((flag('vend') ?? 0) >= 4 ? 'Автомат (пусто)' : 'Автомат «Вольт» — 10 кр.'),
      act: () => { const n = flag('vend') ?? 0; if (n >= 4) { st().note('Автомат: «Ваш запрос принят. Ваш запрос отклонён. Спасибо».'); return } if (st().money < 10) { st().note('Недостаточно кредитов', 'bad'); return } useGame.setState({ money: st().money - 10 }); setFlag('vend', n + 1); addItem('d_volt', 1); audio.sfx('coin') },
    },
    medstation: {
      prompt: () => 'Медицинская станция',
      act: () => {
        const free = (st().rep.settlers ?? 0) >= 30; const cost = free ? 0 : 20
        if (st().money < cost) { st().note('Нужно 20 кр.', 'bad'); return }
        useGame.setState({ money: st().money - cost, hp: derived(st().character).hpMax, bleeding: false, infection: false, rad: Math.max(0, st().rad - 30) })
        st().note(cost ? 'Станция: лечение за 20 кр.' : 'Станция: бесплатно — для своих', 'good'); audio.sfx('use')
      },
    },
    intercom: {
      prompt: () => (flag('archive_open') ? null : 'Переговорное устройство'),
      act: () => openDialogue('gatekeeper', s.node ?? 'door'),
    },
    breaker_ext: {
      prompt: () => (flag('archive_breaker_off') ? null : 'Внешний щит питания'),
      act: () => {
        if (flag('archive_breaker_off')) return
        const r = check('electronics', 40)
        if (r === 'success') { setFlag('archive_breaker_off', true); advanceQuest('main_power', 'inside'); gainXp(220); st().note('Внешний контур обесточен: турели и дроны отключены, шлюз открылся (отказоустойчивый режим).', 'good') }
        else if (r === 'partial') { st().note('Искра бьёт по руке. Щит не поддаётся (−10 здоровья).', 'warn'); useGame.setState({ hp: Math.max(1, st().hp - 10) }) }
        else { setFlag('machines_alert', true); st().note('Сработала сигнализация!', 'bad'); audio.sfx('alarm'); makeNoise(_p.set(s.x, s.y, s.z), 80); for (const a of X.actors) if (a.def?.faction === 'machines') { a.state = 'investigate'; a.lastKnown = X.player.pos.clone() } }
      },
    },
    breaker_main: {
      prompt: () => (flag('archive_resolved') || flag('archive_dead') ? null : 'Главный рубильник Объекта К'),
      act: () => {
        if (!need2('Это обесточит весь комплекс — культуры мозга погаснут. Нажмите ещё раз, чтобы подтвердить.')) return
        applyEffects([{ t: 'flag', k: 'archive_dead' }, { t: 'flag', k: 'archive_breaker_off' }, { t: 'flag', k: 'archive_resolved' }, { t: 'power', v: 1 }, { t: 'rep', f: 'settlers', n: 15 }, { t: 'rep', f: 'cult', n: -25 }, { t: 'rep', f: 'machines', n: -40 }, { t: 'done', id: 'main_power', outcome: 'cut' }, { t: 'xp', n: 350 }])
        audio.sfx('door'); st().note('Объект К обесточен. Тишина — абсолютная.', 'bad')
      },
    },
    router: {
      prompt: () => (flag('archive_resolved') ? null : 'Консоль маршрутизации питания'),
      act: () => {
        if (!need2('Вы перенаправите весь поток себе: поселение останется во тьме. Нажмите ещё раз, чтобы подтвердить.')) return
        const r = check('electronics', 45)
        if (r === 'fail') { st().note('Консоль отвергает команду.', 'bad'); return }
        applyEffects([{ t: 'flag', k: 'power_private' }, { t: 'flag', k: 'archive_resolved' }, { t: 'power', v: 0.15 }, { t: 'rep', f: 'settlers', n: -15 }, { t: 'rep', f: 'machines', n: 5 }, { t: 'done', id: 'main_power', outcome: 'private' }, { t: 'xp', n: 350 }])
        st().note('Маршрут принят. Тайник маршрутизации разблокирован.', 'good')
      },
    },
  }
  const d = def[s.dev]; if (!d) return
  addInteract(key, { id: 'dev:' + s.id, kind: 'device', radius: Math.max(0.9, size[0] * 0.55), pos: () => _p.set(s.x, s.y + size[1] * 0.6, s.z), prompt: d.prompt, act: d.act })
}

export function updateTerminalsGlow(t: number) {
  for (const q of terminals) { const m = q.screen.material as THREE.MeshStandardMaterial; m.emissiveIntensity = 1 + Math.sin(t * 9 + q.key.length) * 0.08 + (Math.random() < 0.02 ? -0.4 : 0) }
}
bus.on('flushChunkObjs', () => { /* зарезервировано */ })
export { removeItem }
