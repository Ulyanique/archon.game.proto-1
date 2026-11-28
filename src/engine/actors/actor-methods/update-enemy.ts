import * as THREE from 'three'
import { type EnemyDef } from '../../../game/data'
import { G } from '../../../game/store'
import { audio } from '../../audio'
import { damagePlayer } from '../../combat'
import { X } from '../../ctx'
import { isWalkable } from '../../navgrid'
import type { Actor } from '../actor'
import { _c } from '../actor-resources'
import { NPC_WEAPON } from '../shared'
export function ActorUpdateEnemy(this: Actor, dt: number): void {
  const P = X.player
  const g = G()
  const def = this.def ?? ({ faction: 'raiders', weapon: NPC_WEAPON, kind: 'human', speed: 3.4, machine: false } as any as EnemyDef)
  const weapon = this.def ? def.weapon : NPC_WEAPON
  const fly = def.kind === 'drone'
  if (this.stun > 0 || this.disabled || P.dead) {
    this.move(0, 0, 0, dt, fly)
    if (this.model.eye) (this.model.eye.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.2
    return
  }
  if (this.model.eye) (this.model.eye.material as THREE.MeshStandardMaterial).emissiveIntensity = 2.2
  const hostile = this.hostileNow()
  this.perceive(dt)
  if (hostile && this.hasLos) {
    this.lastKnown = P.pos.clone()
    this.seenT = X.now
    this.lastKnownT = X.now
    if (this.state !== 'engage' && this.state !== 'retreat') {
      this.state = 'engage'
      this.stateT = 0
      this.alertNearby()
      audio.sfx('alarm')
    }
  } else if (
    hostile &&
    !this.hasLos &&
    this.state !== 'retreat' &&
    this.dist < 42 &&
    (this.alertSpec || this.alerted || X.now - this.seenT < 25)
  ) {
    // «охота»: тревожный боец, потерявший игрока из виду, идёт к последней известной точке
    // и подновляет её — иначе враг за углом просто стоит, и игра выглядит сломанной
    if (X.now - this.lastKnownT > 2.5) {
      this.lastKnown = P.pos.clone()
      this.lastKnownT = X.now
    }
    if (this.state === 'idle' || this.state === 'patrol') {
      this.state = 'investigate'
      this.stateT = 0
    }
  }
  const speed = def.speed
  const toLast = this.lastKnown
  switch (this.state) {
    case 'idle':
    case 'patrol': {
      if (this.patrol && this.patrol.length) {
        this.state = 'patrol'
        const p = this.patrol[this.patrolIdx]
        if (this.walkTo(p[0], p[1], speed * 0.55, dt, 1.5, fly)) this.patrolIdx = (this.patrolIdx + 1) % this.patrol.length
      } else if (this.wander && def.kind !== 'turret') {
        this.wanderT -= dt
        if (this.wanderT < 0) {
          this.wanderT = 5 + Math.random() * 6
          const a = Math.random() * 6.28
          this.lastWander = [this.home.x + Math.sin(a) * 10, this.home.z + Math.cos(a) * 10]
        }
        if (this.lastWander) this.walkTo(this.lastWander[0], this.lastWander[1], speed * 0.4, dt, 1, fly)
      } else if (def.kind === 'turret') {
        this.turnTo(this.yaw + Math.sin(X.now * 0.6) * 0.02, dt, 1)
      } else {
        this.move(0, 0, 0, dt, fly)
        this.idleT -= dt
        if (this.idleT < 0) {
          this.idleT = 3 + Math.random() * 4
          this.yaw += (Math.random() - 0.5) * 1.6
        }
      }
      if (def.kind === 'drone') this.pivotSpin(dt)
      break
    }
    case 'investigate': {
      if (!toLast) {
        this.state = 'idle'
        break
      }
      const arrived = this.walkTo(toLast.x, toLast.z, speed * 0.8, dt, 2, fly)
      // если игрок рядом, но за стеной — продолжаем искать, не сбрасываем тревогу
      const searching = this.hostileNow() && this.dist < 42 && (this.alertSpec || this.alerted)
      if (arrived && this.stateT > 2 && !searching) {
        if (this.stateT > 6) {
          this.state = this.patrol ? 'patrol' : 'idle'
          this.alerted = false
        }
      }
      if (def.kind === 'turret') this.faceTarget(toLast, dt, 3)
      break
    }
    case 'retreat': {
      if (!hostile) {
        this.state = 'idle'
        break
      }
      const away = this.pos.clone().sub(P.pos).setY(0).normalize()
      this.walkTo(this.pos.x + away.x * 8, this.pos.z + away.z * 8, speed * 1.1, dt, 0.5)
      if (this.hasLos && this.fireCd <= 0 && this.dist < weapon.range) {
        this.fireCd = (60 / weapon.rpm) * 3
        this.shoot(weapon, this.targetPoint(), 'enemy', this.dmgMul)
      }
      if (this.hp > this.maxHp * 0.55 || this.stateT > 12) this.state = 'engage'
      break
    }
    case 'engage':
    default: {
      if (!hostile) {
        this.state = 'idle'
        break
      }
      const tp = this.targetPoint()
      const dist = this.dist
      if (!this.hasLos && X.now - this.seenT > 9) {
        this.state = 'investigate'
        this.stateT = 0
        break
      }
      if (def.kind === 'turret') {
        this.faceTarget(tp, dt, 4)
        this.pivotAim(tp)
      } else if (def.weapon.melee) {
        if (toLast) this.walkTo(toLast.x, toLast.z, speed * (dist > 12 ? 1 : 1.15), dt, 1.5)
        this.faceTarget(P.pos, dt, 10)
        if (dist < def.weapon.range + 0.6 && this.fireCd <= 0) {
          this.fireCd = 60 / def.weapon.rpm
          damagePlayer(def.weapon.dmg, this.pos)
          audio.shot('melee', this.pos)
          this.attackAnim = 0.25
        }
      } else {
        this.faceTarget(P.pos, dt, 9)
        const human = def.kind === 'human'
        if (human && (this.hp < this.maxHp * 0.28 || (this.hp < this.maxHp * 0.5 && this.alliesNear() === 0 && g.companion.active))) {
          this.state = 'retreat'
          this.stateT = 0
          break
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
          const at = this.walkTo(this.coverPos.x, this.coverPos.z, speed, dt, 0.8)
          if (at && this.coverT > 3.5) {
            this.coverPos = null
            this.coverScan = 0
            this.coverBest = null
            this.coverBestD = 1e9
          }
        } else if (!this.hasLos || dist > weapon.range * 0.9) {
          const k = toLast ?? P.pos
          // фланг: с союзниками и на дистанции заходим сбоку (с проверкой проходимости),
          // без союзников идём кратчайшим путём — иначе толпа стягивается в одну точку
          let gx = k.x,
            gz = k.z
          if (human && this.alliesNear() > 0 && dist > 9) {
            const side = new THREE.Vector3(k.z - this.pos.z, 0, -(k.x - this.pos.x)).normalize().multiplyScalar(this.flank * 7)
            const fx = k.x + side.x,
              fz = k.z + side.z
            if (isWalkable(fx, fz)) {
              gx = fx
              gz = fz
            }
          } else {
            const side = new THREE.Vector3(k.z - this.pos.z, 0, -(k.x - this.pos.x)).normalize().multiplyScalar(this.strafe * 6)
            gx = k.x + side.x * 0.5
            gz = k.z + side.z * 0.5
          }
          this.walkTo(gx, gz, speed, dt, 3, fly)
        } else if (dist < want * 0.55 && def.kind !== 'drone') {
          const away = this.pos.clone().sub(P.pos).setY(0).normalize()
          this.walkTo(this.pos.x + away.x * 4, this.pos.z + away.z * 4, speed * 0.8, dt, 0.5)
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
        if (this.hasLos && dist < weapon.range && this.fireCd <= 0 && (!this.coverPos || this.coverT > 1.2)) {
          this.fireCd = (60 / weapon.rpm) * (def.kind === 'human' ? 1.3 + Math.random() : 1.5)
          this.shoot(weapon, tp, 'enemy', this.dmgMul)
        }
      }
    }
  }
}
