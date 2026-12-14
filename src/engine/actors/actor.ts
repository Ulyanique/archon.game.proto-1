import { ActorAlertNearby } from './actor-methods/alert-nearby'
import { ActorAlliesNear } from './actor-methods/allies-near'
import { ActorDie } from './actor-methods/die'
import { ActorDispose } from './actor-methods/dispose'
import { ActorFaceTarget } from './actor-methods/face-target'
import { ActorGroundHint } from './actor-methods/ground-hint'
import { ActorHit } from './actor-methods/hit'
import { ActorHostileNow } from './actor-methods/hostile-now'
import { ActorMove } from './actor-methods/move'
import { ActorPerceive } from './actor-methods/perceive'
import { ActorPickCover } from './actor-methods/pick-cover'
import { ActorPivotAim } from './actor-methods/pivot-aim'
import { ActorPivotSpin } from './actor-methods/pivot-spin'
import { ActorPlanPath } from './actor-methods/plan-path'
import { ActorProvoke } from './actor-methods/provoke'
import { ActorRender } from './actor-methods/render'
import { ActorRollLoot } from './actor-methods/roll-loot'
import { ActorScanCover } from './actor-methods/scan-cover'
import { ActorShoot } from './actor-methods/shoot'
import { ActorTargetPoint } from './actor-methods/target-point'
import { ActorTeleportNear } from './actor-methods/teleport-near'
import { ActorTurnTo } from './actor-methods/turn-to'
import { ActorUnaware } from './actor-methods/unaware'
import { ActorUpdate } from './actor-methods/update'
import { ActorUpdateCompanion } from './actor-methods/update-companion'
import { ActorUpdateEnemy } from './actor-methods/update-enemy'
import { ActorUpdateNpc } from './actor-methods/update-npc'
import { ActorWalkTo } from './actor-methods/walk-to'
import { ActorRuntime } from './actor-state'
import * as THREE from 'three'
import { type EnemyDef } from '../../game/data'
import { type BodyPart } from '../../game/rules'
import { G } from '../../game/store'
import { type NpcDef } from '../../game/story'
import { AnimStateMachine } from '../anim'
import { type ActorModel } from '../models'
import { type NavWaypoint } from '../navgrid'
import { RAPIER } from '../physics'
import { NpcRoutine } from '../routines'

export class Actor {
  id = ''
  kind: 'npc' | 'enemy' | 'companion' = 'npc'
  def?: EnemyDef
  npc?: NpcDef
  npcId?: string
  name = ''
  model!: ActorModel
  group!: THREE.Group
  pos = new THREE.Vector3()
  prev = new THREE.Vector3()
  yaw = 0
  prevYaw = 0
  scale = 1
  height = 1.8
  body!: RAPIER.RigidBody
  col!: RAPIER.Collider
  cOff = 0.9
  hp = 50
  maxHp = 50
  dead = false
  hostile = false
  state = 'idle'
  stateT = 0
  lastKnown: THREE.Vector3 | null = null
  seenT = -99
  vy = 0
  grounded = false
  patrol?: [number, number][]
  patrolIdx = 0
  wander = false
  guard?: string
  raid = false
  alertSpec = false
  home = new THREE.Vector3()
  stun = 0
  slow = 0
  armDebuff = 0
  fireCd = 0.6
  coverPos: THREE.Vector3 | null = null
  coverT = 0
  strafe = 1
  strafeT = 0
  steerCache = new THREE.Vector3()
  steerT = 0
  blockedT = 0
  anim = new AnimStateMachine()
  reloadT = 0
  shotsLeft = 8
  talking = false
  lastHurt = -99
  downed = 0
  lastNoise = 0
  hasLos = false
  losT = 0
  dist = 99
  chunk?: string
  idleT = 0
  speedNow = 0
  hover = 0
  wanderT = 0
  healT = 0
  chatT = 40
  wasHit = false
  unarmed = false
  lastPos = new THREE.Vector3()
  stuckT = 0
  muzzlePos = new THREE.Vector3()
  /** множитель урона от «яруса опасности» (растёт с удалением от хаба) */
  dmgMul = 1
  tier = 1
  coverScan = 0
  coverBest: THREE.Vector3 | null = null
  coverBestD = 1e9
  /** направление обхода/фланга: у каждого бойца своё, чтобы группа расходилась веером */
  flank = 1
  /** @internal Состояние, общее для модулей поведения этого экземпляра. */
  readonly runtime = new ActorRuntime()
  /** путь A* по навигационной сетке (мировые координаты, опционально уровень и допуск узла) */
  path: NavWaypoint[] = []
  pathIdx = 0
  pathT = 0
  pathGoal: [number, number] = [0, 0]
  routine?: NpcRoutine

  get canShoot() {
    return this.fireCd <= 0 && this.reloadT <= 0
  }

  get disabled() {
    const f = G().flags
    if (this.def?.machine) {
      if (f.machines_peace) return false
      if (this.guard === 'archive' && f.archive_breaker_off) return true
    }
    return false
  }
  unaware() {
    return ActorUnaware.call(this)
  }
  hostileNow(): boolean {
    return ActorHostileNow.call(this)
  }

  rollLoot(): [string, number][] {
    return ActorRollLoot.call(this)
  }

  hit(dmg: number, part: BodyPart, point: THREE.Vector3, dir: THREE.Vector3, owner: string, _crit: boolean, momentum: number) {
    return ActorHit.call(this, dmg, part, point, dir, owner, _crit, momentum)
  }
  provoke() {
    return ActorProvoke.call(this)
  }
  alertNearby() {
    return ActorAlertNearby.call(this)
  }
  die(dir: THREE.Vector3, momentum: number, by: string) {
    return ActorDie.call(this, dir, momentum, by)
  }
  dispose() {
    return ActorDispose.call(this)
  }

  // ───── перемещение ─────
  move(dx: number, dz: number, speed: number, dt: number, fly = false, precise = false) {
    return ActorMove.call(this, dx, dz, speed, dt, fly, precise)
  }

  groundHint() {
    return ActorGroundHint.call(this)
  }
  /** Прокладывает/обновляет путь A*, если цель далеко или линия перекрыта */
  planPath(tx: number, tz: number, force = false, ty?: number) {
    return ActorPlanPath.call(this, tx, tz, force, ty)
  }

  /** шагает к точке: по A*-пути, если прямой проход перекрыт, иначе напрямую */
  walkTo(tx: number, tz: number, speed: number, dt: number, stopDist = 0.5, fly = false, precise = false, ty?: number): boolean {
    return ActorWalkTo.call(this, tx, tz, speed, dt, stopDist, fly, precise, ty)
  }
  turnTo(yaw: number, dt: number, rate = 8) {
    return ActorTurnTo.call(this, yaw, dt, rate)
  }
  faceTarget(p: THREE.Vector3, dt: number, rate = 8) {
    return ActorFaceTarget.call(this, p, dt, rate)
  }

  // ───── перцепция ─────
  perceive(dt: number) {
    return ActorPerceive.call(this, dt)
  }
  alerted = false
  lastKnownT = -999

  // ───── обновление ─────
  update(dt: number) {
    return ActorUpdate.call(this, dt)
  }

  updateNpc(dt: number) {
    return ActorUpdateNpc.call(this, dt)
  }

  updateCompanion(dt: number) {
    return ActorUpdateCompanion.call(this, dt)
  }
  teleportNear() {
    return ActorTeleportNear.call(this)
  }

  shoot(
    w: { dmg: number; rpm: number; range: number; vel: number; spread: number; pellets?: number; color: string; melee?: boolean },
    target: THREE.Vector3,
    owner: 'enemy' | 'companion',
    dmgMul = 1,
  ) {
    return ActorShoot.call(this, w, target, owner, dmgMul)
  }

  /** начинает поиск укрытия: кандидаты проверяются по одному кадру, чтобы не ловить спайки */
  pickCover(from: THREE.Vector3) {
    return ActorPickCover.call(this, from)
  }

  /**
   * Проверяет одного кандидата в укрытие. Валидным считается только то, что
   * проходимо по навигационной сетке и достижимо путём A* — иначе NPC упирается
   * в стену по «красивой» точке, до которой нельзя дойти.
   */
  scanCover() {
    return ActorScanCover.call(this)
  }

  updateEnemy(dt: number) {
    return ActorUpdateEnemy.call(this, dt)
  }
  lastWander?: [number, number]
  attackAnim = 0
  /** Remaining tell time before a close-range enemy swing lands. */
  meleeWindup = 0
  /** выстрел произошёл в этом кадре — для автомата анимации */
  firedNow = false
  /** сколько ещё секунд держать оружие поднятым (например, после боя) */
  aimAnim = 0
  targetPoint(): THREE.Vector3 {
    return ActorTargetPoint.call(this)
  }
  alliesNear() {
    return ActorAlliesNear.call(this)
  }
  pivotSpin(_dt: number) {
    return ActorPivotSpin.call(this, _dt)
  }
  pivotAim(tp: THREE.Vector3) {
    return ActorPivotAim.call(this, tp)
  }

  // ───── визуальная синхронизация ─────
  render(alpha: number, dt: number) {
    return ActorRender.call(this, alpha, dt)
  }
}
