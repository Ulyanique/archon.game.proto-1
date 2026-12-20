import * as THREE from 'three'
import { audio } from '../../audio'
import { fireProjectile } from '../../combat'
import { flashLight, makeNoise } from '../../ctx'
import type { Actor } from '../actor'
import { _a } from '../actor-resources'
export function ActorShoot(
  this: Actor,
  w: { dmg: number; rpm: number; range: number; vel: number; spread: number; pellets?: number; color: string; melee?: boolean },
  target: THREE.Vector3,
  owner: 'enemy' | 'companion',
  dmgMul = 1,
): void {
  this.anim.triggerFire()
  this.firedNow = true
  // «магазин» бойца: после 8 выстрелов короткая перезарядка — бой дышит паузами,
  // а не превращается в непрерывную струю трассеров
  if (--this.shotsLeft <= 0) {
    this.shotsLeft = 8
    this.reloadT = 1.6
  }
  this.model.muzzle.getWorldPosition(this.muzzlePos)
  const o = this.muzzlePos
  if (this.model.kind === 'humanoid' && o.distanceTo(this.pos) > 5) o.set(this.pos.x, this.pos.y + 1.4, this.pos.z)
  const base = _a.copy(target).sub(o).normalize()
  const sp = ((w.spread + (this.armDebuff > 0 ? 5 : 0) + (this.stun > 0 ? 12 : 0)) * Math.PI) / 180
  const n = w.pellets ?? 1
  const bolt = w.vel < 150
  for (let i = 0; i < n; i++) {
    const dir = base
      .clone()
      .add(new THREE.Vector3((Math.random() - 0.5) * sp * 2, (Math.random() - 0.5) * sp * 2, (Math.random() - 0.5) * sp * 2))
      .normalize()
    fireProjectile({
      pos: o.clone(),
      dir,
      speed: w.vel,
      dmg: w.dmg * dmgMul,
      owner,
      gravity: !bolt,
      color: w.color,
      src: this,
      bolt,
      mass: 0.008,
    })
  }
  flashLight(o, new THREE.Color(w.color).getHex(), 5, 0.06)
  audio.shot(this.def?.kind === 'drone' || this.def?.kind === 'turret' ? 'drone' : 'rifle', o)
  makeNoise(o, 60)
}
