import { skillValue } from '../../../game/rules'
import { G } from '../../../game/store'
import { X } from '../../ctx'
import { playerLight, sightInLight } from '../../light/state'
import { stormCover } from '../../weather/state'
import type { Actor } from '../actor'
import { _a, _b, _c } from '../actor-resources'
export function ActorPerceive(this: Actor, dt: number): void {
  this.losT -= dt
  if (this.losT > 0) return
  this.losT = 0.2 + Math.random() * 0.1
  const P = X.player
  const eye = _a.set(this.pos.x, this.pos.y + this.height * 0.85, this.pos.z)
  const pe = _b.set(P.pos.x, P.pos.y + (P.crouch ? 0.15 : 0.6), P.pos.z)
  this.dist = this.pos.distanceTo(P.pos)
  const g = G()
  let range = 44 * sightInLight(playerLight.level, X.atmo.night)
  if (P.crouch) range *= g.character.perks.includes('ghost') ? 0.33 : 0.55
  if (P.sprint) range *= 1.35
  if (P.flash) range *= 1.4
  // В бурю противники видят и слышат хуже: можно пройти мимо.
  const cover = stormCover()
  range *= 1 - cover * 0.62
  range *= 1 - skillValue(g.character, 'stealth') / 320
  if (this.def?.kind === 'drone' || this.def?.kind === 'turret') range *= 1.15
  const fwd = _c.set(Math.sin(this.yaw), 0, Math.cos(this.yaw))
  const to = pe.clone().sub(eye)
  const dl = to.length()
  to.divideScalar(dl || 1)
  const inFov = fwd.dot(to) > 0.36 || dl < 5
  this.hasLos = false
  if (dl < range && inFov) this.hasLos = X.phys.los(eye, pe, this.body)
  if (!this.hasLos && dl < 60 && this.state === 'engage') {
    /* помним */
  }
  // слух
  for (const n of X.noises) {
    if (n.t <= this.lastNoise) continue
    const d = n.pos.distanceTo(this.pos)
    if (d < n.radius * (P.crouch ? 0.6 : 1) * (1 - cover * 0.5)) {
      this.lastNoise = n.t
      if (this.state === 'idle' || this.state === 'patrol') {
        this.state = 'investigate'
        this.lastKnown = n.pos.clone()
        this.stateT = 0
        this.alerted = true
      }
    }
  }
}
