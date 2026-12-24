import type { ActorModel } from '../../../models'
import type { Actor } from '../../actor'
import { MELEE_WINDUP_SECONDS } from '../../melee-windup'

export function renderBeastPose(this: Actor, m: ActorModel) {
  const g = this.group
  const stride = Math.min(1, this.speedNow / 2), six = m.legs.length === 6
  // Шесть лап идут «треножниками»: крайние одной стороны вместе со средней другой.
  m.legs.forEach((leg, i) => {
    const shift = six ? ((i % 3) + (i > 2 ? 1 : 0)) % 2 * Math.PI : (i % 2 ? Math.PI : 0) + (i > 1 ? 1 : 0)
    leg.rotation.x = Math.sin(this.anim.phase * 1.4 + shift) * (six ? 0.55 : 0.8) * stride
  })
  g.rotation.x = this.attackAnim > 0 ? -0.4 : this.meleeWindup > 0 ? 0.22 * Math.min(1, this.meleeWindup / MELEE_WINDUP_SECONDS) : 0
}
