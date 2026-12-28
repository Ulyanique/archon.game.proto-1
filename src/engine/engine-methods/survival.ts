import { carryMax, hasPerk, weightOf } from '../../game/logic'
import { derived } from '../../game/rules'
import { G, useGame } from '../../game/store'
import { damagePlayer } from '../combat'
import { X } from '../ctx'
import type { Engine } from '../engine'
import { Carry } from '../player'
import { radAt } from '../terrain'
import { weather } from '../weather/state'
export function EngineSurvival(this: Engine, dt: number): void {
  const s = G()
  const P = X.player
  if (P.dead) return
  const d = derived(s.character)
  const { exposure, hot } = weather
  const upd: any = {}
  // выносливость
  let st = s.stamina
  if (P.sprint && P.moving) st -= 14 * dt * (1 + exposure * 0.6)
  else if (P.breath) st -= 6 * dt
  else st += (s.hunger > 90 || s.thirst > 90 ? 6 : 17) * dt * (s.infection ? 0.6 : 1) * (1 - exposure * 0.5)
  upd.stamina = Math.max(0, Math.min(d.staminaMax, st))
  // AP: в тактике медленная базовая регенерация (с перком — вдвое быстрее)
  if (!s.tactical) upd.ap = Math.min(d.apMax, s.ap + (d.apMax / 6) * dt)
  else upd.ap = Math.min(d.apMax, s.ap + (hasPerk('quick') ? 0.7 : 0.35) * dt)
  // здоровье
  let hp = s.hp
  const k = s.settings.survival
  if (X.now - P.lastHurt > 8 && s.hunger < 85 && s.thirst < 85 && !s.bleeding) hp += 0.35 * dt * (1 + s.character.special.E * 0.05)
  if (s.bleeding && k > 0) hp -= 1.1 * dt * (k === 2 ? 1.5 : 1)
  if (s.infection && k > 0) hp -= 0.25 * dt
  if ((s.hunger > 97 || s.thirst > 97) && k > 0) hp -= 0.5 * dt
  // Буря без укрытия: песок сечёт кожу. На обычной сложности изматывает, но не убивает.
  if (exposure > 0.5 && k > 0 && (k === 2 || hp > d.hpMax * 0.2)) hp -= (exposure - 0.5) * 2.4 * dt * (k === 2 ? 1.5 : 1)
  // радиация
  const r = radAt(P.pos.x, P.pos.z)
  let rad = s.rad
  if (r > 0.12 && k > 0) rad += r * 4.5 * (1 - d.radResist) * dt * (k === 2 ? 1.6 : 1)
  else rad = Math.max(0, rad - 0.04 * dt)
  if (hot && exposure > 0.1 && k > 0) rad += exposure * 1.1 * (1 - d.radResist) * dt * (k === 2 ? 1.6 : 1)
  upd.rad = Math.min(100, rad)
  if (rad > 55 && k > 0) hp -= ((rad - 55) / 45) * 0.9 * dt
  hp = Math.min(d.hpMax, hp)
  if (hp <= 0 && s.hp > 0) {
    damagePlayer(9999)
    upd.hp = 1
  } else upd.hp = hp
  useGame.setState(upd)
  Carry.ratio = weightOf() / carryMax()
  if (Carry.ratio > 1 && X.now - this.lastFlag > 20) {
    this.lastFlag = X.now
    s.note('Перегруз — вы двигаетесь медленнее', 'warn')
  }
  if (s.bleeding && Math.random() < dt * 0.4) {
    /* капли */
  }
}
