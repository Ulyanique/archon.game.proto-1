import * as THREE from 'three'
import { type EnemyDef } from '../../../game/data'
import { G } from '../../../game/store'
import { audio } from '../../audio'
import { X } from '../../ctx'
import { holdAtLight } from '../../light/shy'
import type { Actor } from '../actor'
import { NPC_WEAPON } from '../shared'
import { enemyEngage } from './enemy/engage'
import { enemyIdle } from './enemy/idle'
import { enemyInvestigate } from './enemy/investigate'
import { enemyRetreat } from './enemy/retreat'
export function ActorUpdateEnemy(this: Actor, dt: number): void {
  const P = X.player
  const g = G()
  const def = this.def ?? ({ faction: 'raiders', weapon: NPC_WEAPON, kind: 'human', speed: 3.4, machine: false } as any as EnemyDef)
  const weapon = this.def ? def.weapon : NPC_WEAPON
  const fly = def.kind === 'drone'
  if (this.stun > 0 || this.disabled || P.dead) {
    this.meleeWindup = 0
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
  const context = { P, g, def, weapon, fly, hostile, speed, toLast }
  if (this.state !== 'engage' && this.meleeWindup > 0) this.meleeWindup = 0
  if (hostile && holdAtLight(this, dt, speed)) return
  switch (this.state) {
    case 'idle':
    case 'patrol':
      return enemyIdle.call(this, dt, context)
    case 'investigate':
      return enemyInvestigate.call(this, dt, context)
    case 'retreat':
      return enemyRetreat.call(this, dt, context)
    case 'engage':
    default:
      return enemyEngage.call(this, dt, context)
  }
}
