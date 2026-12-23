import * as THREE from 'three'
import { setFlag } from '../../../game/logic'
import { type BodyPart } from '../../../game/rules'
import { G, useGame } from '../../../game/store'
import { X, sparks } from '../../ctx'
import type { Actor } from '../actor'
import { playerHitStopDuration } from '../impact-stop'
export function ActorHit(
  this: Actor,
  dmg: number,
  part: BodyPart,
  point: THREE.Vector3,
  dir: THREE.Vector3,
  owner: string,
  _crit: boolean,
  momentum: number,
): void {
  if (this.dead) return
  // A brief render-only spring, pushed away from the incoming hit. Physical state is untouched.
  const responseStrength = Math.min(0.14, Math.sqrt(Math.max(0, momentum)) * 0.012)
  this.runtime.hitResponse.kick(-dir.x, -dir.z, responseStrength)
  this.hp -= dmg
  this.runtime.impactStop = Math.max(this.runtime.impactStop, playerHitStopDuration(owner, dmg, this.hp > 0))
  this.lastHurt = X.now
  if (part === 'legs') this.slow = 6
  if (part === 'arms') this.armDebuff = 6
  if (part === 'weak' && this.def?.machine) {
    this.stun = 3.5
    sparks(point, new THREE.Vector3(0, 1, 0), 0x66ccff, 8, 5)
  }
  if (this.kind === 'npc' && owner === 'player') this.provoke()
  if (this.kind === 'enemy' && owner === 'player') {
    this.lastKnown = X.player.pos.clone()
    this.state = 'engage'
    this.seenT = X.now
    if (this.def!.faction === 'raiders') X.raidAlarm = X.now + 180
    if (this.def!.faction === 'machines' && G().flags.machines_peace && Math.random() < 1) {
      /* мирный договор нарушен */ setFlag('machines_peace', false)
      G().note('Договор с машинами нарушен!', 'bad')
    }
    this.alertNearby()
  }
  if (this.kind === 'companion' && this.hp <= 0) {
    this.hp = 1
    this.downed = 20
    this.state = 'downed'
    G().note('Кира ранена и выбыла из боя', 'warn')
    return
  }
  useGame.setState({ target: { name: this.name, hp: Math.max(0, this.hp), max: this.maxHp, part } })
  if (this.hp <= 0) this.die(dir, momentum, owner === 'explosion' ? 'explosion' : owner)
}
