import { isDriving as isBuggyDriving } from '../vehicles/buggy'
import { minePower } from '../../game/logic/mine-survey'
import { MINE_SURVEY } from '../../game/data/mine-survey'
import { updateMineLampMaterial } from '../subsurface/materials'
import { G } from '../../game/store'
import { X } from '../ctx'
import type { Engine } from '../engine'
import { updatePlayerLight } from '../light/exposure'
import { lampColor, lampEnabled, lampIntensity, lampMats, lampPriority } from '../world'
import { updateWindowGlow } from '../world/window-glow'
export function EngineUpdateLights(this: Engine, dt: number): void {
  const s = G()
  const P = X.player
  const mineEnabled = minePower().enabled
  const circuits = { [MINE_SURVEY.circuit]: mineEnabled, 'home:lights': !s.flags.home_lights_off }
  updateMineLampMaterial(mineEnabled)
  const power = Math.max(0, Math.min(1, (s.flags.power ?? 0.35) as number))
  const flick =
    power < 0.75 ? 0.55 + 0.45 * Math.abs(Math.sin(X.now * 13 + Math.sin(X.now * 31) * 3)) * (Math.random() < 0.06 ? 0.2 : 1) : 1
  lampMats.hub.emissiveIntensity = 0.15 + 2.2 * power * flick
  lampMats.red.emissiveIntensity = Math.max(0.1, 0.8 + Math.sin(X.now * 3) * 0.9)
  lampMats.amber.emissiveIntensity = 1.8 + Math.sin(X.now * 9) * 0.15
  updateWindowGlow(X.atmo?.night ?? 0, power, flick)
  this.lightT -= dt
  if (this.lightT <= 0) {
    this.lightT = 0.25
    X.world.setCircuitEnabled?.('home:lights', circuits['home:lights'])
    const lamps = X.world.lampsNear(P.pos.x, P.pos.z, 80, P.pos.y)
    // Приоритет локального рабочего света. Полной окклюзии у пула нет:
    // расстояние и признак помещения лишь снижают влияние внешних фонарей.
    const indoor = this.isIndoor()
    this.lightShare = indoor ? 1 : 0.5
    const near = lamps.map((l) => ({ ...l, score: lampPriority(l, indoor) })).sort((a, b) => a.score - b.score)
    this.assigned = near.filter((l) => lampEnabled(l, power, circuits))
  }
  this.lanterns.update(dt)
  X.lightBudget?.update(dt, X.camera.position, this.lightShare)
  let next = 0
  for (let i = 0; i < this.lamps.length; i++) {
    if (X.lightBudget?.holds(i)) continue
    const L = this.lamps[i]
    const a = i < this.maxLights ? this.assigned[next++] : undefined
    if (!a) {
      L.intensity += (0 - L.intensity) * Math.min(1, dt * 10)
      continue
    }
    L.position.set(a.x, a.y, a.z)
    L.color.setHex(a.color ?? lampColor[a.kind])
    const I = lampEnabled(a, power, circuits) ? lampIntensity(a, power, flick, X.now) : 0
    L.intensity += (I - L.intensity) * Math.min(1, dt * 8)
    L.distance = a.distance ?? (a.kind === 'amber' ? 30 : 26)
  }
  updatePlayerLight(dt, this.lamps, () => this.isIndoor())
  this.flash.intensity = X.player.flash && !isBuggyDriving() ? 120 : 0
}
