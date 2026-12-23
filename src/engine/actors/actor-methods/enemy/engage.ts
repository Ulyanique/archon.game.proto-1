import * as THREE from 'three'
import { audio } from '../../../audio'
import { damagePlayer } from '../../../combat'
import { X } from '../../../ctx'
import { isOnStairFlight, isWalkable, navLevelAt } from '../../../navgrid'
import type { Actor } from '../../actor'
import { _c } from '../../actor-resources'
import { MELEE_WINDUP_SECONDS, tickMeleeWindup } from '../../melee-windup'
import { canStartMeleeWindup } from '../../melee-coordination'
import type { EnemyContext } from './context'

export function enemyEngage(this: Actor, dt: number, context: EnemyContext) {
  const { P, g, def, weapon, fly, hostile, speed, toLast } = context

  if (!hostile) {
    this.meleeWindup = 0
    this.state = 'idle'
    return
  }
  const tp = this.targetPoint()
  const dist = this.dist
  if (!this.hasLos && X.now - this.seenT > 9) {
    this.state = 'investigate'
    this.stateT = 0
    return
  }
  const selfMulti = !fly && (navLevelAt(this.pos.x, this.pos.z, this.pos.y) > 0 || isOnStairFlight(this.pos.x, this.pos.y, this.pos.z))
  if (def.kind === 'turret') {
    this.faceTarget(tp, dt, 4)
    this.pivotAim(tp)
  } else if (def.weapon.melee) {
    if (toLast) {
      const ty = toLast.y - 0.5
      if (selfMulti || navLevelAt(toLast.x, toLast.z, ty) > 0)
        this.walkTo(toLast.x, toLast.z, speed * (dist > 12 ? 1 : 1.15), dt, 1.5, false, false, ty)
      else this.walkTo(toLast.x, toLast.z, speed * (dist > 12 ? 1 : 1.15), dt, 1.5)
    }
    this.faceTarget(P.pos, dt, 10)
    const inMeleeRange = dist < def.weapon.range + 0.6
    if (this.meleeWindup > 0) {
      // Letting the player step clear cancels the committed swing.
      const step = tickMeleeWindup(this.meleeWindup, dt, inMeleeRange)
      this.meleeWindup = step.remaining
      if (step.strike) {
        // Count the tell inside the usual swing interval so the warning doesn't nerf sustained DPS.
        this.fireCd = Math.max(0, 60 / def.weapon.rpm - MELEE_WINDUP_SECONDS)
        damagePlayer(def.weapon.dmg, this.pos)
        audio.shot('melee', this.pos)
        this.attackAnim = 0.25
      }
    } else if (inMeleeRange && this.fireCd <= 0 && canStartMeleeWindup(this, X.actors, P.pos)) {
      this.meleeWindup = MELEE_WINDUP_SECONDS
    }
  } else {
    this.faceTarget(P.pos, dt, 9)
    const human = def.kind === 'human'
    if (human && (this.hp < this.maxHp * 0.28 || (this.hp < this.maxHp * 0.5 && this.alliesNear() === 0 && g.companion.active))) {
      this.state = 'retreat'
      this.stateT = 0
      return
    }
    if (human && X.now - this.lastHurt < 1.2 && !this.coverPos && this.coverScan === 0 && !this.coverBest) this.pickCover(P.pos)
    if (human && this.coverScan > 0 && this.coverScan < 18) this.scanCover()
    this.strafeT -= dt
    if (this.strafeT < 0) {
      this.strafeT = 1.5 + Math.random() * 2
      this.strafe = Math.random() < 0.5 ? -1 : 1
    }
    const want = weapon.range * (def.kind === 'drone' ? 0.45 : 0.55)
    if (this.coverPos && human) {
      this.coverT += dt
      const at = selfMulti
        ? this.walkTo(this.coverPos.x, this.coverPos.z, speed, dt, 0.8, false, false, this.coverPos.y)
        : this.walkTo(this.coverPos.x, this.coverPos.z, speed, dt, 0.8)
      if (at && this.coverT > 3.5) {
        this.coverPos = null
        this.coverScan = 0
        this.coverBest = null
        this.coverBestD = 1e9
      }
    } else if (!this.hasLos || dist > weapon.range * 0.9) {
      const k = toLast ?? P.pos
      const ky = k.y - 0.5
      const kLvl = fly ? 0 : navLevelAt(k.x, k.z, ky)
      // фланг: с союзниками и на дистанции заходим сбоку (с проверкой проходимости),
      // без союзников идём кратчайшим путём — иначе толпа стягивается в одну точку
      let gx = k.x,
        gz = k.z
      if (human && this.alliesNear() > 0 && dist > 9 && kLvl === 0) {
        const side = new THREE.Vector3(k.z - this.pos.z, 0, -(k.x - this.pos.x)).normalize().multiplyScalar(this.flank * 7)
        const fx = k.x + side.x,
          fz = k.z + side.z
        if (isWalkable(fx, fz)) {
          gx = fx
          gz = fz
        }
      } else if (kLvl === 0) {
        const side = new THREE.Vector3(k.z - this.pos.z, 0, -(k.x - this.pos.x)).normalize().multiplyScalar(this.strafe * 6)
        gx = k.x + side.x * 0.5
        gz = k.z + side.z * 0.5
      }
      if (!fly && (selfMulti || kLvl > 0)) this.walkTo(gx, gz, speed, dt, 3, fly, false, ky)
      else this.walkTo(gx, gz, speed, dt, 3, fly)
    } else if (dist < want * 0.55 && def.kind !== 'drone') {
      const away = this.pos.clone().sub(P.pos).setY(0).normalize()
      if (selfMulti) this.walkTo(this.pos.x + away.x * 4, this.pos.z + away.z * 4, speed * 0.8, dt, 0.5, false, false, this.pos.y)
      else this.walkTo(this.pos.x + away.x * 4, this.pos.z + away.z * 4, speed * 0.8, dt, 0.5)
    } else if (def.kind === 'drone') {
      const a = Math.atan2(this.pos.x - P.pos.x, this.pos.z - P.pos.z) + this.strafe * 0.4
      this.walkTo(P.pos.x + Math.sin(a) * want, P.pos.z + Math.cos(a) * want, speed, dt, 1, true)
    } else {
      const side = _c
        .set(P.pos.z - this.pos.z, 0, -(P.pos.x - this.pos.x))
        .normalize()
        .multiplyScalar(this.strafe)
      this.move(side.x, side.z, speed * 0.4, dt)
    }
    if (def.kind === 'drone') this.pivotSpin(dt)
    if (this.hasLos && dist < weapon.range && this.canShoot && (!this.coverPos || this.coverT > 1.2)) {
      this.fireCd = (60 / weapon.rpm) * (def.kind === 'human' ? 1.3 + Math.random() : 1.5)
      this.shoot(weapon, tp, 'enemy', this.dmgMul)
    }
  }
}
