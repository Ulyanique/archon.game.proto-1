// Актёры: NPC с расписанием, противники (машины/люди/звери), компаньон. Поведение: перцепция + тактический конечный автомат
import * as THREE from 'three'
import { X, makeNoise, sparks, flashLight } from './ctx'
import { RAPIER } from './physics'
import { humanoid, hound, swarmBeast, drone, turret, crateMesh, std, type ActorModel } from './models'
import { ENEMIES, type EnemyDef } from '../game/data'
import { NPCS, type NpcDef } from '../game/story'
import { G, useGame } from '../game/store'
import { bus, openDialogue, adjustRep, flag, setFlag, addItem, hasItem } from '../game/logic'
import { fireProjectile, makeCorpse, onKill, damagePlayer } from './combat'
import { audio } from './audio'
import { skillValue, derived, type BodyPart } from '../game/rules'
import type { Spec } from './sites'
import { findNavPath, navLineClear, isWalkable } from './navgrid'
import { NpcRoutine, routineFor } from './routines'
import { AnimStateMachine, type AnimClip } from './anim'

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3()
let routineCargoTemplate: THREE.Object3D | undefined
const routineCargo = () => (routineCargoTemplate ??= crateMesh()).clone(true)
const ROUTINE_BOARD=new THREE.BoxGeometry(.25,.025,.32), ROUTINE_PAPER=new THREE.BoxGeometry(.22,.004,.28)
const NPC_WEAPON = { dmg: 11, rpm: 210, range: 32, vel: 300, spread: 4, color: '#ffd080' }
const COMP_WEAPON = { dmg: 15, rpm: 150, range: 38, vel: 380, spread: 2.5, color: '#ffe0a0' }
const COMP_LINES = ['Тихо тут. Это обычно плохой знак.', 'Я бы не стала открывать ту дверь. Но ты откроешь.', 'Знаешь, что самое страшное в этом мире? Он не злой. Он просто… считает.', 'Если что — стреляй первым. Извиняться потом.', 'Мира любила считать звёзды. Говорила — они складываются.', 'Хочу пить. И чтобы никто не стрелял. Одно из двух.']

const dims = (k: string, s: number) => k === 'beast' ? { hh: 0.2, r: 0.4 } : k === 'drone' ? { hh: 0.05, r: 0.35 } : k === 'turret' ? { hh: 0.35, r: 0.4 } : { hh: 0.55 * s, r: 0.35 * s }
const angDiff = (a: number, b: number) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d }

export class Actor {
  id = ''; kind: 'npc' | 'enemy' | 'companion' = 'npc'
  def?: EnemyDef; npc?: NpcDef; npcId?: string; name = ''
  model!: ActorModel; group!: THREE.Group
  pos = new THREE.Vector3(); prev = new THREE.Vector3(); yaw = 0; prevYaw = 0; scale = 1; height = 1.8
  body!: RAPIER.RigidBody; col!: RAPIER.Collider; cOff = 0.9
  hp = 50; maxHp = 50; dead = false; hostile = false
  state = 'idle'; stateT = 0; lastKnown: THREE.Vector3 | null = null; seenT = -99
  vy = 0; grounded = false; patrol?: [number, number][]; patrolIdx = 0; wander = false; guard?: string; raid = false; alertSpec = false; home = new THREE.Vector3()
  stun = 0; slow = 0; armDebuff = 0; fireCd = 0.6; coverPos: THREE.Vector3 | null = null; coverT = 0; strafe = 1; strafeT = 0; steerCache = new THREE.Vector3(); steerT = 0; blockedT = 0
  anim = new AnimStateMachine(); reloadT = 0; shotsLeft = 8; talking = false; lastHurt = -99; downed = 0; lastNoise = 0; hasLos = false; losT = 0; dist = 99; chunk?: string; idleT = 0; speedNow = 0
  hover = 0; wanderT = 0; healT = 0; chatT = 40; wasHit = false; unarmed = false; lastPos = new THREE.Vector3(); stuckT = 0; muzzlePos = new THREE.Vector3()
  /** множитель урона от «яруса опасности» (растёт с удалением от хаба) */
  dmgMul = 1; tier = 1
  coverScan = 0; coverBest: THREE.Vector3 | null = null; coverBestD = 1e9
  /** направление обхода/фланга: у каждого бойца своё, чтобы группа расходилась веером */
  flank = 1
  private coverFrom = new THREE.Vector3()
  /** путь A* по навигационной сетке (мировые координаты) */
  path: [number, number][] = []; pathIdx = 0; pathT = 0; pathGoal: [number, number] = [0, 0]
  routine?: NpcRoutine
  private routineBlend = 0
  private routineArm = 0
  private cargo?: THREE.Object3D
  private clipboard?: THREE.Group
  private reachT = 0; private reachClear = true; private reachGoal: [number, number] = [0, 0]

  get disabled() {
    const f = G().flags
    if (this.def?.machine) { if (f.machines_peace) return false; if (this.guard === 'archive' && f.archive_breaker_off) return true }
    return false
  }
  unaware() { return this.state === 'idle' || this.state === 'patrol' }
  hostileNow(): boolean {
    if (this.kind === 'companion') return false
    if (this.kind === 'npc') return this.hostile
    const d = this.def!; const f = G().flags
    if (d.faction === 'machines') return !f.machines_peace
    if (d.faction === 'raiders') {
      if (d.kind === 'beast') return true
      return this.alertSpec || X.raidAlarm > X.now || (G().rep.raiders ?? 0) <= -15 || !!f.nails_hostile
    }
    return true
  }

  rollLoot(): [string, number][] {
    const out: [string, number][] = []
    if (this.def) for (const [id, a, b] of this.def.loot) { const n = a + Math.floor(Math.random() * (b - a + 1)); if (n > 0 && (a > 0 || Math.random() < 0.5)) out.push([id, n]) }
    if (this.npc?.loot) for (const [id, n] of this.npc.loot) out.push([id, n])
    return out
  }

  hit(dmg: number, part: BodyPart, point: THREE.Vector3, dir: THREE.Vector3, owner: string, _crit: boolean, momentum: number) {
    if (this.dead) return
    this.hp -= dmg; this.lastHurt = X.now
    if (part === 'legs') this.slow = 6
    if (part === 'arms') this.armDebuff = 6
    if (part === 'weak' && this.def?.machine) { this.stun = 3.5; sparks(point, new THREE.Vector3(0, 1, 0), 0x66ccff, 8, 5) }
    if (this.kind === 'npc' && owner === 'player') this.provoke()
    if (this.kind === 'enemy' && owner === 'player') {
      this.lastKnown = X.player.pos.clone(); this.state = 'engage'; this.seenT = X.now
      if (this.def!.faction === 'raiders') X.raidAlarm = X.now + 180
      if (this.def!.faction === 'machines' && G().flags.machines_peace && Math.random() < 1) { /* мирный договор нарушен */ setFlag('machines_peace', false); G().note('Договор с машинами нарушен!', 'bad') }
      this.alertNearby()
    }
    if (this.kind === 'companion' && this.hp <= 0) { this.hp = 1; this.downed = 20; this.state = 'downed'; G().note('Кира ранена и выбыла из боя', 'warn'); return }
    useGame.setState({ target: { name: this.name, hp: Math.max(0, this.hp), max: this.maxHp, part } })
    if (this.hp <= 0) this.die(dir, momentum, owner === 'explosion' ? 'explosion' : owner)
  }
  provoke() {
    if (this.hostile) return
    this.hostile = true; this.state = 'engage'
    adjustRep(this.npc!.faction === 'cult' ? 'cult' : 'settlers', -10)
    G().note('Преступление! Свидетели видели нападение', 'bad')
    if (this.npcId === 'nails') setFlag('nails_hostile', true)
    for (const a of X.actors) if (a !== this && a.kind === 'npc' && a.npc?.faction === 'settlers' && (a.npcId === 'bollard' || a.pos.distanceTo(this.pos) < 25)) { if (a.npcId === 'bollard') a.hostile = true }
  }
  alertNearby() {
    for (const a of X.actors) {
      if (a === this || a.dead || a.kind !== 'enemy' || a.def!.faction !== this.def?.faction) continue
      if (a.pos.distanceTo(this.pos) < 45 && a.state !== 'engage') { a.state = 'investigate'; a.lastKnown = X.player.pos.clone(); a.stateT = 0 }
    }
  }
  die(dir: THREE.Vector3, momentum: number, by: string) {
    this.dead = true
    if(this.cargo)this.cargo.visible=false
    if(this.clipboard)this.clipboard.visible=false
    if (this.kind === 'enemy' && this.def!.machine) { sparks(this.pos.clone().add(new THREE.Vector3(0, 1, 0)), new THREE.Vector3(0, 1, 0), 0xffa030, 14, 6); flashLight(this.pos.clone().add(new THREE.Vector3(0, 1, 0)), 0xff9a40, 8, 0.3); audio.impact(this.pos, 'stone') }
    onKill(this, by)
    X.phys.removeBody(this.body)
    const i = X.actors.indexOf(this); if (i >= 0) X.actors.splice(i, 1)
    if (this.def?.kind === 'drone') this.vy = 0
    if (this.def?.kind === 'turret') { X.scene.remove(this.group); return }
    makeCorpse(this, dir.lengthSq() ? dir : _a.set(0, 0, 1), momentum)
    useGame.setState({ target: null })
  }
  dispose() {
    X.scene.remove(this.group)
    if (!this.dead) X.phys.removeBody(this.body)
  }

  // ───── перемещение ─────
  move(dx: number, dz: number, speed: number, dt: number, fly = false, precise = false) {
    // мягкий запрет идти в непроходимую точку — только для «свободного» движения:
    // если путь уже проложен A*, доверяем ему и не мешаем (иначе обход зацикливается)
    // Точный подход к рабочей точке проверяет Rapier: грубая клетка не должна
    // отталкивать NPC от прилавка за 1.6 м до безопасного места. Бой сохраняет старый режим.
    if (!fly && !precise && !this.path.length && (dx || dz) && !isWalkable(this.pos.x + dx * 0.9, this.pos.z + dz * 0.9)) {
      const side = Math.atan2(dx, dz) + Math.PI / 2
      if (isWalkable(this.pos.x + Math.sin(side) * 0.9, this.pos.z + Math.cos(side) * 0.9)) { dx = Math.sin(side); dz = Math.cos(side) }
      else if (isWalkable(this.pos.x - Math.sin(side) * 0.9, this.pos.z - Math.cos(side) * 0.9)) { dx = -Math.sin(side); dz = -Math.cos(side) }
    }
    const k = X.ctrl
    const sp = speed * (this.slow > 0 ? 0.5 : 1)
    if (fly) { const ty = this.hover + this.groundHint(); this.vy = (ty - this.pos.y) * 2.2; this.grounded = true }
    else if (this.grounded) this.vy = Math.max(this.vy, -0.5); else this.vy -= 9.81 * dt
    k.computeColliderMovement(this.col, { x: dx * sp * dt, y: this.vy * dt, z: dz * sp * dt })
    const m = k.computedMovement()
    if (!fly) this.grounded = k.computedGrounded()
    this.pos.x += m.x; this.pos.y += m.y; this.pos.z += m.z
    this.body.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y + this.cOff, z: this.pos.z })
    this.speedNow = Math.hypot(m.x, m.z) / dt
  }
  private gh = 0; private ghT = 0
  groundHint() { if (X.now - this.ghT > 0.4) { this.ghT = X.now; const h = X.phys.raycast(_a.set(this.pos.x, this.pos.y + 20, this.pos.z), _b.set(0, -1, 0), 60, undefined, (c) => { const o = X.phys.owners.get(c.handle); return !!o && (o.kind === 'terrain' || o.kind === 'static') }); this.gh = h ? h.point.y : this.pos.y - this.hover } return this.gh }
  /** Прокладывает/обновляет путь A*, если цель далеко или линия перекрыта */
  planPath(tx: number, tz: number, force = false) {
    this.pathT -= 1
    const stale = Math.hypot(this.pathGoal[0] - tx, this.pathGoal[1] - tz) > 2.5
    const need = force || !this.path.length || stale
    if (!need) return
    this.pathGoal = [tx, tz]
    this.path = findNavPath(this.pos.x, this.pos.z, tx, tz) ?? []
    this.pathIdx = 0
  }

  /** шагает к точке: по A*-пути, если прямой проход перекрыт, иначе напрямую */
  walkTo(tx: number, tz: number, speed: number, dt: number, stopDist = 0.5, fly = false, precise = false): boolean {
    let dx = tx - this.pos.x, dz = tz - this.pos.z
    const d = Math.hypot(dx, dz)
    if (d < stopDist) { this.path = []; this.pathIdx = 0; this.move(0, 0, 0, dt, fly); return true }
    if (!fly) {
      // путь нужен, только если до цели далеко и прямой линии нет.
      // проверку кешируем: navLineClear дорогой, а вызывается каждый кадр
      this.reachT -= dt
      if (this.reachT <= 0 || this.reachGoal[0] !== tx || this.reachGoal[1] !== tz) {
        this.reachT = 0.25
        this.reachGoal = [tx, tz]
        this.reachClear = navLineClear(this.pos.x, this.pos.z, tx, tz)
      }
      if (d > 2.2 && !this.reachClear) {
        this.planPath(tx, tz)
        while (this.pathIdx < this.path.length && Math.hypot(this.path[this.pathIdx][0] - this.pos.x, this.path[this.pathIdx][1] - this.pos.z) < 1.1) this.pathIdx++
        if (this.pathIdx < this.path.length) {
          const wp = this.path[this.pathIdx]
          dx = wp[0] - this.pos.x; dz = wp[1] - this.pos.z
          const wd = Math.hypot(dx, dz) || 1
          dx /= wd; dz /= wd
          // смотрим немного вперёд, чтобы сгладить повороты
          this.turnTo(Math.atan2(dx, dz), dt, 7)
          this.move(dx, dz, speed, dt, false)
          return false
        }
      } else if (this.path.length) { this.path = []; this.pathIdx = 0 }
    }
    dx /= d; dz /= d
    if (!fly && !(precise && d < 2)) {
      this.steerT -= dt
      if (this.steerT <= 0) {
        this.steerT = 0.18
        const ang0 = Math.atan2(dx, dz)
        let chosen = ang0
        for (const off of [0, 0.7, -0.7, 1.4, -1.4, 2.4]) {
          const a = ang0 + off
          _a.set(this.pos.x, this.pos.y + 0.55, this.pos.z); _b.set(Math.sin(a), 0, Math.cos(a))
          const h = X.phys.raycast(_a, _b, 1.8, this.body, (c) => { const o = X.phys.owners.get(c.handle); return !o || o.kind === 'static' || o.kind === 'door' || o.kind === 'prop' })
          if (!h || h.dist > 1.6) { chosen = a; break }
        }
        this.steerCache.set(Math.sin(chosen), 0, Math.cos(chosen))
      }
      dx = this.steerCache.x; dz = this.steerCache.z
      if (this.steerCache.lengthSq() < 0.01) { this.steerCache.set(dx, 0, dz) }
    }
    this.turnTo(Math.atan2(dx, dz), dt, 7)
    this.move(dx, dz, speed, dt, fly, precise && d < 2)
    return false
  }
  turnTo(yaw: number, dt: number, rate = 8) { const d = angDiff(this.yaw, yaw); this.yaw += Math.sign(d) * Math.min(Math.abs(d), rate * dt) }
  faceTarget(p: THREE.Vector3, dt: number, rate = 8) { this.turnTo(Math.atan2(p.x - this.pos.x, p.z - this.pos.z), dt, rate) }

  // ───── перцепция ─────
  perceive(dt: number) {
    this.losT -= dt
    if (this.losT > 0) return
    this.losT = 0.2 + Math.random() * 0.1
    const P = X.player
    const eye = _a.set(this.pos.x, this.pos.y + this.height * 0.85, this.pos.z)
    const pe = _b.set(P.pos.x, P.pos.y + (P.crouch ? 0.15 : 0.6), P.pos.z)
    this.dist = this.pos.distanceTo(P.pos)
    const g = G()
    let range = 44 * (1 - X.atmo.night * 0.28)
    if (P.crouch) range *= g.character.perks.includes('ghost') ? 0.33 : 0.55
    if (P.sprint) range *= 1.35
    if (P.flash) range *= 1.4
    range *= 1 - skillValue(g.character, 'stealth') / 320
    if (this.def?.kind === 'drone' || this.def?.kind === 'turret') range *= 1.15
    const fwd = _c.set(Math.sin(this.yaw), 0, Math.cos(this.yaw))
    const to = pe.clone().sub(eye); const dl = to.length(); to.divideScalar(dl || 1)
    const inFov = fwd.dot(to) > 0.36 || dl < 5
    this.hasLos = false
    if (dl < range && inFov) this.hasLos = X.phys.los(eye, pe, this.body)
    if (!this.hasLos && dl < 60 && (this.state === 'engage')) { /* помним */ }
    // слух
    for (const n of X.noises) {
      if (n.t <= this.lastNoise) continue
      const d = n.pos.distanceTo(this.pos)
      if (d < n.radius * (P.crouch ? 0.6 : 1)) { this.lastNoise = n.t; if (this.state === 'idle' || this.state === 'patrol') { this.state = 'investigate'; this.lastKnown = n.pos.clone(); this.stateT = 0; this.alerted = true } }
    }
  }
  alerted = false
  lastKnownT = -999

  // ───── обновление ─────
  update(dt: number) {
    if (this.dead) return
    this.prev.copy(this.pos); this.prevYaw = this.yaw
    this.stateT += dt; this.fireCd -= dt; this.aimAnim = Math.max(0, this.aimAnim - dt); this.reloadT = Math.max(0, this.reloadT - dt); this.stun = Math.max(0, this.stun - dt); this.slow = Math.max(0, this.slow - dt); this.armDebuff = Math.max(0, this.armDebuff - dt)
    if (this.kind === 'companion') return this.updateCompanion(dt)
    if (this.kind === 'npc' && !this.hostile) return this.updateNpc(dt)
    this.updateEnemy(dt)
  }

  updateNpc(dt: number) {
    const P = X.player
    const d = this.pos.distanceTo(P.pos)
    if (this.talking) { this.faceTarget(P.pos, dt, 6); this.move(0, 0, 0, dt); return }
    const n = this.npc!
    const h = ((G().time % 24) + 24) % 24
    const def=routineFor(this.npcId??'',this.id,h)
    if(def){
      if(this.routine?.def!==def)this.routine=new NpcRoutine(def)
      const nearPlayer=d<2.1
      this.routine.update(dt,this,nearPlayer || this.stun>0 || X.now-this.lastHurt<1)
      if(nearPlayer)this.faceTarget(P.pos,dt,3)
      return
    }
    this.routine=undefined

    let tgt: [number, number] = n.post
    if (h >= 18 && h < 22 && n.social) tgt = n.social
    else if (h >= 22 || h < 6) tgt = n.home
    if (this.npcId === 'op4' || n.faction === 'raiders') tgt = n.post
    if (this.id.startsWith('hn:')) tgt = n.post
    const arrived = this.walkTo(tgt[0], tgt[1], 1.9, dt, 1.3)
    if (arrived) {
      this.idleT -= dt
      if (d < 7 && !(h >= 22 || h < 6)) this.faceTarget(P.pos, dt, 2.5)
      else if (this.idleT < 0) { this.idleT = 3 + Math.random() * 5; this.yaw += (Math.random() - 0.5) * 1.4 }
    }
    if (this.npcId === 'bollard' && G().flags.crowe_dead) this.hostile = true
  }

  updateCompanion(dt: number) {
    const P = X.player; const g = G()
    if (!g.companion.active) return
    if (this.state === 'downed') { this.downed -= dt; this.move(0, 0, 0, dt); if (this.downed <= 0) { this.hp = this.maxHp * 0.5; this.state = 'idle' } return }
    this.hp = Math.min(this.maxHp, this.hp + dt * 0.8)
    const d = this.pos.distanceTo(P.pos)
    if (d > 45 || this.pos.y < P.pos.y - 25) { this.teleportNear(); return }
    // поиск цели
    let tgt: Actor | null = null; let best = 38
    for (const a of X.actors) {
      if (a.dead || a.kind === 'companion' || !a.hostileNow() || a.disabled) continue
      const dd = a.pos.distanceTo(this.pos); if (dd < best && X.phys.los(_a.set(this.pos.x, this.pos.y + 1.4, this.pos.z), _b.set(a.pos.x, a.pos.y + a.height * 0.6, a.pos.z), this.body)) { best = dd; tgt = a }
    }
    if (tgt && !g.flags.kira_wait) {
      this.faceTarget(tgt.pos, dt, 10)
      if (best > 22) this.walkTo(tgt.pos.x, tgt.pos.z, 4.2, dt, 18)
      else if (best < 8) { const away = this.pos.clone().sub(tgt.pos).setY(0).normalize(); this.walkTo(this.pos.x + away.x * 5, this.pos.z + away.z * 5, 3.8, dt, 0.5) }
      else this.move(0, 0, 0, dt)
      if (this.fireCd <= 0) {
        this.fireCd = 60 / COMP_WEAPON.rpm * 1.2
        this.shoot(COMP_WEAPON, _b.set(tgt.pos.x, tgt.pos.y + tgt.height * 0.65, tgt.pos.z), 'companion', 1)
        if (g.settings.showThreat) { /* ничего */ }
      }
      return
    }
    // лечение игрока
    this.healT -= dt
    if (this.healT <= 0 && g.hp < derived(g.character).hpMax * 0.3 && d < 8) {
      this.healT = 150
      useGame.setState({ hp: Math.min(derived(g.character).hpMax, g.hp + 45), bleeding: false }); g.note('Кира перевязывает вас', 'good'); audio.sfx('use')
    }
    this.chatT -= dt
    if (this.chatT <= 0 && d < 10) { this.chatT = 70 + Math.random() * 90; g.note('Кира: «' + COMP_LINES[Math.floor(Math.random() * COMP_LINES.length)] + '»', 'info') }
    // секреты
    for (const it of X.interactables) {
      if (!it.secret || G().flags['seen:' + it.id]) continue
      if (it.pos().distanceTo(this.pos) < 9) { setFlag('seen:' + it.id, true); g.note('Кира: «Слышишь? За этой стеной пустота. Что-то тут не так.»', 'good') }
    }
    if (g.flags.kira_wait) { this.move(0, 0, 0, dt); this.faceTarget(P.pos, dt, 2); return }
    if (d > 3.8) this.walkTo(P.pos.x, P.pos.z, d > 10 ? 7 : d > 6 ? 5 : 3.6, dt, 3)
    else { this.move(0, 0, 0, dt); if (d < 6) this.faceTarget(P.pos, dt, 2) }
    // защита от застревания
    this.stuckT += this.speedNow < 0.3 && d > 8 ? dt : -this.stuckT
    if (this.stuckT > 4) { this.teleportNear(); this.stuckT = 0 }
  }
  teleportNear() {
    const P = X.player
    const a = P.yaw + Math.PI + (Math.random() - 0.5)
    this.pos.set(P.pos.x + Math.sin(a) * 3, P.pos.y + 0.3, P.pos.z + Math.cos(a) * 3); this.prev.copy(this.pos); this.vy = 0
    this.body.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y + this.cOff, z: this.pos.z }); this.body.setTranslation({ x: this.pos.x, y: this.pos.y + this.cOff, z: this.pos.z }, true)
  }

  shoot(w: { dmg: number; rpm: number; range: number; vel: number; spread: number; pellets?: number; color: string; melee?: boolean }, target: THREE.Vector3, owner: 'enemy' | 'companion', dmgMul = 1) {
    this.anim.triggerFire(); this.firedNow = true
    // «магазин» бойца: после 8 выстрелов короткая перезарядка — бой дышит паузами,
    // а не превращается в непрерывную струю трассеров
    if (--this.shotsLeft <= 0) { this.shotsLeft = 8; this.reloadT = 1.6 }
    this.model.muzzle.getWorldPosition(this.muzzlePos)
    const o = this.muzzlePos
    if (this.model.kind === 'humanoid' && o.distanceTo(this.pos) > 5) o.set(this.pos.x, this.pos.y + 1.4, this.pos.z)
    const base = _a.copy(target).sub(o).normalize()
    const sp = (w.spread + (this.armDebuff > 0 ? 5 : 0) + (this.stun > 0 ? 12 : 0)) * Math.PI / 180
    const n = w.pellets ?? 1
    const bolt = w.vel < 150
    for (let i = 0; i < n; i++) {
      const dir = base.clone().add(new THREE.Vector3((Math.random() - 0.5) * sp * 2, (Math.random() - 0.5) * sp * 2, (Math.random() - 0.5) * sp * 2)).normalize()
      fireProjectile({ pos: o.clone(), dir, speed: w.vel, dmg: w.dmg * dmgMul, owner, gravity: !bolt, color: w.color, src: this, bolt, mass: 0.008 })
    }
    flashLight(o, new THREE.Color(w.color).getHex(), 5, 0.06)
    audio.shot(this.def?.kind === 'drone' || this.def?.kind === 'turret' ? 'drone' : 'rifle', o); makeNoise(o, 60)
  }

  /** начинает поиск укрытия: кандидаты проверяются по одному кадру, чтобы не ловить спайки */
  pickCover(from: THREE.Vector3) {
    this.coverFrom.copy(from)
    this.coverScan = 0; this.coverBest = null; this.coverBestD = 1e9; this.coverT = 0; this.coverPos = null
  }

  /**
   * Проверяет одного кандидата в укрытие. Валидным считается только то, что
   * проходимо по навигационной сетке и достижимо путём A* — иначе NPC упирается
   * в стену по «красивой» точке, до которой нельзя дойти.
   */
  scanCover() {
    if (this.coverScan >= 18) return
    const i = this.coverScan++
    const a = (i / 6) * Math.PI * 2, r = 4 + (i % 3) * 3
    const px = this.pos.x + Math.sin(a) * r, pz = this.pos.z + Math.cos(a) * r
    if (!isWalkable(px, pz)) return
    const p = new THREE.Vector3(px, this.pos.y + 1.1, pz)
    if (X.phys.los(p, this.coverFrom)) return
    const path = findNavPath(this.pos.x, this.pos.z, px, pz)
    if (!path) return
    const d = r + path.length * 0.6
    if (d < this.coverBestD) { this.coverBestD = d; this.coverBest = p.setY(this.pos.y) }
    if (this.coverScan >= 18 && this.coverBest) this.coverPos = this.coverBest.clone()
  }

  updateEnemy(dt: number) {
    const P = X.player; const g = G()
    const def = this.def ?? ({ faction: 'raiders', weapon: NPC_WEAPON, kind: 'human', speed: 3.4, machine: false } as any as EnemyDef)
    const weapon = this.def ? def.weapon : NPC_WEAPON
    const fly = def.kind === 'drone'
    if (this.stun > 0 || this.disabled || P.dead) { this.move(0, 0, 0, dt, fly); if (this.model.eye) (this.model.eye.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.2; return }
    if (this.model.eye) (this.model.eye.material as THREE.MeshStandardMaterial).emissiveIntensity = 2.2
    const hostile = this.hostileNow()
    this.perceive(dt)
    if (hostile && this.hasLos) {
      this.lastKnown = P.pos.clone(); this.seenT = X.now; this.lastKnownT = X.now
      if (this.state !== 'engage' && this.state !== 'retreat') { this.state = 'engage'; this.stateT = 0; this.alertNearby(); audio.sfx('alarm') }
    } else if (hostile && !this.hasLos && this.state !== 'retreat' && this.dist < 42 &&
      (this.alertSpec || this.alerted || X.now - this.seenT < 25)) {
      // «охота»: тревожный боец, потерявший игрока из виду, идёт к последней известной точке
      // и подновляет её — иначе враг за углом просто стоит, и игра выглядит сломанной
      if (X.now - this.lastKnownT > 2.5) { this.lastKnown = P.pos.clone(); this.lastKnownT = X.now }
      if (this.state === 'idle' || this.state === 'patrol') { this.state = 'investigate'; this.stateT = 0 }
    }
    const speed = def.speed
    const toLast = this.lastKnown
    switch (this.state) {
      case 'idle': case 'patrol': {
        if (this.patrol && this.patrol.length) {
          this.state = 'patrol'
          const p = this.patrol[this.patrolIdx]
          if (this.walkTo(p[0], p[1], speed * 0.55, dt, 1.5, fly)) this.patrolIdx = (this.patrolIdx + 1) % this.patrol.length
        } else if (this.wander && def.kind !== 'turret') {
          this.wanderT -= dt
          if (this.wanderT < 0) { this.wanderT = 5 + Math.random() * 6; const a = Math.random() * 6.28; this.lastWander = [this.home.x + Math.sin(a) * 10, this.home.z + Math.cos(a) * 10] }
          if (this.lastWander) this.walkTo(this.lastWander[0], this.lastWander[1], speed * 0.4, dt, 1, fly)
        } else if (def.kind === 'turret') { this.turnTo(this.yaw + Math.sin(X.now * 0.6) * 0.02, dt, 1) } else { this.move(0, 0, 0, dt, fly); this.idleT -= dt; if (this.idleT < 0) { this.idleT = 3 + Math.random() * 4; this.yaw += (Math.random() - 0.5) * 1.6 } }
        if (def.kind === 'drone') this.pivotSpin(dt)
        break
      }
      case 'investigate': {
        if (!toLast) { this.state = 'idle'; break }
        const arrived = this.walkTo(toLast.x, toLast.z, speed * 0.8, dt, 2, fly)
        // если игрок рядом, но за стеной — продолжаем искать, не сбрасываем тревогу
        const searching = this.hostileNow() && this.dist < 42 && (this.alertSpec || this.alerted)
        if (arrived && this.stateT > 2 && !searching) { if (this.stateT > 6) { this.state = this.patrol ? 'patrol' : 'idle'; this.alerted = false } }
        if (def.kind === 'turret') this.faceTarget(toLast, dt, 3)
        break
      }
      case 'retreat': {
        if (!hostile) { this.state = 'idle'; break }
        const away = this.pos.clone().sub(P.pos).setY(0).normalize()
        this.walkTo(this.pos.x + away.x * 8, this.pos.z + away.z * 8, speed * 1.1, dt, 0.5)
        if (this.hasLos && this.fireCd <= 0 && this.dist < weapon.range) { this.fireCd = 60 / weapon.rpm * 3; this.shoot(weapon, this.targetPoint(), 'enemy', this.dmgMul) }
        if (this.hp > this.maxHp * 0.55 || this.stateT > 12) this.state = 'engage'
        break
      }
      case 'engage': default: {
        if (!hostile) { this.state = 'idle'; break }
        const tp = this.targetPoint()
        const dist = this.dist
        if (!this.hasLos && X.now - this.seenT > 9) { this.state = 'investigate'; this.stateT = 0; break }
        if (def.kind === 'turret') { this.faceTarget(tp, dt, 4); this.pivotAim(tp) }
        else if (def.weapon.melee) {
          if (toLast) this.walkTo(toLast.x, toLast.z, speed * (dist > 12 ? 1 : 1.15), dt, 1.5)
          this.faceTarget(P.pos, dt, 10)
          if (dist < def.weapon.range + 0.6 && this.fireCd <= 0) { this.fireCd = 60 / def.weapon.rpm; damagePlayer(def.weapon.dmg, this.pos); audio.shot('melee', this.pos); this.attackAnim = 0.25 }
        } else {
          this.faceTarget(P.pos, dt, 9)
          const human = def.kind === 'human'
          if (human && (this.hp < this.maxHp * 0.28 || (this.hp < this.maxHp * 0.5 && this.alliesNear() === 0 && g.companion.active))) { this.state = 'retreat'; this.stateT = 0; break }
          if (human && X.now - this.lastHurt < 1.2 && !this.coverPos && this.coverScan === 0 && !this.coverBest) this.pickCover(P.pos)
          if (human && this.coverScan > 0 && this.coverScan < 18) this.scanCover()
          this.strafeT -= dt
          if (this.strafeT < 0) { this.strafeT = 1.5 + Math.random() * 2; this.strafe = Math.random() < 0.5 ? -1 : 1 }
          const want = weapon.range * (def.kind === 'drone' ? 0.45 : 0.55)
          if (this.coverPos && human) {
            this.coverT += dt
            const at = this.walkTo(this.coverPos.x, this.coverPos.z, speed, dt, 0.8)
            if (at && this.coverT > 3.5) { this.coverPos = null; this.coverScan = 0; this.coverBest = null; this.coverBestD = 1e9 }
          } else if (!this.hasLos || dist > weapon.range * 0.9) {
            const k = toLast ?? P.pos
            // фланг: с союзниками и на дистанции заходим сбоку (с проверкой проходимости),
            // без союзников идём кратчайшим путём — иначе толпа стягивается в одну точку
            let gx = k.x, gz = k.z
            if (human && this.alliesNear() > 0 && dist > 9) {
              const side = new THREE.Vector3(k.z - this.pos.z, 0, -(k.x - this.pos.x)).normalize().multiplyScalar(this.flank * 7)
              const fx = k.x + side.x, fz = k.z + side.z
              if (isWalkable(fx, fz)) { gx = fx; gz = fz }
            } else {
              const side = new THREE.Vector3(k.z - this.pos.z, 0, -(k.x - this.pos.x)).normalize().multiplyScalar(this.strafe * 6)
              gx = k.x + side.x * 0.5; gz = k.z + side.z * 0.5
            }
            this.walkTo(gx, gz, speed, dt, 3, fly)
          } else if (dist < want * 0.55 && def.kind !== 'drone') {
            const away = this.pos.clone().sub(P.pos).setY(0).normalize(); this.walkTo(this.pos.x + away.x * 4, this.pos.z + away.z * 4, speed * 0.8, dt, 0.5)
          } else if (def.kind === 'drone') {
            const a = Math.atan2(this.pos.x - P.pos.x, this.pos.z - P.pos.z) + this.strafe * 0.4
            this.walkTo(P.pos.x + Math.sin(a) * want, P.pos.z + Math.cos(a) * want, speed, dt, 1, true)
          } else {
            const side = _c.set(P.pos.z - this.pos.z, 0, -(P.pos.x - this.pos.x)).normalize().multiplyScalar(this.strafe)
            this.move(side.x, side.z, speed * 0.4, dt)
          }
          if (def.kind === 'drone') this.pivotSpin(dt)
          if (this.hasLos && dist < weapon.range && this.fireCd <= 0 && (!this.coverPos || this.coverT > 1.2)) {
            this.fireCd = 60 / weapon.rpm * (def.kind === 'human' ? 1.3 + Math.random() : 1.5)
            this.shoot(weapon, tp, 'enemy', this.dmgMul)
          }
        }
      }
    }
  }
  lastWander?: [number, number]
  attackAnim = 0
  /** выстрел произошёл в этом кадре — для автомата анимации */
  firedNow = false
  /** сколько ещё секунд держать оружие поднятым (например, после боя) */
  aimAnim = 0
  targetPoint(): THREE.Vector3 {
    const P = X.player
    return _b.set(P.pos.x, P.pos.y + (P.crouch ? 0.25 : 0.6), P.pos.z)
  }
  alliesNear() { let n = 0; for (const a of X.actors) if (a !== this && a.kind === 'enemy' && !a.dead && a.pos.distanceTo(this.pos) < 30) n++; return n }
  pivotSpin(_dt: number) { if (this.model.pivot) this.model.pivot.rotation.z = Math.sin(X.now * 3 + this.pos.x) * 0.05 }
  pivotAim(tp: THREE.Vector3) { if (this.model.pivot) { const dy = tp.y - (this.pos.y + 1.1), dh = Math.hypot(tp.x - this.pos.x, tp.z - this.pos.z); this.model.pivot.rotation.x = -Math.atan2(dy, dh) } }

  // ───── визуальная синхронизация ─────
  render(alpha: number, dt: number) {
    const g = this.group
    g.position.lerpVectors(this.prev, this.pos, alpha)
    const yaw = this.prevYaw + angDiff(this.prevYaw, this.yaw) * alpha
    g.rotation.y = yaw
    const m = this.model
    const armed = this.state === 'engage' || this.state === 'retreat' || this.kind === 'companion' || this.aimAnim > 0
    if (m.kind === 'humanoid' || m.kind === 'beast') {
      const clip: AnimClip = this.anim.update(dt, {
        speed: this.speedNow,
        aimed: armed,
        firing: this.firedNow,
        reloading: this.reloadT > 0,
        sinceHit: X.now - this.lastHurt,
        dead: this.dead,
        downed: this.downed > 0,
      })
      this.firedNow = false
      const pose = this.anim.pose()
      if (m.kind === 'humanoid') {
        const sw = pose.legSwing
        m.legs[0].rotation.x = sw; m.legs[1].rotation.x = -sw
        // колено сгибается у той ноги, что идёт назад; пятка не «протыкает» землю
        if (m.knees) {
          m.knees[0].rotation.x = pose.knee
          m.knees[1].rotation.x = Math.max(0, sw) * 0.55
        }
        if (armed) {
          // прицеливание: обе руки к оружию, отдача/перезарядка добавляют движение
          const kick = pose.recoil * 0.22
          const drop = pose.reload * 0.5
          m.arms[0].rotation.x = -1.1 + kick - drop * 0.6
          m.arms[1].rotation.x = -1.35 + kick * 1.4 - drop
        } else {
          m.arms[0].rotation.x = -pose.armSwing; m.arms[1].rotation.x = pose.armSwing
        }
        // Бытовые позы смешиваются только у мирных NPC, без влияния на боевые клипы.
        const r=this.kind==='npc'&&!this.hostile?this.routine:undefined
        const action=!this.talking?r?.action:null, carry=!!r?.carrying
        const active=carry || !!action
        this.routineBlend=THREE.MathUtils.damp(this.routineBlend,active?1:0,10,dt)
        const blend=this.routineBlend
        if(carry || action==='inspect' || action==='sort' || action==='lift'){
          const t=r?.elapsed??0, pulse=Math.sin(t*(action==='sort'?5:2))
          this.routineArm=carry?-.8:action==='inspect'?-.87:action==='lift'?-.7:-1.05+pulse*.12
        }
        if(blend>.001 && !armed)for(const a of m.arms)a.rotation.x=THREE.MathUtils.lerp(a.rotation.x,this.routineArm,blend)
        if(!this.cargo && r?.def.id==='market-supply'){
          this.cargo=routineCargo();this.cargo.name='routine-cargo';this.cargo.scale.setScalar(.44);this.cargo.position.set(0,1.08,.4);g.add(this.cargo)
        }
        if(!this.clipboard && r){
          this.clipboard=new THREE.Group();this.clipboard.name='routine-clipboard'
          const board=new THREE.Mesh(ROUTINE_BOARD,std('#5c4e35'));this.clipboard.add(board)
          const paper=new THREE.Mesh(ROUTINE_PAPER,std('#c9c5ad'));paper.position.y=.016;this.clipboard.add(paper)
          this.clipboard.position.set(0,1.08,.43);this.clipboard.rotation.x=-.25;g.add(this.clipboard)
        }
        if(this.cargo)this.cargo.visible=!!carry && blend>.5
        if(this.clipboard)this.clipboard.visible=action==='inspect' && !carry && blend>.5
        if (m.gun) m.gun.visible = armed
        if (m.head) {
          // «взгляд»: у мирных провожает игрока, у бойцов смотрит на цель
          const look = this.kind === 'npc' && !this.hostile && this.dist < 7
          if (look) m.head.rotation.y = Math.max(-0.7, Math.min(0.7, angDiff(yaw, Math.atan2(X.player.pos.x - this.pos.x, X.player.pos.z - this.pos.z))))
          else m.head.rotation.y *= 0.9
        }
        g.position.y += pose.bob
        if (clip === 'death' || this.downed > 0) g.rotation.x = pose.lean
        else g.rotation.x = pose.lean * 0.6
        // крен корпуса в шаге: без него походка остаётся «на рельсах»
        g.rotation.z = pose.roll * (clip === 'run' ? 1.4 : 1)
      } else {
        for (let i = 0; i < 4; i++) m.legs[i].rotation.x = Math.sin(this.anim.phase * 1.4 + (i % 2 ? Math.PI : 0) + (i > 1 ? 1 : 0)) * 0.9 * Math.min(1, this.speedNow / 2)
        g.rotation.x = this.attackAnim > 0 ? -0.4 : 0
      }
      if (this.attackAnim > 0) this.attackAnim -= dt
    } else if (m.kind === 'drone') { g.position.y += Math.sin(X.now * 2 + this.pos.x) * 0.08 }
    this.dist = this.pos.distanceTo(X.player.pos)
  }
}

let counter = 0
function makeActor(kind: 'npc' | 'enemy' | 'companion', id: string, name: string, model: ActorModel, scale: number, x: number, y: number, z: number, hp: number): Actor {
  const a = new Actor()
  a.id = id; a.kind = kind; a.name = name; a.model = model; a.group = model.group; a.scale = scale; a.height = model.height
  a.hp = a.maxHp = hp
  const dm = dims(model.kind === 'beast' ? 'beast' : model.kind === 'drone' ? 'drone' : model.kind === 'turret' ? 'turret' : 'human', scale)
  a.cOff = dm.hh + dm.r
  a.pos.set(x, y, z); a.prev.copy(a.pos); a.home.copy(a.pos)
  const rb = X.phys.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y + a.cOff, z))
  const col = X.phys.world.createCollider(RAPIER.ColliderDesc.capsule(dm.hh, dm.r).setFriction(0.2), rb)
  X.phys.owners.set(col.handle, { kind: 'actor', ref: a })
  a.body = rb; a.col = col
  X.scene.add(a.group); X.actors.push(a)
  counter++
  return a
}

/** Ярус опасности по расстоянию от хаба: 150 м → 1.0, 1800 м → 2.2.
    Опыт растёт линейно с ярусом, поэтому дальние сайты оправдывают риск. */
export function dangerTier(x: number, z: number): { tier: number; mul: number } {
  const d = Math.hypot(x, z)
  const t = Math.max(0, Math.min(1, (d - 150) / 1650))
  const tier = 1 + Math.round(t * 4) / 4
  return { tier, mul: 1 + (tier - 1) * 1.6 }
}

function scaleEnemy(base: EnemyDef, spec: Spec): { def: EnemyDef; tier: number; dmgMul: number } {
  const guard = spec.guard === 'archive'
  const { tier, mul } = guard ? { tier: 1, mul: 1 } : dangerTier(spec.x, spec.z)
  if (tier === 1) return { def: base, tier, dmgMul: 1 }
  const def: EnemyDef = {
    ...base,
    name: `${base.name} (ярус ${tier.toFixed(2).replace(/\.?0+$/, '')})`,
    hp: Math.round(base.hp * (1 + (mul - 1) * 0.85)),
    dr: base.dr + Math.floor((tier - 1) * 2),
    xp: Math.round(base.xp * mul),
  }
  return { def, tier, dmgMul: 1 + (mul - 1) * 0.55 }
}

export function spawnEnemy(spec: Spec, chunk: string): Actor | null {
  const f = G().flags
  if (f['dead:' + spec.id]) return null
  const base = ENEMIES[spec.type]; if (!base) return null
  if (spec.guard === 'archive' && f.archive_dead) return null
  const { def, tier, dmgMul } = scaleEnemy(base, spec)
  const model = def.kind === 'beast' ? (def.build === 'swarm' ? swarmBeast(def.color, def.accent, def.scale ?? 1) : hound(def.color, def.accent, def.scale ?? 1))
    : def.kind === 'drone' ? drone(def.color, def.accent) : def.kind === 'turret' ? turret(def.color, def.accent)
    : humanoid({ color: def.color, accent: def.accent, skin: '#b89878', scale: def.scale ?? 1, robot: def.machine, heavy: def.build === 'heavy' || def.id === 'walker' || def.id === 'raider_heavy' })
  const y = spec.y + (spec.pad ? 1.2 : 0.15) + (def.kind === 'drone' ? 2.4 : 0)
  const a = makeActor('enemy', spec.id, def.name, model, def.scale ?? 1, spec.x, y, spec.z, def.hp)
  a.def = def; a.chunk = chunk; a.tier = tier; a.dmgMul = dmgMul; a.guard = spec.guard; a.raid = !!spec.raid; a.alertSpec = !!spec.alert; a.wander = !!spec.wander; a.hover = def.hover ?? 0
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
  const def = NPCS[npcId]; if (!def) return null
  if (npcId === 'kira' && G().companion.active) return null
  const model = humanoid({ color: def.color, accent: shade(def.color), skin: def.skin, scale: def.scale ?? 1, robot: def.robot })
  const a = makeActor('npc', spec.id, spec.name ?? def.name, model, def.scale ?? 1, spec.x, spec.y + 0.15, spec.z, def.hp)
  a.npc = def; a.npcId = npcId; a.chunk = chunk
  if (spec.generic) { a.npc = { ...def, post: [spec.x, spec.z], home: [spec.x, spec.z], social: undefined }; a.name = spec.name }
  if (f['hostile:' + npcId]) a.hostile = true
  X.interactables.push({
    id: 'talk:' + spec.id, kind: 'npc', chunk, radius: 0.9, pos: () => _tp.set(a.pos.x, a.pos.y + 1.4, a.pos.z),
    prompt: () => (a.dead || a.hostile ? null : `Говорить: ${a.name}`), act: () => { if (a.hostile) return; a.talking = true; openDialogue(spec.generic ? npcId : npcId) },
  })
  return a
}
const _tp = new THREE.Vector3()
const shade = (c: string) => '#' + new THREE.Color(c).multiplyScalar(1.5).getHexString()

export function spawnCompanion(): Actor | null {
  if (X.actors.some((a) => a.kind === 'companion')) return null
  const def = NPCS.kira; const P = X.player
  const model = humanoid({ color: def.color, accent: '#b090d0', skin: def.skin })
  const a = makeActor('companion', 'kira', def.name, model, 1, P.pos.x + 2, P.pos.y, P.pos.z + 2, 120)
  a.npc = def; a.npcId = 'kira'
  X.interactables.push({
    id: 'talk:kira_c', kind: 'npc', radius: 0.9, pos: () => _tp.set(a.pos.x, a.pos.y + 1.4, a.pos.z),
    prompt: () => (G().companion.active ? 'Говорить: Кира' : null), act: () => { a.talking = true; openDialogue('kira') },
  })
  return a
}
export function removeCompanion() {
  for (const a of [...X.actors]) if (a.kind === 'companion') { a.dispose(); X.actors.splice(X.actors.indexOf(a), 1) }
  X.interactables = X.interactables.filter((i) => i.id !== 'talk:kira_c')
}

export function removeActorsOfChunk(key: string) {
  for (const a of [...X.actors]) if (a.chunk === key) { a.dispose(); X.actors.splice(X.actors.indexOf(a), 1) }
}

bus.on('hostile', (npc: string) => { setFlag('hostile:' + npc, true); for (const a of X.actors) if (a.npcId === npc) a.provoke() })
bus.on('dialogueClose', () => { for (const a of X.actors) a.talking = false })
export { flag, addItem, hasItem }
