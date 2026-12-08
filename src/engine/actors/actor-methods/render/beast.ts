import type { ActorModel } from '../../../models'
import type { Actor } from '../../actor'

export function renderBeastPose(this: Actor, m: ActorModel) {
  const g = this.group
  for (let i = 0; i < 4; i++)
    m.legs[i].rotation.x = Math.sin(this.anim.phase * 1.4 + (i % 2 ? Math.PI : 0) + (i > 1 ? 1 : 0)) * 0.9 * Math.min(1, this.speedNow / 2)
  g.rotation.x = this.attackAnim > 0 ? -0.4 : 0
}
