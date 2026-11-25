// Игрок: контроллер от первого лица, оружие, баллистика, тактический режим, хват физических объектов
import * as THREE from 'three'
import { X, makeNoise, flashLight } from './ctx'
import type { Prop } from './ctx'
import { RAPIER } from './physics'
import { weaponModel, disposeWeaponModel } from './models'
import { WEAPONS, FISTS, ITEMS, type WeaponDef } from '../game/data'
import { G, useGame } from '../game/store'
import { bus, count, removeItem, skillNow, useItem, equipWeapon, gainXp, setFlag } from '../game/logic'
import { derived } from '../game/rules'
import { fireProjectile, damagePlayer, impulseProp } from './combat'
import { audio } from './audio'
import { footstepSurface } from './surfaces'
import { spawnProp } from './interact'
import type { Actor } from './actors'

export const Input = {
  keys: new Set<string>(), mouse: new Set<number>(), dx: 0, dy: 0, wheel: 0,
  pad: { mx: 0, mz: 0, lx: 0, ly: 0, fire: false, aim: false, jump: false, sprint: false, crouch: false },
}
const bind = (a: string) => G().settings.bindings[a]
export const down = (a: string) => Input.keys.has(bind(a))

const _f = new THREE.Vector3(), _r = new THREE.Vector3(), _t = new THREE.Vector3(), _o = new THREE.Vector3(), _d = new THREE.Vector3()
export const STAND_H = 0.55, CROUCH_H = 0.25
export const Carry = { ratio: 0 }

export function createPlayer(x: number, y: number, z: number, yaw = 0) {
  const rb = X.phys.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y, z))
  const col = X.phys.world.createCollider(RAPIER.ColliderDesc.capsule(STAND_H, 0.35).setFriction(0), rb)
  X.phys.owners.set(col.handle, { kind: 'player' })
  X.player = {
    pos: new THREE.Vector3(x, y, z), prev: new THREE.Vector3(x, y, z), vel: new THREE.Vector3(), yaw, pitch: 0, grounded: false, crouch: false, sprint: false,
    body: rb, col, aiming: false, fireCd: 0, reload: 0, reloadTotal: 1, jam: false, held: null, dead: false, speedMul: 1, recoil: 0, lastHurt: -99, swap: 0, swing: 0,
    breath: false, moving: false, stepDist: 0, legT: 0, armT: 0, regenT: 0, invuln: 1.5, fallV: 0, lift: null, flash: false, blind: 0,
  }
}

export function currentWeapon(): WeaponDef { const id = G().equipped.weapon; return WEAPONS[id] ?? FISTS }
export function magOf(id: string): number { const s = G(); return s.mags[id] ?? (WEAPONS[id]?.mag ?? 0) }
export const eyeOffset = () => (X.player.crouch ? 0.45 : 0.7)
export function camForward(out = new THREE.Vector3()) { return out.set(-Math.sin(X.player.yaw) * Math.cos(X.player.pitch), Math.sin(X.player.pitch), -Math.cos(X.player.yaw) * Math.cos(X.player.pitch)) }

// ───── view model ─────
let vm: { group: THREE.Group; muzzle: THREE.Object3D; id: string; flash: THREE.Mesh } | null = null
let vmRoot: THREE.Group
export function initViewModel() {
  vmRoot = new THREE.Group(); X.camera.add(vmRoot); X.scene.add(X.camera)
  // Слой 2 = «только оружие». Мир рисуется основным проходом (слой 0), оружие — вторым
  // проходом с узким FOV (см. Engine.renderViewModel), поэтому слои не должны пересекаться.
  vmRoot.layers.set(2)
  // Оружие в руках живёт в «своём» свете: сцена может быть тёмной, но модель должна читаться.
  // Ближний заполняющий свет + слабый «контровой» снизу-сзади, чтобы силуэт не был чёрным пятном.
  const fill = new THREE.PointLight(0xfff0dc, 3.2, 2.4, 1.6)
  fill.position.set(0.45, 0.35, 0.15)
  fill.layers.set(2)
  X.camera.add(fill)
  const rim = new THREE.PointLight(0x8fb0d0, 1.4, 2.0, 1.8)
  rim.position.set(-0.5, -0.15, -0.35)
  rim.layers.set(2)
  X.camera.add(rim)
}
// Посадка оружия в кадре. Вынесено в объект, чтобы стенд (tools/vm-tune.mjs) мог
// подобрать значения вживую, а не подбирать их «на глаз» правкой кода.
// Значения подобраны стендом tools/vm-tune.mjs по экранной проекции модели.
export const VM_TUNE = { fov: 54, hip: [0.19, -0.13, -0.5] as [number, number, number], aim: [0.02, -0.085, -0.4] as [number, number, number], scale: 0.55, rot: [0.02, 0.18, 0.02] as [number, number, number] }

function ensureVM() {
  const w = currentWeapon()
  if (vm && vm.id === w.id) return
  if (vm) {
    vmRoot.remove(vm.group)
    disposeWeaponModel(vm.group)
    vm.flash.geometry.dispose()
    ;(vm.flash.material as THREE.Material).dispose()
  }
  const { group, muzzle } = weaponModel(w)
  const flash = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), new THREE.MeshBasicMaterial({ color: 0xffc070, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide }))
  flash.visible = false; muzzle.add(flash)
  const holder = new THREE.Group(); holder.add(group)
  // Масштаб: модель рисовалась «в метрах», но у камеры с углом 75° пистолет в 26 см занимал
  // пол-экрана. 0.82 даёт правдоподобный размер кисти и ствола в кадре.
  group.scale.setScalar(VM_TUNE.scale * (w.type === 'sniper' || w.type === 'shotgun' ? 1.1 : 1))
  vmRoot.add(holder)
  vm = { group: holder, muzzle, id: w.id, flash }
  group.traverse((o) => { o.layers.set(2); (o as THREE.Mesh).frustumCulled = false })
  X.player.swap = 1
  // сразу ставим модель на её место: иначе первый кадр — геометрия в самой камере
  holder.position.set(...VM_TUNE.hip)
}
let flashT = 0
const vmPos = new THREE.Vector3()

export function updateViewModel(dt: number) {
  ensureVM()
  const P = X.player; const w = currentWeapon()
  const g = vm!.group
  const aim = P.aiming && w.type !== 'melee' && w.type !== 'throw'
  const t = X.now
  const bob = P.moving ? Math.sin(P.legT * 1.0) * (P.sprint ? 0.02 : 0.01) : Math.sin(t * 1.2) * 0.002
  // 0.44 м от камеры: пистолет занимает ~1/4 высоты кадра, кисть не «наезжает» на прицел
  const [hx, hy, hz] = VM_TUNE.hip, [ax, ay, az] = VM_TUNE.aim
  const tx = aim ? ax : hx, ty = aim ? ay : hy, tz = aim ? az : hz
  vmPos.set(tx + bob * 0.8, ty + Math.abs(bob) * 0.7, tz + P.recoil * 0.06)
  P.swap = Math.max(0, P.swap - dt * 3.2)
  vmPos.y -= P.swap * 0.35
  let rotX = -P.recoil * 0.12 + P.swap * 0.6, rotZ = 0
  if (P.reload > 0) { const k = 1 - P.reload / P.reloadTotal; vmPos.y -= Math.sin(k * Math.PI) * 0.2; rotX += Math.sin(k * Math.PI) * 0.5; rotZ = Math.sin(k * Math.PI) * 0.4 }
  if (P.sprint && P.moving && !aim) { rotX += 0.25; vmPos.x -= 0.05; rotZ -= 0.2 }
  if (w.type === 'melee' && P.swing > 0) { const k = 1 - P.swing / 0.3; vmPos.x -= Math.sin(k * Math.PI) * 0.25; vmPos.z -= Math.sin(k * Math.PI) * 0.3; rotX += -Math.sin(k * Math.PI) * 1.0; rotZ += Math.sin(k * Math.PI) * 0.8 }
  P.swing = Math.max(0, P.swing - dt)
  g.position.lerp(vmPos, Math.min(1, dt * 16))
  const r0 = VM_TUNE.rot
  const tX = rotX + (P.moving ? 0 : r0[0]), tY = r0[1] + (P.moving ? Math.sin(P.legT) * 0.02 : 0), tZ = rotZ + r0[2]
  const k = Math.min(1, dt * 18)
  g.rotation.set(g.rotation.x + (tX - g.rotation.x) * k, g.rotation.y + (tY - g.rotation.y) * k, g.rotation.z + (tZ - g.rotation.z) * k)
  P.recoil = Math.max(0, P.recoil - dt * 7)
  flashT -= dt; vm!.flash.visible = flashT > 0
  vm!.flash.rotation.z = Math.random() * 6
  const hidden = !!P.held || P.dead
  g.visible = !hidden
}

// ───── стрельба и оружие ─────
const AIM_PARTS = { head: 0.9, torso: 0.62, arms: 0.62, legs: 0.22 }
const PART_DIFF = { head: 2.2, torso: 1, arms: 1.7, legs: 1.5 }

export function tacticalTarget(): { actor: Actor; point: THREE.Vector3; chance: number; dist: number } | null {
  const cam = X.camera.position; camForward(_f)
  let best: Actor | null = null; let bd = 0.985
  for (const a of X.actors) {
    if (a.dead || a.kind === 'companion' || (a.kind === 'npc' && !a.hostile)) continue
    _t.set(a.pos.x, a.pos.y + a.height * 0.6, a.pos.z).sub(cam)
    const d = _t.length(); if (d > 90) continue
    const dot = _f.dot(_t.divideScalar(d))
    if (dot > bd && X.phys.los(cam, _o.set(a.pos.x, a.pos.y + a.height * 0.6, a.pos.z))) { best = a; bd = dot }
  }
  if (!best) return null
  const part = G().aimPart
  const point = new THREE.Vector3(best.pos.x, best.pos.y + best.height * AIM_PARTS[part], best.pos.z)
  if (part === 'arms') point.x += 0.3 * Math.cos(best.yaw), point.z -= 0.3 * Math.sin(best.yaw)
  const dist = cam.distanceTo(point)
  const w = currentWeapon()
  const skill = skillNow(w.skill)
  const chance = Math.max(0.05, Math.min(0.97, 1 - dist * 0.0045 * PART_DIFF[part] * (1.5 - skill / 120) - (part === 'head' ? 0.08 : 0)))
  return { actor: best, point, chance, dist }
}

export function tryFire() {
  const P = X.player; const s = G(); const w = currentWeapon()
  if (P.dead || P.held) return
  if (P.fireCd > 0 || P.reload > 0 || P.swap > 0.5) return
  if (w.type === 'throw') return
  const tac = s.tactical
  if (tac && s.ap < w.ap) { s.note('Недостаточно AP', 'warn'); P.fireCd = 0.3; return }
  const id = w.id
  if (w.type === 'melee') {
    P.fireCd = 60 / w.rpm; P.swing = 0.3
    if (tac) useGame.setState({ ap: s.ap - w.ap })
    meleeHit(w); return
  }
  const mag = magOf(id)
  if (mag <= 0) { audio.sfx('dry'); P.fireCd = 0.25; if (count(w.ammo!) > 0) reload(); return }
  if (P.jam) { audio.sfx('dry'); s.note('Осечка! Перезарядите (R)', 'warn'); P.fireCd = 0.4; return }
  const cond = s.cond[id] ?? 100
  if (cond < 35 && Math.random() < (35 - cond) / 160) { P.jam = true; audio.sfx('dry'); s.note('Заклинило! Перезарядите (R) — или отремонтируйте оружие', 'bad'); return }
  P.fireCd = 60 / w.rpm
  useGame.setState({ mags: { ...s.mags, [id]: mag - 1 }, cond: { ...s.cond, [id]: Math.max(0, cond - 0.12 * (w.type === 'energy' ? 0.4 : 1)) } })
  if (tac) useGame.setState({ ap: s.ap - w.ap })
  const skill = skillNow(w.skill)
  const dmg = w.dmg * (0.7 + skill / 160)
  const d = derived(s.character)
  // разброс
  let spread = w.spread * (1.6 - skill / 100 * 0.9) * (0.7 + (cond < 60 ? (60 - cond) / 100 : 0) + 0.3)
  if (P.aiming) spread *= 0.45
  if (P.moving) spread *= P.sprint ? 2.2 : 1.5
  if (P.crouch) spread *= 0.75
  if (!P.grounded) spread *= 2
  if (w.type === 'sniper' && !P.aiming) spread *= 5
  spread *= 1 - (d.perception - 5) * 0.03
  // точка прицеливания (параллакс: стреляем от дула к точке перекрестия)
  const cam = X.camera.position; camForward(_f)
  // раскачка снайперского прицела
  if (P.aiming && w.zoom >= 3 && !(P.breath || s.character.perks.includes('sniper'))) { const k = 0.0016 * (1.2 - skill / 160); _f.x += Math.sin(X.now * 1.3) * k * 20; _f.y += Math.cos(X.now * 1.7) * k * 20; _f.normalize() }
  let aimedPart: string | undefined
  const tt = tac ? tacticalTarget() : null
  let target: THREE.Vector3
  if (tt) {
    aimedPart = s.aimPart
    if (Math.random() < tt.chance) { target = tt.point.clone(); spread *= 0.15 } else { target = tt.point.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3)); aimedPart = undefined }
  } else {
    const hit = X.phys.raycast(cam, _f, 300, P.body)
    target = hit ? hit.point : _t.copy(cam).addScaledVector(_f, 300).clone()
  }
  vm!.muzzle.getWorldPosition(_o)
  if (_o.distanceTo(cam) > 2) _o.copy(cam).addScaledVector(_f, 0.5)
  const n = w.pellets
  for (let i = 0; i < n; i++) {
    _d.copy(target).sub(_o).normalize()
    const sp = spread * Math.PI / 180
    const rr = Math.sqrt(Math.random()) * sp, a = Math.random() * 6.283
    _r.set(-_d.z, 0, _d.x).normalize(); _t.crossVectors(_d, _r).normalize()
    _d.addScaledVector(_r, Math.cos(a) * rr).addScaledVector(_t, Math.sin(a) * rr).normalize()
    fireProjectile({ pos: _o.clone(), dir: _d.clone(), speed: w.vel, dmg, owner: 'player', gravity: w.gravity, color: w.tracer, weapon: id, mass: w.mass, bolt: w.type === 'energy', aimedPart })
  }
  // отдача, звук, шум, вспышка
  P.recoil = Math.min(2, P.recoil + w.recoil * 0.5)
  P.pitch += w.recoil * 0.0065 * (P.aiming ? 0.7 : 1) * (1.2 - skill / 200); P.yaw += (Math.random() - 0.5) * w.recoil * 0.004
  flashT = 0.05
  flashLight(_o, 0xffc070, 7, 0.06)
  audio.shot(w.type, null); makeNoise(X.player.pos, w.noise * (w.type === 'energy' ? 1 : 1))
  bus.emit('shot', w.type)
  setFlag('tut_shot')
  if (mag - 1 <= 0 && count(w.ammo!) > 0) setTimeout(() => reload(), 250)
}

function meleeHit(w: WeaponDef) {
  const P = X.player; const s = G(); const cam = X.camera.position; camForward(_f)
  audio.shot('melee', null)
  const hit = X.phys.raycast(cam, _f, w.range, P.body)
  if (!hit) return
  const S = s.character.special.S
  const dmg = w.dmg * (0.8 + S * 0.08) * (0.7 + skillNow(w.skill) / 160)
  const o = hit.owner
  if (o?.kind === 'actor') {
    const a = o.ref as Actor
    if (a.kind === 'companion') return
    const mult = a.unaware() && P.crouch ? (G().character.perks.includes('ghost') ? 3 : 2) : 1
    a.hit(Math.round(dmg * mult * (a.def?.dr ? 1 - Math.min(0.8, a.def.dr * 0.04) : 1)), hit.point.y - a.pos.y > a.height * 0.8 ? 'head' : 'torso', hit.point, _f.clone(), 'player', false, 2)
    bus.emit('hitmarker', a.dead, false); audio.impact(hit.point, 'flesh')
  } else if (o?.kind === 'prop') {
    const pr = o.ref as Prop
    impulseProp(pr, _f, (10 + S * 4) * Math.min(pr.mass, 25) * 0.15 + S * 6, hit.point)
    pr.hp -= dmg; if (pr.explosive && pr.hp <= 0) pr.fuse = 0.05
    audio.impact(hit.point, 'wood')
  } else audio.impact(hit.point, 'stone')
  makeNoise(P.pos, 30)
}

export function reload() {
  const P = X.player; const s = G(); const w = currentWeapon()
  if (!w.ammo || P.reload > 0) return
  const id = w.id; const mag = magOf(id)
  if (P.jam) { P.jam = false; P.reload = P.reloadTotal = 0.8; audio.sfx('reload'); return }
  if (mag >= w.mag) return
  const have = count(w.ammo)
  if (have <= 0) { s.note('Нет боеприпасов: ' + ITEMS[w.ammo].name, 'warn'); return }
  const need = Math.min(w.mag - mag, have)
  // в тактическом режиме перезарядка стоит AP: иначе можно стоять и стрелять без ограничений
  const apCost = s.tactical ? Math.max(1, Math.round((w.ap ?? 2) * 0.7)) : 0
  if (apCost > 0) { if (s.ap < apCost) { s.note('Недостаточно AP на перезарядку', 'warn'); return } useGame.setState({ ap: s.ap - apCost }) }
  const t = w.reload * (1.2 - s.character.special.A * 0.04)
  P.reload = P.reloadTotal = t; audio.sfx('reload')
  setTimeout(() => {
    if (X.player.dead) return
    removeItem(w.ammo!, need)
    useGame.setState({ mags: { ...G().mags, [id]: magOf(id) + need } })
  }, t * 900)
}

export function throwGrenade() {
  const P = X.player; const s = G()
  if (count('g_frag') < 1 || P.fireCd > 0 || P.held) return
  const g = WEAPONS.g_frag
  if (s.tactical) { if (s.ap < g.ap) { s.note('Недостаточно AP', 'warn'); return } useGame.setState({ ap: s.ap - g.ap }) }
  removeItem('g_frag', 1)
  P.fireCd = 0.6; P.swing = 0.3
  camForward(_f)
  const pos = X.camera.position.clone().addScaledVector(_f, 0.6)
  const p = spawnProp('gren:' + Math.floor(Math.random() * 1e9), 'grenade', 'grenade', pos.x, pos.y - 0.1, pos.z, 1)
  if (!p) return
  p.fuse = 3
  const v = _f.clone().multiplyScalar(14 * (0.8 + skillNow('heavy') / 400)).add(new THREE.Vector3(P.vel.x, 0, P.vel.z)); v.y += 2.5
  p.body.setLinvel({ x: v.x, y: v.y, z: v.z }, true)
  p.body.setAngvel({ x: 5, y: 2, z: 0 }, true)
  audio.sfx('click'); makeNoise(P.pos, 25)
}

export function setTactical(on: boolean) {
  const s = G()
  if (s.tactical === on) return
  // AP не пополняется при входе — иначе режим абузится переключением Q
  useGame.setState({ tactical: on })
  s.note(on ? 'Тактический режим: время замедлено, действия расходуют AP (V — часть тела)' : 'Реальное время', 'info')
  audio.sfx('click')
}

export function quickSlot(i: number) {
  const id = G().quick[i]; if (!id) return
  const it = ITEMS[id]; if (!it) return
  if (count(id) < 1) return
  if (it.cat === 'weapon') { if (id === 'g_frag') { throwGrenade(); return } equipWeapon(id) } else useItem(id)
}
export function cycleWeapon(dir: number) {
  const s = G()
  const list = ['fists', ...Object.keys(WEAPONS).filter((k) => k !== 'g_frag' && count(k) > 0)]
  const i = list.indexOf(s.equipped.weapon)
  equipWeapon(list[(i + dir + list.length) % list.length])
}
bus.on('equip', () => { X.player.reload = 0; X.player.jam = false })

// ───── хват физических объектов ─────
export function tryGrab() {
  const P = X.player; const s = G()
  if (P.held) { releaseHeld(false); return }
  camForward(_f)
  const hit = X.phys.raycast(X.camera.position, _f, 3.6, P.body, (c) => X.phys.owners.get(c.handle)?.kind !== 'actor')
  if (!hit || hit.owner?.kind !== 'prop') return
  const pr = hit.owner.ref as Prop
  if (pr.kind === 'grenade') return
  const max = 25 + 22 * s.character.special.S
  if (pr.mass > max) { s.note(`Слишком тяжело (${Math.round(pr.mass)} кг; ваш предел ≈ ${max} кг — нужна Сила)`, 'warn'); return }
  P.held = pr; pr.held = true; pr.moved = true
  setFlag('tut_grab')
  pr.body.setAngularDamping(6); pr.body.wakeUp()
}
export function releaseHeld(throwIt: boolean) {
  const P = X.player; const pr = P.held; if (!pr) return
  P.held = null; pr.held = false; pr.body.setAngularDamping(0.5)
  if (throwIt) {
    camForward(_f)
    const S = G().character.special.S
    const v = Math.max(3, Math.min(16, (7 + S * 1.6) * Math.sqrt(25 / Math.max(5, pr.mass)) * 1.3))
    pr.body.setLinvel({ x: _f.x * v, y: _f.y * v + 1, z: _f.z * v }, true)
    makeNoise(P.pos, 20)
  }
}
function updateHeld() {
  const P = X.player; const pr = P.held; if (!pr) return
  if (pr.dead) { P.held = null; return }
  camForward(_f)
  const size = pr.kind === 'crate' ? 1.5 : 1.2
  _t.copy(X.camera.position).addScaledVector(_f, size + 0.4)
  _t.y = Math.max(_t.y, P.pos.y - 0.35)
  const t = pr.body.translation()
  _d.set(_t.x - t.x, _t.y - t.y, _t.z - t.z)
  if (_d.length() > 3.4 || pr.dead) { releaseHeld(false); return }
  // не поднимаем то, на чём стоим
  const below = P.pos.y - 0.9 - t.y
  if (Math.abs(t.x - P.pos.x) < 0.7 && Math.abs(t.z - P.pos.z) < 0.7 && below > -0.2 && below < 1.2) { releaseHeld(false); return }
  const k = 12
  pr.body.setLinvel({ x: _d.x * k, y: _d.y * k, z: _d.z * k }, true)
  pr.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
}

// ───── перемещение (фиксированный шаг) ─────
function canStand(): boolean {
  const P = X.player
  const hit = X.phys.world.intersectionWithShape({ x: P.pos.x, y: P.pos.y + 0.3, z: P.pos.z }, { x: 0, y: 0, z: 0, w: 1 }, new RAPIER.Capsule(STAND_H - 0.05, 0.33), undefined, undefined, undefined, P.body)
  return !hit
}
const uiBlocked = () => { const s = G(); return !!(s.menu || s.dialogue || s.terminal || s.shop || s.jobsOpen || s.paused || s.gameOver || !s.locked) }

export function stepPlayer(dt: number) {
  const P = X.player; const s = G(); const d = derived(s.character)
  P.prev.copy(P.pos)
  P.invuln = Math.max(0, P.invuln - dt)
  P.fireCd -= dt; P.reload = Math.max(0, P.reload - dt)
  const blocked = uiBlocked() || P.dead
  const pad = Input.pad
  let fw = blocked ? 0 : (down('forward') ? 1 : 0) - (down('back') ? 1 : 0) + (-pad.mz)
  let st = blocked ? 0 : (down('right') ? 1 : 0) - (down('left') ? 1 : 0) + pad.mx
  const len = Math.hypot(fw, st); if (len > 1) { fw /= len; st /= len }
  const wantCrouch = !blocked && (down('crouch') || pad.crouch)
  if (wantCrouch && !P.crouch) { P.crouch = true; P.col.setHalfHeight(CROUCH_H); P.pos.y -= 0.3; P.prev.y -= 0.3 }
  else if (!wantCrouch && P.crouch && canStand()) { P.crouch = false; P.col.setHalfHeight(STAND_H); P.pos.y += 0.3; P.prev.y += 0.3 }
  P.aiming = !blocked && (Input.mouse.has(2) || pad.aim) && !P.held
  const wantSprint = !blocked && (down('sprint')) && fw > 0 && !P.crouch && !P.aiming && s.stamina > 3 && !P.held
  P.sprint = wantSprint
  P.breath = !blocked && P.aiming && down('sprint')
  let speed = P.crouch ? 2.0 : P.sprint ? 6.6 : 3.9
  if (P.aiming) speed *= 0.65
  if (P.held) speed *= 0.7
  speed *= d.speed * P.speedMul
  const weightRatio = Carry.ratio
  if (weightRatio > 1) speed *= Math.max(0.4, 1.6 - weightRatio * 0.6)
  const sy = Math.sin(P.yaw), cy = Math.cos(P.yaw)
  const wx = -sy * fw + cy * st, wz = -cy * fw - sy * st
  const accel = P.grounded ? 42 : 7
  const dvx = wx * speed - P.vel.x, dvz = wz * speed - P.vel.z
  const dl = Math.hypot(dvx, dvz)
  if (dl > 0.001) { const a = Math.min(dl, accel * dt); P.vel.x += (dvx / dl) * a; P.vel.z += (dvz / dl) * a }
  if (P.grounded && P.vel.y <= 0) {
    if (P.fallV < -11) { damagePlayer((-P.fallV - 11) * 5.5); audio.sfx('hurt') }
    P.fallV = 0
  }
  if (P.grounded && !blocked && (down('jump') || pad.jump) && s.stamina > 8) { P.vel.y = 5.3; s.stamina > 0 && useGame.setState({ stamina: s.stamina - 8 }); P.grounded = false }
  if (!P.grounded) { P.vel.y -= 9.81 * dt; P.fallV = Math.min(P.fallV, P.vel.y) }
  else if (P.vel.y < 0) P.vel.y = -1
  const k = X.ctrl
  k.computeColliderMovement(P.col, { x: P.vel.x * dt, y: P.vel.y * dt, z: P.vel.z * dt })
  const m = k.computedMovement()
  P.grounded = k.computedGrounded()
  if (P.grounded && P.vel.y < 0) P.vel.y = 0
  if (m.y < P.vel.y * dt - 0.001 && P.vel.y > 0) P.vel.y = 0
  P.pos.x += m.x; P.pos.y += m.y; P.pos.z += m.z
  const hs = Math.hypot(m.x, m.z) / dt
  if (hs < Math.hypot(P.vel.x, P.vel.z) * 0.5) { P.vel.x *= 0.8; P.vel.z *= 0.8 }
  P.moving = hs > 0.5 && P.grounded
  P.legT += hs * dt * 2.2
  // шаги
  if (P.moving) {
    P.stepDist += hs * dt
    const stride = P.sprint ? 2.6 : 2.0
    if (P.stepDist > stride) {
      P.stepDist -= stride
      audio.footstep(footstepSurface(X.phys, P.pos, P.body, P.crouch ? CROUCH_H : STAND_H), P.crouch ? 'crouch' : P.sprint ? 'sprint' : 'walk')
      makeNoise(P.pos, P.crouch ? 3 : P.sprint ? 24 : 11)
    }
  }
  P.body.setNextKinematicTranslation({ x: P.pos.x, y: P.pos.y, z: P.pos.z })
  updateHeld()
}

// ───── ввод, не зависящий от шага ─────
export function lookUpdate(dt: number) {
  const s = G(); const P = X.player
  if (uiBlocked() || P.dead) { Input.dx = Input.dy = 0; return }
  const w = currentWeapon()
  const aimMul = P.aiming ? s.settings.sensAim / Math.max(1, w.zoom * 0.6) : 1
  const base = 0.0022 * s.settings.sens * aimMul
  let dx = Input.dx, dy = Input.dy
  if (s.settings.accel) { const sp = Math.hypot(dx, dy); const f = 1 + Math.min(1.5, sp * 0.02); dx *= f; dy *= f }
  P.yaw -= dx * base; P.pitch -= dy * base * (s.settings.invertY ? -1 : 1)
  P.yaw -= Input.pad.lx * 2.6 * dt * s.settings.sens * aimMul; P.pitch -= Input.pad.ly * 2.0 * dt * s.settings.sens * aimMul * (s.settings.invertY ? -1 : 1)
  Input.dx = Input.dy = 0
  P.pitch = Math.max(-1.5, Math.min(1.5, P.pitch))
}

export function pollGamepad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : []
  const p = pads.find((x) => x && x.connected)
  const dz = (v: number) => (Math.abs(v) < 0.15 ? 0 : v)
  const I = Input.pad
  if (!p) { I.mx = I.mz = I.lx = I.ly = 0; I.fire = I.aim = I.jump = I.sprint = I.crouch = false; return }
  I.mx = dz(p.axes[0]); I.mz = dz(p.axes[1]); I.lx = dz(p.axes[2]); I.ly = dz(p.axes[3])
  const prevFire = I.fire
  I.fire = (p.buttons[7]?.value ?? 0) > 0.4; I.aim = (p.buttons[6]?.value ?? 0) > 0.4; I.jump = !!p.buttons[0]?.pressed; I.crouch = !!p.buttons[1]?.pressed; I.sprint = !!p.buttons[10]?.pressed
  if (I.fire && !prevFire) gpEdge.fire = true
  if (p.buttons[2]?.pressed) { if (!gpEdge.use) { gpEdge.use = true; bus.emit('usePressed') } } else gpEdge.use = false
  if (p.buttons[3]?.pressed) { if (!gpEdge.rel) { gpEdge.rel = true; reload() } } else gpEdge.rel = false
}
const gpEdge = { fire: false, use: false, rel: false }
export { gainXp }
